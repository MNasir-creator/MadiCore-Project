-- MediCore — 01: foundation, enums, identity, roles
-- Security model: RLS deny-by-default on every public table. Privileged logic lives in the
-- non-exposed `private` schema as SECURITY DEFINER functions with an empty search_path and
-- fully schema-qualified references.

create extension if not exists btree_gist with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('patient', 'doctor', 'admin', 'receptionist', 'pharmacist');
create type public.account_status as enum ('active', 'suspended', 'deactivated');
create type public.verification_status as enum ('pending', 'verified', 'rejected', 'demo');
create type public.application_status as enum ('pending_verification', 'approved', 'rejected', 'withdrawn');
create type public.publication_status as enum ('draft', 'published', 'unpublished');
create type public.consultation_type as enum ('in_person', 'online');
create type public.appointment_status as enum ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled', 'no_show');
create type public.prescription_status as enum ('draft', 'finalized', 'void');
create type public.payment_status as enum ('unpaid', 'partially_paid', 'paid', 'void');
create type public.payment_record_status as enum ('recorded', 'confirmed', 'reversed');
create type public.inventory_txn_type as enum ('purchase', 'dispense', 'adjustment', 'return', 'expiry_writeoff');
create type public.notification_channel as enum ('in_app', 'email', 'sms');
create type public.outbox_status as enum ('pending', 'processing', 'sent', 'failed');
create type public.document_classification as enum ('public', 'internal', 'confidential_clinical');
create type public.gender as enum ('female', 'male', 'other', 'prefer_not_to_say');

-- ---------------------------------------------------------------------------
-- Shared trigger: updated_at
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- A. Identity
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email_display text,
  phone text check (phone is null or phone ~ '^\+92[0-9]{10}$'),
  avatar_path text,
  account_status public.account_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null,
  assigned_by uuid references public.profiles (id) on delete set null,
  assigned_at timestamptz not null default now(),
  unique (user_id, role)
);
create index user_roles_user_id_idx on public.user_roles (user_id);

-- ---------------------------------------------------------------------------
-- Role helpers (SECURITY DEFINER so policies on user_roles never recurse)
-- ---------------------------------------------------------------------------
create or replace function private.has_role(target_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = (select auth.uid())
      and ur.role = target_role
      and p.account_status = 'active'
  );
$$;

create or replace function private.has_role(uid uuid, target_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = uid and ur.role = target_role
  );
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('admin'::public.app_role);
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_role('admin'::public.app_role)
      or private.has_role('receptionist'::public.app_role);
$$;

-- ---------------------------------------------------------------------------
-- Audit helper (append-only log written only by privileged functions)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  created_at timestamptz not null default now(),
  request_id text,
  metadata jsonb not null default '{}'::jsonb
);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

create or replace function private.log_audit(
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- Public wrapper so the app can record access events (e.g. a document download).
-- Only a fixed set of non-sensitive actions is accepted.
create or replace function public.record_access_event(p_action text, p_entity_type text, p_entity_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_action not in ('document.download', 'record.view', 'prescription.download', 'invoice.download') then
    raise exception 'unsupported audit action' using errcode = '22023';
  end if;
  perform private.log_audit(p_action, p_entity_type, p_entity_id, '{}'::jsonb);
end;
$$;
