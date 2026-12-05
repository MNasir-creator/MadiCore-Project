-- MediCore booking test suite. Run as postgres; always rolls back.
--   success → ERROR: BOOKING_TESTS_PASSED: <n> checks
do $$
declare
  pa uuid := gen_random_uuid();
  pb uuid := gen_random_uuid();
  doc uuid := (select id from public.doctor_profiles where seed_key = 'demo-doctor-005');
  fee numeric := (select consultation_fee from public.doctor_profiles where seed_key = 'demo-doctor-005');
  s1 timestamptz; s2 timestamptz; s3 timestamptz; t public.consultation_type;
  ap uuid; ap2 uuid;
  n int := 0; c int; ok boolean; msg text;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (pa, 'book.a@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Booker A"}', now()),
    (pb, 'book.b@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Booker B"}', now());

  -- anonymous visitor can see free slots but cannot book
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into c from public.get_available_slots(doc, 14);
  assert c > 0, 'anon sees free slots'; n := n + 1;
  assert not exists (select 1 from public.get_available_slots(doc, 14) where starts_at < now() + interval '1 hour'),
    'no slots in the past or within an hour'; n := n + 1;
  ok := false; begin perform public.book_appointment(doc, now() + interval '3 days', 'in_person'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot book'; n := n + 1;

  -- choose slots at least 2 days ahead (outside the 24h cancellation window)
  select starts_at, consultation_type into s1, t from public.get_available_slots(doc, 21) where starts_at > now() + interval '2 days' order by starts_at limit 1;
  select starts_at into s2 from public.get_available_slots(doc, 21, t) where starts_at > s1 order by starts_at limit 1;
  select starts_at into s3 from public.get_available_slots(doc, 21, t) where starts_at > s2 order by starts_at limit 1;
  execute 'reset role';

  -- patient A books
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ap := public.book_appointment(doc, s1, t, 'Follow-up');
  assert ap is not null, 'patient books a free slot'; n := n + 1;
  assert (select status from public.appointments where id = ap) = 'confirmed', 'demo booking auto-confirmed'; n := n + 1;
  assert (select is_demo from public.appointments where id = ap), 'demo booking flagged demo'; n := n + 1;
  assert (select total from public.invoices where appointment_id = ap) = fee, 'invoice total equals consultation fee'; n := n + 1;
  assert (select is_demo from public.invoices where appointment_id = ap), 'invoice flagged demo'; n := n + 1;
  assert exists (select 1 from public.notifications where user_id = pa and title = 'Appointment confirmed'), 'in-app notification created'; n := n + 1;
  assert not exists (select 1 from public.get_available_slots(doc, 21) where starts_at = s1), 'booked slot is no longer offered'; n := n + 1;

  ok := false; begin perform public.book_appointment(doc, s1 + interval '7 minutes', t); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'misaligned time rejected'; n := n + 1;
  ok := false; begin perform public.book_appointment(doc, date_trunc('day', s1) + interval '23 hours', t); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'time outside schedule rejected'; n := n + 1;
  ok := false; begin perform public.book_appointment(doc, now() + interval '200 days', t); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'too far ahead rejected'; n := n + 1;

  -- patient B tries the same slot and to touch A's appointment
  perform set_config('request.jwt.claims', json_build_object('sub', pb, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.book_appointment(doc, s1, t); exception when exclusion_violation then ok := true; end;
  assert ok, 'double booking rejected by the database'; n := n + 1;
  ok := false; begin perform public.cancel_appointment(ap, 'mine now'); exception when no_data_found then ok := true; end;
  assert ok, 'other patient cannot cancel'; n := n + 1;
  ok := false; begin perform public.reschedule_appointment(ap, s2); exception when no_data_found then ok := true; end;
  assert ok, 'other patient cannot reschedule'; n := n + 1;
  select count(*) into c from public.invoices where appointment_id = ap;
  assert c = 0, 'other patient cannot see the invoice'; n := n + 1;

  -- patient A reschedules then cancels
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  perform public.reschedule_appointment(ap, s2);
  assert (select starts_at from public.appointments where id = ap) = s2, 'reschedule moves the appointment'; n := n + 1;
  assert (select due_date from public.invoices where appointment_id = ap) = (s2 at time zone 'Asia/Karachi')::date, 'invoice due date follows'; n := n + 1;
  assert exists (select 1 from public.get_available_slots(doc, 21) where starts_at = s1), 'old slot is free again'; n := n + 1;

  ap2 := public.book_appointment(doc, s3, t);
  ok := false; begin perform public.reschedule_appointment(ap, s3); exception when exclusion_violation or invalid_parameter_value then ok := true; end;
  assert ok, 'cannot reschedule onto a taken slot'; n := n + 1;

  perform public.cancel_appointment(ap, 'Feeling better');
  assert (select status from public.appointments where id = ap) = 'cancelled', 'patient cancels'; n := n + 1;
  assert (select payment_status from public.invoices where appointment_id = ap) = 'void', 'unpaid invoice voided'; n := n + 1;
  ok := false; begin perform public.cancel_appointment(ap, 'again'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'cannot cancel twice'; n := n + 1;

  perform public.mark_all_notifications_read();
  assert not exists (select 1 from public.notifications where user_id = pa and not is_read), 'mark all read'; n := n + 1;

  execute 'reset role';
  assert (select count(*) from public.notification_outbox where user_id = pa) >= 3, 'email notifications queued in outbox'; n := n + 1;
  assert not exists (select 1 from public.notification_outbox where user_id = pa and payload::text ~* 'follow-up|diagnos'),
    'outbox payload holds no clinical text'; n := n + 1;

  -- cancellation window: an appointment inside 24h cannot be cancelled by the patient
  update public.appointments set starts_at = now() + interval '3 hours', ends_at = now() + interval '3 hours 20 minutes' where id = ap2;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.cancel_appointment(ap2, 'late'); exception when invalid_parameter_value then ok := true; end;
  assert ok, '24-hour cancellation window enforced'; n := n + 1;

  execute 'reset role';
  raise exception 'BOOKING_TESTS_PASSED: % checks', n;
end;
$$;
