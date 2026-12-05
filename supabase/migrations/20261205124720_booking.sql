-- MediCore — 10: slots, atomic booking, cancellation, rescheduling, notifications outbox enqueue.
-- All times stored in UTC; clinic scheduling is computed in Asia/Karachi.

-- ---------------------------------------------------------------------------
-- Settings helpers
-- ---------------------------------------------------------------------------
create or replace function private.setting_int(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::integer from public.app_settings where key = p_key), p_default);
$$;

-- ---------------------------------------------------------------------------
-- Notification helper: in-app row + outbox rows for enabled channels.
-- Payload carries identifiers only, never clinical details.
-- ---------------------------------------------------------------------------
create or replace function private.notify(
  p_user_id uuid,
  p_title text,
  p_message text,
  p_type text,
  p_link text,
  p_template text,
  p_idempotency text,
  p_payload jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  prefs public.notification_preferences%rowtype;
begin
  if p_user_id is null then return; end if;
  select * into prefs from public.notification_preferences where user_id = p_user_id;

  if coalesce(prefs.in_app_enabled, true) then
    insert into public.notifications (user_id, title, message, notification_type, link_path)
    values (p_user_id, p_title, p_message, p_type, p_link);
  end if;
  if coalesce(prefs.email_enabled, true) then
    insert into public.notification_outbox (user_id, channel, template_key, payload, idempotency_key)
    values (p_user_id, 'email', p_template, p_payload, p_idempotency || ':email')
    on conflict (idempotency_key) do nothing;
  end if;
  if coalesce(prefs.sms_enabled, false) then
    insert into public.notification_outbox (user_id, channel, template_key, payload, idempotency_key)
    values (p_user_id, 'sms', p_template, p_payload, p_idempotency || ':sms')
    on conflict (idempotency_key) do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Slot validation: is (doctor, start, type) a real slot in the weekly schedule?
-- Returns the slot's end time and clinic, or raises.
-- ---------------------------------------------------------------------------
create or replace function private.resolve_slot(
  p_doctor_id uuid,
  p_starts_at timestamptz,
  p_type public.consultation_type,
  out ends_at timestamptz,
  out clinic_location_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_ts timestamp := p_starts_at at time zone 'Asia/Karachi';
  a public.doctor_availability%rowtype;
begin
  if p_starts_at < now() + interval '1 hour' then
    raise exception 'Choose a time at least one hour from now.' using errcode = '22023';
  end if;
  if p_starts_at > now() + make_interval(days => private.setting_int('booking.max_advance_days', 60)) then
    raise exception 'That date is too far ahead to book.' using errcode = '22023';
  end if;

  select * into a
  from public.doctor_availability av
  where av.doctor_id = p_doctor_id
    and av.is_active
    and av.consultation_type = p_type
    and av.day_of_week = extract(dow from local_ts)::integer
    and local_ts::time >= av.start_time
    and local_ts::time + make_interval(mins => av.slot_duration_minutes) <= av.end_time
    and mod(extract(epoch from (local_ts::time - av.start_time))::integer, av.slot_duration_minutes * 60) = 0
  limit 1;

  if not found then
    raise exception 'That time is not in the doctor''s schedule.' using errcode = '22023';
  end if;

  ends_at := p_starts_at + make_interval(mins => a.slot_duration_minutes);
  clinic_location_id := a.clinic_location_id;

  if exists (
    select 1 from public.doctor_time_off t
    where t.doctor_id = p_doctor_id and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts_at, ends_at, '[)')
  ) then
    raise exception 'The doctor is not available at that time.' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Free slots (public). Returns times only; never who booked them.
-- ---------------------------------------------------------------------------
create or replace function public.get_available_slots(
  p_doctor_id uuid,
  p_days integer default 14,
  p_type public.consultation_type default null
)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  consultation_type public.consultation_type,
  clinic_location_id uuid
)
language sql
stable
security definer
set search_path = ''
as $$
  with days as (
    select ((now() at time zone 'Asia/Karachi')::date + g) as day
    from generate_series(0, least(greatest(coalesce(p_days, 14), 1), 31) - 1) g
  ),
  candidate as (
    select
      ((d.day + a.start_time + make_interval(mins => s * a.slot_duration_minutes)) at time zone 'Asia/Karachi') as starts_at,
      a.slot_duration_minutes,
      a.consultation_type,
      a.clinic_location_id
    from days d
    join public.doctor_availability a
      on a.doctor_id = p_doctor_id
     and a.is_active
     and a.day_of_week = extract(dow from d.day)::integer
     and (p_type is null or a.consultation_type = p_type)
    cross join lateral generate_series(
      0,
      (extract(epoch from (a.end_time - a.start_time))::integer / 60 / a.slot_duration_minutes) - 1
    ) s
  )
  select c.starts_at, c.starts_at + make_interval(mins => c.slot_duration_minutes), c.consultation_type, c.clinic_location_id
  from candidate c
  where private.doctor_is_public(p_doctor_id)
    and c.starts_at >= now() + interval '1 hour'
    and c.starts_at <= now() + make_interval(days => private.setting_int('booking.max_advance_days', 60))
    and not exists (
      select 1 from public.appointments ap
      where ap.doctor_id = p_doctor_id
        and ap.status in ('pending', 'confirmed', 'checked_in')
        and tstzrange(ap.starts_at, ap.ends_at, '[)') && tstzrange(c.starts_at, c.starts_at + make_interval(mins => c.slot_duration_minutes), '[)')
    )
    and not exists (
      select 1 from public.doctor_time_off t
      where t.doctor_id = p_doctor_id
        and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(c.starts_at, c.starts_at + make_interval(mins => c.slot_duration_minutes), '[)')
    )
  order by c.starts_at, c.consultation_type;
$$;

-- ---------------------------------------------------------------------------
-- Atomic booking. Demo doctors' appointments are confirmed automatically and flagged demo;
-- real doctors' appointments start as pending until the doctor confirms.
-- ---------------------------------------------------------------------------
create or replace function public.book_appointment(
  p_doctor_id uuid,
  p_starts_at timestamptz,
  p_type public.consultation_type,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_patient uuid := private.current_patient_id();
  v_doc public.doctor_profiles%rowtype;
  v_dir public.doctor_directory_profiles%rowtype;
  v_slot record;
  v_id uuid;
  v_invoice uuid;
  v_status public.appointment_status;
  v_local text;
begin
  if v_patient is null then
    raise exception 'Only patient accounts can book appointments.' using errcode = '42501';
  end if;
  if not private.has_role('patient'::public.app_role) then
    raise exception 'Your account is not active.' using errcode = '42501';
  end if;

  select * into v_doc from public.doctor_profiles where id = p_doctor_id;
  select * into v_dir from public.doctor_directory_profiles where doctor_id = p_doctor_id and publication_status = 'published';
  if v_doc.id is null or v_dir.id is null then
    raise exception 'This doctor is not taking bookings.' using errcode = 'P0002';
  end if;
  if not (p_type = any (v_doc.consultation_types)) then
    raise exception 'This doctor does not offer that visit type.' using errcode = '22023';
  end if;

  if (select count(*) from public.appointments
      where patient_id = v_patient and status in ('pending', 'confirmed') and starts_at > now()) >= 5 then
    raise exception 'You already have 5 upcoming appointments. Cancel one before booking another.' using errcode = '22023';
  end if;

  select * into v_slot from private.resolve_slot(p_doctor_id, p_starts_at, p_type);

  if exists (
    select 1 from public.appointments
    where patient_id = v_patient and status in ('pending', 'confirmed', 'checked_in')
      and tstzrange(starts_at, ends_at, '[)') && tstzrange(p_starts_at, v_slot.ends_at, '[)')
  ) then
    raise exception 'You already have an appointment at that time.' using errcode = '22023';
  end if;

  v_status := case when v_doc.is_demo then 'confirmed' else 'pending' end;

  begin
    insert into public.appointments (patient_id, doctor_id, clinic_location_id, appointment_type, starts_at, ends_at,
                                     status, reason_for_visit, is_demo)
    values (v_patient, p_doctor_id, case when p_type = 'in_person' then v_slot.clinic_location_id end, p_type,
            p_starts_at, v_slot.ends_at, v_status, nullif(left(trim(p_reason), 500), ''), v_doc.is_demo)
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Sorry, that time was just booked by someone else. Choose another slot.' using errcode = '23P01';
  end;

  insert into public.invoices (patient_id, appointment_id, due_date, is_demo)
  values (v_patient, v_id, (p_starts_at at time zone 'Asia/Karachi')::date, v_doc.is_demo)
  returning id into v_invoice;
  insert into public.invoice_items (invoice_id, description, quantity, unit_price)
  values (v_invoice,
          'Consultation with ' || v_dir.display_name || case when p_type = 'online' then ' (online)' else ' (in clinic)' end,
          1, v_doc.consultation_fee);

  v_local := to_char(p_starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM');
  perform private.notify(
    (select user_id from public.patient_profiles where id = v_patient),
    case when v_status = 'confirmed' then 'Appointment confirmed' else 'Appointment requested' end,
    v_dir.display_name || ', ' || v_local || case when v_doc.is_demo then ' (demo booking)' else '' end,
    'appointment', '/patient/appointments',
    case when v_status = 'confirmed' then 'appointment_confirmed' else 'appointment_requested' end,
    'appointment:' || v_id || ':booked',
    jsonb_build_object('appointment_id', v_id)
  );
  if v_doc.user_id is not null then
    perform private.notify(v_doc.user_id, 'New appointment request', v_local, 'appointment', '/doctor/appointments',
      'doctor_new_request', 'appointment:' || v_id || ':doctor', jsonb_build_object('appointment_id', v_id));
  end if;

  perform private.log_audit('appointment.book', 'appointment', v_id, jsonb_build_object('status', v_status));
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cancellation. Patients: own appointments, outside the cancellation window.
-- Doctors (own) and staff: any time. Unpaid invoices are voided.
-- ---------------------------------------------------------------------------
create or replace function public.cancel_appointment(p_appointment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ap public.appointments%rowtype;
  v_is_patient boolean;
  v_window integer := private.setting_int('clinic.cancellation_window_hours', 24);
  v_patient_user uuid;
begin
  select * into ap from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  v_is_patient := ap.patient_id = private.current_patient_id();
  if not (v_is_patient or ap.doctor_id = private.current_doctor_id() or private.is_staff()) then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;
  if ap.status not in ('pending', 'confirmed') then
    raise exception 'This appointment can no longer be cancelled.' using errcode = '22023';
  end if;
  if v_is_patient and not private.is_staff() and ap.starts_at < now() + make_interval(hours => v_window) then
    raise exception 'Appointments can only be cancelled online up to % hours before the start. Contact the clinic.', v_window
      using errcode = '22023';
  end if;

  update public.appointments
  set status = 'cancelled',
      cancellation_reason = coalesce(nullif(left(trim(p_reason), 500), ''), 'Cancelled')
  where id = p_appointment_id;

  update public.invoices set payment_status = 'void'
  where appointment_id = p_appointment_id and amount_paid = 0 and payment_status <> 'void';

  select user_id into v_patient_user from public.patient_profiles where id = ap.patient_id;
  perform private.notify(v_patient_user, 'Appointment cancelled',
    to_char(ap.starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/patient/appointments', 'appointment_cancelled',
    'appointment:' || ap.id || ':cancelled', jsonb_build_object('appointment_id', ap.id));
  perform private.notify((select user_id from public.doctor_profiles where id = ap.doctor_id), 'Appointment cancelled',
    to_char(ap.starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/doctor/appointments', 'appointment_cancelled_doctor',
    'appointment:' || ap.id || ':cancelled:doctor', jsonb_build_object('appointment_id', ap.id));

  perform private.log_audit('appointment.cancel', 'appointment', ap.id, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Rescheduling (patient, outside the window). Same doctor and visit type; the overlap
-- constraint guards the new time.
-- ---------------------------------------------------------------------------
create or replace function public.reschedule_appointment(p_appointment_id uuid, p_new_starts_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ap public.appointments%rowtype;
  v_slot record;
  v_window integer := private.setting_int('clinic.cancellation_window_hours', 24);
begin
  select * into ap from public.appointments where id = p_appointment_id for update;
  if not found or ap.patient_id is distinct from private.current_patient_id() then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;
  if ap.status not in ('pending', 'confirmed') then
    raise exception 'This appointment can no longer be changed.' using errcode = '22023';
  end if;
  if ap.starts_at < now() + make_interval(hours => v_window) then
    raise exception 'Appointments can only be rescheduled online up to % hours before the start. Contact the clinic.', v_window
      using errcode = '22023';
  end if;

  select * into v_slot from private.resolve_slot(ap.doctor_id, p_new_starts_at, ap.appointment_type);

  if exists (
    select 1 from public.appointments
    where patient_id = ap.patient_id and id <> ap.id and status in ('pending', 'confirmed', 'checked_in')
      and tstzrange(starts_at, ends_at, '[)') && tstzrange(p_new_starts_at, v_slot.ends_at, '[)')
  ) then
    raise exception 'You already have an appointment at that time.' using errcode = '22023';
  end if;

  begin
    update public.appointments
    set starts_at = p_new_starts_at,
        ends_at = v_slot.ends_at,
        clinic_location_id = case when ap.appointment_type = 'in_person' then v_slot.clinic_location_id end
    where id = ap.id;
  exception when exclusion_violation then
    raise exception 'Sorry, that time was just booked by someone else. Choose another slot.' using errcode = '23P01';
  end;

  update public.invoices set due_date = (p_new_starts_at at time zone 'Asia/Karachi')::date
  where appointment_id = ap.id and payment_status <> 'void';

  perform private.notify((select user_id from public.patient_profiles where id = ap.patient_id), 'Appointment rescheduled',
    to_char(p_new_starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/patient/appointments', 'appointment_rescheduled',
    'appointment:' || ap.id || ':rescheduled:' || extract(epoch from p_new_starts_at)::bigint,
    jsonb_build_object('appointment_id', ap.id));
  perform private.notify((select user_id from public.doctor_profiles where id = ap.doctor_id), 'Appointment rescheduled',
    to_char(p_new_starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/doctor/appointments', 'appointment_rescheduled_doctor',
    'appointment:' || ap.id || ':rescheduled:doctor:' || extract(epoch from p_new_starts_at)::bigint,
    jsonb_build_object('appointment_id', ap.id));

  perform private.log_audit('appointment.reschedule', 'appointment', ap.id, '{}'::jsonb);
end;
$$;

-- Mark all of my notifications read (RLS-checked update in one call).
create or replace function public.mark_all_notifications_read()
returns void
language sql
security invoker
set search_path = ''
as $$
  update public.notifications set is_read = true where user_id = (select auth.uid()) and not is_read;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke execute on function private.setting_int(text, integer), private.notify(uuid, text, text, text, text, text, text, jsonb),
  private.resolve_slot(uuid, timestamptz, public.consultation_type) from public, anon, authenticated;
grant execute on function private.setting_int(text, integer) to anon, authenticated;

revoke execute on function
  public.get_available_slots(uuid, integer, public.consultation_type),
  public.book_appointment(uuid, timestamptz, public.consultation_type, text),
  public.cancel_appointment(uuid, text),
  public.reschedule_appointment(uuid, timestamptz),
  public.mark_all_notifications_read()
from public, anon, authenticated;

grant execute on function public.get_available_slots(uuid, integer, public.consultation_type) to anon, authenticated;
grant execute on function
  public.book_appointment(uuid, timestamptz, public.consultation_type, text),
  public.cancel_appointment(uuid, text),
  public.reschedule_appointment(uuid, timestamptz),
  public.mark_all_notifications_read()
to authenticated;
