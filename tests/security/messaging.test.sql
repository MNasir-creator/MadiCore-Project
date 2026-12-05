-- MediCore messaging + delivery suite. Run as postgres; always rolls back.
--   success → ERROR: MESSAGING_TESTS_PASSED: <n> checks
do $$
declare
  ad uuid := gen_random_uuid(); dr uuid := gen_random_uuid(); pa uuid := gen_random_uuid(); px uuid := gen_random_uuid();
  doc uuid; pa_pid uuid; px_pid uuid; clinic uuid; demo uuid; conv uuid; slot timestamptz; ap uuid; msg uuid := gen_random_uuid();
  n int := 0; c int; ok boolean; r record; chat_row uuid;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (ad, 'ms.admin@test.medicore', 'authenticated', 'authenticated', '{"full_name":"MS Admin"}', now()),
    (dr, 'ms.doc@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr Msg","professional_title":"Consultant","specialization_slug":"general-medicine","license_number":"PMDC-MS"}', now()),
    (pa, 'ms.pat@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Pat Msg"}', now()),
    (px, 'ms.other@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Other Pat"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  select id into pa_pid from public.patient_profiles where user_id = pa;
  select id into px_pid from public.patient_profiles where user_id = px;
  select id into clinic from public.clinic_locations where slug = 'isb-demo';
  select doctor_id into demo from public.doctor_directory_profiles where is_demo and 'in_person' = any (consultation_types) limit 1;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  doc := public.approve_doctor_application((select id from public.doctor_applications where user_id = dr));
  perform public.admin_set_directory_publication(doc, 'published');
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  insert into public.doctor_availability (doctor_id, clinic_location_id, day_of_week, start_time, end_time, slot_duration_minutes, consultation_type)
  select doc, clinic, g, '09:00', '17:00', 30, 'in_person' from generate_series(0, 6) g;

  -- no relationship yet
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.start_conversation(doc); exception when insufficient_privilege then ok := true; end;
  assert ok, 'no conversation without an appointment'; n := n + 1;

  select starts_at into slot from public.get_available_slots(doc, 14) where starts_at > now() + interval '2 days' order by starts_at limit 1;
  ap := public.book_appointment(doc, slot, 'in_person');
  conv := public.start_conversation(doc);
  assert conv is not null, 'patient opens a conversation after booking'; n := n + 1;
  assert public.start_conversation(doc) = conv, 'starting again returns the same conversation'; n := n + 1;

  -- demo doctors can't be messaged
  select starts_at into slot from public.get_available_slots(demo, 14, 'in_person') where starts_at > now() + interval '2 days' order by starts_at limit 1;
  perform public.book_appointment(demo, slot, 'in_person');
  ok := false; begin perform public.start_conversation(demo); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'demo doctors cannot be messaged'; n := n + 1;

  insert into public.chat_messages (id, conversation_id, sender_id, message_content) values (msg, conv, pa, '  Hello doctor  ');
  assert (select message_content from public.chat_messages where id = msg) = 'Hello doctor', 'message trimmed'; n := n + 1;
  ok := false; begin insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, pa, '   ');
    exception when invalid_parameter_value then ok := true; end;
  assert ok, 'blank message refused'; n := n + 1;
  ok := false; begin insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, dr, 'spoof');
    exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot send as someone else'; n := n + 1;
  ok := false; begin insert into public.chat_messages (id, conversation_id, sender_id, attachment_path)
    values (gen_random_uuid(), conv, pa, gen_random_uuid() || '/x/file.pdf'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'attachment must sit in its own conversation folder'; n := n + 1;

  -- doctor is notified without message text; doctor replies; the other patient sees nothing
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  assert exists (select 1 from public.notifications where title = 'New message' and link_path = '/doctor/messages?c=' || conv), 'doctor notified in app'; n := n + 1;
  assert not exists (select 1 from public.notifications where message ilike '%hello%'), 'notification has no message text'; n := n + 1;
  select count(*) into c from public.chat_messages where conversation_id = conv;
  assert c = 1, 'doctor reads the thread'; n := n + 1;
  update public.chat_messages set read_at = now() where id = msg;
  assert (select read_at from public.chat_messages where id = msg) is not null, 'recipient marks read'; n := n + 1;
  insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, dr, 'Hello, how can I help?');
  insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, dr, 'Second message');

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.notifications where link_path = '/patient/messages?c=' || conv and not is_read;
  assert c = 1, 'one unread alert per conversation, not one per message'; n := n + 1;
  ok := false; begin update public.chat_messages set message_content = 'edited' where conversation_id = conv;
    exception when insufficient_privilege then ok := true; end;
  assert ok, 'messages cannot be edited'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', px, 'role', 'authenticated')::text, true);
  select count(*) into c from public.chat_messages where conversation_id = conv;
  assert c = 0, 'other patients cannot read the thread'; n := n + 1;
  select count(*) into c from public.conversations where id = conv;
  assert c = 0, 'other patients cannot see the conversation'; n := n + 1;
  ok := false; begin insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, px, 'intrude');
    exception when insufficient_privilege then ok := true; end;
  assert ok, 'other patients cannot post'; n := n + 1;

  -- admins have no automatic access to chats
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  select count(*) into c from public.chat_messages where conversation_id = conv;
  assert c = 0, 'admins cannot read chats'; n := n + 1;
  select count(*) into c from public.admin_outbox_stats();
  assert c >= 1, 'admin sees queue counts'; n := n + 1;

  -- the delivery API is closed to users
  ok := false; begin perform * from public.outbox_claim(array['email']::public.notification_channel[], 5); exception when insufficient_privilege then ok := true; end;
  assert ok, 'users cannot claim outbox rows'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform * from public.admin_outbox_stats(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patients cannot see queue stats'; n := n + 1;

  -- worker: claim, fail with backoff, then succeed
  execute 'reset role';
  execute 'set local role service_role';
  ok := false;
  for r in select * from public.outbox_claim(array['email']::public.notification_channel[], 100) loop
    if r.template_key = 'chat_message' and r.recipient_email = 'ms.doc@test.medicore' then
      assert r.attempts = 1, 'first attempt counted'; chat_row := r.id;
    elsif r.template_key = 'appointment_requested' and r.recipient_email = 'ms.pat@test.medicore' then
      assert r.appointment_starts_at is not null and r.doctor_name = 'Dr Msg', 'claim includes appointment time and doctor name';
      ok := true;
    end if;
  end loop;
  assert chat_row is not null, 'worker claims the pending chat email'; n := n + 1;
  assert ok, 'claim includes appointment time and doctor name'; n := n + 1;
  r := null;
  select x.id into r from public.outbox_claim(array['email']::public.notification_channel[], 100) x where x.id = chat_row;
  assert r is null, 'a claimed row is not handed out twice'; n := n + 1;
  select chat_row as id into r;
  perform public.outbox_complete(r.id, false, 'smtp timeout');
  assert (select delivery_status from public.notification_outbox where id = r.id) = 'failed'
     and (select next_attempt_at from public.notification_outbox where id = r.id) > now(), 'failure backs off'; n := n + 1;
  update public.notification_outbox set next_attempt_at = now() where id = r.id;
  select * into r from public.outbox_claim(array['email']::public.notification_channel[], 100) x where x.id = chat_row;
  assert r.attempts = 2, 'failed row is retried'; n := n + 1;
  perform public.outbox_complete(r.id, true);
  assert (select delivery_status from public.notification_outbox where id = r.id) = 'sent', 'success recorded'; n := n + 1;
  execute 'reset role';
  raise exception 'MESSAGING_TESTS_PASSED: % checks', n;
end;
$$;
