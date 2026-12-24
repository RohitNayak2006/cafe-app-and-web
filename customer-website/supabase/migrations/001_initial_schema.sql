-- =============================================================================
-- Single Shared Database Schema for Cafe Customer Website (Plan 1)
-- & Management App for Cafes and Hotels (Plan 2)
-- =============================================================================
-- Run this migration once in your single shared Supabase project.
-- Both customer-website and management-app connect to this exact schema.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Utility: updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 1. restaurants
-- -----------------------------------------------------------------------------
create table if not exists public.restaurants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  logo_url text,
  theme_colors jsonb not null default jsonb_build_object(
    'primary', '#5C3A21',
    'secondary', '#B85D3B',
    'accent', '#D97706',
    'background', '#FAF5EE',
    'surface', '#FFFFFF',
    'text', '#2A1B12'
  ),
  history_text text not null default '',
  address text,
  phone text,
  currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_restaurants_updated_at on public.restaurants;
create trigger trg_restaurants_updated_at
  before update on public.restaurants
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. staff
-- -----------------------------------------------------------------------------
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  full_name text not null,
  email text not null,
  role text not null check (role in ('owner', 'kitchen', 'waiter')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, restaurant_id)
);

create index if not exists idx_staff_user on public.staff(user_id);
create index if not exists idx_staff_restaurant on public.staff(restaurant_id);

-- -----------------------------------------------------------------------------
-- 3. tables
-- -----------------------------------------------------------------------------
create table if not exists public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_number text not null,
  label text,
  capacity integer not null default 4 check (capacity > 0),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (restaurant_id, table_number)
);

create index if not exists idx_tables_restaurant on public.tables(restaurant_id);

-- -----------------------------------------------------------------------------
-- 4. menu_items
-- -----------------------------------------------------------------------------
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  section text not null,
  section_order integer not null default 0,
  sort_order integer not null default 0,
  photo_url text,
  description text not null default '',
  is_veg boolean not null default true,
  available boolean not null default true,
  todays_special boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_restaurant on public.menu_items(restaurant_id);
create index if not exists idx_menu_items_section on public.menu_items(restaurant_id, section_order, sort_order);

drop trigger if exists trg_menu_items_updated_at on public.menu_items;
create trigger trg_menu_items_updated_at
  before update on public.menu_items
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. customers
-- -----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  phone text not null,
  email text not null unique,
  whatsapp_number text unique,
  coupon_claimed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_user on public.customers(user_id);

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. coupons (UNIQUE WhatsApp number prevents repeat claims across accounts)
-- -----------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  whatsapp_number text not null unique,
  code text not null unique,
  percent numeric(5, 2) not null default 15 check (percent > 0 and percent <= 100),
  used boolean not null default false,
  used_order_id uuid,
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create index if not exists idx_coupons_customer on public.coupons(customer_id);

-- -----------------------------------------------------------------------------
-- 7. orders
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('ORD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete restrict,
  table_number text not null,
  customer_id uuid not null references public.customers(id) on delete restrict,
  status text not null default 'received' check (status in ('received', 'preparing', 'ready', 'served', 'cancelled')),
  subtotal numeric(10, 2) not null default 0 check (subtotal >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  total numeric(10, 2) not null default 0 check (total >= 0),
  coupon_used boolean not null default false,
  coupon_id uuid references public.coupons(id) on delete set null,
  kitchen_note text,
  payment_method text not null default 'cash' check (payment_method in ('upi', 'card', 'cash')),
  payment_status text not null default 'payment_pending' check (payment_status in ('payment_pending', 'paid', 'failed')),
  payment_failure_reason text,
  payment_reference text,
  paid_at timestamptz,
  paid_marked_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_restaurant_created on public.orders(restaurant_id, created_at desc);
create index if not exists idx_orders_customer on public.orders(customer_id, created_at desc);
create index if not exists idx_orders_status on public.orders(restaurant_id, status);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. order_items
-- -----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  item_id uuid not null references public.menu_items(id) on delete restrict,
  item_name text not null,
  quantity integer not null check (quantity > 0),
  price numeric(10, 2) not null check (price >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order on public.order_items(order_id);

-- -----------------------------------------------------------------------------
-- 9. bills
-- -----------------------------------------------------------------------------
create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  bill_number text not null unique default ('BILL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete restrict,
  subtotal numeric(10, 2) not null check (subtotal >= 0),
  discount_amount numeric(10, 2) not null default 0 check (discount_amount >= 0),
  total numeric(10, 2) not null check (total >= 0),
  payment_method text not null check (payment_method in ('upi', 'card', 'cash')),
  payment_status text not null check (payment_status in ('payment_pending', 'paid', 'failed')),
  issued_at timestamptz not null default now()
);

create index if not exists idx_bills_restaurant on public.bills(restaurant_id, issued_at desc);
create index if not exists idx_bills_customer on public.bills(customer_id, issued_at desc);

-- -----------------------------------------------------------------------------
-- 10. service_requests (Call Waiter)
-- -----------------------------------------------------------------------------
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.tables(id) on delete cascade,
  table_number text not null,
  reason text not null check (reason in ('water', 'bill', 'order problem')),
  note text,
  status text not null default 'open' check (status in ('open', 'accepted', 'completed')),
  accepted_by uuid references auth.users(id) on delete set null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_requests_restaurant on public.service_requests(restaurant_id, created_at desc);

drop trigger if exists trg_service_requests_updated_at on public.service_requests;
create trigger trg_service_requests_updated_at
  before update on public.service_requests
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. complaints
-- -----------------------------------------------------------------------------
create table if not exists public.complaints (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  table_number text,
  message text not null,
  status text not null default 'open' check (status in ('open', 'in_review', 'resolved')),
  resolution_note text,
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_complaints_restaurant on public.complaints(restaurant_id, created_at desc);
create index if not exists idx_complaints_order on public.complaints(order_id);

drop trigger if exists trg_complaints_updated_at on public.complaints;
create trigger trg_complaints_updated_at
  before update on public.complaints
  for each row execute function public.set_updated_at();

-- =============================================================================
-- Security Helper Functions (SECURITY DEFINER to avoid recursive RLS)
-- =============================================================================
create or replace function public.is_staff_of(p_restaurant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff s
    where s.user_id = auth.uid()
      and s.restaurant_id = p_restaurant_id
      and s.active = true
  );
$$;

create or replace function public.has_staff_role(p_restaurant_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.staff s
    where s.user_id = auth.uid()
      and s.restaurant_id = p_restaurant_id
      and s.active = true
      and s.role = any(p_roles)
  );
$$;

create or replace function public.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.customers c
  where c.user_id = auth.uid()
  limit 1;
$$;

-- =============================================================================
-- Server-side RPCs for trusted price & payment state integrity
-- =============================================================================

-- Staff marks cash/physical-card orders as paid and issues/updates the bill
create or replace function public.mark_offline_order_paid(
  p_order_id uuid,
  p_payment_method text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
begin
  if p_payment_method not in ('cash', 'card') then
    raise exception 'Offline settlement supports only cash or card.';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found. Refresh the orders list and try again.';
  end if;

  if not public.has_staff_role(v_order.restaurant_id, array['owner', 'waiter']) then
    raise exception 'Only owner or waiter staff for this restaurant can mark orders paid.';
  end if;

  update public.orders
  set
    payment_method = p_payment_method,
    payment_status = 'paid',
    payment_failure_reason = null,
    paid_at = coalesce(paid_at, now()),
    paid_marked_by = auth.uid()
  where id = p_order_id
  returning * into v_order;

  insert into public.bills (
    order_id, restaurant_id, customer_id,
    subtotal, discount_amount, total,
    payment_method, payment_status, issued_at
  )
  values (
    v_order.id, v_order.restaurant_id, v_order.customer_id,
    v_order.subtotal, v_order.discount_amount, v_order.total,
    v_order.payment_method, 'paid', now()
  )
  on conflict (order_id) do update
  set
    payment_method = excluded.payment_method,
    payment_status = 'paid';

  return v_order;
end;
$$;

revoke all on function public.mark_offline_order_paid(uuid, text) from public;
grant execute on function public.mark_offline_order_paid(uuid, text) to authenticated;

-- Paid ONLINE status can ONLY be set by a server function (service_role) after Razorpay confirms
create or replace function public.confirm_online_payment(
  p_order_id uuid,
  p_payment_reference text,
  p_payment_method text default 'upi'
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
begin
  update public.orders
  set
    payment_method = p_payment_method,
    payment_status = 'paid',
    payment_reference = p_payment_reference,
    payment_failure_reason = null,
    paid_at = now()
  where id = p_order_id
  returning * into v_order;

  if not found then
    raise exception 'Order not found for payment confirmation.';
  end if;

  insert into public.bills (
    order_id, restaurant_id, customer_id,
    subtotal, discount_amount, total,
    payment_method, payment_status, issued_at
  )
  values (
    v_order.id, v_order.restaurant_id, v_order.customer_id,
    v_order.subtotal, v_order.discount_amount, v_order.total,
    v_order.payment_method, 'paid', now()
  )
  on conflict (order_id) do update
  set
    payment_method = excluded.payment_method,
    payment_status = 'paid';

  return v_order;
end;
$$;

revoke all on function public.confirm_online_payment(uuid, text, text) from public, anon, authenticated;
grant execute on function public.confirm_online_payment(uuid, text, text) to service_role;

-- Trusted order placement: recomputes prices from menu_items and applies coupon safely
create or replace function public.place_customer_order(
  p_restaurant_id uuid,
  p_table_id uuid,
  p_items jsonb, -- [{"item_id": "uuid", "quantity": 2}]
  p_payment_method text,
  p_kitchen_note text default null,
  p_apply_coupon boolean default true
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_table_number text;
  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_coupon public.coupons;
  v_has_coupon boolean := false;
  v_order public.orders;
  v_elem jsonb;
  v_menu public.menu_items;
  v_qty integer;
begin
  v_customer_id := public.current_customer_id();
  if v_customer_id is null then
    raise exception 'Please sign in with your email OTP before placing an order.';
  end if;

  if p_payment_method not in ('upi', 'card', 'cash') then
    raise exception 'Invalid payment method. Choose UPI, card, or cash.';
  end if;

  select table_number into v_table_number
  from public.tables
  where id = p_table_id and restaurant_id = p_restaurant_id and active = true;
  if not found then
    raise exception 'Invalid table for this restaurant. Please scan the table QR code again.';
  end if;

  if jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'Your cart is empty. Add at least one item before placing an order.';
  end if;

  for v_elem in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_elem->>'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Item quantity must be at least 1.';
    end if;

    select * into v_menu
    from public.menu_items
    where id = (v_elem->>'item_id')::uuid
      and restaurant_id = p_restaurant_id;

    if not found then
      raise exception 'A menu item in your cart no longer exists. Refresh the menu and try again.';
    end if;
    if not v_menu.available then
      raise exception 'Sorry, % is sold out. Remove it from your cart to continue.', v_menu.name;
    end if;

    v_subtotal := v_subtotal + (v_menu.price * v_qty);
  end loop;

  if p_apply_coupon then
    select * into v_coupon
    from public.coupons
    where customer_id = v_customer_id and used = false
    for update;
    if found then
      v_has_coupon := true;
      v_discount := round((v_subtotal * v_coupon.percent) / 100.0, 2);
    end if;
  end if;

  v_total := greatest(0, v_subtotal - v_discount);

  insert into public.orders (
    restaurant_id, table_id, table_number, customer_id,
    status, subtotal, discount_amount, total,
    coupon_used, coupon_id, kitchen_note,
    payment_method, payment_status
  )
  values (
    p_restaurant_id, p_table_id, v_table_number, v_customer_id,
    'received', v_subtotal, v_discount, v_total,
    v_has_coupon, case when v_has_coupon then v_coupon.id else null end,
    p_kitchen_note, p_payment_method, 'payment_pending'
  )
  returning * into v_order;

  for v_elem in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_elem->>'quantity')::integer;
    select * into v_menu
    from public.menu_items
    where id = (v_elem->>'item_id')::uuid
      and restaurant_id = p_restaurant_id;

    insert into public.order_items (order_id, item_id, item_name, quantity, price)
    values (v_order.id, v_menu.id, v_menu.name, v_qty, v_menu.price);
  end loop;

  if v_has_coupon then
    update public.coupons
    set used = true, used_order_id = v_order.id, used_at = now()
    where id = v_coupon.id;
  end if;

  insert into public.bills (
    order_id, restaurant_id, customer_id,
    subtotal, discount_amount, total,
    payment_method, payment_status
  )
  values (
    v_order.id, v_order.restaurant_id, v_order.customer_id,
    v_order.subtotal, v_order.discount_amount, v_order.total,
    v_order.payment_method, v_order.payment_status
  );

  return v_order;
end;
$$;

revoke all on function public.place_customer_order(uuid, uuid, jsonb, text, text, boolean) from public;
grant execute on function public.place_customer_order(uuid, uuid, jsonb, text, text, boolean) to authenticated;

-- Prevent customers from ever setting coupon_claimed back to false
create or replace function public.prevent_coupon_reset()
returns trigger
language plpgsql
as $$
begin
  if old.coupon_claimed = true and new.coupon_claimed = false then
    raise exception 'Coupon claim status cannot be reset.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_coupon_reset on public.customers;
create trigger trg_prevent_coupon_reset
  before update on public.customers
  for each row execute function public.prevent_coupon_reset();

-- =============================================================================
-- Row Level Security (ENABLED ON EVERY TABLE)
-- =============================================================================
alter table public.restaurants enable row level security;
alter table public.staff enable row level security;
alter table public.tables enable row level security;
alter table public.menu_items enable row level security;
alter table public.customers enable row level security;
alter table public.coupons enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.bills enable row level security;
alter table public.service_requests enable row level security;
alter table public.complaints enable row level security;

-- restaurants: public read, owner update only
drop policy if exists "restaurants_public_read" on public.restaurants;
create policy "restaurants_public_read" on public.restaurants
  for select using (true);

drop policy if exists "restaurants_owner_update" on public.restaurants;
create policy "restaurants_owner_update" on public.restaurants
  for update using (public.has_staff_role(id, array['owner']))
  with check (public.has_staff_role(id, array['owner']));

-- staff: staff can read own restaurant team; owner manages staff
drop policy if exists "staff_read_own_or_same_restaurant" on public.staff;
create policy "staff_read_own_or_same_restaurant" on public.staff
  for select using (user_id = auth.uid() or public.is_staff_of(restaurant_id));

drop policy if exists "staff_owner_manage" on public.staff;
create policy "staff_owner_manage" on public.staff
  for all using (public.has_staff_role(restaurant_id, array['owner']))
  with check (public.has_staff_role(restaurant_id, array['owner']));

-- tables: public read (for QR lookup), owner manages tables
drop policy if exists "tables_public_read" on public.tables;
create policy "tables_public_read" on public.tables
  for select using (true);

drop policy if exists "tables_owner_manage" on public.tables;
create policy "tables_owner_manage" on public.tables
  for all using (public.has_staff_role(restaurant_id, array['owner']))
  with check (public.has_staff_role(restaurant_id, array['owner']));

-- menu_items: public read, owner manages menu items
drop policy if exists "menu_items_public_read" on public.menu_items;
create policy "menu_items_public_read" on public.menu_items
  for select using (true);

drop policy if exists "menu_items_owner_manage" on public.menu_items;
create policy "menu_items_owner_manage" on public.menu_items
  for all using (public.has_staff_role(restaurant_id, array['owner']))
  with check (public.has_staff_role(restaurant_id, array['owner']));

-- customers: customer manages own row; staff can read customers who ordered at their restaurant
drop policy if exists "customers_self_select" on public.customers;
create policy "customers_self_select" on public.customers
  for select using (
    user_id = auth.uid()
    or exists (
      select 1 from public.orders o
      where o.customer_id = customers.id
        and public.is_staff_of(o.restaurant_id)
    )
  );

drop policy if exists "customers_self_insert" on public.customers;
create policy "customers_self_insert" on public.customers
  for insert with check (user_id = auth.uid());

drop policy if exists "customers_self_update" on public.customers;
create policy "customers_self_update" on public.customers
  for update using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- coupons: customer sees/creates own first coupon only; never updates used/percent directly
drop policy if exists "coupons_self_select" on public.coupons;
create policy "coupons_self_select" on public.coupons
  for select using (customer_id = public.current_customer_id());

drop policy if exists "coupons_self_insert" on public.coupons;
create policy "coupons_self_insert" on public.coupons
  for insert with check (customer_id = public.current_customer_id() and used = false and percent = 15);

-- orders: customer sees own orders; staff reads/updates orders of their restaurant only
-- Note: online paid status is blocked from direct customer updates (only service_role confirm_online_payment)
drop policy if exists "orders_select_customer_or_staff" on public.orders;
create policy "orders_select_customer_or_staff" on public.orders
  for select using (
    customer_id = public.current_customer_id()
    or public.is_staff_of(restaurant_id)
  );

drop policy if exists "orders_staff_update" on public.orders;
create policy "orders_staff_update" on public.orders
  for update using (public.is_staff_of(restaurant_id))
  with check (public.is_staff_of(restaurant_id));

-- order_items: readable by owning customer or restaurant staff
drop policy if exists "order_items_select_customer_or_staff" on public.order_items;
create policy "order_items_select_customer_or_staff" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.customer_id = public.current_customer_id() or public.is_staff_of(o.restaurant_id))
    )
  );

-- bills: readable by owning customer or restaurant staff
drop policy if exists "bills_select_customer_or_staff" on public.bills;
create policy "bills_select_customer_or_staff" on public.bills
  for select using (
    customer_id = public.current_customer_id()
    or public.is_staff_of(restaurant_id)
  );

-- service_requests: anyone at a table can insert; restaurant staff reads/updates own restaurant
drop policy if exists "service_requests_insert_any" on public.service_requests;
create policy "service_requests_insert_any" on public.service_requests
  for insert with check (
    exists (
      select 1 from public.tables t
      where t.id = service_requests.table_id
        and t.restaurant_id = service_requests.restaurant_id
        and t.active = true
    )
  );

drop policy if exists "service_requests_select_staff_or_table" on public.service_requests;
create policy "service_requests_select_staff_or_table" on public.service_requests
  for select using (public.is_staff_of(restaurant_id));

drop policy if exists "service_requests_staff_update" on public.service_requests;
create policy "service_requests_staff_update" on public.service_requests
  for update using (public.is_staff_of(restaurant_id))
  with check (public.is_staff_of(restaurant_id));

-- complaints: customer inserts complaint linked to own order; customer & restaurant staff read; staff resolves
drop policy if exists "complaints_customer_insert" on public.complaints;
create policy "complaints_customer_insert" on public.complaints
  for insert with check (
    customer_id = public.current_customer_id()
    and exists (
      select 1 from public.orders o
      where o.id = complaints.order_id
        and o.customer_id = public.current_customer_id()
        and o.restaurant_id = complaints.restaurant_id
    )
  );

drop policy if exists "complaints_select_customer_or_staff" on public.complaints;
create policy "complaints_select_customer_or_staff" on public.complaints
  for select using (
    customer_id = public.current_customer_id()
    or public.is_staff_of(restaurant_id)
  );

drop policy if exists "complaints_staff_update" on public.complaints;
create policy "complaints_staff_update" on public.complaints
  for update using (public.is_staff_of(restaurant_id))
  with check (public.is_staff_of(restaurant_id));

-- =============================================================================
-- Realtime enabled for orders, service_requests, complaints
-- =============================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders;
    alter publication supabase_realtime add table public.service_requests;
    alter publication supabase_realtime add table public.complaints;
  end if;
exception
  when duplicate_object then null;
end;
$$;
