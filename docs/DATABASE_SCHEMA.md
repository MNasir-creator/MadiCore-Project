# MediCore — Database Schema

Status: **implemented (Phase 2)** and applied to the cloud project. The migrations in
`supabase/migrations/` are the source of truth; this document summarises them.

| Migration | Contents |
|---|---|
| `…105138_foundation_identity` | enums, `private` schema, `profiles`, `user_roles`, role helpers, `audit_logs` |
| `…105225_reference_patients_doctors` | specialties, concerns, settings, clinics, patients, doctor tables, availability, outcomes |
| `…105303_appointments_clinical` | appointments (+ overlap exclusion, status rules), consultations, records, prescriptions, reviews |
| `…105341_operations_comms` | inventory ledger + `inventory_stock` view, invoices/payments, chat, notifications, outbox, documents, contact |
| `…105521_auth_rpc` | sign-up trigger, `get_my_context`, admin RPCs, admin bootstrap |
| `…105635_rls_policies` | RLS on all tables, privilege reset, column-level update grants, directory sync |
| `…105727_storage_reference_data` | 5 private buckets + storage policies, reference data |
| `…110138_anon_policy_helper_grants` | lets anonymous visitors evaluate public-read policies |
| `…122518_demo_doctor_seed_functions` | demo seed and verification functions, `search_doctors`, `get_doctor_profile` |
| `…124720_booking` | `get_available_slots`, `book_appointment`, `cancel_appointment`, `reschedule_appointment`, notification outbox helper |
| `…145759_fix_resolve_slot` | fixes an ambiguous column in slot validation |
| `…145906_fix_cancel_authorisation` | security fix: NULL-safe permission check when cancelling |
| `…152332_doctor_portal` | `doctor_set_appointment_status`, `finalize_prescription`; patients can see their own doctors' directory entries |
| `…161945_matching_settings` | `admin_set_matching_weights`: validated, audit-logged weight changes |
| `…163336_messaging_delivery` | `start_conversation`, chat message guard and notification triggers, Realtime publication, delivery worker API (`outbox_claim`, `outbox_complete`, service role only), `admin_outbox_stats` |
| `…171019_admin_operations` | staff roles helper, `staff_list_patients`, `staff_patient_names`, `staff_record_payment`, `staff_reverse_payment`, `staff_void_invoice`, `pharmacy_receive_stock`, `pharmacy_dispense` (earliest expiry first), `pharmacy_write_off_expired`, `admin_overview`, team role functions, `void_prescription` |
| `…205513_guest_patients_training_filter` | guest (anonymous) patients in the sign-up trigger, email sync when a guest adds a login, `is_guest` in `get_my_context`, `search_doctors` gains `p_training_countries` |
| `…144841_pharmacy_orders_catalogue` | `purchase_orders` + `purchase_order_items` with order/receive functions, `medicine_catalogue` for prescribing, sample starter stock (35 medicines) |

Conventions: UUID primary keys (`gen_random_uuid()`), `created_at`/`updated_at timestamptz`
(UTC; displayed in `Asia/Karachi`), foreign keys with explicit `on delete`, `check`
constraints for ranges, indexes on every foreign key and common filter, RLS enabled on every
table in `public`.

## Enums

| Enum | Values |
|---|---|
| `app_role` | patient, doctor, admin, receptionist, pharmacist |
| `account_status` | active, suspended, deactivated |
| `verification_status` | pending, verified, rejected, demo |
| `application_status` | pending_verification, approved, rejected, withdrawn |
| `publication_status` | draft, published, unpublished |
| `consultation_type` | in_person, online |
| `appointment_status` | pending, confirmed, checked_in, completed, cancelled, no_show |
| `prescription_status` | draft, finalized, void |
| `payment_status` | unpaid, partially_paid, paid, void |
| `payment_record_status` | recorded, confirmed, reversed |
| `inventory_txn_type` | purchase, dispense, adjustment, return, expiry_writeoff |
| `notification_channel` | in_app, email, sms |
| `outbox_status` | pending, processing, sent, failed |
| `document_classification` | public, internal, confidential_clinical |

## Tables (36 from the brief + 2 additions = 38)

| Group | Tables |
|---|---|
| A. Identity | `profiles`, `user_roles` |
| B. Patients | `patient_profiles` |
| C. Doctors | `doctor_applications`, `doctor_profiles`, `doctor_directory_profiles` |
| D. Specialties | `specializations`, `doctor_specializations`, `doctor_qualifications` |
| E. Clinics | `clinic_locations`, `doctor_availability`, `doctor_time_off` |
| F. Appointments | `appointments` |
| G. Clinical | `medical_records`, `consultations` |
| H. Prescriptions | `prescriptions`, `prescription_items` |
| I. Inventory | `medicines`, `suppliers`, `inventory_batches`, `inventory_transactions` (+ `inventory_stock` view) |
| J. Billing | `invoices`, `invoice_items`, `payments` |
| K. Communication | `conversations`, `chat_messages`, `notifications`, `notification_preferences`, `notification_outbox` |
| L. Feedback & outcomes | `doctor_reviews`, `doctor_procedures`, `doctor_outcome_metrics` |
| M. Concern mapping | `medical_concerns`, `concern_specializations` |
| N. Security | `uploaded_documents`, `audit_logs` |
| Additions | `app_settings`, `contact_messages`. Synthetic ratings are `demo_rating`/`demo_review_count` columns on `doctor_directory_profiles` (only allowed when `is_demo`), kept apart from verified `doctor_reviews` |

Columns follow Part 14 of the brief. Notable design decisions:

- **Roles** live only in `user_roles`; writes are revoked from `authenticated` and happen
  through admin-only RPCs (`approve_doctor_application`, `assign_role`). Authorisation never
  reads `user_metadata`.
- **Double booking**: `appointments` gets
  `exclude using gist (doctor_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('pending','confirmed','checked_in'))`
  (needs `btree_gist`). Booking happens only through the `book_appointment` RPC, which also
  checks weekly availability (in `Asia/Karachi`) and `doctor_time_off`.
- **Status transitions** are enforced by a trigger on `appointments` and `prescriptions`
  (a finalised prescription cannot be edited; it can only be voided and reissued).
- **Stock** is derived from `inventory_transactions` (ledger). A trigger rejects a transaction
  that would take a batch below zero. No direct quantity column exists to drift.
- **Invoice totals** are computed by trigger from `invoice_items`; `payment_status` is
  recomputed from confirmed `payments` by trigger; desk payments go through `staff_record_payment`.
- **Public directory**: `doctor_directory_profiles` is the only doctor data readable by
  `anon`, filtered to `publication_status = 'published'`. No license numbers, user IDs or
  credential paths.
- **Demo isolation**: `is_demo` on doctors, qualifications, clinics, appointments,
  procedures and metrics. Synthetic doctors have `user_id is null`, so they can never log in
  or hold the `doctor` role. A check constraint enforces
  `is_demo = false or verification_status = 'demo'`.
- **Outcome metrics** require `source_description`, reporting period and
  `total_cases > 0` when `is_demo = false`; `successful_outcomes <= total_cases`.

## Sign-up and roles

A trigger on `auth.users` creates the profile. Sign-up metadata is used only to fill a patient
profile (and give the `patient` role) or to create a **pending** doctor application with no role.
Doctor, staff and admin roles are never derived from metadata. The doctor role comes only from
`approve_doctor_application()`; staff roles only from `admin_assign_role()`; the first admin only
from `private.grant_admin_by_email()` in the SQL editor.

## Security helpers

`private.is_admin()`, `private.has_role(uid, role)`, `private.current_patient_id()`,
`private.current_doctor_id()`, `private.is_assigned_doctor(doctor_id, patient_id)`,
`private.is_my_patient(patient_id)`, `private.is_conversation_participant(conversation_id)`,
`private.doctor_is_public(doctor_id)`, `private.is_patient_of(doctor_id)`. All `security definer`, `set search_path = ''`,
schema-qualified, in the non-exposed `private` schema, with `execute` granted explicitly.

## Storage buckets (all private)

`medical-records`, `prescriptions`, `doctor-credentials`, `chat-attachments`, `profile-images`.
Path convention: `<bucket>/<owner-or-patient-uuid>/<entity-uuid>/<filename>`; policies on
`storage.objects` check the first path segment against the caller's identity or care
relationship. Downloads use signed URLs valid for 60 seconds.
