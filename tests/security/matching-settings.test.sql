-- Matching weights: only admins change them, the database validates them, and changes are audited.
-- Run as postgres; always rolls back.  success → ERROR: MATCHING_TESTS_PASSED: <n> checks
do $$
declare
  ad uuid := gen_random_uuid();
  pa uuid := gen_random_uuid();
  n int := 0; c int; ok boolean;
  good jsonb := '{"specialization":0.5,"qualifications":0.1,"experience":0.1,"availability":0.1,"feedback":0.1,"location":0.1}';
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (ad, 'mw.admin@test.medicore', 'authenticated', 'authenticated', '{"full_name":"MW Admin"}', now()),
    (pa, 'mw.patient@test.medicore', 'authenticated', 'authenticated', '{"full_name":"MW Patient"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  execute 'set local role authenticated';

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.admin_set_matching_weights(good); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patient cannot change weights'; n := n + 1;
  update public.app_settings set value = good where key = 'matching.weights';
  get diagnostics c = row_count;
  assert c = 0, 'patient cannot write the table directly'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.admin_set_matching_weights('{"specialization":0.5}'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'every factor is required'; n := n + 1;
  ok := false; begin perform public.admin_set_matching_weights(good || '{"location":0.3}'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'must add up to 100%'; n := n + 1;
  ok := false; begin perform public.admin_set_matching_weights(good || '{"bribes":0}'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'unknown factors rejected'; n := n + 1;
  ok := false; begin perform public.admin_set_matching_weights(good || '{"location":"0.1"}'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'strings rejected'; n := n + 1;
  ok := false; begin perform public.admin_set_matching_weights('{"specialization":1.5,"qualifications":-0.5,"experience":0,"availability":0,"feedback":0,"location":0}'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'out-of-range values rejected'; n := n + 1;

  perform public.admin_set_matching_weights(good);
  assert (select (value ->> 'specialization')::numeric from public.app_settings where key = 'matching.weights') = 0.5, 'admin saves weights'; n := n + 1;
  assert (select updated_by from public.app_settings where key = 'matching.weights') = ad, 'records who changed it'; n := n + 1;
  assert exists (select 1 from public.audit_logs where action = 'settings.matching_weights' and actor_user_id = ad
                 and metadata ? 'previous' and metadata ? 'new'), 'change is audit-logged with the previous value'; n := n + 1;

  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  assert (select count(*) from public.app_settings where key = 'matching.weights') = 1, 'visitors can read the weights'; n := n + 1;
  ok := false; begin perform public.admin_set_matching_weights(good); exception when insufficient_privilege then ok := true; end;
  assert ok, 'visitors cannot call the function'; n := n + 1;

  execute 'reset role';
  raise exception 'MATCHING_TESTS_PASSED: % checks', n;
end;
$$;
