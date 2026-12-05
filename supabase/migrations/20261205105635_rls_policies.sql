-- MediCore — 06: Row Level Security and privileges (deny by default)
--
-- Pattern: revoke every table privilege from anon/authenticated, then grant back only what
-- a policy is written for. Policies call private.* helpers wrapped in (select ...) so they are
-- evaluated once per statement rather than per row.

-- ---------------------------------------------------------------------------
-- 0. Enable RLS on every table and reset privileges
-- ---------------------------------------------------------------------------
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end;
$$;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

-- Sequences used by column defaults on inserts made as `authenticated`.
grant usage on sequence public.prescription_number_seq, public.invoice_number_seq to authenticated;

-- Shorthand helpers inside policies
--   uid        = (select auth.uid())
--   patient    = (select private.current_patient_id())
--   doctor     = (select private.current_doctor_id())

-- ---------------------------------------------------------------------------
-- A. Identity
-- ---------------------------------------------------------------------------
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_path) on public.profiles to authenticated;

create policy profiles_select on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or (select private.is_staff())
  or exists (
    select 1 from public.patient_profiles pp
    where pp.user_id = profiles.id and private.is_my_patient(pp.id)
  )
);
create policy profiles_update_own on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

grant select on public.user_roles to authenticated;
create policy user_roles_select on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin()));
-- No insert/update/delete grant: roles change only through admin RPCs.

-- ---------------------------------------------------------------------------
-- B. Patients (self + treating doctors; no receptionist/admin access to clinical fields)
-- ---------------------------------------------------------------------------
grant select on public.patient_profiles to authenticated;
grant update (date_of_birth, gender, address, city, emergency_contact_name, emergency_contact_phone, allergies, medical_history)
  on public.patient_profiles to authenticated;

create policy patient_profiles_select on public.patient_profiles for select to authenticated
using (user_id = (select auth.uid()) or private.is_my_patient(id));
create policy patient_profiles_update_own on public.patient_profiles for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- C/D/E. Reference data (public read, admin write)
-- ---------------------------------------------------------------------------
grant select on public.specializations, public.medical_concerns, public.concern_specializations,
  public.clinic_locations, public.app_settings to anon, authenticated;
grant insert, update, delete on public.specializations, public.medical_concerns,
  public.concern_specializations, public.clinic_locations to authenticated;
grant insert, update on public.app_settings to authenticated;

create policy specializations_read on public.specializations for select to anon, authenticated using (true);
create policy specializations_admin on public.specializations for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy concerns_read on public.medical_concerns for select to anon, authenticated using (true);
create policy concerns_admin on public.medical_concerns for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy concern_specs_read on public.concern_specializations for select to anon, authenticated using (true);
create policy concern_specs_admin on public.concern_specializations for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy clinics_read on public.clinic_locations for select to anon, authenticated using (true);
create policy clinics_admin on public.clinic_locations for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy settings_read on public.app_settings for select to anon, authenticated using (true);
create policy settings_admin_insert on public.app_settings for insert to authenticated
  with check ((select private.is_admin()));
create policy settings_admin_update on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- C. Doctors
-- ---------------------------------------------------------------------------
grant select on public.doctor_applications to authenticated;
grant update (credential_document_path) on public.doctor_applications to authenticated;
create policy doctor_applications_select on public.doctor_applications for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_admin()));
create policy doctor_applications_attach_document on public.doctor_applications for update to authenticated
using (user_id = (select auth.uid()) and application_status = 'pending_verification')
with check (user_id = (select auth.uid()) and application_status = 'pending_verification');

-- Private doctor record: the doctor themself and staff only.
grant select on public.doctor_profiles to authenticated;
grant update (biography, languages, consultation_fee, consultation_types, sub_specialization)
  on public.doctor_profiles to authenticated;
create policy doctor_profiles_select on public.doctor_profiles for select to authenticated
using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy doctor_profiles_update_own on public.doctor_profiles for update to authenticated
using (id = (select private.current_doctor_id()))
with check (id = (select private.current_doctor_id()));

-- Public directory projection.
grant select on public.doctor_directory_profiles to anon, authenticated;
create policy directory_public_read on public.doctor_directory_profiles for select to anon, authenticated
using (
  publication_status = 'published'
  or doctor_id = (select private.current_doctor_id())
  or (select private.is_staff())
);

-- Child tables of a doctor: readable when the doctor is published (or by owner/staff).
grant select on public.doctor_specializations, public.doctor_qualifications, public.doctor_availability,
  public.doctor_procedures, public.doctor_outcome_metrics to anon, authenticated;
grant select on public.doctor_time_off to authenticated;
grant insert, update, delete on public.doctor_specializations, public.doctor_qualifications,
  public.doctor_procedures, public.doctor_outcome_metrics to authenticated;
grant insert, update, delete on public.doctor_availability, public.doctor_time_off to authenticated;

create policy doctor_specs_read on public.doctor_specializations for select to anon, authenticated
using (private.doctor_is_public(doctor_id) or doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));
create policy doctor_specs_admin on public.doctor_specializations for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy doctor_quals_read on public.doctor_qualifications for select to anon, authenticated
using (private.doctor_is_public(doctor_id) or doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));
create policy doctor_quals_admin on public.doctor_qualifications for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy availability_read on public.doctor_availability for select to anon, authenticated
using (private.doctor_is_public(doctor_id) or doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));
create policy availability_manage on public.doctor_availability for all to authenticated
using (doctor_id = (select private.current_doctor_id()) or (select private.is_admin()))
with check (doctor_id = (select private.current_doctor_id()) or (select private.is_admin()));

create policy time_off_read on public.doctor_time_off for select to authenticated
using (doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));
create policy time_off_manage on public.doctor_time_off for all to authenticated
using (doctor_id = (select private.current_doctor_id()) or (select private.is_admin()))
with check (doctor_id = (select private.current_doctor_id()) or (select private.is_admin()));

create policy procedures_read on public.doctor_procedures for select to anon, authenticated
using (private.doctor_is_public(doctor_id) or doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));
create policy procedures_admin on public.doctor_procedures for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Outcome metrics: only demo-labelled or verified figures are ever public.
create policy metrics_read on public.doctor_outcome_metrics for select to anon, authenticated
using (
  (verification_status in ('demo', 'verified')
    and exists (select 1 from public.doctor_procedures p where p.id = procedure_id and private.doctor_is_public(p.doctor_id)))
  or (select private.is_admin())
);
create policy metrics_admin on public.doctor_outcome_metrics for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- F. Appointments (writes go through RPCs added with the booking module)
-- ---------------------------------------------------------------------------
grant select on public.appointments to authenticated;
grant update (status, cancellation_reason, meeting_url) on public.appointments to authenticated;
create policy appointments_select on public.appointments for select to authenticated
using (
  patient_id = (select private.current_patient_id())
  or doctor_id = (select private.current_doctor_id())
  or (select private.is_staff())
);
create policy appointments_update_staff_or_doctor on public.appointments for update to authenticated
using (doctor_id = (select private.current_doctor_id()) or (select private.is_staff()))
with check (doctor_id = (select private.current_doctor_id()) or (select private.is_staff()));

-- ---------------------------------------------------------------------------
-- G. Clinical (patients read own; treating doctors read/write; no staff access)
-- ---------------------------------------------------------------------------
grant select, insert on public.consultations to authenticated;
grant update (diagnosis, clinical_notes, treatment_plan, follow_up_date) on public.consultations to authenticated;
create policy consultations_select on public.consultations for select to authenticated
using (patient_id = (select private.current_patient_id()) or private.is_my_patient(patient_id));
create policy consultations_insert on public.consultations for insert to authenticated
with check (
  doctor_id = (select private.current_doctor_id())
  and exists (
    select 1 from public.appointments a
    where a.id = appointment_id and a.doctor_id = consultations.doctor_id and a.patient_id = consultations.patient_id
      and a.status in ('confirmed', 'checked_in', 'completed')
  )
);
create policy consultations_update on public.consultations for update to authenticated
using (doctor_id = (select private.current_doctor_id()))
with check (doctor_id = (select private.current_doctor_id()));

grant select, insert on public.medical_records to authenticated;
create policy medical_records_select on public.medical_records for select to authenticated
using (patient_id = (select private.current_patient_id()) or private.is_my_patient(patient_id));
create policy medical_records_insert on public.medical_records for insert to authenticated
with check (
  doctor_id = (select private.current_doctor_id())
  and authored_by = (select auth.uid())
  and private.is_my_patient(patient_id)
);

-- ---------------------------------------------------------------------------
-- H. Prescriptions
-- ---------------------------------------------------------------------------
grant select, insert, delete on public.prescriptions to authenticated;
grant update (status, diagnosis, instructions, document_path) on public.prescriptions to authenticated;
create policy prescriptions_select on public.prescriptions for select to authenticated
using (
  (patient_id = (select private.current_patient_id()) and status <> 'draft')
  or doctor_id = (select private.current_doctor_id())
  or (private.is_my_patient(patient_id) and status <> 'draft')
  or ((select private.has_role('pharmacist'::public.app_role)) and status = 'finalized')
);
create policy prescriptions_insert on public.prescriptions for insert to authenticated
with check (
  doctor_id = (select private.current_doctor_id())
  and status = 'draft'
  and private.is_my_patient(patient_id)
);
create policy prescriptions_update on public.prescriptions for update to authenticated
using (doctor_id = (select private.current_doctor_id()))
with check (doctor_id = (select private.current_doctor_id()));
create policy prescriptions_delete_draft on public.prescriptions for delete to authenticated
using (doctor_id = (select private.current_doctor_id()) and status = 'draft');

grant select, insert, update, delete on public.prescription_items to authenticated;
create policy prescription_items_select on public.prescription_items for select to authenticated
using (exists (select 1 from public.prescriptions p where p.id = prescription_id));
create policy prescription_items_write on public.prescription_items for all to authenticated
using (exists (select 1 from public.prescriptions p where p.id = prescription_id and p.doctor_id = (select private.current_doctor_id())))
with check (exists (select 1 from public.prescriptions p where p.id = prescription_id and p.doctor_id = (select private.current_doctor_id())));

-- ---------------------------------------------------------------------------
-- L. Reviews
-- ---------------------------------------------------------------------------
grant select on public.doctor_reviews to anon, authenticated;
grant insert on public.doctor_reviews to authenticated;
create policy reviews_read on public.doctor_reviews for select to anon, authenticated
using (private.doctor_is_public(doctor_id) or patient_id = (select private.current_patient_id()) or (select private.is_admin()));
create policy reviews_insert_own on public.doctor_reviews for insert to authenticated
with check (patient_id = (select private.current_patient_id()) and is_verified);

-- ---------------------------------------------------------------------------
-- I. Inventory (pharmacists and admins only; doctors may read the medicine catalogue)
-- ---------------------------------------------------------------------------
grant select, insert, update on public.medicines, public.suppliers, public.inventory_batches to authenticated;
grant select, insert on public.inventory_transactions to authenticated;
grant select on public.inventory_stock to authenticated;

create policy medicines_read on public.medicines for select to authenticated
using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()) or (select private.current_doctor_id()) is not null);
create policy medicines_write on public.medicines for insert to authenticated
with check ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));
create policy medicines_update on public.medicines for update to authenticated
using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()))
with check ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));

create policy suppliers_all on public.suppliers for all to authenticated
using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()))
with check ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));

create policy batches_all on public.inventory_batches for all to authenticated
using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()))
with check ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));

create policy inventory_txn_read on public.inventory_transactions for select to authenticated
using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));
create policy inventory_txn_insert on public.inventory_transactions for insert to authenticated
with check (
  ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()))
  and coalesce(performed_by, (select auth.uid())) = (select auth.uid())
);

-- ---------------------------------------------------------------------------
-- J. Billing (patients read own; admin/reception manage)
-- ---------------------------------------------------------------------------
grant select, insert on public.invoices to authenticated;
grant update (tax, discount, due_date, payment_status) on public.invoices to authenticated;
grant select, insert, update, delete on public.invoice_items to authenticated;
grant select, insert on public.payments to authenticated;
grant update (payment_status) on public.payments to authenticated;

create policy invoices_select on public.invoices for select to authenticated
using (patient_id = (select private.current_patient_id()) or (select private.is_staff()));
create policy invoices_insert on public.invoices for insert to authenticated
with check ((select private.is_staff()));
create policy invoices_update on public.invoices for update to authenticated
using ((select private.is_staff())) with check ((select private.is_staff()));

create policy invoice_items_select on public.invoice_items for select to authenticated
using (exists (select 1 from public.invoices i where i.id = invoice_id));
create policy invoice_items_write on public.invoice_items for all to authenticated
using ((select private.is_staff())) with check ((select private.is_staff()));

create policy payments_select on public.payments for select to authenticated
using (exists (select 1 from public.invoices i where i.id = invoice_id));
create policy payments_insert on public.payments for insert to authenticated
with check ((select private.is_staff()) and recorded_by = (select auth.uid()));
create policy payments_update on public.payments for update to authenticated
using ((select private.is_staff())) with check ((select private.is_staff()));

-- ---------------------------------------------------------------------------
-- K. Communication (participants only; admins get no automatic access to chats)
-- ---------------------------------------------------------------------------
grant select on public.conversations to authenticated;
create policy conversations_select on public.conversations for select to authenticated
using (patient_id = (select private.current_patient_id()) or doctor_id = (select private.current_doctor_id()));

grant select, insert on public.chat_messages to authenticated;
grant update (read_at) on public.chat_messages to authenticated;
create policy chat_messages_select on public.chat_messages for select to authenticated
using (private.is_conversation_participant(conversation_id));
create policy chat_messages_insert on public.chat_messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and private.is_conversation_participant(conversation_id)
  and exists (select 1 from public.conversations c where c.id = conversation_id and c.conversation_status = 'open')
);
create policy chat_messages_mark_read on public.chat_messages for update to authenticated
using (private.is_conversation_participant(conversation_id) and sender_id <> (select auth.uid()))
with check (private.is_conversation_participant(conversation_id) and sender_id <> (select auth.uid()));

grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;
create policy notifications_own on public.notifications for select to authenticated
using (user_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.notification_preferences to authenticated;
grant update (email_enabled, sms_enabled, in_app_enabled) on public.notification_preferences to authenticated;
create policy notification_prefs_own on public.notification_preferences for select to authenticated
using (user_id = (select auth.uid()));
create policy notification_prefs_update on public.notification_preferences for update to authenticated
using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- notification_outbox: no grants. Only the server-side worker (secret key) touches it.

-- ---------------------------------------------------------------------------
-- N. Documents, audit, contact
-- ---------------------------------------------------------------------------
grant select, insert on public.uploaded_documents to authenticated;
create policy uploaded_documents_select on public.uploaded_documents for select to authenticated
using (owner_id = (select auth.uid()) or (select private.is_admin()));
create policy uploaded_documents_insert on public.uploaded_documents for insert to authenticated
with check (owner_id = (select auth.uid()));

grant select on public.audit_logs to authenticated;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
using ((select private.is_admin()));

grant insert on public.contact_messages to anon, authenticated;
grant select, update (handled) on public.contact_messages to authenticated;
create policy contact_insert on public.contact_messages for insert to anon, authenticated
with check (handled = false);
create policy contact_admin_read on public.contact_messages for select to authenticated
using ((select private.is_admin()));
create policy contact_admin_update on public.contact_messages for update to authenticated
using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------------------------------------------------------------------------
-- Keep the public directory in sync with doctor-editable fields.
-- ---------------------------------------------------------------------------
create or replace function private.sync_directory_from_doctor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.doctor_directory_profiles d
  set public_biography = new.biography,
      consultation_fee = new.consultation_fee,
      consultation_types = new.consultation_types,
      languages = new.languages,
      experience_years = new.experience_years,
      professional_title = new.professional_title
  where d.doctor_id = new.id;
  return new;
end;
$$;
create trigger doctor_profiles_sync_directory after update on public.doctor_profiles
  for each row execute function private.sync_directory_from_doctor();
