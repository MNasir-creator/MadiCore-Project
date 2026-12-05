-- MediCore — 02: reference data, patients, doctors, clinics, availability

-- ---------------------------------------------------------------------------
-- D. Specialisations and concern mapping
-- ---------------------------------------------------------------------------
create table public.specializations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.medical_concerns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  concern_name text not null,
  description text,
  keywords text[] not null default '{}',
  is_active boolean not null default true
);

create table public.concern_specializations (
  id uuid primary key default gen_random_uuid(),
  concern_id uuid not null references public.medical_concerns (id) on delete cascade,
  specialization_id uuid not null references public.specializations (id) on delete cascade,
  relevance_weight numeric(3, 2) not null check (relevance_weight > 0 and relevance_weight <= 1),
  unique (concern_id, specialization_id)
);
create index concern_specializations_spec_idx on public.concern_specializations (specialization_id);

-- Admin-tunable configuration (matching weights, clinic policies).
create table public.app_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value jsonb not null,
  description text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- E. Clinics
-- ---------------------------------------------------------------------------
create table public.clinic_locations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  city text not null check (city in ('Islamabad', 'Rawalpindi')),
  area text not null,
  address text,
  contact_number text,
  is_demo boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- B. Patients
-- ---------------------------------------------------------------------------
create table public.patient_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  date_of_birth date check (date_of_birth is null or (date_of_birth <= current_date and date_of_birth > date '1900-01-01')),
  gender public.gender,
  address text check (address is null or char_length(address) <= 300),
  city text check (city is null or char_length(city) <= 80),
  emergency_contact_name text check (emergency_contact_name is null or char_length(emergency_contact_name) <= 120),
  emergency_contact_phone text check (emergency_contact_phone is null or emergency_contact_phone ~ '^\+92[0-9]{10}$'),
  allergies text check (allergies is null or char_length(allergies) <= 1000),
  medical_history text check (medical_history is null or char_length(medical_history) <= 4000),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger patient_profiles_updated_at before update on public.patient_profiles
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- C. Doctors
-- ---------------------------------------------------------------------------
create table public.doctor_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  professional_title text not null,
  specialization_id uuid references public.specializations (id) on delete set null,
  qualifications jsonb not null default '[]'::jsonb check (jsonb_typeof(qualifications) = 'array'),
  institution text,
  experience_years integer check (experience_years between 0 and 60),
  license_number text not null,
  training_country text,
  practice_country text,
  credential_document_path text,
  application_status public.application_status not null default 'pending_verification',
  admin_reviewed_by uuid references public.profiles (id) on delete set null,
  admin_reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now(),
  check (application_status <> 'rejected' or rejection_reason is not null)
);
create index doctor_applications_user_idx on public.doctor_applications (user_id);
create index doctor_applications_status_idx on public.doctor_applications (application_status);
-- At most one open application per person.
create unique index doctor_applications_one_open_idx on public.doctor_applications (user_id)
  where application_status = 'pending_verification';

create table public.doctor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles (id) on delete set null,
  seed_key text unique,
  is_demo boolean not null default false,
  full_name text not null,
  professional_title text not null,
  sub_specialization text,
  experience_years integer not null default 0 check (experience_years between 0 and 60),
  biography text,
  languages text[] not null default '{}',
  training_institution text,
  training_country text,
  practice_country text not null default 'Pakistan',
  consultation_fee numeric(10, 2) not null default 0 check (consultation_fee >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  consultation_types public.consultation_type[] not null default '{in_person}',
  verification_status public.verification_status not null default 'pending',
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Synthetic doctors can never be linked to a login, and are always flagged demo.
  constraint doctor_demo_consistency check (
    (is_demo and user_id is null and verification_status = 'demo' and seed_key is not null)
    or (not is_demo and verification_status <> 'demo')
  )
);
create trigger doctor_profiles_updated_at before update on public.doctor_profiles
  for each row execute function private.set_updated_at();

-- Public projection: the only doctor data anonymous visitors can read.
create table public.doctor_directory_profiles (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null unique references public.doctor_profiles (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  display_name text not null,
  professional_title text not null,
  public_biography text,
  public_photo_path text,
  public_qualifications jsonb not null default '[]'::jsonb check (jsonb_typeof(public_qualifications) = 'array'),
  experience_years integer not null default 0,
  training_country text,
  practice_location text,
  languages text[] not null default '{}',
  consultation_fee numeric(10, 2) not null default 0,
  consultation_types public.consultation_type[] not null default '{in_person}',
  is_demo boolean not null default false,
  is_verified boolean not null default false,
  -- Synthetic ratings, kept apart from verified reviews (doctor_reviews).
  demo_rating numeric(2, 1) check (demo_rating is null or demo_rating between 1 and 5),
  demo_review_count integer check (demo_review_count is null or demo_review_count >= 0),
  publication_status public.publication_status not null default 'draft',
  updated_at timestamptz not null default now(),
  constraint directory_demo_rating_only_for_demo check (is_demo or (demo_rating is null and demo_review_count is null)),
  constraint directory_demo_never_verified check (not (is_demo and is_verified))
);
create index doctor_directory_published_idx on public.doctor_directory_profiles (publication_status);
create trigger doctor_directory_updated_at before update on public.doctor_directory_profiles
  for each row execute function private.set_updated_at();

create table public.doctor_specializations (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  specialization_id uuid not null references public.specializations (id) on delete restrict,
  is_primary boolean not null default false,
  unique (doctor_id, specialization_id)
);
create index doctor_specializations_spec_idx on public.doctor_specializations (specialization_id);
create unique index doctor_specializations_one_primary_idx on public.doctor_specializations (doctor_id) where is_primary;

create table public.doctor_qualifications (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  qualification text not null,
  institution_name text,
  institution_country text,
  completion_year integer check (completion_year between 1950 and 2100),
  is_demo boolean not null default false,
  verification_status public.verification_status not null default 'pending'
);
create index doctor_qualifications_doctor_idx on public.doctor_qualifications (doctor_id);

create table public.doctor_availability (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  clinic_location_id uuid references public.clinic_locations (id) on delete restrict,
  day_of_week integer not null check (day_of_week between 0 and 6), -- 0 = Sunday
  start_time time not null,
  end_time time not null,
  slot_duration_minutes integer not null default 20 check (slot_duration_minutes between 5 and 120),
  consultation_type public.consultation_type not null,
  timezone text not null default 'Asia/Karachi',
  is_active boolean not null default true,
  check (end_time > start_time),
  check (consultation_type = 'online' or clinic_location_id is not null)
);
create index doctor_availability_doctor_idx on public.doctor_availability (doctor_id, day_of_week);

create table public.doctor_time_off (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  check (ends_at > starts_at)
);
create index doctor_time_off_doctor_idx on public.doctor_time_off (doctor_id, starts_at);

-- L. Procedures and outcome metrics
create table public.doctor_procedures (
  id uuid primary key default gen_random_uuid(),
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  procedure_name text not null,
  specialty_id uuid references public.specializations (id) on delete set null,
  is_demo boolean not null default false
);
create index doctor_procedures_doctor_idx on public.doctor_procedures (doctor_id);

create table public.doctor_outcome_metrics (
  id uuid primary key default gen_random_uuid(),
  procedure_id uuid not null references public.doctor_procedures (id) on delete cascade,
  total_cases integer not null check (total_cases > 0),
  successful_outcomes integer not null check (successful_outcomes >= 0),
  outcome_definition text not null,
  reporting_start date not null,
  reporting_end date not null,
  source_description text not null,
  source_url text,
  verification_status public.verification_status not null default 'pending',
  is_demo boolean not null default false,
  check (successful_outcomes <= total_cases),
  check (reporting_end >= reporting_start),
  check (is_demo = (verification_status = 'demo'))
);
create index doctor_outcome_metrics_proc_idx on public.doctor_outcome_metrics (procedure_id);

-- ---------------------------------------------------------------------------
-- Identity helpers that depend on these tables
-- ---------------------------------------------------------------------------
create or replace function private.current_patient_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select pp.id from public.patient_profiles pp where pp.user_id = (select auth.uid());
$$;

-- Only a verified, active doctor account resolves to a doctor id.
create or replace function private.current_doctor_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select dp.id
  from public.doctor_profiles dp
  where dp.user_id = (select auth.uid())
    and dp.verification_status = 'verified'
    and private.has_role('doctor'::public.app_role);
$$;

create or replace function private.doctor_is_public(p_doctor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.doctor_directory_profiles d
    where d.doctor_id = p_doctor_id and d.publication_status = 'published'
  );
$$;
