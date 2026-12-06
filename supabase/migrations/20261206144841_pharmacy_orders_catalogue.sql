-- MediCore — 18: purchase orders, a doctor-facing medicine list, and sample starter stock.

-- ---------------------------------------------------------------------------
-- Purchase orders: pharmacy/admin collect medicines to reorder, place the order with a supplier,
-- and receive each line into stock as a batch (the ledger stays the source of truth).
-- ---------------------------------------------------------------------------
create sequence if not exists public.purchase_order_number_seq;

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique
    default ('PO-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMM') || '-' || lpad(nextval('public.purchase_order_number_seq')::text, 5, '0')),
  supplier_id uuid references public.suppliers (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'ordered', 'received', 'cancelled')),
  notes text check (notes is null or char_length(notes) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  ordered_at timestamptz,
  received_at timestamptz,
  check (status <> 'ordered' or ordered_at is not null)
);
create unique index purchase_orders_one_draft on public.purchase_orders ((true)) where status = 'draft';

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.purchase_orders (id) on delete cascade,
  medicine_id uuid not null references public.medicines (id) on delete restrict,
  quantity integer not null check (quantity > 0 and quantity <= 100000),
  unit_cost numeric(10, 2) not null default 0 check (unit_cost >= 0),
  received_quantity integer not null default 0 check (received_quantity >= 0),
  received_batch_id uuid references public.inventory_batches (id) on delete set null,
  unique (order_id, medicine_id)
);
create index purchase_order_items_order_idx on public.purchase_order_items (order_id);

alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
grant select on public.purchase_orders, public.purchase_order_items to authenticated;
create policy purchase_orders_read on public.purchase_orders for select to authenticated
  using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));
create policy purchase_order_items_read on public.purchase_order_items for select to authenticated
  using ((select private.has_role('pharmacist'::public.app_role)) or (select private.is_admin()));
-- All writes go through the functions below.

create or replace function public.pharmacy_add_to_order(p_medicine_id uuid, p_quantity integer, p_unit_cost numeric default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order uuid;
  v_cost numeric;
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  if p_quantity is null or p_quantity <= 0 then raise exception 'Enter a quantity above zero.' using errcode = '22023'; end if;
  if not exists (select 1 from public.medicines where id = p_medicine_id) then
    raise exception 'Medicine not found.' using errcode = 'P0002';
  end if;
  select id into v_order from public.purchase_orders where status = 'draft' for update;
  if v_order is null then
    insert into public.purchase_orders (created_by) values ((select auth.uid())) returning id into v_order;
  end if;
  -- default cost: the last price paid for this medicine
  v_cost := coalesce(p_unit_cost, (select b.purchase_price from public.inventory_batches b
                                   where b.medicine_id = p_medicine_id order by b.created_at desc limit 1), 0);
  insert into public.purchase_order_items (order_id, medicine_id, quantity, unit_cost)
  values (v_order, p_medicine_id, p_quantity, v_cost)
  on conflict (order_id, medicine_id) do update
    set quantity = public.purchase_order_items.quantity + excluded.quantity;
  return v_order;
end;
$$;

create or replace function public.pharmacy_remove_order_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  delete from public.purchase_order_items i
  using public.purchase_orders o
  where i.id = p_item_id and o.id = i.order_id and o.status = 'draft';
  if not found then raise exception 'Only lines on the draft order can be removed.' using errcode = '22023'; end if;
end;
$$;

create or replace function public.pharmacy_place_order(p_order_id uuid, p_supplier_id uuid, p_notes text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  if p_supplier_id is null or not exists (select 1 from public.suppliers where id = p_supplier_id) then
    raise exception 'Choose a supplier.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.purchase_order_items where order_id = p_order_id) then
    raise exception 'Add at least one medicine first.' using errcode = '22023';
  end if;
  update public.purchase_orders
  set status = 'ordered', supplier_id = p_supplier_id, ordered_at = now(), notes = nullif(left(trim(coalesce(p_notes, '')), 500), '')
  where id = p_order_id and status = 'draft';
  if not found then raise exception 'Only a draft order can be placed.' using errcode = '22023'; end if;
  perform private.log_audit('purchase_order.place', 'purchase_order', p_order_id, '{}'::jsonb);
end;
$$;

create or replace function public.pharmacy_cancel_order(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  update public.purchase_orders set status = 'cancelled'
  where id = p_order_id and status in ('draft', 'ordered')
    and not exists (select 1 from public.purchase_order_items where order_id = p_order_id and received_quantity > 0);
  if not found then raise exception 'This order can no longer be cancelled.' using errcode = '22023'; end if;
  perform private.log_audit('purchase_order.cancel', 'purchase_order', p_order_id, '{}'::jsonb);
end;
$$;

-- Receives one line into stock as a new batch; the order closes when every line is in.
create or replace function public.pharmacy_receive_order_item(
  p_item_id uuid, p_batch_number text, p_expiry date, p_selling_price numeric
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  it public.purchase_order_items%rowtype;
  po public.purchase_orders%rowtype;
  v_batch uuid;
begin
  perform private.require_role(array['admin', 'pharmacist']::public.app_role[]);
  select * into it from public.purchase_order_items where id = p_item_id for update;
  if not found then raise exception 'Order line not found.' using errcode = 'P0002'; end if;
  select * into po from public.purchase_orders where id = it.order_id for update;
  if po.status <> 'ordered' then raise exception 'Only placed orders can be received.' using errcode = '22023'; end if;
  if it.received_quantity >= it.quantity then raise exception 'This line is already received.' using errcode = '22023'; end if;

  v_batch := public.pharmacy_receive_stock(it.medicine_id, po.supplier_id, p_batch_number, p_expiry,
                                           it.unit_cost, p_selling_price, it.quantity - it.received_quantity, po.order_number);
  update public.purchase_order_items set received_quantity = quantity, received_batch_id = v_batch where id = it.id;
  if not exists (select 1 from public.purchase_order_items where order_id = po.id and received_quantity < quantity) then
    update public.purchase_orders set status = 'received', received_at = now() where id = po.id;
  end if;
  return v_batch;
end;
$$;

-- ---------------------------------------------------------------------------
-- Medicine list for prescribing: names and whether the clinic pharmacy has it in date.
-- Doctors see availability, never quantities, prices or batches.
-- ---------------------------------------------------------------------------
create or replace function public.medicine_catalogue()
returns table (id uuid, name text, generic_name text, category text, in_stock boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if private.current_doctor_id() is null
     and not (private.has_role('admin') or private.has_role('pharmacist')) then
    raise exception 'You don''t have access to this.' using errcode = '42501';
  end if;
  return query
  select m.id, m.name, m.generic_name, m.category,
         coalesce((select sum(s.quantity) from public.inventory_stock s
                   where s.medicine_id = m.id and not s.is_expired), 0) > 0
  from public.medicines m
  order by m.name;
end;
$$;

revoke execute on function
  public.pharmacy_add_to_order(uuid, integer, numeric),
  public.pharmacy_remove_order_item(uuid),
  public.pharmacy_place_order(uuid, uuid, text),
  public.pharmacy_cancel_order(uuid),
  public.pharmacy_receive_order_item(uuid, text, date, numeric),
  public.medicine_catalogue()
from public, anon;
grant execute on function
  public.pharmacy_add_to_order(uuid, integer, numeric),
  public.pharmacy_remove_order_item(uuid),
  public.pharmacy_place_order(uuid, uuid, text),
  public.pharmacy_cancel_order(uuid),
  public.pharmacy_receive_order_item(uuid, text, date, numeric),
  public.medicine_catalogue()
to authenticated;

-- ---------------------------------------------------------------------------
-- Sample starter stock (generic names, commonly used medicines). Quantities and prices are
-- sample figures for demonstration, recorded against "Sample stock" references so they are easy
-- to tell apart and to remove.
-- ---------------------------------------------------------------------------
insert into public.suppliers (name, contact_person, phone, address) values
  ('Sample Pharma Distributors (demo)', 'Sample contact', null, 'Sample address, Rawalpindi'),
  ('Sample Medical Wholesale (demo)', 'Sample contact', null, 'Sample address, Islamabad')
on conflict (name) do nothing;

with meds(name, generic_name, category, reorder_level) as (values
  ('Paracetamol 500 mg tablets', 'Paracetamol', 'Pain and fever', 200),
  ('Paracetamol 120 mg/5 ml syrup', 'Paracetamol', 'Pain and fever', 40),
  ('Ibuprofen 400 mg tablets', 'Ibuprofen', 'Pain and fever', 150),
  ('Mefenamic acid 250 mg capsules', 'Mefenamic acid', 'Pain and fever', 80),
  ('Amoxicillin 500 mg capsules', 'Amoxicillin', 'Antibiotic', 150),
  ('Amoxicillin + clavulanic acid 625 mg tablets', 'Co-amoxiclav', 'Antibiotic', 100),
  ('Azithromycin 500 mg tablets', 'Azithromycin', 'Antibiotic', 60),
  ('Ciprofloxacin 500 mg tablets', 'Ciprofloxacin', 'Antibiotic', 60),
  ('Metronidazole 400 mg tablets', 'Metronidazole', 'Antibiotic', 80),
  ('Cefixime 400 mg capsules', 'Cefixime', 'Antibiotic', 50),
  ('Omeprazole 20 mg capsules', 'Omeprazole', 'Stomach and digestion', 150),
  ('Esomeprazole 40 mg tablets', 'Esomeprazole', 'Stomach and digestion', 80),
  ('Domperidone 10 mg tablets', 'Domperidone', 'Stomach and digestion', 60),
  ('Oral rehydration salts sachets', 'ORS', 'Stomach and digestion', 100),
  ('Loperamide 2 mg capsules', 'Loperamide', 'Stomach and digestion', 40),
  ('Cetirizine 10 mg tablets', 'Cetirizine', 'Allergy', 100),
  ('Loratadine 10 mg tablets', 'Loratadine', 'Allergy', 60),
  ('Salbutamol 100 mcg inhaler', 'Salbutamol', 'Breathing', 30),
  ('Montelukast 10 mg tablets', 'Montelukast', 'Breathing', 50),
  ('Metformin 500 mg tablets', 'Metformin', 'Diabetes', 200),
  ('Glimepiride 2 mg tablets', 'Glimepiride', 'Diabetes', 80),
  ('Amlodipine 5 mg tablets', 'Amlodipine', 'Heart and blood pressure', 120),
  ('Losartan 50 mg tablets', 'Losartan', 'Heart and blood pressure', 100),
  ('Bisoprolol 5 mg tablets', 'Bisoprolol', 'Heart and blood pressure', 80),
  ('Atorvastatin 20 mg tablets', 'Atorvastatin', 'Heart and blood pressure', 100),
  ('Aspirin 75 mg tablets', 'Aspirin', 'Heart and blood pressure', 150),
  ('Levothyroxine 50 mcg tablets', 'Levothyroxine', 'Thyroid', 60),
  ('Vitamin D3 50,000 IU capsules', 'Colecalciferol', 'Vitamins', 40),
  ('Calcium + vitamin D tablets', 'Calcium carbonate with vitamin D', 'Vitamins', 80),
  ('Ferrous sulphate 200 mg tablets', 'Iron', 'Vitamins', 80),
  ('Folic acid 5 mg tablets', 'Folic acid', 'Vitamins', 60),
  ('Hydrocortisone 1% cream', 'Hydrocortisone', 'Skin', 20),
  ('Clotrimazole 1% cream', 'Clotrimazole', 'Skin', 20),
  ('Chloramphenicol 0.5% eye drops', 'Chloramphenicol', 'Eyes', 20),
  ('Sertraline 50 mg tablets', 'Sertraline', 'Mental health', 30)
)
insert into public.medicines (name, generic_name, category, manufacturer, reorder_level)
select name, generic_name, category, 'Sample stock', reorder_level from meds
on conflict (name, manufacturer) do nothing;

-- One batch per medicine. A few are deliberately low or close to expiry so the alerts have
-- something to show; quantities are sample figures.
with plan(name, qty, months, cost, price) as (values
  ('Paracetamol 500 mg tablets', 900, 20, 1.2, 2),
  ('Paracetamol 120 mg/5 ml syrup', 25, 14, 85, 120),
  ('Ibuprofen 400 mg tablets', 400, 18, 3, 5),
  ('Mefenamic acid 250 mg capsules', 160, 16, 4, 7),
  ('Amoxicillin 500 mg capsules', 120, 12, 9, 14),
  ('Amoxicillin + clavulanic acid 625 mg tablets', 240, 10, 32, 45),
  ('Azithromycin 500 mg tablets', 90, 15, 38, 55),
  ('Ciprofloxacin 500 mg tablets', 140, 1, 14, 22),
  ('Metronidazole 400 mg tablets', 300, 22, 3, 5),
  ('Cefixime 400 mg capsules', 70, 9, 48, 70),
  ('Omeprazole 20 mg capsules', 500, 20, 6, 10),
  ('Esomeprazole 40 mg tablets', 200, 18, 18, 28),
  ('Domperidone 10 mg tablets', 45, 14, 3, 5),
  ('Oral rehydration salts sachets', 350, 24, 12, 20),
  ('Loperamide 2 mg capsules', 60, 20, 4, 7),
  ('Cetirizine 10 mg tablets', 260, 22, 2.5, 4),
  ('Loratadine 10 mg tablets', 110, 18, 4, 6),
  ('Salbutamol 100 mcg inhaler', 18, 16, 260, 350),
  ('Montelukast 10 mg tablets', 150, 14, 16, 25),
  ('Metformin 500 mg tablets', 700, 24, 2, 3.5),
  ('Glimepiride 2 mg tablets', 200, 20, 9, 14),
  ('Amlodipine 5 mg tablets', 450, 24, 4, 7),
  ('Losartan 50 mg tablets', 320, 20, 9, 14),
  ('Bisoprolol 5 mg tablets', 60, 18, 11, 17),
  ('Atorvastatin 20 mg tablets', 280, 22, 12, 19),
  ('Aspirin 75 mg tablets', 600, 24, 1, 2),
  ('Levothyroxine 50 mcg tablets', 140, 1, 3, 5),
  ('Vitamin D3 50,000 IU capsules', 90, 18, 45, 70),
  ('Calcium + vitamin D tablets', 220, 20, 6, 10),
  ('Ferrous sulphate 200 mg tablets', 70, 20, 2, 3.5),
  ('Folic acid 5 mg tablets', 160, 22, 1.5, 2.5),
  ('Hydrocortisone 1% cream', 35, 15, 140, 190),
  ('Clotrimazole 1% cream', 12, 18, 120, 170),
  ('Chloramphenicol 0.5% eye drops', 30, 8, 95, 130),
  ('Sertraline 50 mg tablets', 80, 20, 14, 22)
),
supplier as (select id from public.suppliers where name = 'Sample Pharma Distributors (demo)'),
ins as (
  insert into public.inventory_batches (medicine_id, supplier_id, batch_number, expiry_date, purchase_price, selling_price)
  select m.id, (select id from supplier), 'SAMPLE-' || upper(substr(md5(m.name), 1, 6)),
         ((now() at time zone 'Asia/Karachi')::date + make_interval(months => p.months))::date, p.cost, p.price
  from plan p join public.medicines m on m.name = p.name and m.manufacturer = 'Sample stock'
  on conflict (medicine_id, batch_number) do nothing
  returning id, medicine_id
)
insert into public.inventory_transactions (batch_id, transaction_type, quantity_change, reference_number, notes)
select ins.id, 'purchase', p.qty, 'SAMPLE-STOCK', 'Sample starter stock for demonstration'
from ins join public.medicines m on m.id = ins.medicine_id join plan p on p.name = m.name;
