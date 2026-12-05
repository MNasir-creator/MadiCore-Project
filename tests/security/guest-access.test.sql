-- Guest (anonymous) patients and the "trained in" directory filter. Run as postgres; always rolls back.
--   success → ERROR: GUEST_TESTS_PASSED: <n> checks
do $$
declare g uuid := gen_random_uuid(); n int := 0; c int; j jsonb;
begin
  insert into auth.users (id, aud, role, is_anonymous, raw_user_meta_data)
  values (g, 'authenticated', 'authenticated', true, '{"signup_type":"doctor_applicant","full_name":"Guest Ali","phone":"0300 1234567","license_number":"X"}');
  assert (select count(*) from public.doctor_applications where user_id = g) = 0, 'guests never become applicants'; n := n + 1;
  assert exists (select 1 from public.user_roles where user_id = g and role = 'patient'), 'guest is a patient'; n := n + 1;
  assert (select phone from public.profiles where id = g) = '+923001234567', 'phone normalised'; n := n + 1;
  assert not (select email_enabled from public.notification_preferences where user_id = g), 'no email alerts without an email'; n := n + 1;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', g, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  j := public.get_my_context();
  assert (j ->> 'is_guest')::boolean and j ->> 'patient_id' is not null, 'context says guest patient'; n := n + 1;
  execute 'reset role';
  update auth.users set email = 'guest.upgraded@test.medicore', is_anonymous = false where id = g;
  assert (select email_display from public.profiles where id = g) = 'guest.upgraded@test.medicore', 'email synced on upgrade'; n := n + 1;
  assert (select email_enabled from public.notification_preferences where user_id = g), 'email alerts on after upgrade'; n := n + 1;
  execute 'set local role anon';
  select count(*) into c from public.search_doctors(p_training_countries => array['United Kingdom'], p_limit => 300);
  assert c = 15, 'trained-in filter (UK = 15) got ' || c; n := n + 1;
  select count(*) into c from public.search_doctors(p_training_countries => array['United States','Canada'], p_limit => 300);
  assert c = 32, 'multiple countries'; n := n + 1;
  select count(*) into c from public.search_doctors(p_limit => 300);
  assert c >= 100, 'no filter returns everyone'; n := n + 1;
  execute 'reset role';
  raise exception 'GUEST_TESTS_PASSED: % checks', n;
end $$;
