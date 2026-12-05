-- MediCore — 14: administrator-controlled doctor-matching weights.
-- The weights live in app_settings('matching.weights'). Changes go through this function so they
-- are validated in the database and recorded in the audit log, with the previous value.

create or replace function public.admin_set_matching_weights(p_weights jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k text;
  v numeric;
  total numeric := 0;
  keys constant text[] := array['specialization', 'qualifications', 'experience', 'availability', 'feedback', 'location'];
  clean jsonb := '{}'::jsonb;
  previous jsonb;
begin
  perform private.require_admin();
  if p_weights is null or jsonb_typeof(p_weights) <> 'object' then
    raise exception 'Weights must be an object.' using errcode = '22023';
  end if;
  for k in select jsonb_object_keys(p_weights) loop
    if not (k = any (keys)) then
      raise exception 'Unknown factor: %', k using errcode = '22023';
    end if;
  end loop;
  foreach k in array keys loop
    if jsonb_typeof(p_weights -> k) is distinct from 'number' then
      raise exception 'Give a number for every factor.' using errcode = '22023';
    end if;
    v := (p_weights ->> k)::numeric;
    if v < 0 or v > 1 then
      raise exception 'Each weight must be between 0%% and 100%%.' using errcode = '22023';
    end if;
    total := total + v;
    clean := clean || jsonb_build_object(k, round(v, 4));
  end loop;
  if abs(total - 1) > 0.001 then
    raise exception 'The weights must add up to 100%%.' using errcode = '22023';
  end if;

  select value into previous from public.app_settings where key = 'matching.weights';
  insert into public.app_settings (key, value, description, updated_by, updated_at)
  values ('matching.weights', clean,
          'Doctor recommendation weights (product-design values, not clinical evidence).',
          (select auth.uid()), now())
  on conflict (key) do update set value = excluded.value, updated_by = excluded.updated_by, updated_at = now();

  perform private.log_audit('settings.matching_weights', 'app_setting', null,
                            jsonb_build_object('previous', previous, 'new', clean));
end;
$$;

revoke execute on function public.admin_set_matching_weights(jsonb) from public, anon;
grant execute on function public.admin_set_matching_weights(jsonb) to authenticated;
