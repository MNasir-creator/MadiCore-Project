-- MediCore — 11: fix ambiguous "ends_at" reference in private.resolve_slot (found by booking tests).
create or replace function private.resolve_slot(
  p_doctor_id uuid,
  p_starts_at timestamptz,
  p_type public.consultation_type,
  out ends_at timestamptz,
  out clinic_location_id uuid
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  local_ts timestamp := p_starts_at at time zone 'Asia/Karachi';
  a public.doctor_availability%rowtype;
  v_end timestamptz;
begin
  if p_starts_at < now() + interval '1 hour' then
    raise exception 'Choose a time at least one hour from now.' using errcode = '22023';
  end if;
  if p_starts_at > now() + make_interval(days => private.setting_int('booking.max_advance_days', 60)) then
    raise exception 'That date is too far ahead to book.' using errcode = '22023';
  end if;

  select * into a
  from public.doctor_availability av
  where av.doctor_id = p_doctor_id
    and av.is_active
    and av.consultation_type = p_type
    and av.day_of_week = extract(dow from local_ts)::integer
    and local_ts::time >= av.start_time
    and local_ts::time + make_interval(mins => av.slot_duration_minutes) <= av.end_time
    and mod(extract(epoch from (local_ts::time - av.start_time))::integer, av.slot_duration_minutes * 60) = 0
  limit 1;

  if not found then
    raise exception 'That time is not in the doctor''s schedule.' using errcode = '22023';
  end if;

  v_end := p_starts_at + make_interval(mins => a.slot_duration_minutes);

  if exists (
    select 1 from public.doctor_time_off t
    where t.doctor_id = p_doctor_id
      and tstzrange(t.starts_at, t.ends_at, '[)') && tstzrange(p_starts_at, v_end, '[)')
  ) then
    raise exception 'The doctor is not available at that time.' using errcode = '22023';
  end if;

  ends_at := v_end;
  clinic_location_id := a.clinic_location_id;
end;
$$;

revoke execute on function private.resolve_slot(uuid, timestamptz, public.consultation_type) from public, anon, authenticated;
