-- ===== SETUP: three confirmed test accounts (synthetic, @medicore.test) =====
-- patient, doctor applicant, and (for the doctor workflow test) an administrator.
do $$
declare
  p uuid := 'e2e00000-0000-4000-8000-000000000001';
  d uuid := 'e2e00000-0000-4000-8000-000000000002';
  a uuid := 'e2e00000-0000-4000-8000-000000000003';
  r uuid := 'e2e00000-0000-4000-8000-000000000004';
  f uuid := 'e2e00000-0000-4000-8000-000000000005';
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
     now(), now(), '', '', '', '', '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', a, 'authenticated', 'authenticated', 'e2e.admin@medicore.test',
     extensions.crypt('E2E-test-password-3', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Asma Admin"}', now(), now(), '', '', '', '', '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', r, 'authenticated', 'authenticated', 'e2e.reception@medicore.test',
     extensions.crypt('E2E-test-password-4', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Rida Reception"}', now(), now(), '', '', '', '', '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', f, 'authenticated', 'authenticated', 'e2e.pharmacy@medicore.test',
     extensions.crypt('E2E-test-password-5', extensions.gen_salt('bf')), now(),
     '{"provider":"email","providers":["email"]}', '{"full_name":"Faisal Pharmacy"}', now(), now(), '', '', '', '', '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at) values
    (gen_random_uuid(), p, p::text, 'email', jsonb_build_object('sub', p::text, 'email', 'e2e.patient@medicore.test', 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), d, d::text, 'email', jsonb_build_object('sub', d::text, 'email', 'e2e.doctor@medicore.test', 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), a, a::text, 'email', jsonb_build_object('sub', a::text, 'email', 'e2e.admin@medicore.test', 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), r, r::text, 'email', jsonb_build_object('sub', r::text, 'email', 'e2e.reception@medicore.test', 'email_verified', true), now(), now(), now()),
    (gen_random_uuid(), f, f::text, 'email', jsonb_build_object('sub', f::text, 'email', 'e2e.pharmacy@medicore.test', 'email_verified', true), now(), now(), now());
  insert into public.user_roles (user_id, role) values (a, 'admin');
end;
$$;

-- ===== BETWEEN STAGES of doctor-workflow.cjs: let the booked visit "start" =====
-- update public.appointments set starts_at = now() - interval '10 minutes', ends_at = now() + interval '20 minutes'
-- where patient_id = (select id from public.patient_profiles where user_id = 'e2e00000-0000-4000-8000-000000000001')
--   and status = 'confirmed';

-- ===== CLEANUP =====
-- Guest (anonymous) test bookings from live-portals.cjs are named 'Live Guest …': include
--   select p.id from public.profiles p join auth.users u on u.id = p.id where u.is_anonymous and p.full_name like 'Live Guest%'
-- alongside the @medicore.test accounts in every step below.
-- Chat files first (storage), then conversations:
-- begin;
-- set local storage.allow_delete_query = 'true';
-- delete from storage.objects where bucket_id = 'chat-attachments' and (storage.foldername(name))[1] in (
--   select c.id::text from public.conversations c join public.patient_profiles pp on pp.id = c.patient_id join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- commit;
-- delete from public.conversations where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- Clinical rows, appointments and invoices are protected while the people exist, so remove them first:
-- Finalised prescriptions are locked; test cleanup lifts the lock for one transaction only:
-- begin;
-- alter table public.prescription_items disable trigger prescription_items_guard;
-- delete from public.prescriptions where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- alter table public.prescription_items enable trigger prescription_items_guard;
-- commit;
-- delete from public.consultations where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- delete from public.invoices where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- delete from public.appointments where patient_id in (select pp.id from public.patient_profiles pp join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- begin;
-- set local storage.allow_delete_query = 'true';
-- delete from storage.objects where bucket_id = 'doctor-credentials' and name like 'e2e00000-0000-4000-8000-000000000002/%';
-- commit;
-- Inventory test data (the ledger is append-only, so lift the guard for one transaction):
-- begin;
-- alter table public.inventory_transactions disable trigger inventory_transactions_append_only;
-- delete from public.inventory_transactions where batch_id in (select b.id from public.inventory_batches b join public.medicines m on m.id = b.medicine_id where m.name like 'E2E %');
-- alter table public.inventory_transactions enable trigger inventory_transactions_append_only;
-- commit;
-- delete from public.inventory_batches where medicine_id in (select id from public.medicines where name like 'E2E %');
-- delete from public.medicines where name like 'E2E %';
-- delete from public.suppliers where name like 'E2E %';
-- delete from public.payments where invoice_id in (select i.id from public.invoices i join public.patient_profiles pp on pp.id = i.patient_id join auth.users u on u.id = pp.user_id where u.email like '%@medicore.test');
-- delete from public.contact_messages where email like '%@medicore.test';
-- delete from public.doctor_profiles where user_id in (select id from auth.users where email like '%@medicore.test');
-- delete from auth.users where email like '%@medicore.test';
