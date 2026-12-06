-- Purchase orders and the prescribing medicine list. Run as postgres; always rolls back.
--   success → ERROR: PHARMACY_TESTS_PASSED: <n> checks
do $$
declare
  ad uuid := gen_random_uuid(); ph uuid := gen_random_uuid(); pa uuid := gen_random_uuid(); dr uuid := gen_random_uuid();
  med uuid; sup uuid; po uuid; item uuid; before int; after int; n int := 0; c int; ok boolean; doc uuid;
begin
  insert into auth.users (id, email, aud, role, raw_user_meta_data, email_confirmed_at) values
    (ad, 'po.admin@test.medicore', 'authenticated', 'authenticated', '{"full_name":"PO Admin"}', now()),
    (ph, 'po.pharm@test.medicore', 'authenticated', 'authenticated', '{"full_name":"PO Pharm"}', now()),
    (pa, 'po.pat@test.medicore', 'authenticated', 'authenticated', '{"full_name":"PO Patient"}', now()),
    (dr, 'po.doc@test.medicore', 'authenticated', 'authenticated',
      '{"signup_type":"doctor_applicant","full_name":"Dr PO","professional_title":"GP","specialization_slug":"general-medicine","license_number":"PMDC-PO"}', now());
  insert into public.user_roles (user_id, role) values (ad, 'admin'), (ph, 'pharmacist');
  select id into med from public.medicines where name = 'Salbutamol 100 mcg inhaler';
  select id into sup from public.suppliers where name = 'Sample Medical Wholesale (demo)';
  execute 'set local role authenticated';

  perform set_config('request.jwt.claims', json_build_object('sub', ad, 'role', 'authenticated')::text, true);
  doc := public.approve_doctor_application((select id from public.doctor_applications where user_id = dr));

  -- doctors see names and availability only
  perform set_config('request.jwt.claims', json_build_object('sub', dr, 'role', 'authenticated')::text, true);
  select count(*) into c from public.medicine_catalogue();
  assert c >= 35, 'doctor sees the medicine list'; n := n + 1;
  assert (select in_stock from public.medicine_catalogue() where id = med), 'availability shown'; n := n + 1;
  select count(*) into c from public.inventory_stock;
  assert c = 0, 'doctor cannot read quantities'; n := n + 1;
  ok := false; begin perform public.pharmacy_add_to_order(med, 10); exception when insufficient_privilege then ok := true; end;
  assert ok, 'doctor cannot order'; n := n + 1;

  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  ok := false; begin perform * from public.medicine_catalogue(); exception when insufficient_privilege then ok := true; end;
  assert ok, 'patients cannot read the list'; n := n + 1;

  -- pharmacist builds, places and receives an order
  perform set_config('request.jwt.claims', json_build_object('sub', ph, 'role', 'authenticated')::text, true);
  po := public.pharmacy_add_to_order(med, 20);
  assert public.pharmacy_add_to_order(med, 10) = po, 'one draft order collects lines'; n := n + 1;
  select id into item from public.purchase_order_items where order_id = po and medicine_id = med;
  assert (select quantity from public.purchase_order_items where id = item) = 30, 'quantities add up'; n := n + 1;
  assert (select unit_cost from public.purchase_order_items where id = item) = 260, 'last cost used'; n := n + 1;
  ok := false; begin perform public.pharmacy_place_order(po, null); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'needs a supplier'; n := n + 1;
  ok := false; begin perform public.pharmacy_receive_order_item(item, 'B1', current_date + 300, 350); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'draft cannot be received'; n := n + 1;
  perform public.pharmacy_place_order(po, sup, 'Urgent');
  assert (select status from public.purchase_orders where id = po) = 'ordered', 'order placed'; n := n + 1;
  ok := false; begin perform public.pharmacy_remove_order_item(item); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'placed order lines are locked'; n := n + 1;
  select coalesce(sum(quantity), 0) into before from public.inventory_stock where medicine_id = med and not is_expired;
  perform public.pharmacy_receive_order_item(item, 'po-b1', current_date + 300, 350);
  select coalesce(sum(quantity), 0) into after from public.inventory_stock where medicine_id = med and not is_expired;
  assert after = before + 30, 'receiving adds stock'; n := n + 1;
  assert (select status from public.purchase_orders where id = po) = 'received', 'order closes when all lines are in'; n := n + 1;
  ok := false; begin perform public.pharmacy_cancel_order(po); exception when invalid_parameter_value then ok := true; end;
  assert ok, 'received order cannot be cancelled'; n := n + 1;
  assert exists (select 1 from public.inventory_transactions t join public.purchase_orders o on o.order_number = t.reference_number where o.id = po), 'ledger references the PO'; n := n + 1;

  -- patients cannot see orders
  perform set_config('request.jwt.claims', json_build_object('sub', pa, 'role', 'authenticated')::text, true);
  select count(*) into c from public.purchase_orders;
  assert c = 0, 'patients see no orders'; n := n + 1;

  execute 'reset role';
  raise exception 'PHARMACY_TESTS_PASSED: % checks', n;
end $$;
