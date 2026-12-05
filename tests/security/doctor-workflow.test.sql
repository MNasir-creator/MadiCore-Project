-- MediCore doctor workflow suite. Run as postgres; always rolls back.
--   success → ERROR: DOCTOR_TESTS_PASSED: <n> checks
do $$
declare
  ad uuid := gen_random_uuid();   -- admin
  dr uuid := gen_random_uuid();   -- applicant → doctor
  d2 uuid := gen_random_uuid();   -- second doctor (unrelated)
  pa uuid := gen_random_uuid();   -- patient
  app_id uuid; app2 uuid; doc uuid; doc2 uuid; pa_pid uuid; clinic uuid;
  slot timestamptz; ap uuid; consult uuid; rx uuid;
  n int := 0; c int; ok boolean;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (ad, 'wf.admin@test.medicore', 'authenticated', 'authenticated', '{"full_name":"WF Admin"}', now()),
    (dr, 'wf.doc@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr Workflow","professional_title":"Consultant Physician","specialization_slug":"general-medicine","qualifications":["MBBS"],"experience_years":"8","license_number":"PMDC-WF"}', now()),
    (d2, 'wf.doc2@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr Other","professional_title":"Consultant","specialization_slug":"neurology","license_number":"PMDC-WF2"}', now()),
    (pa, 'wf.patient@test.medicore', 'authenticated', 'authenticated', '{"full_name":"WF Patient"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  select id into app_id from public.doctor_applications where user_id = dr;
  select id into app2 from public.doctor_applications where user_id = d2;
  select id into pa_pid from public.patient_profiles where user_id = pa;
  select id into clinic from public.clinic_locations where slug = 'isb-demo';
  assert app_id is not null and app2 is not null and pa_pid is not null and clinic is not null, 'setup';

  -- admin approves both
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  select count(*) into c from public.doctor_applications where application_status = 'pending_verification' and user_id in (dr, d2);
  assert c = 2, 'admin sees pending applications'; n := n + 1;
  doc := public.approve_doctor_application(app_id);
  doc2 := public.approve_doctor_application(app2);
  assert doc is not null and doc2 is not null, 'admin approves'; n := n + 1;

  -- new doctor sets availability on all days, edits profile
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  insert into public.doctor_availability (doctor_id, clinic_location_id, day_of_week, start_time, end_time, slot_duration_minutes, consultation_type)
  select doc, clinic, g, '09:00', '12:00', 30, 'in_person' from generate_series(0, 6) g;
  select count(*) into c from public.doctor_availability where doctor_id = doc;
  assert c = 7, 'doctor manages own availability'; n := n + 1;
  ok := false; begin insert into public.doctor_availability (doctor_id, clinic_location_id, day_of_week, start_time, end_time, consultation_type)
    values (doc2, clinic, 1, '09:00', '10:00', 'in_person'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'doctor cannot edit another doctor''s availability'; n := n + 1;
  update public.doctor_profiles set consultation_fee = 3000, biography = 'Family doctor.' where id = doc;
  assert (select consultation_fee from public.doctor_directory_profiles where doctor_id = doc) = 3000, 'profile edits sync to directory'; n := n + 1;
  ok := false; begin update public.doctor_profiles set verification_status = 'verified', experience_years = 40 where id = doc; exception when insufficient_privilege then ok := true; end;
  assert ok, 'doctor cannot change verified credentials'; n := n + 1;

  -- unpublished doctor: patient cannot book; admin publishes
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.book_appointment(doc, now() + interval '3 days', 'in_person'); exception when no_data_found then ok := true; end;
  assert ok, 'unpublished doctor cannot be booked'; n := n + 1;
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  perform public.admin_set_directory_publication(doc, 'published');

  -- patient books → pending (real doctor)
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select starts_at into slot from public.get_available_slots(doc, 14) where starts_at > now() + interval '2 days' order by starts_at limit 1;
  ap := public.book_appointment(doc, slot, 'in_person', 'Check-up');
  assert (select status from public.appointments where id = ap) = 'pending', 'real doctor booking starts pending'; n := n + 1;
  assert not (select is_demo from public.appointments where id = ap), 'real booking is not demo'; n := n + 1;

  -- admin unpublishes: visitor loses sight of the doctor, the patient keeps it
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  perform public.admin_set_directory_publication(doc, 'unpublished');
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.doctor_directory_profiles where doctor_id = doc;
  assert c = 1, 'patient still sees their doctor''s name'; n := n + 1;
  execute 'set local role anon';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  select count(*) into c from public.doctor_directory_profiles where doctor_id = doc;
  assert c = 0, 'visitors cannot see an unpublished doctor'; n := n + 1;
  execute 'set local role authenticated';

  -- doctor confirms; cannot complete a future visit; other doctor sees nothing
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  select count(*) into c from public.appointments where id = ap;
  assert c = 1, 'doctor sees own appointment'; n := n + 1;
  select count(*) into c from public.patient_profiles where id = pa_pid;
  assert c = 1, 'doctor sees patient profile after booking'; n := n + 1;
  perform public.doctor_set_appointment_status(ap, 'confirmed');
  assert (select status from public.appointments where id = ap) = 'confirmed', 'doctor confirms'; n := n + 1;
  ok := false; begin perform public.doctor_set_appointment_status(ap, 'completed'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'future visit cannot be completed'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  select count(*) into c from public.appointments where id = ap;
  assert c = 0, 'unrelated doctor cannot see the appointment'; n := n + 1;
  ok := false; begin perform public.doctor_set_appointment_status(ap, 'confirmed'); exception when no_data_found then ok := true; end;
  assert ok, 'unrelated doctor cannot change status'; n := n + 1;
  select count(*) into c from public.patient_profiles where id = pa_pid;
  assert c = 0, 'unrelated doctor cannot see the patient'; n := n + 1;

  -- consultation and prescription
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  insert into public.consultations (appointment_id, patient_id, doctor_id, diagnosis, clinical_notes, treatment_plan)
  values (ap, pa_pid, doc, 'Seasonal allergic rhinitis', 'Sneezing for two weeks', 'Antihistamine, review in 2 weeks')
  returning id into consult;
  insert into public.prescriptions (patient_id, doctor_id, consultation_id, diagnosis) values (pa_pid, doc, consult, 'Seasonal allergic rhinitis')
  returning id into rx;
  ok := false; begin perform public.finalize_prescription(rx); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'cannot finalise an empty prescription'; n := n + 1;
  insert into public.prescription_items (prescription_id, medicine_name, dosage, frequency, route, duration)
  values (rx, 'Cetirizine', '10 mg', 'Once daily', 'Oral', '14 days');

  perform set_config('request.jwt.claims', json_build_object('sub', d2, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.finalize_prescription(rx); exception when no_data_found then ok := true; end;
  assert ok, 'other doctor cannot finalise'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.prescriptions where id = rx;
  assert c = 0, 'patient cannot see the draft'; n := n + 1;
  select count(*) into c from public.consultations where id = consult;
  assert c = 1, 'patient sees the consultation'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  perform public.finalize_prescription(rx);
  assert (select status from public.prescriptions where id = rx) = 'finalized', 'doctor finalises'; n := n + 1;
  ok := false; begin insert into public.prescription_items (prescription_id, medicine_name, dosage, frequency, route, duration)
    values (rx, 'Extra', '1', '1', 'Oral', '1'); exception when check_violation then ok := true; end;
  assert ok, 'no items can be added after finalising'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.prescriptions where id = rx;
  assert c = 1, 'patient sees the finalised prescription'; n := n + 1;
  assert exists (select 1 from public.notifications where title = 'New prescription available'), 'patient notified'; n := n + 1;
  assert not exists (select 1 from public.notifications where message ilike '%cetirizine%'), 'notification names no medicine'; n := n + 1;

  execute 'reset role';
  raise exception 'DOCTOR_TESTS_PASSED: % checks', n;
end;
$$;
