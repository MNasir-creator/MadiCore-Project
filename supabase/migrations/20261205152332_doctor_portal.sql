-- MediCore — 13: doctor portal functions and patient visibility of their own doctors.

-- ---------------------------------------------------------------------------
-- Patients can see the directory entry of any doctor they have an appointment with,
-- even before that profile is published. (Definer helper so anonymous visitors, who
-- have no access to appointments, can still evaluate the policy.)
-- ---------------------------------------------------------------------------
create or replace function private.is_patient_of(p_doctor_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.appointments a
    where a.doctor_id = p_doctor_id and a.patient_id = private.current_patient_id()
  );
$$;
revoke execute on function private.is_patient_of(uuid) from public;
grant execute on function private.is_patient_of(uuid) to anon, authenticated;

drop policy if exists directory_public_read on public.doctor_directory_profiles;
create policy directory_public_read on public.doctor_directory_profiles for select to anon, authenticated
using (
  publication_status = 'published'
  or doctor_id = (select private.current_doctor_id())
  or (select private.is_staff())
  or private.is_patient_of(doctor_id)
);

-- ---------------------------------------------------------------------------
-- Doctor (or staff) moves an appointment through its lifecycle.
-- Cancellation stays in cancel_appointment. Transition rules live in the table trigger.
-- ---------------------------------------------------------------------------
create or replace function public.doctor_set_appointment_status(p_appointment_id uuid, p_status public.appointment_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ap public.appointments%rowtype;
  v_allowed boolean;
  v_patient_user uuid;
begin
  if p_status not in ('confirmed', 'checked_in', 'completed', 'no_show') then
    raise exception 'Use cancel_appointment to cancel.' using errcode = '22023';
  end if;

  select * into ap from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;
  v_allowed := coalesce(ap.doctor_id = private.current_doctor_id(), false) or coalesce(private.is_staff(), false);
  if not v_allowed then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  if p_status in ('checked_in', 'completed', 'no_show') and ap.starts_at > now() + interval '30 minutes' then
    raise exception 'You can only check in, complete or mark a no-show once the appointment time has arrived.'
      using errcode = '22023';
  end if;

  update public.appointments set status = p_status where id = ap.id; -- trigger rejects invalid transitions

  if p_status = 'confirmed' then
    select user_id into v_patient_user from public.patient_profiles where id = ap.patient_id;
    perform private.notify(v_patient_user, 'Appointment confirmed',
      to_char(ap.starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
      'appointment', '/patient/appointments', 'appointment_confirmed',
      'appointment:' || ap.id || ':confirmed', jsonb_build_object('appointment_id', ap.id));
  end if;

  perform private.log_audit('appointment.status', 'appointment', ap.id, jsonb_build_object('status', p_status));
end;
$$;

-- ---------------------------------------------------------------------------
-- Finalise a prescription: from then on it is locked (guard trigger). The patient is told a
-- prescription is ready, without medicine names.
-- ---------------------------------------------------------------------------
create or replace function public.finalize_prescription(p_prescription_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rx public.prescriptions%rowtype;
  v_patient_user uuid;
begin
  select * into rx from public.prescriptions where id = p_prescription_id for update;
  if not found or not coalesce(rx.doctor_id = private.current_doctor_id(), false) then
    raise exception 'Prescription not found.' using errcode = 'P0002';
  end if;
  if rx.status <> 'draft' then
    raise exception 'This prescription is already finalised.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.prescription_items where prescription_id = rx.id) then
    raise exception 'Add at least one medicine before finalising.' using errcode = '22023';
  end if;

  update public.prescriptions set status = 'finalized' where id = rx.id;

  select user_id into v_patient_user from public.patient_profiles where id = rx.patient_id;
  perform private.notify(v_patient_user, 'New prescription available', 'Sign in to view and download it.',
    'prescription', '/patient/prescriptions', 'prescription_ready',
    'prescription:' || rx.id || ':finalized', jsonb_build_object('prescription_id', rx.id));
  perform private.log_audit('prescription.finalize', 'prescription', rx.id, '{}'::jsonb);
end;
$$;

revoke execute on function
  public.doctor_set_appointment_status(uuid, public.appointment_status),
  public.finalize_prescription(uuid)
from public, anon;
grant execute on function
  public.doctor_set_appointment_status(uuid, public.appointment_status),
  public.finalize_prescription(uuid)
to authenticated;
