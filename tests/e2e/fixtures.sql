-- ===== SETUP: two confirmed test accounts (synthetic, @medicore.test) =====
do $$
declare
  p uuid := 'e2e00000-0000-4000-8000-000000000001';
  d uuid := 'e2e00000-0000-4000-8000-000000000002';
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, reauthentication_token, phone_change, phone_change_token)
  values
    ('00000000-0000-0000-0000-000000000000', p, 'authenticated', 'authenticated', 'e2e.patient@medicore.test',
     extensions.crypt('E2E-test-password-1', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Esha Test","phone":"03001112233","date_of_birth":"1995-05-05"}', now(), now(), '', '', '', '', '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', d, 'authenticated', 'authenticated', 'e2e.doctor@medicore.test',
     extensions.crypt('E2E-test-password-2', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}',
     '{"signup_type":"doctor_applicant","full_name":"Dr Danish Test","professional_title":"Consultant Cardiologist","specialization_slug":"cardiology","qualifications":["MBBS","FCPS (Cardiology)"],"experience_years":"9","license_number":"PMDC-E2E"}',
     now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at) values
    (gen_random_uuid(), p, p::text, 'email', jsonb_build_object('sub', p::text, 'email', 'e2e.patient@medicore.test', 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), d, d::text, 'email', jsonb_build_object('sub', d::text, 'email', 'e2e.doctor@medicore.test', 'email_verified', true), now(), now(), now());
end;
$$;

-- ===== CLEANUP =====
-- Appointments and invoices are protected while the patient exists, so remove them first:
-- delete from public.invoices where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- delete from public.appointments where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- begin;
-- set local storage.allow_delete_query = 'true';
-- delete from storage.objects where bucket_id = 'doctor-credentials' and name like 'e2e00000-0000-4000-8000-000000000002/%';
-- commit;
-- delete from public.contact_messages where email like '%@medicore.test';
-- delete from auth.users where email like '%@medicore.test';
