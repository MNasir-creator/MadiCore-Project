-- MediCore — 04: inventory ledger, billing, communications, documents

-- ---------------------------------------------------------------------------
-- I. Pharmacy and inventory
-- ---------------------------------------------------------------------------
create table public.medicines (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  generic_name text,
  category text,
  manufacturer text,
  reorder_level integer not null default 10 check (reorder_level >= 0),
  created_at timestamptz not null default now(),
  unique (name, manufacturer)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  contact_person text,
  phone text,
  address text
);

create table public.inventory_batches (
  id uuid primary key default gen_random_uuid(),
  medicine_id uuid not null references public.medicines (id) on delete restrict,
  supplier_id uuid references public.suppliers (id) on delete set null,
  batch_number text not null,
  expiry_date date not null,
  purchase_price numeric(10, 2) not null check (purchase_price >= 0),
  selling_price numeric(10, 2) not null check (selling_price >= 0),
  created_at timestamptz not null default now(),
  unique (medicine_id, batch_number)
);
create index inventory_batches_expiry_idx on public.inventory_batches (expiry_date);

-- The ledger is the source of truth for stock. No quantity column exists to drift.
create table public.inventory_transactions (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.inventory_batches (id) on delete restrict,
  transaction_type public.inventory_txn_type not null,
  quantity_change integer not null check (quantity_change <> 0),
  reference_number text,
  performed_by uuid references public.profiles (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  check (
    (transaction_type in ('purchase', 'return') and quantity_change > 0)
    or (transaction_type in ('dispense', 'expiry_writeoff') and quantity_change < 0)
    or transaction_type = 'adjustment'
  ),
  check (transaction_type <> 'adjustment' or notes is not null)
);
create index inventory_transactions_batch_idx on public.inventory_transactions (batch_id, created_at);

create or replace function private.prevent_negative_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_balance bigint;
begin
  -- Serialise ledger writes per batch so concurrent dispenses can't both pass the check.
  perform 1 from public.inventory_batches where id = new.batch_id for update;
  select coalesce(sum(quantity_change), 0) into v_balance
  from public.inventory_transactions where batch_id = new.batch_id;
  if v_balance + new.quantity_change < 0 then
    raise exception 'insufficient stock in batch (available %, requested %)', v_balance, -new.quantity_change
      using errcode = '23514';
  end if;
  new.performed_by := coalesce(new.performed_by, (select auth.uid()));
  return new;
end;
$$;
create trigger inventory_transactions_no_negative before insert on public.inventory_transactions
  for each row execute function private.prevent_negative_stock();

-- Ledger rows are immutable: corrections are new adjustment rows.
create or replace function private.forbid_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% rows are append-only', tg_table_name using errcode = '42501';
end;
$$;
create trigger inventory_transactions_append_only before update or delete on public.inventory_transactions
  for each row execute function private.forbid_change();
create trigger audit_logs_append_only before update or delete on public.audit_logs
  for each row execute function private.forbid_change();

create view public.inventory_stock
with (security_invoker = true) as
select
  b.id as batch_id,
  b.medicine_id,
  m.name as medicine_name,
  m.generic_name,
  m.category,
  m.reorder_level,
  b.batch_number,
  b.expiry_date,
  b.selling_price,
  coalesce(sum(t.quantity_change), 0)::integer as quantity,
  b.expiry_date < (now() at time zone 'Asia/Karachi')::date as is_expired
from public.inventory_batches b
join public.medicines m on m.id = b.medicine_id
left join public.inventory_transactions t on t.batch_id = b.id
group by b.id, m.id;

-- ---------------------------------------------------------------------------
-- J. Billing
-- ---------------------------------------------------------------------------
create sequence public.invoice_number_seq;

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete restrict,
  appointment_id uuid references public.appointments (id) on delete set null,
  invoice_number text not null unique
    default ('INV-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMM') || '-' || lpad(nextval('public.invoice_number_seq')::text, 6, '0')),
  subtotal numeric(12, 2) not null default 0 check (subtotal >= 0),
  tax numeric(12, 2) not null default 0 check (tax >= 0),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  currency text not null default 'PKR' check (currency = 'PKR'),
  payment_status public.payment_status not null default 'unpaid',
  issued_at timestamptz not null default now(),
  due_date date,
  is_demo boolean not null default false,
  check (discount <= subtotal + tax)
);
create index invoices_patient_idx on public.invoices (patient_id, issued_at desc);
create index invoices_status_idx on public.invoices (payment_status);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  total numeric(12, 2) generated always as (quantity * unit_price) stored
);
create index invoice_items_invoice_idx on public.invoice_items (invoice_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete restrict,
  amount numeric(12, 2) not null check (amount > 0),
  method text not null check (method in ('cash', 'card', 'bank_transfer', 'mobile_wallet')),
  transaction_reference text,
  payment_status public.payment_record_status not null default 'recorded',
  recorded_by uuid references public.profiles (id) on delete set null,
  paid_at timestamptz not null default now()
);
create index payments_invoice_idx on public.payments (invoice_id);

-- Totals are always derived on the server: subtotal from items, total and status from payments.
create or replace function private.recalculate_invoice(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_subtotal numeric(12, 2);
  v_paid numeric(12, 2);
  v_inv public.invoices%rowtype;
begin
  select * into v_inv from public.invoices where id = p_invoice_id for update;
  if not found then return; end if;
  select coalesce(sum(total), 0) into v_subtotal from public.invoice_items where invoice_id = p_invoice_id;
  select coalesce(sum(amount), 0) into v_paid from public.payments
    where invoice_id = p_invoice_id and payment_status = 'confirmed';
  update public.invoices
  set subtotal = v_subtotal,
      total = greatest(v_subtotal + v_inv.tax - v_inv.discount, 0),
      amount_paid = v_paid,
      payment_status = case
        when v_inv.payment_status = 'void' then 'void'
        when v_paid <= 0 then 'unpaid'
        when v_paid < greatest(v_subtotal + v_inv.tax - v_inv.discount, 0) then 'partially_paid'
        else 'paid'
      end::public.payment_status
  where id = p_invoice_id;
end;
$$;

create or replace function private.invoice_items_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.recalculate_invoice(coalesce(new.invoice_id, old.invoice_id));
  return null;
end;
$$;
create trigger invoice_items_recalc after insert or update or delete on public.invoice_items
  for each row execute function private.invoice_items_changed();
create trigger payments_recalc after insert or update or delete on public.payments
  for each row execute function private.invoice_items_changed();

-- ---------------------------------------------------------------------------
-- K. Communication
-- ---------------------------------------------------------------------------
create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patient_profiles (id) on delete cascade,
  doctor_id uuid not null references public.doctor_profiles (id) on delete cascade,
  appointment_id uuid references public.appointments (id) on delete set null,
  conversation_status text not null default 'open' check (conversation_status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  unique (patient_id, doctor_id)
);

create table public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  message_content text check (message_content is null or char_length(message_content) <= 4000),
  attachment_path text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (message_content is not null or attachment_path is not null)
);
create index chat_messages_conversation_idx on public.chat_messages (conversation_id, created_at);

create or replace function private.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (
        c.patient_id = private.current_patient_id()
        or c.doctor_id = private.current_doctor_id()
      )
  );
$$;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  message text not null,
  notification_type text not null,
  link_path text check (link_path is null or link_path ~ '^/'),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  email_enabled boolean not null default true,
  sms_enabled boolean not null default false,
  in_app_enabled boolean not null default true
);

create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  channel public.notification_channel not null,
  template_key text not null,
  payload jsonb not null default '{}'::jsonb,
  delivery_status public.outbox_status not null default 'pending',
  attempts integer not null default 0 check (attempts >= 0),
  idempotency_key text not null unique,
  last_error text,
  last_error_at timestamptz,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);
create index notification_outbox_pending_idx on public.notification_outbox (next_attempt_at)
  where delivery_status in ('pending', 'failed');

-- ---------------------------------------------------------------------------
-- N. Documents and contact
-- ---------------------------------------------------------------------------
create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  bucket_id text not null,
  document_type text not null,
  storage_path text not null unique,
  access_classification public.document_classification not null default 'confidential_clinical',
  created_at timestamptz not null default now()
);
create index uploaded_documents_owner_idx on public.uploaded_documents (owner_id);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  email text not null check (char_length(email) <= 254),
  topic text not null check (topic in ('appointments', 'billing', 'doctor_application', 'technical', 'other')),
  message text not null check (char_length(message) between 10 and 2000),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
