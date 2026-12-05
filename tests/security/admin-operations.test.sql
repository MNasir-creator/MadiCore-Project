-- MediCore administration suite. Run as postgres; always rolls back.
--   success → ERROR: ADMIN_TESTS_PASSED: <n> checks
do $$
declare
  ad uuid := gen_random_uuid(); rc uuid := gen_random_uuid(); ph uuid := gen_random_uuid(); pa uuid := gen_random_uuid();
  dr uuid := gen_random_uuid();
  pa_pid uuid; demo uuid; slot timestamptz; ap uuid; inv uuid; pay uuid; med uuid; sup uuid; b1 uuid; b2 uuid; doc uuid;
  n int := 0; c int; ok boolean; j jsonb; q int;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (ad, 'ao.admin@test.medicore', 'authenticated', 'authenticated', '{"full_name":"AO Admin"}', now()),
    (rc, 'ao.recep@test.medicore', 'authenticated', 'authenticated', '{"full_name":"AO Reception"}', now()),
    (ph, 'ao.pharm@test.medicore', 'authenticated', 'authenticated', '{"full_name":"AO Pharmacist"}', now()),
    (pa, 'ao.pat@test.medicore', 'authenticated', 'authenticated', '{"full_name":"AO Patient","phone":"03001234567"}', now()),
    (dr, 'ao.doc@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr AO","professional_title":"Consultant","specialization_slug":"general-medicine","license_number":"PMDC-AO"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin');
  select id into pa_pid from public.patient_profiles where user_id = pa;
  select doctor_id into demo from public.doctor_directory_profiles where is_demo and 'in_person' = any (consultation_types) limit 1;
  execute 'set local role authenticated';

  -- team management
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  perform public.admin_grant_staff_role('AO.Recep@test.medicore', 'receptionist');
  perform public.admin_grant_staff_role('ao.pharm@test.medicore', 'pharmacist');
  select count(*) into c from public.admin_list_staff() where email like 'ao.%';
  assert c = 3, 'admin lists staff'; n := n + 1;
  ok := false; begin perform public.admin_grant_staff_role('ao.pat@test.medicore', 'doctor'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'doctor role cannot be granted from the team screen'; n := n + 1;
  ok := false; begin perform public.admin_grant_staff_role('nobody@test.medicore', 'pharmacist'); exception when no_data_found then ok := true; end;
  assert ok, 'unknown email refused'; n := n + 1;
  ok := false; begin perform public.admin_remove_staff_role(ad, 'admin'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'admin cannot remove own admin role'; n := n + 1;
  doc := public.approve_doctor_application((select id from public.doctor_applications where user_id = dr));

  perform set_config('request.jwt.claims', json_build_object('sub', rc, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.admin_grant_staff_role('ao.pat@test.medicore', 'admin'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'receptionist cannot grant roles'; n := n + 1;

  -- patient books a demo doctor (gets an invoice)
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select starts_at into slot from public.get_available_slots(demo, 14, 'in_person') where starts_at > now() + interval '2 days' order by starts_at limit 1;
  ap := public.book_appointment(demo, slot, 'in_person');
  select id into inv from public.invoices where appointment_id = ap;
  ok := false; begin perform * from public.staff_list_patients(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patients cannot list patients'; n := n + 1;
  ok := false; begin perform public.staff_record_payment(inv, 100, 'cash'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patients cannot record payments'; n := n + 1;
  ok := false; begin perform public.admin_overview(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patients cannot see the overview'; n := n + 1;

  -- reception: patient list (no clinical data), payments
  perform set_config('request.jwt.claims', json_build_object('sub', rc, 'role', 'authenticated')::text, true);
  select count(*) into c from public.staff_list_patients('zz-no-such-person');
  assert c = 0, 'search filters'; n := n + 1;
  select count(*) into c from public.staff_list_patients('AO Pat');
  assert c = 1, 'reception finds the patient'; n := n + 1;
  assert (select outstanding from public.staff_list_patients('AO Pat')) > 0, 'outstanding balance shown'; n := n + 1;
  select count(*) into c from public.patient_profiles where id = pa_pid;
  assert c = 0, 'reception still cannot read the clinical profile'; n := n + 1;
  assert (select full_name from public.staff_patient_names(array[pa_pid])) = 'AO Patient', 'names for appointments'; n := n + 1;
  ok := false; begin perform public.staff_record_payment(inv, 999999, 'cash'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'overpayment refused'; n := n + 1;
  ok := false; begin perform public.staff_record_payment(inv, 100, 'bitcoin'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'unknown method refused'; n := n + 1;
  pay := public.staff_record_payment(inv, 1000, 'cash', 'RCPT-1');
  assert (select payment_status from public.invoices where id = inv) = 'partially_paid', 'part payment updates the invoice'; n := n + 1;
  ok := false; begin perform public.staff_reverse_payment(pay, 'mistake'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'reception cannot reverse payments'; n := n + 1;
  ok := false; begin perform public.staff_void_invoice(inv, 'test'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'reception cannot void invoices'; n := n + 1;
  j := public.admin_overview(30);
  assert (j ->> 'patients')::int >= 1 and (j ->> 'revenue_month')::numeric >= 1000 and not (j ? 'stock_value'), 'reception overview without stock figures'; n := n + 1;
  ok := false; begin perform public.pharmacy_dispense(gen_random_uuid(), 1, 'X'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'reception cannot move stock'; n := n + 1;

  -- admin: reverse, void
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.staff_void_invoice(inv, 'test'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'paid invoice cannot be voided'; n := n + 1;
  perform public.staff_reverse_payment(pay, 'Recorded on the wrong invoice');
  assert (select payment_status from public.invoices where id = inv) = 'unpaid', 'reversal restores the balance'; n := n + 1;
  perform public.staff_void_invoice(inv, 'Duplicate');
  assert (select payment_status from public.invoices where id = inv) = 'void', 'admin voids an unpaid invoice'; n := n + 1;
  ok := false; begin perform public.staff_record_payment(inv, 10, 'cash'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'no payments on a void invoice'; n := n + 1;
  assert (select count(*) from public.audit_logs where action in ('payment.record', 'payment.reverse', 'invoice.void') and entity_id = inv) = 3, 'billing actions audited'; n := n + 1;

  -- pharmacist: stock
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  insert into public.medicines (name, generic_name, category, manufacturer, reorder_level) values ('AO Amoxil 500', 'Amoxicillin', 'Antibiotic', 'AO Pharma', 20) returning id into med;
  insert into public.suppliers (name) values ('AO Supplies') returning id into sup;
  b1 := public.pharmacy_receive_stock(med, sup, 'b-late', (current_date + 200), 10, 15, 30, 'PO-1');
  b2 := public.pharmacy_receive_stock(med, sup, 'B-SOON', (current_date + 20), 10, 15, 10, 'PO-2');
  assert (select batch_number from public.inventory_batches where id = b1) = 'B-LATE', 'batch numbers normalised'; n := n + 1;
  ok := false; begin perform public.pharmacy_receive_stock(med, sup, 'B-OLD', (current_date - 1), 1, 1, 5); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'expired stock cannot be received'; n := n + 1;
  ok := false; begin perform public.pharmacy_receive_stock(med, sup, 'B-SOON', (current_date + 90), 1, 1, 5); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'same batch with another expiry refused'; n := n + 1;
  q := public.pharmacy_dispense(med, 15, 'RX-TEST');
  assert (select quantity from public.inventory_stock where batch_id = b2) = 0
     and (select quantity from public.inventory_stock where batch_id = b1) = 25, 'dispensing takes the soonest expiry first'; n := n + 1;
  ok := false; begin perform public.pharmacy_dispense(med, 26, 'RX-TEST'); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'cannot dispense more than in stock'; n := n + 1;
  ok := false; begin perform public.pharmacy_dispense(med, 1, ' '); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'dispensing needs a reference'; n := n + 1;
  ok := false; begin perform public.pharmacy_write_off_expired(b1); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'unexpired batch cannot be written off'; n := n + 1;
  j := public.admin_overview(30);
  assert (j ? 'stock_value') and not (j ? 'revenue_month'), 'pharmacist overview has stock, not money'; n := n + 1;
  ok := false; begin perform * from public.staff_list_patients(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'pharmacist cannot list patients'; n := n + 1;

  -- write-off: make a batch expire (as owner), then write off
  execute 'reset role';
  update public.inventory_batches set expiry_date = current_date - 1 where id = b1;
  execute 'set local role authenticated';
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  assert public.pharmacy_write_off_expired(b1) = 25, 'expired stock written off'; n := n + 1;
  assert (select quantity from public.inventory_stock where batch_id = b1) = 0, 'ledger balance is zero'; n := n + 1;

  -- removing a role works and is audited
  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  perform public.admin_remove_staff_role(ph, 'pharmacist');
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  ok := false; begin perform public.pharmacy_dispense(med, 1, 'X'); exception when insufficient_privilege then ok := true; end;
  assert ok, 'removed role loses access immediately'; n := n + 1;

  execute 'reset role';
  raise exception 'ADMIN_TESTS_PASSED: % checks', n;
end;
$$;
