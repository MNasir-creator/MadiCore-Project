-- MediCore — 17: guest patients (Supabase anonymous sign-in) and a "trained in" directory filter.

-- ---------------------------------------------------------------------------
-- Guests: a booking can be made with just a name and mobile number. The guest gets a real (anonymous)
-- account so RLS protects their data exactly like any patient's, and they can add an email and
-- password later to keep it. Guests can never become doctor applicants.
-- ---------------------------------------------------------------------------
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_type text := case when coalesce(new.is_anonymous, false) then 'patient'
                      else coalesce(meta ->> 'signup_type', 'patient') end;
  v_name text := left(coalesce(nullif(trim(meta ->> 'full_name'), ''), nullif(split_part(coalesce(new.email, ''), '@', 1), ''), 'Guest'), 120);
  v_dob date;
  v_spec uuid;
  v_exp integer;
  v_quals jsonb;
begin
  insert into public.profiles (id, full_name, email_display, phone)
  values (new.id, v_name, new.email, private.clean_phone(meta ->> 'phone'));

  insert into public.notification_preferences (user_id, email_enabled)
  values (new.id, new.email is not null);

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

-- When a guest adds an email (or anyone changes theirs), keep the profile copy in step and switch
-- email notifications on.
create or replace function private.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email_display = new.email where id = new.id;
    if old.email is null and new.email is not null then
      update public.notification_preferences set email_enabled = true where user_id = new.id;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function private.sync_user_email();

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
    ),
    'is_guest', coalesce((select u.is_anonymous from auth.users u where u.id = p.id), false)
  )
  from public.profiles p
  where p.id = (select auth.uid());
$$;

-- Guests can't be given staff roles (they have no email to identify them).
-- admin_grant_staff_role already requires a confirmed email address.

-- ---------------------------------------------------------------------------
-- Directory: filter by the country where a doctor trained.
-- ---------------------------------------------------------------------------
drop function if exists public.search_doctors(text, text[], text, public.consultation_type, integer, text, integer, integer);

create or replace function public.search_doctors(
  p_query text default null,
  p_specialties text[] default null,
  p_city text default null,
  p_mode public.consultation_type default null,
  p_day integer default null,
  p_sort text default 'match',
  p_limit integer default 24,
  p_offset integer default 0,
  p_training_countries text[] default null
)
returns table (
  doctor_id uuid,
  slug text,
  display_name text,
  professional_title text,
  experience_years integer,
  training_country text,
  practice_location text,
  languages text[],
  consultation_fee numeric,
  consultation_types public.consultation_type[],
  public_qualifications jsonb,
  is_demo boolean,
  is_verified boolean,
  demo_rating numeric,
  demo_review_count integer,
  verified_rating numeric,
  verified_review_count integer,
  primary_specialty_slug text,
  primary_specialty_name text,
  next_available_date date,
  total_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with base as (
    select
      d.doctor_id, d.slug, d.display_name, d.professional_title, d.experience_years, d.training_country,
      d.practice_location, d.languages, d.consultation_fee, d.consultation_types, d.public_qualifications,
      d.is_demo, d.is_verified, d.demo_rating, d.demo_review_count,
      (select round(avg(r.rating)::numeric, 1) from public.doctor_reviews r where r.doctor_id = d.doctor_id and r.is_verified) as verified_rating,
      (select count(*)::integer from public.doctor_reviews r where r.doctor_id = d.doctor_id and r.is_verified) as verified_review_count,
      ps.slug as primary_specialty_slug, ps.name as primary_specialty_name,
      (
        select min(day)
        from generate_series(0, 13) g,
             lateral (select ((now() at time zone 'Asia/Karachi')::date + g) as day) dd
        where exists (
          select 1 from public.doctor_availability a
          where a.doctor_id = d.doctor_id and a.is_active
            and a.day_of_week = extract(dow from dd.day)::integer
            and (p_mode is null or a.consultation_type = p_mode)
        )
      ) as next_available_date
    from public.doctor_directory_profiles d
    left join public.doctor_specializations dps on dps.doctor_id = d.doctor_id and dps.is_primary
    left join public.specializations ps on ps.id = dps.specialization_id
    where d.publication_status = 'published'
      and (p_query is null or d.display_name ilike '%' || p_query || '%' or ps.name ilike '%' || p_query || '%')
      and (p_specialties is null or exists (
        select 1 from public.doctor_specializations s join public.specializations sp on sp.id = s.specialization_id
        where s.doctor_id = d.doctor_id and sp.slug = any (p_specialties)))
      and (p_city is null or d.practice_location ilike p_city || '%')
      and (p_mode is null or p_mode = any (d.consultation_types))
      and (p_day is null or exists (
        select 1 from public.doctor_availability a
        where a.doctor_id = d.doctor_id and a.is_active and a.day_of_week = p_day
          and (p_mode is null or a.consultation_type = p_mode)))
      and (p_training_countries is null or cardinality(p_training_countries) = 0
           or d.training_country = any (p_training_countries))
  )
  select b.*, count(*) over () as total_count
  from base b
  order by
    case when p_sort = 'match' and p_specialties is not null
      then coalesce(array_position(p_specialties, b.primary_specialty_slug), 999) end asc nulls last,
    case when p_sort = 'experience' then b.experience_years end desc nulls last,
    case when p_sort = 'fee' then b.consultation_fee end asc nulls last,
    case when p_sort = 'availability' then b.next_available_date end asc nulls last,
    coalesce(b.verified_rating, b.demo_rating) desc nulls last,
    b.experience_years desc,
    b.display_name
  limit least(greatest(coalesce(p_limit, 24), 1), 300)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

grant execute on function
  public.search_doctors(text, text[], text, public.consultation_type, integer, text, integer, integer, text[])
to anon, authenticated;
