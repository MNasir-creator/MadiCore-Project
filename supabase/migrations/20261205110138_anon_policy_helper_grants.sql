-- MediCore — 08: anonymous visitors evaluate public-read policies that reference identity helpers.
-- For anon these helpers resolve to null/false (auth.uid() is null), so granting EXECUTE is safe
-- and required for the public directory, doctor child tables, metrics and reviews policies.
grant execute on function
  private.current_doctor_id(),
  private.current_patient_id(),
  private.is_staff(),
  private.is_admin()
to anon;
