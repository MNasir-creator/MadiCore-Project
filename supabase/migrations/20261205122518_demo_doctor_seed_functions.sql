-- MediCore — 09: synthetic doctor seeding, verification, and public directory read functions.

-- ---------------------------------------------------------------------------
-- Seed: idempotent upsert keyed by seed_key. Payload format: src/lib/demo/seed-payload.ts
-- Only touches rows whose seed_key starts with 'demo-doctor-'; real doctors are never affected.
-- ---------------------------------------------------------------------------
create or replace function private.seed_demo_doctors(p jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d jsonb;
  pr jsonb;
  v_id uuid;
  v_clinic uuid;
  v_spec uuid;
  v_proc uuid;
  v_langs text[];
  v_types public.consultation_type[];
  n integer := 0;
begin
  if jsonb_typeof(p) <> 'array' then
    raise exception 'payload must be a JSON array';
  end if;

  for d in select value from jsonb_array_elements(p) loop
    if (d ->> 0) !~ '^demo-doctor-[0-9]{3}$' then
      raise exception 'invalid demo seed key: %', d ->> 0;
    end if;

    v_langs := array(select jsonb_array_elements_text(d -> 11));
    v_types := array(select jsonb_array_elements_text(d -> 13))::public.consultation_type[];
    select id into v_clinic from public.clinic_locations
      where slug = case d ->> 14 when 'Islamabad' then 'isb-demo' else 'rwp-demo' end;
    select id into v_spec from public.specializations where slug = d ->> 4;
    if v_spec is null then
      raise exception 'unknown specialty % for %', d ->> 4, d ->> 0;
    end if;

    insert into public.doctor_profiles (
      seed_key, is_demo, user_id, full_name, professional_title, sub_specialization, experience_years,
      biography, languages, training_institution, training_country, practice_country,
      consultation_fee, consultation_types, verification_status
    ) values (
      d ->> 0, true, null, d ->> 1, d ->> 2, d ->> 3, (d ->> 6)::integer,
      d ->> 10, v_langs, d ->> 8, d ->> 7, 'Pakistan',
      (d ->> 12)::numeric, v_types, 'demo'
    )
    on conflict (seed_key) do update set
      full_name = excluded.full_name,
      professional_title = excluded.professional_title,
      sub_specialization = excluded.sub_specialization,
      experience_years = excluded.experience_years,
      biography = excluded.biography,
      languages = excluded.languages,
      training_institution = excluded.training_institution,
      training_country = excluded.training_country,
      consultation_fee = excluded.consultation_fee,
      consultation_types = excluded.consultation_types
    returning id into v_id;

    insert into public.doctor_directory_profiles (
      doctor_id, slug, display_name, professional_title, public_biography, public_qualifications,
      experience_years, training_country, practice_location, languages, consultation_fee,
      consultation_types, is_demo, is_verified, demo_rating, demo_review_count, publication_status
    ) values (
      v_id,
      private.slugify(d ->> 1) || '-' || right(d ->> 0, 3),
      'Dr. ' || (d ->> 1),
      d ->> 2,
      d ->> 10,
      coalesce((select jsonb_agg(x ->> 0) from jsonb_array_elements(d -> 9) x), '[]'::jsonb),
      (d ->> 6)::integer,
      d ->> 7,
      (d ->> 14) || ' (demo location)',
      v_langs,
      (d ->> 12)::numeric,
      v_types,
      true, false,
      (d ->> 16)::numeric,
      (d ->> 17)::integer,
      'published'
    )
    on conflict (doctor_id) do update set
      slug = excluded.slug,
      display_name = excluded.display_name,
      professional_title = excluded.professional_title,
      public_biography = excluded.public_biography,
      public_qualifications = excluded.public_qualifications,
      experience_years = excluded.experience_years,
      training_country = excluded.training_country,
      practice_location = excluded.practice_location,
      languages = excluded.languages,
      consultation_fee = excluded.consultation_fee,
      consultation_types = excluded.consultation_types,
      is_demo = true,
      is_verified = false,
      demo_rating = excluded.demo_rating,
      demo_review_count = excluded.demo_review_count;

    delete from public.doctor_specializations where doctor_id = v_id;
    insert into public.doctor_specializations (doctor_id, specialization_id, is_primary) values (v_id, v_spec, true);
    if d ->> 5 is not null and d ->> 5 <> d ->> 4 then
      insert into public.doctor_specializations (doctor_id, specialization_id, is_primary)
      select v_id, s.id, false from public.specializations s where s.slug = d ->> 5;
    end if;

    delete from public.doctor_qualifications where doctor_id = v_id;
    insert into public.doctor_qualifications (doctor_id, qualification, institution_name, institution_country, completion_year, is_demo, verification_status)
    select v_id, x ->> 0, x ->> 1, d ->> 7, (x ->> 2)::integer, true, 'demo'
    from jsonb_array_elements(d -> 9) x;

    delete from public.doctor_availability where doctor_id = v_id;
    insert into public.doctor_availability (doctor_id, clinic_location_id, day_of_week, start_time, end_time, slot_duration_minutes, consultation_type)
    select v_id,
           case when x ->> 4 = 'in_person' then v_clinic end,
           (x ->> 0)::integer, (x ->> 1)::time, (x ->> 2)::time, (x ->> 3)::integer,
           (x ->> 4)::public.consultation_type
    from jsonb_array_elements(d -> 15) x;

    delete from public.doctor_procedures where doctor_id = v_id; -- metrics cascade
    for pr in select value from jsonb_array_elements(d -> 18) loop
      insert into public.doctor_procedures (doctor_id, procedure_name, specialty_id, is_demo)
      values (v_id, pr ->> 0, v_spec, true)
      returning id into v_proc;
      insert into public.doctor_outcome_metrics (
        procedure_id, total_cases, successful_outcomes, outcome_definition, reporting_start, reporting_end,
        source_description, verification_status, is_demo
      ) values (
        v_proc, (pr ->> 1)::integer, (pr ->> 2)::integer, pr ->> 3, date '2024-01-01', date '2025-12-31',
        'Illustrative demonstration data — not actual clinical outcomes.', 'demo', true
      );
    end loop;

    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Verification report (run after seeding): select * from private.verify_demo_data();
-- ---------------------------------------------------------------------------
create or replace function private.verify_demo_data()
returns table (check_name text, passed boolean, detail text)
language sql
stable
security definer
set search_path = ''
as $$
  with demo as (select * from public.doctor_profiles where is_demo),
  countries as (
    select training_country, count(*) as n from demo group by training_country
  ),
  expected(country, n) as (values
    ('United States', 18), ('Canada', 14), ('United Kingdom', 15), ('Germany', 13),
    ('Australia', 12), ('Pakistan', 18), ('Singapore', 5), ('Netherlands', 5)
  )
  select 'total demo doctors = 100', count(*) = 100, count(*)::text from demo
  union all
  select 'unique seed identifiers = 100', count(distinct seed_key) = 100, count(distinct seed_key)::text from demo
  union all
  select 'every demo doctor has a primary specialization',
    not exists (select 1 from demo where not exists (
      select 1 from public.doctor_specializations s where s.doctor_id = demo.id and s.is_primary)),
    (select count(*)::text from public.doctor_specializations s join demo on demo.id = s.doctor_id) || ' links'
  union all
  select 'all 20 specialties represented (5 each)',
    (select count(*) = 20 and min(c) = 5 and max(c) = 5 from (
      select count(*) c from public.doctor_specializations s join demo on demo.id = s.doctor_id
      where s.is_primary group by s.specialization_id) t),
    (select count(*)::text from (select distinct s.specialization_id from public.doctor_specializations s
      join demo on demo.id = s.doctor_id where s.is_primary) t) || ' specialties'
  union all
  select 'every demo doctor is marked synthetic',
    not exists (select 1 from demo where verification_status <> 'demo' or seed_key !~ '^demo-doctor-'),
    'is_demo, verification_status = demo'
  union all
  select 'country distribution matches plan',
    not exists (select 1 from expected e left join countries c on c.training_country = e.country where coalesce(c.n, 0) <> e.n),
    (select string_agg(training_country || ' ' || n, ', ' order by training_country) from countries)
  union all
  select 'every demo doctor has availability',
    not exists (select 1 from demo where not exists (select 1 from public.doctor_availability a where a.doctor_id = demo.id)),
    (select count(*)::text from public.doctor_availability a join demo on demo.id = a.doctor_id) || ' weekly sessions'
  union all
  select 'availability only in Islamabad / Rawalpindi demo clinics',
    not exists (select 1 from public.doctor_availability a join demo on demo.id = a.doctor_id
      left join public.clinic_locations c on c.id = a.clinic_location_id
      where a.consultation_type = 'in_person' and (c.id is null or not c.is_demo)),
    'in-person sessions linked to demo clinics'
  union all
  select 'no synthetic doctor has a login or doctor role',
    not exists (select 1 from demo where user_id is not null),
    (select count(*)::text from demo where user_id is not null) || ' linked'
  union all
  select 'directory: all published, labelled demo, never verified',
    not exists (select 1 from demo join public.doctor_directory_profiles dd on dd.doctor_id = demo.id
      where not dd.is_demo or dd.is_verified or dd.publication_status <> 'published' or dd.demo_rating is null)
    and (select count(*) from public.doctor_directory_profiles dd join demo on demo.id = dd.doctor_id) = 100,
    (select count(*)::text from public.doctor_directory_profiles dd join demo on demo.id = dd.doctor_id) || ' directory rows'
  union all
  select 'demo qualifications are labelled illustrative',
    not exists (select 1 from public.doctor_qualifications q join demo on demo.id = q.doctor_id
      where not q.is_demo or q.qualification not like '%(illustrative)' or q.institution_name not like '%Demonstration%'),
    (select count(*)::text from public.doctor_qualifications q join demo on demo.id = q.doctor_id) || ' qualifications'
  union all
  select 'demo statistics are labelled illustrative',
    not exists (select 1 from public.doctor_outcome_metrics m join public.doctor_procedures p on p.id = m.procedure_id
      join demo on demo.id = p.doctor_id
      where not m.is_demo or m.verification_status <> 'demo'
         or m.source_description <> 'Illustrative demonstration data — not actual clinical outcomes.'),
    (select count(*)::text from public.doctor_outcome_metrics m join public.doctor_procedures p on p.id = m.procedure_id
      join demo on demo.id = p.doctor_id) || ' metrics';
$$;

revoke execute on function private.seed_demo_doctors(jsonb), private.verify_demo_data() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public directory reads. SECURITY INVOKER: RLS decides visibility (published doctors only
-- for visitors). Returns public fields only.
-- ---------------------------------------------------------------------------
create or replace function public.search_doctors(
  p_query text default null,
  p_specialties text[] default null,
  p_city text default null,
  p_mode public.consultation_type default null,
  p_day integer default null,
  p_sort text default 'match',
  p_limit integer default 24,
  p_offset integer default 0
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
  limit least(greatest(coalesce(p_limit, 24), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

create or replace function public.get_doctor_profile(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'doctor_id', d.doctor_id,
    'slug', d.slug,
    'display_name', d.display_name,
    'professional_title', d.professional_title,
    'biography', d.public_biography,
    'experience_years', d.experience_years,
    'training_country', d.training_country,
    'practice_location', d.practice_location,
    'languages', d.languages,
    'consultation_fee', d.consultation_fee,
    'consultation_types', d.consultation_types,
    'is_demo', d.is_demo,
    'is_verified', d.is_verified,
    'demo_rating', d.demo_rating,
    'demo_review_count', d.demo_review_count,
    'specialties', coalesce((
      select jsonb_agg(jsonb_build_object('slug', sp.slug, 'name', sp.name, 'is_primary', s.is_primary) order by s.is_primary desc, sp.name)
      from public.doctor_specializations s join public.specializations sp on sp.id = s.specialization_id
      where s.doctor_id = d.doctor_id), '[]'::jsonb),
    'qualifications', coalesce((
      select jsonb_agg(jsonb_build_object('qualification', q.qualification, 'institution', q.institution_name,
        'country', q.institution_country, 'year', q.completion_year, 'is_demo', q.is_demo) order by q.completion_year)
      from public.doctor_qualifications q where q.doctor_id = d.doctor_id), '[]'::jsonb),
    'availability', coalesce((
      select jsonb_agg(jsonb_build_object('day_of_week', a.day_of_week, 'start', to_char(a.start_time, 'HH24:MI'),
        'end', to_char(a.end_time, 'HH24:MI'), 'slot_minutes', a.slot_duration_minutes, 'type', a.consultation_type,
        'clinic', case when c.id is null then null else jsonb_build_object('name', c.name, 'city', c.city, 'area', c.area, 'is_demo', c.is_demo) end)
        order by a.day_of_week, a.start_time)
      from public.doctor_availability a left join public.clinic_locations c on c.id = a.clinic_location_id
      where a.doctor_id = d.doctor_id and a.is_active), '[]'::jsonb),
    'procedures', coalesce((
      select jsonb_agg(jsonb_build_object('name', p.procedure_name, 'is_demo', p.is_demo,
        'metrics', (select jsonb_agg(jsonb_build_object('total_cases', m.total_cases, 'successful_outcomes', m.successful_outcomes,
          'outcome_definition', m.outcome_definition, 'reporting_start', m.reporting_start, 'reporting_end', m.reporting_end,
          'source', m.source_description, 'source_url', m.source_url, 'verification_status', m.verification_status, 'is_demo', m.is_demo))
          from public.doctor_outcome_metrics m where m.procedure_id = p.id)) order by p.procedure_name)
      from public.doctor_procedures p where p.doctor_id = d.doctor_id), '[]'::jsonb),
    'verified_reviews', jsonb_build_object(
      'count', (select count(*) from public.doctor_reviews r where r.doctor_id = d.doctor_id and r.is_verified),
      'average', (select round(avg(r.rating)::numeric, 1) from public.doctor_reviews r where r.doctor_id = d.doctor_id and r.is_verified),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('rating', r.rating, 'text', r.review_text, 'created_at', r.created_at) order by r.created_at desc)
        from (select * from public.doctor_reviews r2 where r2.doctor_id = d.doctor_id and r2.is_verified order by r2.created_at desc limit 5) r), '[]'::jsonb)
    )
  )
  from public.doctor_directory_profiles d
  where d.slug = p_slug and d.publication_status = 'published';
$$;

grant execute on function
  public.search_doctors(text, text[], text, public.consultation_type, integer, text, integer, integer),
  public.get_doctor_profile(text)
to anon, authenticated;
