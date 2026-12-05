-- MediCore security test suite (RLS, roles, constraints).
-- Run against a Supabase database as `postgres` (SQL editor or MCP execute_sql).
-- The script ALWAYS ends by raising an exception, so every change it makes is rolled back.
--   success  → ERROR: RLS_TESTS_PASSED: <n> checks
--   failure  → ERROR: <assertion message>
do $$
declare
  pa uuid := gen_random_uuid();  -- patient A
  pb uuid := gen_random_uuid();  -- patient B
  dr uuid := gen_random_uuid();  -- doctor applicant → approved
  ad uuid := gen_random_uuid();  -- admin
  rc uuid := gen_random_uuid();  -- receptionist
  pa_pid uuid; pb_pid uuid; doc_id uuid; app_id uuid; appt uuid; consult uuid; rx uuid;
  inv uuid; batch uuid; med uuid; conv uuid; clinic uuid; demo_doc uuid;
  n int := 0;
  c int;
  ok boolean;
  ctx jsonb;
begin
  -- ---------------------------------------------------------------- setup (postgres)
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (pa, 'pa@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Patient A","phone":"03001234567","date_of_birth":"1990-01-01","gender":"female"}', now()),
    (pb, 'pb@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Patient B"}', now()),
    (dr, 'dr@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr Test","professional_title":"Consultant Neurologist","specialization_slug":"neurology","qualifications":["MBBS","FCPS"],"experience_years":"12","license_number":"PMDC-1"}', now()),
    (ad, 'ad@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Admin"}', now()),
    (rc, 'rc@test.medicore', 'authenticated', 'authenticated', '{"full_name":"Reception"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin'), (rc, 'receptionist');
  select id into pa_pid from public.patient_profiles where user_id = pa;
  select id into pb_pid from public.patient_profiles where user_id = pb;
  select id into app_id from public.doctor_applications where user_id = dr;
  select id into clinic from public.clinic_locations where slug = 'isb-demo';

  -- 1. sign-up trigger
  assert pa_pid is not null and pb_pid is not null, 'patients get a patient profile'; n := n + 1;
  assert (select phone from public.profiles where id = pa) = '+923001234567', 'phone normalised'; n := n + 1;
  assert exists (select 1 from public.user_roles where user_id = pa and role = 'patient'), 'patient role assigned'; n := n + 1;
  assert app_id is not null, 'doctor applicant gets a pending application'; n := n + 1;
  assert not exists (select 1 from public.user_roles where user_id = dr), 'applicant receives NO role'; n := n + 1;
  assert not exists (select 1 from public.patient_profiles where user_id = dr), 'applicant is not a patient'; n := n + 1;

  -- ---------------------------------------------------------------- patient A
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';

  select count(*) into c from public.profiles; assert c = 1, 'patient sees only own profile'; n := n + 1;
  select count(*) into c from public.patient_profiles; assert c = 1, 'patient sees only own patient profile'; n := n + 1;
  select count(*) into c from public.user_roles; assert c = 1, 'patient sees only own roles'; n := n + 1;
  select count(*) into c from public.doctor_applications; assert c = 0, 'patient cannot see applications'; n := n + 1;
  select count(*) into c from public.audit_logs; assert c = 0, 'patient cannot read audit log'; n := n + 1;

  ok := false; begin insert into public.user_roles (user_id, role) values (pa, 'admin'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patient cannot grant self admin'; n := n + 1;
  ok := false; begin update public.profiles set account_status = 'active' where id = pa; exception when insufficient_privilege then ok := true; end;
  assert ok, 'patient cannot change own account status'; n := n + 1;
  ok := false; begin perform public.approve_doctor_application(app_id); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patient cannot approve doctors'; n := n + 1;
  ok := false; begin perform public.admin_assign_role(pa, 'admin'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patient cannot call admin_assign_role'; n := n + 1;
  update public.patient_profiles set allergies = 'Penicillin' where user_id = pa;
  update public.patient_profiles set allergies = 'hacked' where user_id = pb;
  ctx := public.get_my_context();
  assert ctx -> 'roles' = '["patient"]'::jsonb, 'context reports patient role'; n := n + 1;

  -- ---------------------------------------------------------------- doctor applicant (pending)
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  assert private.current_doctor_id() is null, 'pending applicant has no doctor identity'; n := n + 1;
  select count(*) into c from public.doctor_applications; assert c = 1, 'applicant sees own application'; n := n + 1;
  ok := false; begin update public.doctor_applications set application_status = 'approved' where user_id = dr; exception when insufficient_privilege then ok := true; end;
  assert ok, 'applicant cannot approve own application'; n := n + 1;

  -- ---------------------------------------------------------------- admin approves
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  doc_id := public.approve_doctor_application(app_id);
  assert doc_id is not null, 'admin approves application'; n := n + 1;
  select count(*) into c from public.audit_logs where entity_id = app_id; assert c = 1, 'approval is audited'; n := n + 1;
  select count(*) into c from public.patient_profiles where user_id <> ad; assert c = 0, 'admin cannot read other patients'' clinical profiles'; n := n + 1;
  ok := false; begin perform public.admin_set_account_status(ad, 'suspended'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'admin cannot suspend self'; n := n + 1;
  ok := false; begin perform public.admin_assign_role(pb, 'doctor'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'doctor role only via application approval'; n := n + 1;
  ok := false; begin update public.audit_logs set action = 'x'; exception when insufficient_privilege then ok := true; end;
  assert ok, 'audit log is not editable'; n := n + 1;

  -- ---------------------------------------------------------------- data setup as postgres
  execute 'reset role';
  assert (select allergies from public.patient_profiles where user_id = pa) = 'Penicillin', 'patient updated own allergies'; n := n + 1;
  assert (select allergies from public.patient_profiles where user_id = pb) is null, 'patient could not update another patient'; n := n + 1;
  assert exists (select 1 from public.user_roles where user_id = dr and role = 'doctor'), 'approval granted doctor role'; n := n + 1;

  insert into public.appointments (patient_id, doctor_id, clinic_location_id, appointment_type, starts_at, ends_at, status)
  values (pa_pid, doc_id, clinic, 'in_person', '2027-01-04 05:00+00', '2027-01-04 05:20+00', 'confirmed')
  returning id into appt;

  ok := false;
  begin
    insert into public.appointments (patient_id, doctor_id, clinic_location_id, appointment_type, starts_at, ends_at)
    values (pb_pid, doc_id, clinic, 'in_person', '2027-01-04 05:10+00', '2027-01-04 05:30+00');
  exception when exclusion_violation then ok := true; end;
  assert ok, 'double booking rejected by database'; n := n + 1;

  ok := false;
  begin update public.appointments set status = 'pending' where id = appt; exception when check_violation then ok := true; end;
  assert ok, 'invalid status transition rejected'; n := n + 1;

  ok := false;
  begin
    insert into public.doctor_profiles (user_id, seed_key, is_demo, full_name, professional_title, verification_status)
    values (pb, 'demo-x', true, 'Fake', 'Dr', 'demo');
  exception when check_violation then ok := true; end;
  assert ok, 'synthetic doctor cannot be linked to a login'; n := n + 1;

  -- ---------------------------------------------------------------- approved doctor
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  assert private.current_doctor_id() = doc_id, 'approved doctor resolves'; n := n + 1;
  select count(*) into c from public.patient_profiles; assert c = 1, 'doctor sees only own patients'; n := n + 1;
  select count(*) into c from public.profiles where id = pb; assert c = 0, 'doctor cannot see unrelated patient'; n := n + 1;

  insert into public.consultations (appointment_id, patient_id, doctor_id, diagnosis) values (appt, pa_pid, doc_id, 'Tension-type headache')
  returning id into consult;
  ok := false;
  begin insert into public.medical_records (patient_id, doctor_id, record_type, title, authored_by) values (pb_pid, doc_id, 'document', 'x', dr);
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'doctor cannot write records for unrelated patient'; n := n + 1;

  insert into public.prescriptions (patient_id, doctor_id, consultation_id, diagnosis) values (pa_pid, doc_id, consult, 'Tension-type headache')
  returning id into rx;
  insert into public.prescription_items (prescription_id, medicine_name, dosage, frequency, route, duration)
  values (rx, 'Paracetamol', '500 mg', 'Twice daily', 'Oral', '5 days');

  -- patient cannot see the draft
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.prescriptions; assert c = 0, 'patient cannot see draft prescription'; n := n + 1;
  select count(*) into c from public.consultations; assert c = 1, 'patient sees own consultation'; n := n + 1;
  select count(*) into c from public.appointments; assert c = 1, 'patient sees own appointment'; n := n + 1;

  -- doctor finalises
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  update public.prescriptions set status = 'finalized' where id = rx;
  ok := false; begin update public.prescriptions set diagnosis = 'changed' where id = rx; exception when check_violation then ok := true; end;
  assert ok, 'finalised prescription cannot be edited'; n := n + 1;
  ok := false; begin update public.prescription_items set dosage = '1 g' where prescription_id = rx; exception when check_violation then ok := true; end;
  assert ok, 'finalised prescription items locked'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.prescriptions; assert c = 1, 'patient sees finalised prescription'; n := n + 1;
  select count(*) into c from public.prescription_items; assert c = 1, 'patient sees prescription items'; n := n + 1;

  -- patient B sees nothing of A
  perform set_config('request.jwt.claims', json_build_object('sub', pb, 'role', 'authenticated')::text, true);
  select count(*) into c from public.consultations; assert c = 0, 'other patient cannot see consultation'; n := n + 1;
  select count(*) into c from public.prescriptions; assert c = 0, 'other patient cannot see prescription'; n := n + 1;
  select count(*) into c from public.appointments; assert c = 0, 'other patient cannot see appointment'; n := n + 1;

  -- receptionist: operational, not clinical
  perform set_config('request.jwt.claims', json_build_object('sub', rc, 'role', 'authenticated')::text, true);
  select count(*) into c from public.appointments; assert c = 1, 'receptionist sees schedule'; n := n + 1;
  select count(*) into c from public.consultations; assert c = 0, 'receptionist cannot read clinical notes'; n := n + 1;
  select count(*) into c from public.patient_profiles where user_id <> rc; assert c = 0, 'receptionist cannot read other patients'' medical profiles'; n := n + 1;
  select count(*) into c from public.prescriptions; assert c = 0, 'receptionist cannot read prescriptions'; n := n + 1;

  -- ---------------------------------------------------------------- billing and inventory (admin)
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  insert into public.invoices (patient_id, appointment_id) values (pa_pid, appt) returning id into inv;
  insert into public.invoice_items (invoice_id, description, quantity, unit_price) values (inv, 'Consultation', 2, 1000), (inv, 'Lab test', 1, 500);
  assert (select total from public.invoices where id = inv) = 2500, 'invoice total derived from items'; n := n + 1;
  insert into public.payments (invoice_id, amount, method, payment_status, recorded_by) values (inv, 1000, 'cash', 'confirmed', ad);
  assert (select payment_status from public.invoices where id = inv) = 'partially_paid', 'partial payment status'; n := n + 1;
  insert into public.payments (invoice_id, amount, method, payment_status, recorded_by) values (inv, 1500, 'cash', 'confirmed', ad);
  assert (select payment_status from public.invoices where id = inv) = 'paid', 'fully paid status'; n := n + 1;

  insert into public.medicines (name, generic_name) values ('Panadol 500', 'Paracetamol') returning id into med;
  insert into public.inventory_batches (medicine_id, batch_number, expiry_date, purchase_price, selling_price)
  values (med, 'B1', '2028-01-01', 2, 3) returning id into batch;
  insert into public.inventory_transactions (batch_id, transaction_type, quantity_change) values (batch, 'purchase', 10);
  ok := false; begin insert into public.inventory_transactions (batch_id, transaction_type, quantity_change) values (batch, 'dispense', -15);
  exception when check_violation then ok := true; end;
  assert ok, 'negative stock prevented'; n := n + 1;
  insert into public.inventory_transactions (batch_id, transaction_type, quantity_change) values (batch, 'dispense', -4);
  assert (select quantity from public.inventory_stock where batch_id = batch) = 6, 'stock derived from ledger'; n := n + 1;
  assert (select performed_by from public.inventory_transactions where batch_id = batch and quantity_change = -4) = ad, 'ledger records actor'; n := n + 1;
  ok := false; begin update public.inventory_transactions set quantity_change = 100 where batch_id = batch; exception when others then ok := true; end;
  assert ok, 'ledger rows are immutable'; n := n + 1;

  -- patient cannot see inventory or other invoices
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.inventory_batches; assert c = 0, 'patient cannot see stock costs'; n := n + 1;
  select count(*) into c from public.invoices; assert c = 1, 'patient sees own invoice'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', pb, 'role', 'authenticated')::text, true);
  select count(*) into c from public.invoices; assert c = 0, 'other patient cannot see invoice'; n := n + 1;

  -- ---------------------------------------------------------------- chat
  execute 'reset role';
  insert into public.conversations (patient_id, doctor_id, appointment_id) values (pa_pid, doc_id, appt) returning id into conv;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, pa, 'Hello doctor');
  ok := false; begin insert into public.chat_messages (conversation_id, sender_id, message_content) values (conv, dr, 'spoof');
  exception when insufficient_privilege then ok := true; end;
  assert ok, 'cannot send as someone else'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  select count(*) into c from public.chat_messages; assert c = 1, 'doctor reads conversation'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', pb, 'role', 'authenticated')::text, true);
  select count(*) into c from public.chat_messages; assert c = 0, 'non-participant cannot read chat'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  select count(*) into c from public.chat_messages; assert c = 0, 'admin has no automatic chat access'; n := n + 1;

  -- ---------------------------------------------------------------- anonymous visitor
  execute 'reset role';
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into c from public.specializations; assert c = 20, 'anon reads 20 specialties'; n := n + 1;
  select count(*) into c from public.doctor_directory_profiles; assert c = 0, 'anon sees no unpublished doctors'; n := n + 1;
  ok := false; begin select count(*) into c from public.profiles; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot query profiles'; n := n + 1;
  ok := false; begin select count(*) into c from public.doctor_profiles; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot query private doctor records'; n := n + 1;
  ok := false; begin perform public.get_my_context(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot call RPCs'; n := n + 1;
  insert into public.contact_messages (name, email, topic, message) values ('Visitor', 'v@example.com', 'other', 'A valid message here');
  n := n + 1;

  execute 'reset role';
  raise exception 'RLS_TESTS_PASSED: % checks', n;
end;
$$;

-- Part 2: anonymous visitors and the public directory (run separately; also always rolls back).
--   success → ERROR: ANON_TESTS_PASSED: <n> checks
do $$
declare
  c int; ok boolean; n int := 0; d uuid;
begin
  insert into public.doctor_profiles (seed_key, is_demo, full_name, professional_title, verification_status)
  values ('t-pub', true, 'Test Pub', 'Dr', 'demo') returning id into d;
  insert into public.doctor_directory_profiles (doctor_id, slug, display_name, professional_title, is_demo, demo_rating, demo_review_count, publication_status)
  values (d, 't-pub', 'Test Pub', 'Dr', true, 4.5, 10, 'published');
  insert into public.doctor_availability (doctor_id, day_of_week, start_time, end_time, consultation_type) values (d, 1, '09:00', '12:00', 'online');
  insert into public.doctor_profiles (seed_key, is_demo, full_name, professional_title, verification_status)
  values ('t-draft', true, 'Test Draft', 'Dr', 'demo') returning id into d;
  insert into public.doctor_directory_profiles (doctor_id, slug, display_name, professional_title, is_demo, publication_status)
  values (d, 't-draft', 'Test Draft', 'Dr', true, 'draft');
  insert into public.doctor_availability (doctor_id, day_of_week, start_time, end_time, consultation_type) values (d, 1, '09:00', '12:00', 'online');

  ok := false;
  begin
    insert into public.doctor_directory_profiles (doctor_id, slug, display_name, professional_title, is_demo, is_verified)
    values (d, 't-bad', 'x', 'Dr', true, true);
  exception when check_violation or unique_violation then ok := true; end;
  assert ok, 'demo doctor can never be labelled verified'; n := n + 1;

  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into c from public.specializations; assert c = 20, 'anon reads 20 specialties'; n := n + 1;
  select count(*) into c from public.doctor_directory_profiles; assert c = 1, 'anon sees only the published doctor'; n := n + 1;
  select count(*) into c from public.doctor_availability; assert c = 1, 'anon sees only published doctor availability'; n := n + 1;
  ok := false; begin select count(*) into c from public.profiles; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot query profiles'; n := n + 1;
  ok := false; begin select count(*) into c from public.doctor_profiles; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot query private doctor records'; n := n + 1;
  ok := false; begin perform public.get_my_context(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot call RPCs'; n := n + 1;
  ok := false; begin perform private.grant_admin_by_email('x@y.z'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot bootstrap admin'; n := n + 1;
  insert into public.contact_messages (name, email, topic, message) values ('Visitor', 'v@example.com', 'other', 'A valid message here');
  n := n + 1;
  ok := false; begin select count(*) into c from public.contact_messages; exception when insufficient_privilege then ok := true; end;
  assert ok, 'anon cannot read contact messages'; n := n + 1;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
  ok := false; begin perform private.grant_admin_by_email('x@y.z'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'signed-in users cannot bootstrap admin'; n := n + 1;

  execute 'reset role';
  raise exception 'ANON_TESTS_PASSED: % checks', n;
end;
$$;
