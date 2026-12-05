-- MediCore — 03: appointments, clinical records, prescriptions, reviews

-- ---------------------------------------------------------------------------
-- F. Appointments
-- ---------------------------------------------------------------------------
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles (id) on delete restrict,
  clinic_location_id uuid references public.clinic_locations (id) on delete restrict,
  appointment_type public.consultation_type not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.appointment_status not null default 'pending',
  reason_for_visit text check (reason_for_visit is null or char_length(reason_for_visit) <= 500),
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason) <= 500),
  meeting_url text, -- only set when a real video provider is integrated
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (ends_at - starts_at <= interval '4 hours'),
  check (appointment_type = 'online' or clinic_location_id is not null),
  check (status <> 'cancelled' or cancellation_reason is not null),
  -- Database-enforced double-booking prevention for active appointments.
  constraint appointments_no_overlap exclude using gist (
    doctor_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed', 'checked_in'))
);
create index appointments_patient_idx on public.appointments (patient_id, starts_at desc);
create index appointments_doctor_idx on public.appointments (doctor_id, starts_at);
create index appointments_status_idx on public.appointments (status);
create trigger appointments_updated_at before update on public.appointments
  for each row execute function private.set_updated_at();

-- Allowed status transitions.
create or replace function private.check_appointment_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = old.status then
    return new;
  end if;
  if not (
    (old.status = 'pending' and new.status in ('confirmed', 'cancelled'))
    or (old.status = 'confirmed' and new.status in ('checked_in', 'cancelled', 'no_show', 'completed'))
    or (old.status = 'checked_in' and new.status in ('completed', 'no_show'))
  ) then
    raise exception 'invalid appointment status change: % -> %', old.status, new.status
      using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger appointments_status_transition before update of status on public.appointments
  for each row execute function private.check_appointment_transition();

-- Care relationship: the current doctor has (or had) a non-cancelled appointment with the patient.
create or replace function private.is_assigned_doctor(p_doctor_id uuid, p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_doctor_id is not null and exists (
    select 1 from public.appointments a
    where a.doctor_id = p_doctor_id
      and a.patient_id = p_patient_id
      and a.status in ('pending', 'confirmed', 'checked_in', 'completed')
  );
$$;

create or replace function private.is_my_patient(p_patient_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_assigned_doctor(private.current_doctor_id(), p_patient_id);
$$;

-- ---------------------------------------------------------------------------
-- G. Clinical
-- ---------------------------------------------------------------------------
create table public.consultations (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references public.appointments (id) on delete restrict,
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles (id) on delete restrict,
  consultation_date timestamptz not null default now(),
  diagnosis text,
  clinical_notes text,
  treatment_plan text,
  follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index consultations_patient_idx on public.consultations (patient_id, consultation_date desc);
create index consultations_doctor_idx on public.consultations (doctor_id, consultation_date desc);
create trigger consultations_updated_at before update on public.consultations
  for each row execute function private.set_updated_at();

create table public.medical_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  doctor_id uuid references public.doctor_profiles (id) on delete set null,
  appointment_id uuid references public.appointments (id) on delete set null,
  record_type text not null check (record_type in ('consultation_summary', 'diagnosis', 'lab_report', 'imaging', 'recommendation', 'document', 'allergy')),
  title text not null check (char_length(title) <= 200),
  summary text,
  document_path text,
  authored_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index medical_records_patient_idx on public.medical_records (patient_id, created_at desc);

-- ---------------------------------------------------------------------------
-- H. Prescriptions
-- ---------------------------------------------------------------------------
create sequence public.prescription_number_seq;

create table public.prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  doctor_id uuid not null references public.doctor_profiles (id) on delete restrict,
  consultation_id uuid references public.consultations (id) on delete restrict,
  prescription_number text not null unique
    default ('RX-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMM') || '-' || lpad(nextval('public.prescription_number_seq')::text, 6, '0')),
  status public.prescription_status not null default 'draft',
  diagnosis text,
  instructions text,
  document_path text,
  finalized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'finalized' or finalized_at is not null)
);
create index prescriptions_patient_idx on public.prescriptions (patient_id, created_at desc);
create index prescriptions_doctor_idx on public.prescriptions (doctor_id, created_at desc);
create trigger prescriptions_updated_at before update on public.prescriptions
  for each row execute function private.set_updated_at();

create table public.prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references public.prescriptions (id) on delete cascade,
  medicine_name text not null,
  dosage text not null,
  frequency text not null,
  route text not null,
  duration text not null,
  instructions text
);
create index prescription_items_rx_idx on public.prescription_items (prescription_id);

-- A finalised prescription can't be silently altered: only voided, or have its PDF path set once.
create or replace function private.guard_prescription_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'void' then
    raise exception 'a void prescription cannot be changed' using errcode = '23514';
  end if;
  if old.status = 'finalized' then
    if new.status = 'void'
       and new.diagnosis is not distinct from old.diagnosis
       and new.instructions is not distinct from old.instructions then
      return new;
    end if;
    if new.status = 'finalized'
       and old.document_path is null and new.document_path is not null
       and new.diagnosis is not distinct from old.diagnosis
       and new.instructions is not distinct from old.instructions
       and new.patient_id = old.patient_id and new.doctor_id = old.doctor_id then
      return new;
    end if;
    raise exception 'a finalised prescription cannot be edited; void it and issue a new one'
      using errcode = '23514';
  end if;
  if new.status = 'finalized' and new.finalized_at is null then
    new.finalized_at := now();
  end if;
  return new;
end;
$$;
create trigger prescriptions_guard before update on public.prescriptions
  for each row execute function private.guard_prescription_update();

create or replace function private.guard_prescription_items()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_status public.prescription_status;
begin
  select status into v_status from public.prescriptions
  where id = coalesce(new.prescription_id, old.prescription_id);
  if v_status is distinct from 'draft' then
    raise exception 'items can only change while the prescription is a draft' using errcode = '23514';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger prescription_items_guard before insert or update or delete on public.prescription_items
  for each row execute function private.guard_prescription_items();

-- ---------------------------------------------------------------------------
-- L. Verified reviews (only for completed appointments)
-- ---------------------------------------------------------------------------
create table public.doctor_reviews (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  appointment_id uuid not null unique references public.appointments (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  review_text text check (review_text is null or char_length(review_text) <= 1000),
  is_verified boolean not null default true,
  created_at timestamptz not null default now()
);
create index doctor_reviews_doctor_idx on public.doctor_reviews (doctor_id);

create or replace function private.check_review_eligibility()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.appointments a
    where a.id = new.appointment_id
      and a.patient_id = new.patient_id
      and a.doctor_id = new.doctor_id
      and a.status = 'completed'
      and not a.is_demo
  ) then
    raise exception 'reviews require a completed, non-demo appointment with this doctor' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger doctor_reviews_eligibility before insert on public.doctor_reviews
  for each row execute function private.check_review_eligibility();
