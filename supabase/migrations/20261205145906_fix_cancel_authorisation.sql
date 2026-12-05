-- MediCore — 12: SECURITY FIX for cancel_appointment (found by tests/security/booking.test.sql).
-- For a patient, current_doctor_id() is NULL, so "ap.doctor_id = current_doctor_id()" was NULL and
-- NOT (false OR NULL OR false) evaluated to NULL, which IF treats as false: the permission check
-- was skipped and any signed-in patient could cancel another patient's appointment.
-- Every comparison is now NULL-safe and the decision is an explicit boolean.
create or replace function public.cancel_appointment(p_appointment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ap public.appointments%rowtype;
  v_is_patient boolean;
  v_is_doctor boolean;
  v_is_staff boolean;
  v_window integer := private.setting_int('clinic.cancellation_window_hours', 24);
  v_patient_user uuid;
begin
  select * into ap from public.appointments where id = p_appointment_id for update;
  if not found then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;

  v_is_patient := coalesce(ap.patient_id = private.current_patient_id(), false);
  v_is_doctor := coalesce(ap.doctor_id = private.current_doctor_id(), false);
  v_is_staff := coalesce(private.is_staff(), false);
  if not (v_is_patient or v_is_doctor or v_is_staff) then
    raise exception 'Appointment not found.' using errcode = 'P0002';
  end if;
  if ap.status not in ('pending', 'confirmed') then
    raise exception 'This appointment can no longer be cancelled.' using errcode = '22023';
  end if;
  if v_is_patient and not v_is_staff and ap.starts_at < now() + make_interval(hours => v_window) then
    raise exception 'Appointments can only be cancelled online up to % hours before the start. Contact the clinic.', v_window
      using errcode = '22023';
  end if;

  update public.appointments
  set status = 'cancelled',
      cancellation_reason = coalesce(nullif(left(trim(p_reason), 500), ''), 'Cancelled')
  where id = p_appointment_id;

  update public.invoices set payment_status = 'void'
  where appointment_id = p_appointment_id and amount_paid = 0 and payment_status <> 'void';

  select user_id into v_patient_user from public.patient_profiles where id = ap.patient_id;
  perform private.notify(v_patient_user, 'Appointment cancelled',
    to_char(ap.starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/patient/appointments', 'appointment_cancelled',
    'appointment:' || ap.id || ':cancelled', jsonb_build_object('appointment_id', ap.id));
  perform private.notify((select user_id from public.doctor_profiles where id = ap.doctor_id), 'Appointment cancelled',
    to_char(ap.starts_at at time zone 'Asia/Karachi', 'Dy DD Mon, HH12:MI AM'),
    'appointment', '/doctor/appointments', 'appointment_cancelled_doctor',
    'appointment:' || ap.id || ':cancelled:doctor', jsonb_build_object('appointment_id', ap.id));

  perform private.log_audit('appointment.cancel', 'appointment', ap.id, '{}'::jsonb);
end;
$$;

revoke execute on function public.cancel_appointment(uuid, text) from public, anon;
grant execute on function public.cancel_appointment(uuid, text) to authenticated;
