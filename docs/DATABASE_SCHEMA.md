# MediCore — Database Schema (proposed)

Status: **design, Phase 1.** Migrations implementing this land in Phase 2 under
`supabase/migrations/`, which then become the source of truth. This document will be updated
to match the migrations exactly.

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

## Tables (36 from the brief + 3 additions)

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
| Additions | `app_settings`, `contact_messages`, `demo_ratings` (synthetic ratings kept apart from `doctor_reviews`) |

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
  recomputed from confirmed `payments` inside the `record_payment` RPC.
- **Public directory**: `doctor_directory_profiles` is the only doctor data readable by
  `anon`, filtered to `publication_status = 'published'`. No license numbers, user IDs or
  credential paths.
- **Demo isolation**: `is_demo` on doctors, qualifications, clinics, appointments,
  procedures and metrics. Synthetic doctors have `user_id is null`, so they can never log in
  or hold the `doctor` role. A check constraint enforces
  `is_demo = false or verification_status = 'demo'`.
- **Outcome metrics** require `source_description`, reporting period and
  `total_cases > 0` when `is_demo = false`; `successful_outcomes <= total_cases`.

## Security helpers (Phase 2)

`private.is_admin()`, `private.has_role(uid, role)`, `private.current_patient_id()`,
`private.current_doctor_id()`, `private.is_assigned_doctor(doctor_id, patient_id)`,
`private.is_conversation_participant(conversation_id)`. All `security definer`,
`set search_path = ''`, schema-qualified, in a non-exposed `private` schema, with
`execute` granted only to `authenticated`.

## Storage buckets (all private)

`medical-records`, `prescriptions`, `doctor-credentials`, `chat-attachments`, `profile-images`.
Path convention: `<bucket>/<owner-or-patient-uuid>/<entity-uuid>/<filename>`; policies on
`storage.objects` check the first path segment against the caller's identity or care
relationship. Downloads use signed URLs valid for 60 seconds.
