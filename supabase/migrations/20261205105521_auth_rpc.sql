-- MediCore — 05: sign-up provisioning and privileged RPCs
-- Sign-up metadata is user-controlled. It is used ONLY to fill a patient profile or a
-- PENDING doctor application. It never grants doctor/staff/admin roles.

create or replace function private.clean_phone(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null then null
    when regexp_replace(p, '[\s-]', '', 'g') ~ '^(\+92|0092|0)3[0-9]{9}$'
      then regexp_replace(regexp_replace(p, '[\s-]', '', 'g'), '^(0092|0)', '+92')
    else null
  end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type text := coalesce(meta ->> 'signup_type', 'patient');
  v_name text := left(coalesce(nullif(trim(meta ->> 'full_name'), ''), split_part(new.email, '@', 1)), 120);
  v_dob date;
  v_spec uuid;
  v_exp integer;
  v_quals jsonb;
begin
  insert into public.profiles (id, full_name, email_display, phone)
  values (new.id, v_name, new.email, private.clean_phone(meta ->> 'phone'));

  insert into public.notification_preferences (user_id) values (new.id);

  if v_type = 'doctor_applicant' then
    select id into v_spec from public.specializations where slug = meta ->> 'specialization_slug' and is_active;
    v_exp := case when (meta ->> 'experience_years') ~ '^[0-9]{1,2}$' then (meta ->> 'experience_years')::integer end;
    v_quals := case when jsonb_typeof(meta -> 'qualifications') = 'array' then meta -> 'qualifications' else '[]'::jsonb end;

    insert into public.doctor_applications (
      user_id, professional_title, specialization_id, qualifications, institution,
      experience_years, license_number, training_country, practice_country
    ) values (
      new.id,
      left(coalesce(nullif(trim(meta ->> 'professional_title'), ''), 'Doctor'), 80),
      v_spec,
      v_quals,
      left(meta ->> 'institution', 160),
      case when v_exp between 0 and 60 then v_exp end,
      left(coalesce(nullif(trim(meta ->> 'license_number'), ''), 'not provided'), 60),
      left(meta ->> 'training_country', 80),
      left(coalesce(meta ->> 'practice_country', 'Pakistan'), 80)
    );
  else
    begin
      v_dob := (meta ->> 'date_of_birth')::date;
    exception when others then
      v_dob := null;
    end;
    if v_dob is not null and (v_dob > current_date or v_dob <= date '1900-01-01') then
      v_dob := null;
    end if;

    insert into public.patient_profiles (user_id, date_of_birth, gender)
    values (
      new.id,
      v_dob,
      case when meta ->> 'gender' in ('female', 'male', 'other', 'prefer_not_to_say')
        then (meta ->> 'gender')::public.gender end
    );
    insert into public.user_roles (user_id, role) values (new.id, 'patient');
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Current user's context in one round-trip (own data only)
-- ---------------------------------------------------------------------------
create or replace function public.get_my_context()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', p.id,
    'full_name', p.full_name,
    'account_status', p.account_status,
    'roles', coalesce((select jsonb_agg(ur.role order by ur.role) from public.user_roles ur where ur.user_id = p.id), '[]'::jsonb),
    'patient_id', (select pp.id from public.patient_profiles pp where pp.user_id = p.id),
    'doctor_id', (select dp.id from public.doctor_profiles dp where dp.user_id = p.id and dp.verification_status = 'verified'),
    'application_status', (
      select da.application_status from public.doctor_applications da
      where da.user_id = p.id order by da.created_at desc limit 1
    )
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------
create or replace function private.require_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'administrator access required' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.slugify(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.approve_doctor_application(p_application_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  app public.doctor_applications%rowtype;
  prof public.profiles%rowtype;
  v_doctor_id uuid;
  q jsonb;
begin
  perform private.require_admin();

  select * into app from public.doctor_applications where id = p_application_id for update;
  if not found then
    raise exception 'application not found' using errcode = 'P0002';
  end if;
  if app.application_status <> 'pending_verification' then
    raise exception 'application is not pending' using errcode = '23514';
  end if;
  select * into prof from public.profiles where id = app.user_id;

  insert into public.doctor_profiles (
    user_id, full_name, professional_title, experience_years, training_institution,
    training_country, practice_country, verification_status, approved_at
  ) values (
    app.user_id, prof.full_name, app.professional_title, coalesce(app.experience_years, 0), app.institution,
    app.training_country, coalesce(app.practice_country, 'Pakistan'), 'verified', now()
  )
  returning id into v_doctor_id;

  if app.specialization_id is not null then
    insert into public.doctor_specializations (doctor_id, specialization_id, is_primary)
    values (v_doctor_id, app.specialization_id, true);
  end if;

  for q in select * from jsonb_array_elements(app.qualifications) loop
    if jsonb_typeof(q) = 'string' and length(trim(q #>> '{}')) > 0 then
      insert into public.doctor_qualifications (doctor_id, qualification, institution_name, institution_country, verification_status)
      values (v_doctor_id, left(q #>> '{}', 160), app.institution, app.training_country, 'verified');
    end if;
  end loop;

  insert into public.doctor_directory_profiles (
    doctor_id, slug, display_name, professional_title, public_qualifications, experience_years,
    training_country, consultation_fee, is_demo, is_verified, publication_status
  ) values (
    v_doctor_id,
    private.slugify(prof.full_name) || '-' || left(replace(v_doctor_id::text, '-', ''), 6),
    prof.full_name, app.professional_title, app.qualifications, coalesce(app.experience_years, 0),
    app.training_country, 0, false, true, 'draft'
  );

  insert into public.user_roles (user_id, role, assigned_by)
  values (app.user_id, 'doctor', (select auth.uid()))
  on conflict (user_id, role) do nothing;

  update public.doctor_applications
  set application_status = 'approved', admin_reviewed_by = (select auth.uid()), admin_reviewed_at = now()
  where id = p_application_id;

  insert into public.notifications (user_id, title, message, notification_type, link_path)
  values (app.user_id, 'Application approved',
          'Your MediCore doctor account is active. Complete your profile before it is published.',
          'doctor_application', '/doctor/profile');

  perform private.log_audit('doctor_application.approve', 'doctor_application', p_application_id,
                            jsonb_build_object('doctor_id', v_doctor_id));
  return v_doctor_id;
end;
$$;

create or replace function public.reject_doctor_application(p_application_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  perform private.require_admin();
  if coalesce(trim(p_reason), '') = '' then
    raise exception 'a rejection reason is required' using errcode = '22023';
  end if;
  update public.doctor_applications
  set application_status = 'rejected', rejection_reason = left(p_reason, 500),
      admin_reviewed_by = (select auth.uid()), admin_reviewed_at = now()
  where id = p_application_id and application_status = 'pending_verification'
  returning user_id into v_user;
  if v_user is null then
    raise exception 'application not found or not pending' using errcode = 'P0002';
  end if;
  insert into public.notifications (user_id, title, message, notification_type, link_path)
  values (v_user, 'Application not approved', 'Your doctor application was reviewed. Sign in to see the reason.',
          'doctor_application', '/application');
  perform private.log_audit('doctor_application.reject', 'doctor_application', p_application_id, '{}'::jsonb);
end;
$$;

create or replace function public.admin_set_account_status(p_user_id uuid, p_status public.account_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_user_id = (select auth.uid()) then
    raise exception 'you cannot change your own account status' using errcode = '42501';
  end if;
  update public.profiles set account_status = p_status where id = p_user_id;
  if not found then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  perform private.log_audit('account.set_status', 'profile', p_user_id, jsonb_build_object('status', p_status));
end;
$$;

-- Staff roles only. Doctor role is granted solely through application approval.
create or replace function public.admin_assign_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_role not in ('admin', 'receptionist', 'pharmacist') then
    raise exception 'only staff roles can be assigned here' using errcode = '22023';
  end if;
  insert into public.user_roles (user_id, role, assigned_by)
  values (p_user_id, p_role, (select auth.uid()))
  on conflict (user_id, role) do nothing;
  perform private.log_audit('role.assign', 'profile', p_user_id, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_revoke_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_user_id = (select auth.uid()) and p_role = 'admin' then
    raise exception 'you cannot remove your own admin role' using errcode = '42501';
  end if;
  delete from public.user_roles where user_id = p_user_id and role = p_role;
  perform private.log_audit('role.revoke', 'profile', p_user_id, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_set_directory_publication(p_doctor_id uuid, p_status public.publication_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  update public.doctor_directory_profiles set publication_status = p_status where doctor_id = p_doctor_id;
  if not found then
    raise exception 'doctor not found' using errcode = 'P0002';
  end if;
  perform private.log_audit('directory.set_publication', 'doctor_profile', p_doctor_id,
                            jsonb_build_object('status', p_status));
end;
$$;

-- ---------------------------------------------------------------------------
-- Controlled admin provisioning. Run from the Supabase SQL editor (as postgres) only:
--   select private.grant_admin_by_email('you@example.com');
-- Not callable through the API.
-- ---------------------------------------------------------------------------
create or replace function private.grant_admin_by_email(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  select id into v_user from auth.users where lower(email) = lower(p_email) and email_confirmed_at is not null;
  if v_user is null then
    raise exception 'no confirmed user with that email' using errcode = 'P0002';
  end if;
  insert into public.user_roles (user_id, role) values (v_user, 'admin') on conflict do nothing;
  insert into public.audit_logs (actor_user_id, action, entity_type, entity_id, metadata)
  values (null, 'role.bootstrap_admin', 'profile', v_user, '{}'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges: nothing executable by default; grant explicitly.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema private from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;

grant execute on function
  private.has_role(public.app_role),
  private.is_admin(),
  private.is_staff(),
  private.current_patient_id(),
  private.current_doctor_id(),
  private.doctor_is_public(uuid),
  private.is_assigned_doctor(uuid, uuid),
  private.is_my_patient(uuid),
  private.is_conversation_participant(uuid)
to authenticated;
grant execute on function private.doctor_is_public(uuid) to anon;
grant usage on schema private to anon;

revoke execute on function
  public.get_my_context(),
  public.approve_doctor_application(uuid),
  public.reject_doctor_application(uuid, text),
  public.admin_set_account_status(uuid, public.account_status),
  public.admin_assign_role(uuid, public.app_role),
  public.admin_revoke_role(uuid, public.app_role),
  public.admin_set_directory_publication(uuid, public.publication_status),
  public.record_access_event(text, text, uuid)
from public, anon;

grant execute on function
  public.get_my_context(),
  public.approve_doctor_application(uuid),
  public.reject_doctor_application(uuid, text),
  public.admin_set_account_status(uuid, public.account_status),
  public.admin_assign_role(uuid, public.app_role),
  public.admin_revoke_role(uuid, public.app_role),
  public.admin_set_directory_publication(uuid, public.publication_status),
  public.record_access_event(text, text, uuid)
to authenticated;
