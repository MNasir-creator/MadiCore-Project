-- MediCore — 16: administration. Staff see contact and billing details, never clinical notes.
-- Roles: admin (everything), receptionist (patients, appointments, billing), pharmacist (stock).

create or replace function private.require_role(p_roles public.app_role[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from unnest(p_roles) r where private.has_role(r)) then
    raise exception 'You don''t have access to this.' using errcode = '42501';
  end if;
end;
$$;
revoke execute on function private.require_role(public.app_role[]) from public;
grant execute on function private.require_role(public.app_role[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Patients (front desk view: identity, contact, account status, bookings, balance)
-- ---------------------------------------------------------------------------
create or replace function public.staff_list_patients(p_search text default null, p_limit integer default 25, p_offset integer default 0)
returns table (
  patient_id uuid,
  user_id uuid,
  full_name text,
  email text,
  phone text,
  city text,
  account_status public.account_status,
  registered_at timestamptz,
  upcoming integer,
  total_appointments integer,
  outstanding numeric,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_role(array['admin', 'receptionist']::public.app_role[]);
  return query
  select pp.id, p.id, p.full_name, u.email::text, p.phone, pp.city, p.account_status, p.created_at,
    (select count(*)::integer from public.appointments a
      where a.patient_id = pp.id and a.status in ('pending', 'confirmed', 'checked_in') and a.starts_at > now()),
    (select count(*)::integer from public.appointments a where a.patient_id = pp.id),
    (select coalesce(sum(i.total - i.amount_paid), 0) from public.invoices i
      where i.patient_id = pp.id and i.payment_status in ('unpaid', 'partially_paid')),
    count(*) over ()
  from public.patient_profiles pp
  join public.profiles p on p.id = pp.user_id
  join auth.users u on u.id = p.id
  where not pp.is_demo
    and (p_search is null or p_search = ''
         or p.full_name ilike '%' || p_search || '%'
         or u.email ilike '%' || p_search || '%'
         or coalesce(p.phone, '') ilike '%' || p_search || '%')
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

-- Names and phone numbers for patient ids the caller can already see through appointments/invoices.
create or replace function public.staff_patient_names(p_ids uuid[])
returns table (patient_id uuid, full_name text, phone text)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_role(array['admin', 'receptionist', 'pharmacist']::public.app_role[]);
  return query
  select pp.id, p.full_name, p.phone
  from public.patient_profiles pp join public.profiles p on p.id = pp.user_id
  where pp.id = any (p_ids);
end;
$$;

-- ---------------------------------------------------------------------------
-- Billing: payments are recorded at the desk and confirmed immediately; reversals keep history.
-- ---------------------------------------------------------------------------
create or replace function public.staff_record_payment(
  p_invoice_id uuid, p_amount numeric, p_method text, p_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  inv public.invoices%rowtype;
  v_id uuid;
begin
  perform private.require_role(array['admin', 'receptionist']::public.app_role[]);
  select * into inv from public.invoices where id = p_invoice_id for update;
  if not found then raise exception 'Invoice not found.' using errcode = 'P0002'; end if;
  if inv.payment_status = 'void' then raise exception 'This invoice is void.' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount above zero.' using errcode = '22023'; end if;
  if p_amount > inv.total - inv.amount_paid then
    raise exception 'That is more than the balance (Rs %).', to_char(inv.total - inv.amount_paid, 'FM999,999,990') using errcode = '22023';
  end if;
  if p_method not in ('cash', 'card', 'bank_transfer', 'mobile_wallet') then
    raise exception 'Choose a payment method.' using errcode = '22023';
  end if;
  insert into public.payments (invoice_id, amount, method, transaction_reference, payment_status, recorded_by)
  values (p_invoice_id, round(p_amount, 2), p_method, nullif(left(trim(coalesce(p_reference, '')), 80), ''), 'confirmed', (select auth.uid()))
  returning id into v_id;
  perform private.log_audit('payment.record', 'invoice', p_invoice_id,
    jsonb_build_object('payment_id', v_id, 'amount', p_amount, 'method', p_method));
  return v_id;
end;
$$;

create or replace function public.staff_reverse_payment(p_payment_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invoice uuid;
begin
  perform private.require_role(array['admin']::public.app_role[]);
  if coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason.' using errcode = '22023'; end if;
  update public.payments set payment_status = 'reversed'
  where id = p_payment_id and payment_status = 'confirmed'
  returning invoice_id into v_invoice;
  if v_invoice is null then raise exception 'Payment not found or already reversed.' using errcode = 'P0002'; end if;
  perform private.log_audit('payment.reverse', 'invoice', v_invoice,
    jsonb_build_object('payment_id', p_payment_id, 'reason', left(p_reason, 300)));
end;
$$;

create or replace function public.staff_void_invoice(p_invoice_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role(array['admin']::public.app_role[]);
  if coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason.' using errcode = '22023'; end if;
  update public.invoices set payment_status = 'void'
  where id = p_invoice_id and amount_paid = 0 and payment_status <> 'void';
  if not found then
    raise exception 'Only an unpaid invoice can be voided. Reverse its payments first.' using errcode = '22023';
  end if;
  perform private.log_audit('invoice.void', 'invoice', p_invoice_id, jsonb_build_object('reason', left(p_reason, 300)));
end;
$$;

-- ---------------------------------------------------------------------------
-- Pharmacy stock (ledger stays append-only; these keep each movement atomic)
-- ---------------------------------------------------------------------------
create or replace function public.pharmacy_receive_stock(
  p_medicine_id uuid, p_supplier_id uuid, p_batch_number text, p_expiry date,
  p_purchase_price numeric, p_selling_price numeric, p_quantity integer, p_reference text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a quantity above zero.' using errcode = '22023'; end if;
  if p_expiry is null or p_expiry <= (now() at time zone 'Asia/Karachi')::date then
    raise exception 'The expiry date must be in the future.' using errcode = '22023';
  end if;
  if coalesce(trim(p_batch_number), '') = '' then raise exception 'Enter the batch number.' using errcode = '22023'; end if;
  insert into public.inventory_batches (medicine_id, supplier_id, batch_number, expiry_date, purchase_price, selling_price)
  values (p_medicine_id, p_supplier_id, upper(trim(p_batch_number)), p_expiry, p_purchase_price, p_selling_price)
  on conflict (medicine_id, batch_number) do update set supplier_id = coalesce(excluded.supplier_id, public.inventory_batches.supplier_id)
  returning id into v_batch;
  if (select expiry_date from public.inventory_batches where id = v_batch) <> p_expiry then
    raise exception 'That batch number already exists with a different expiry date.' using errcode = '22023';
  end if;
  insert into public.inventory_transactions (batch_id, transaction_type, quantity_change, reference_number, performed_by)
  values (v_batch, 'purchase', p_quantity, nullif(left(trim(coalesce(p_reference, '')), 80), ''), (select auth.uid()));
  return v_batch;
end;
$$;

-- Dispenses first-expiry-first-out from unexpired batches. Returns the quantity dispensed.
create or replace function public.pharmacy_dispense(p_medicine_id uuid, p_quantity integer, p_reference text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  b record;
  v_left integer := p_quantity;
  v_take integer;
  v_available integer;
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a quantity above zero.' using errcode = '22023'; end if;
  if coalesce(trim(p_reference), '') = '' then
    raise exception 'Enter the prescription number or another reference.' using errcode = '22023';
  end if;
  select coalesce(sum(s.quantity), 0) into v_available
  from public.inventory_stock s where s.medicine_id = p_medicine_id and not s.is_expired and s.quantity > 0;
  if v_available < p_quantity then
    raise exception 'Only % in date. Nothing was dispensed.', v_available using errcode = '22023';
  end if;
  for b in
    select s.batch_id, s.quantity from public.inventory_stock s
    where s.medicine_id = p_medicine_id and not s.is_expired and s.quantity > 0
    order by s.expiry_date, s.batch_number
  loop
    exit when v_left <= 0;
    v_take := least(v_left, b.quantity);
    insert into public.inventory_transactions (batch_id, transaction_type, quantity_change, reference_number, performed_by)
    values (b.batch_id, 'dispense', -v_take, left(trim(p_reference), 80), (select auth.uid()));
    v_left := v_left - v_take;
  end loop;
  return p_quantity;
end;
$$;

create or replace function public.pharmacy_write_off_expired(p_batch_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.inventory_stock%rowtype;
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  select * into s from public.inventory_stock where batch_id = p_batch_id;
  if not found then raise exception 'Batch not found.' using errcode = 'P0002'; end if;
  if not s.is_expired then raise exception 'This batch has not expired.' using errcode = '22023'; end if;
  if s.quantity <= 0 then return 0; end if;
  insert into public.inventory_transactions (batch_id, transaction_type, quantity_change, reference_number, notes, performed_by)
  values (p_batch_id, 'expiry_writeoff', -s.quantity, 'EXPIRED', 'Expired stock written off', (select auth.uid()));
  return s.quantity;
end;
$$;

-- ---------------------------------------------------------------------------
-- Dashboard and analytics: real aggregates only (demo bookings are counted separately).
-- ---------------------------------------------------------------------------
create or replace function public.admin_overview(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 7), 365);
  v_today date := (now() at time zone 'Asia/Karachi')::date;
  v_from date := v_today - (v_days - 1);
  v_month_start date := date_trunc('month', v_today)::date;
  v_staff boolean := private.has_role('admin') or private.has_role('receptionist');
  v_pharm boolean := private.has_role('admin') or private.has_role('pharmacist');
  out jsonb := '{}'::jsonb;
begin
  perform private.require_role(array['admin', 'receptionist', 'pharmacist']::public.app_role[]);
  out := out || jsonb_build_object('days', v_days, 'from', v_from, 'today', v_today);

  if v_staff then
    out := out || jsonb_build_object(
      'patients', (select count(*) from public.patient_profiles where not is_demo),
      'new_patients', (select count(*) from public.patient_profiles where not is_demo
                         and (created_at at time zone 'Asia/Karachi')::date >= v_from),
      'real_doctors', (select count(*) from public.doctor_profiles where not is_demo),
      'listed_doctors', (select count(*) from public.doctor_directory_profiles where publication_status = 'published'),
      'demo_doctors', (select count(*) from public.doctor_profiles where is_demo),
      'pending_applications', (select count(*) from public.doctor_applications where application_status = 'pending_verification'),
      'appointments_today', (select count(*) from public.appointments
                               where (starts_at at time zone 'Asia/Karachi')::date = v_today and status <> 'cancelled' and not is_demo),
      'demo_appointments_today', (select count(*) from public.appointments
                               where (starts_at at time zone 'Asia/Karachi')::date = v_today and status <> 'cancelled' and is_demo),
      'pending_confirmation', (select count(*) from public.appointments where status = 'pending' and starts_at > now()),
      'revenue_month', (select coalesce(sum(p.amount), 0) from public.payments p
                          where p.payment_status = 'confirmed' and (p.paid_at at time zone 'Asia/Karachi')::date >= v_month_start),
      'outstanding', (select coalesce(sum(total - amount_paid), 0) from public.invoices
                        where payment_status in ('unpaid', 'partially_paid') and not is_demo),
      'appointments_by_day', (
        select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'booked', d.booked, 'completed', d.completed,
                                                     'cancelled', d.cancelled, 'demo', d.demo) order by d.day), '[]'::jsonb)
        from (
          select g.day::date as day,
            count(a.id) filter (where not a.is_demo and a.status not in ('cancelled')) as booked,
            count(a.id) filter (where not a.is_demo and a.status = 'completed') as completed,
            count(a.id) filter (where not a.is_demo and a.status in ('cancelled', 'no_show')) as cancelled,
            count(a.id) filter (where a.is_demo) as demo
          from generate_series(v_from, v_today, interval '1 day') g(day)
          left join public.appointments a on (a.starts_at at time zone 'Asia/Karachi')::date = g.day::date
          group by g.day
        ) d),
      'revenue_by_day', (
        select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'amount', d.amount) order by d.day), '[]'::jsonb)
        from (
          select g.day::date as day, coalesce(sum(p.amount), 0) as amount
          from generate_series(v_from, v_today, interval '1 day') g(day)
          left join public.payments p on p.payment_status = 'confirmed' and (p.paid_at at time zone 'Asia/Karachi')::date = g.day::date
          group by g.day
        ) d),
      'registrations_by_week', (
        select coalesce(jsonb_agg(jsonb_build_object('week', w.week, 'patients', w.n) order by w.week), '[]'::jsonb)
        from (
          select date_trunc('week', g.day)::date as week,
            (select count(*) from public.patient_profiles pp where not pp.is_demo
               and date_trunc('week', (pp.created_at at time zone 'Asia/Karachi'))::date = date_trunc('week', g.day)::date) as n
          from generate_series(v_from, v_today, interval '1 week') g(day)
        ) w),
      'by_specialty', (
        select coalesce(jsonb_agg(jsonb_build_object('specialty', s.name, 'real', s.real_n, 'demo', s.demo_n)
                                  order by s.real_n + s.demo_n desc), '[]'::jsonb)
        from (
          select sp.name, count(*) filter (where not a.is_demo) as real_n, count(*) filter (where a.is_demo) as demo_n
          from public.appointments a
          join public.doctor_specializations ds on ds.doctor_id = a.doctor_id and ds.is_primary
          join public.specializations sp on sp.id = ds.specialization_id
          where (a.starts_at at time zone 'Asia/Karachi')::date between v_from and v_today + 60
          group by sp.name
          order by count(*) desc
          limit 10
        ) s),
      'visit_types', (
        select coalesce(jsonb_object_agg(t.appointment_type::text, t.n), '{}'::jsonb)
        from (select appointment_type, count(*) as n from public.appointments
              where not is_demo and status <> 'cancelled' and (starts_at at time zone 'Asia/Karachi')::date >= v_from
              group by appointment_type) t)
    );
  end if;

  if v_pharm then
    out := out || jsonb_build_object(
      'medicines', (select count(*) from public.medicines),
      'low_stock', (select count(*) from (
                      select m.id from public.medicines m
                      left join public.inventory_stock s on s.medicine_id = m.id and not s.is_expired
                      group by m.id, m.reorder_level
                      having coalesce(sum(s.quantity), 0) <= m.reorder_level) x),
      'expiring_30', (select count(*) from public.inventory_stock
                        where quantity > 0 and not is_expired and expiry_date <= v_today + 30),
      'expired_with_stock', (select count(*) from public.inventory_stock where quantity > 0 and is_expired),
      'stock_value', (select coalesce(sum(s.quantity * b.purchase_price), 0) from public.inventory_stock s
                        join public.inventory_batches b on b.id = s.batch_id where s.quantity > 0 and not s.is_expired),
      'top_dispensed', (
        select coalesce(jsonb_agg(jsonb_build_object('medicine', x.name, 'quantity', x.q) order by x.q desc), '[]'::jsonb)
        from (
          select m.name, -sum(t.quantity_change) as q
          from public.inventory_transactions t
          join public.inventory_batches b on b.id = t.batch_id
          join public.medicines m on m.id = b.medicine_id
          where t.transaction_type = 'dispense' and (t.created_at at time zone 'Asia/Karachi')::date >= v_from
          group by m.name order by q desc limit 8
        ) x)
    );
  end if;
  return out;
end;
$$;

-- ---------------------------------------------------------------------------
-- Team: admins grant or remove staff roles by email (never the doctor role).
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_staff()
returns table (user_id uuid, full_name text, email text, roles public.app_role[], account_status public.account_status)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  perform private.require_admin();
  return query
  select p.id, p.full_name, u.email::text,
         array_agg(ur.role order by ur.role), p.account_status
  from public.user_roles ur
  join public.profiles p on p.id = ur.user_id
  join auth.users u on u.id = p.id
  where ur.role in ('admin', 'receptionist', 'pharmacist')
  group by p.id, u.email
  order by p.full_name;
end;
$$;

create or replace function public.admin_grant_staff_role(p_email text, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  perform private.require_admin();
  if p_role not in ('receptionist', 'pharmacist', 'admin') then
    raise exception 'Only staff roles can be granted here.' using errcode = '22023';
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) and email_confirmed_at is not null;
  if v_user is null then
    raise exception 'No confirmed account with that email. Ask them to register and confirm their email first.' using errcode = 'P0002';
  end if;
  insert into public.user_roles (user_id, role) values (v_user, p_role) on conflict do nothing;
  perform private.log_audit('role.grant', 'profile', v_user, jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.admin_remove_staff_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_admin();
  if p_role not in ('receptionist', 'pharmacist', 'admin') then
    raise exception 'Only staff roles can be removed here.' using errcode = '22023';
  end if;
  if p_user_id = (select auth.uid()) and p_role = 'admin' then
    raise exception 'You can''t remove your own administrator role.' using errcode = '42501';
  end if;
  if p_role = 'admin' and (select count(*) from public.user_roles where role = 'admin') <= 1 then
    raise exception 'There must always be at least one administrator.' using errcode = '22023';
  end if;
  delete from public.user_roles where user_id = p_user_id and role = p_role;
  perform private.log_audit('role.revoke', 'profile', p_user_id, jsonb_build_object('role', p_role));
end;
$$;

-- ---------------------------------------------------------------------------
-- Prescriptions: the prescriber can void a finalised prescription (with a reason) and reissue.
-- ---------------------------------------------------------------------------
create or replace function public.void_prescription(p_prescription_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  rx public.prescriptions%rowtype;
begin
  select * into rx from public.prescriptions where id = p_prescription_id for update;
  if not found or rx.doctor_id is distinct from private.current_doctor_id() then
    raise exception 'Prescription not found.' using errcode = 'P0002';
  end if;
  if rx.status <> 'finalized' then raise exception 'Only a finalised prescription can be voided.' using errcode = '22023'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Give a reason.' using errcode = '22023'; end if;
  update public.prescriptions set status = 'void' where id = p_prescription_id;
  perform private.notify((select user_id from public.patient_profiles where id = rx.patient_id),
    'Prescription withdrawn', 'Your doctor has withdrawn a prescription. Sign in for details.',
    'prescription', '/patient/prescriptions', 'prescription_void',
    'prescription:' || rx.id || ':void', jsonb_build_object('prescription_id', rx.id));
  perform private.log_audit('prescription.void', 'prescription', rx.id, jsonb_build_object('reason', left(p_reason, 300)));
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke execute on function
  public.staff_list_patients(text, integer, integer),
  public.staff_patient_names(uuid[]),
  public.staff_record_payment(uuid, numeric, text, text),
  public.staff_reverse_payment(uuid, text),
  public.staff_void_invoice(uuid, text),
  public.pharmacy_receive_stock(uuid, uuid, text, date, numeric, numeric, integer, text),
  public.pharmacy_dispense(uuid, integer, text),
  public.pharmacy_write_off_expired(uuid),
  public.admin_overview(integer),
  public.admin_list_staff(),
  public.admin_grant_staff_role(text, public.app_role),
  public.admin_remove_staff_role(uuid, public.app_role),
  public.void_prescription(uuid, text)
from public, anon;
grant execute on function
  public.staff_list_patients(text, integer, integer),
  public.staff_patient_names(uuid[]),
  public.staff_record_payment(uuid, numeric, text, text),
  public.staff_reverse_payment(uuid, text),
  public.staff_void_invoice(uuid, text),
  public.pharmacy_receive_stock(uuid, uuid, text, date, numeric, numeric, integer, text),
  public.pharmacy_dispense(uuid, integer, text),
  public.pharmacy_write_off_expired(uuid),
  public.admin_overview(integer),
  public.admin_list_staff(),
  public.admin_grant_staff_role(text, public.app_role),
  public.admin_remove_staff_role(uuid, public.app_role),
  public.void_prescription(uuid, text)
to authenticated;
