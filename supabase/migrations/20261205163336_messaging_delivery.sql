-- MediCore — 15: private chat and notification delivery.

-- ---------------------------------------------------------------------------
-- Conversations: opened by a patient or doctor who share a care relationship.
-- Synthetic (demo) doctors have no account, so nobody could answer: refused.
-- ---------------------------------------------------------------------------
create or replace function public.start_conversation(p_with uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient uuid := private.current_patient_id();
  v_doctor uuid := private.current_doctor_id();
  v_pat uuid;
  v_doc uuid;
  v_id uuid;
begin
  -- p_with is a doctor_profiles.id for patients, a patient_profiles.id for doctors
  if v_doctor is not null and exists (select 1 from public.patient_profiles where id = p_with) then
    v_doc := v_doctor; v_pat := p_with;
  elsif v_patient is not null then
    v_pat := v_patient; v_doc := p_with;
  else
    raise exception 'Conversation not available.' using errcode = 'P0002';
  end if;

  if not private.is_assigned_doctor(v_doc, v_pat) then
    raise exception 'You can message a doctor once you have an appointment with them.' using errcode = '42501';
  end if;
  if (select user_id from public.doctor_profiles where id = v_doc) is null then
    raise exception 'Demonstration doctors can''t receive messages.' using errcode = '22023';
  end if;

  insert into public.conversations (patient_id, doctor_id)
  values (v_pat, v_doc)
  on conflict (patient_id, doctor_id) do update set conversation_status = public.conversations.conversation_status
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.start_conversation(uuid) from public, anon;
grant execute on function public.start_conversation(uuid) to authenticated;

-- Attachments must live in the conversation's own folder: <conversation_id>/<message_id>/<file>.
create or replace function private.guard_chat_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.attachment_path is not null
     and new.attachment_path not like new.conversation_id::text || '/' || new.id::text || '/%' then
    raise exception 'Attachment path does not belong to this message.' using errcode = '22023';
  end if;
  if new.message_content is not null then
    new.message_content := nullif(trim(new.message_content), '');
    if new.message_content is null and new.attachment_path is null then
      raise exception 'A message can''t be empty.' using errcode = '22023';
    end if;
  end if;
  new.created_at := now();
  new.read_at := null;
  return new;
end;
$$;
create trigger chat_messages_guard before insert on public.chat_messages
  for each row execute function private.guard_chat_message();

-- Tell the other participant: in-app always (one unread alert per conversation at a time), and by
-- email/SMS at most once an hour per conversation. Never includes the message text.
create or replace function private.notify_chat_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.conversations%rowtype;
  v_recipient uuid;
  v_link text;
  v_from text;
  prefs public.notification_preferences%rowtype;
begin
  select * into c from public.conversations where id = new.conversation_id;
  if new.sender_id = (select user_id from public.doctor_profiles where id = c.doctor_id) then
    v_recipient := (select user_id from public.patient_profiles where id = c.patient_id);
    v_link := '/patient/messages?c=' || c.id;
    v_from := (select full_name from public.doctor_profiles where id = c.doctor_id);
  else
    v_recipient := (select user_id from public.doctor_profiles where id = c.doctor_id);
    v_link := '/doctor/messages?c=' || c.id;
    v_from := (select p.full_name from public.profiles p where p.id = new.sender_id);
  end if;
  if v_recipient is null then return null; end if;

  select * into prefs from public.notification_preferences where user_id = v_recipient;
  if coalesce(prefs.in_app_enabled, true) and not exists (
    select 1 from public.notifications
    where user_id = v_recipient and link_path = v_link and not is_read
  ) then
    insert into public.notifications (user_id, title, message, notification_type, link_path)
    values (v_recipient, 'New message', 'From ' || coalesce(v_from, 'your care team'), 'message', v_link);
  end if;
  if coalesce(prefs.email_enabled, true) then
    insert into public.notification_outbox (user_id, channel, template_key, payload, idempotency_key)
    values (v_recipient, 'email', 'chat_message', jsonb_build_object('conversation_id', c.id, 'link', v_link),
            'chat:' || c.id || ':' || v_recipient || ':' || to_char(now(), 'YYYYMMDDHH24') || ':email')
    on conflict (idempotency_key) do nothing;
  end if;
  if coalesce(prefs.sms_enabled, false) then
    insert into public.notification_outbox (user_id, channel, template_key, payload, idempotency_key)
    values (v_recipient, 'sms', 'chat_message', jsonb_build_object('conversation_id', c.id, 'link', v_link),
            'chat:' || c.id || ':' || v_recipient || ':' || to_char(now(), 'YYYYMMDDHH24') || ':sms')
    on conflict (idempotency_key) do nothing;
  end if;
  return null;
end;
$$;
create trigger chat_messages_notify after insert on public.chat_messages
  for each row execute function private.notify_chat_message();

-- Live updates: Realtime delivers inserts only to participants (RLS applies to subscriptions).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Delivery worker API (service role only). Rows are claimed with SKIP LOCKED so two workers
-- never send the same message; rows stuck in "processing" for 10 minutes are retried.
-- ---------------------------------------------------------------------------
create or replace function public.outbox_claim(p_channels public.notification_channel[], p_limit integer default 20)
returns table (
  id uuid,
  channel public.notification_channel,
  template_key text,
  payload jsonb,
  attempts integer,
  recipient_email text,
  recipient_phone text,
  recipient_name text,
  appointment_starts_at timestamptz,
  doctor_name text
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with picked as (
    select o.id from public.notification_outbox o
    where o.channel = any (p_channels)
      and o.attempts < 5
      and (
        (o.delivery_status in ('pending', 'failed') and o.next_attempt_at <= now())
        or (o.delivery_status = 'processing' and o.next_attempt_at <= now() - interval '10 minutes')
      )
    order by o.next_attempt_at
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  ), claimed as (
    update public.notification_outbox o
    set delivery_status = 'processing', attempts = o.attempts + 1, next_attempt_at = now()
    from picked where o.id = picked.id
    returning o.*
  )
  select c.id, c.channel, c.template_key, c.payload, c.attempts,
         u.email::text, p.phone, p.full_name,
         a.starts_at,
         coalesce(dd.display_name, dd2.display_name)
  from claimed c
  join auth.users u on u.id = c.user_id
  join public.profiles p on p.id = c.user_id
  left join public.appointments a on a.id = nullif(c.payload ->> 'appointment_id', '')::uuid
  left join public.doctor_directory_profiles dd on dd.doctor_id = a.doctor_id
  left join public.prescriptions rx on rx.id = nullif(c.payload ->> 'prescription_id', '')::uuid
  left join public.doctor_directory_profiles dd2 on dd2.doctor_id = rx.doctor_id;
end;
$$;

create or replace function public.outbox_complete(p_id uuid, p_ok boolean, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ok then
    update public.notification_outbox
    set delivery_status = 'sent', sent_at = now(), last_error = null
    where id = p_id and delivery_status = 'processing';
  else
    -- back off 2, 4, 8, 16 minutes; after 5 attempts the row stays failed
    update public.notification_outbox
    set delivery_status = 'failed', last_error = left(coalesce(p_error, 'unknown error'), 500), last_error_at = now(),
        next_attempt_at = now() + make_interval(mins => power(2, least(attempts, 6))::integer)
    where id = p_id and delivery_status = 'processing';
  end if;
end;
$$;

revoke execute on function public.outbox_claim(public.notification_channel[], integer) from public, anon, authenticated;
revoke execute on function public.outbox_complete(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.outbox_claim(public.notification_channel[], integer) to service_role;
grant execute on function public.outbox_complete(uuid, boolean, text) to service_role;

-- Admin overview of the queue (counts only, no content).
create or replace function public.admin_outbox_stats()
returns table (channel public.notification_channel, delivery_status public.outbox_status, total bigint, oldest timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select o.channel, o.delivery_status, count(*), min(o.created_at)
  from public.notification_outbox o
  group by o.channel, o.delivery_status;
end;
$$;
revoke execute on function public.admin_outbox_stats() from public, anon;
grant execute on function public.admin_outbox_stats() to authenticated;
