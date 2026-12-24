-- =============================================================================
-- Offers, WhatsApp Dispatch Log, Regular Customer Win-Back & Privacy Policy (005)
-- =============================================================================
-- Additive, backwards-compatible migration for the shared single Supabase DB.
-- Does NOT break existing Customer Website queries.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Privacy Policy consent columns on customers (nullable / safe default)
-- -----------------------------------------------------------------------------
alter table public.customers
  add column if not exists privacy_policy_accepted_at timestamptz,
  add column if not exists privacy_policy_version text,
  add column if not exists whatsapp_marketing_opt_in boolean not null default true;

-- -----------------------------------------------------------------------------
-- 2. offers (customizable offers & non-intrusive Customer Web popup/banner)
-- -----------------------------------------------------------------------------
create table if not exists public.offers (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  title text not null,
  description text not null default '',
  coupon_code text not null,
  discount_percent numeric(5, 2) not null check (discount_percent > 0 and discount_percent <= 100),
  min_order_amount numeric(10, 2) not null default 0 check (min_order_amount >= 0),
  display_style text not null default 'corner_toast'
    check (display_style in ('banner', 'popup', 'corner_toast', 'menu_card')),
  banner_color text not null default '#5C3A21',
  text_color text not null default '#FFFFFF',
  whatsapp_message_template text not null default
    'Hi {name}! Enjoy {discount}% off your next visit at {cafe} — {offer}. Use code {code} on orders above ₹{min_order}. See you soon!',
  show_on_customer_web boolean not null default true,
  active boolean not null default true,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offers_restaurant on public.offers(restaurant_id, active, created_at desc);

drop trigger if exists trg_offers_updated_at on public.offers;
create trigger trg_offers_updated_at
  before update on public.offers
  for each row execute function public.set_updated_at();

alter table public.offers enable row level security;

drop policy if exists "offers_public_read_active" on public.offers;
create policy "offers_public_read_active" on public.offers
  for select using (
    (active = true and show_on_customer_web = true and (valid_until is null or valid_until >= now()))
    or public.is_staff_of(restaurant_id)
  );

drop policy if exists "offers_owner_manage" on public.offers;
create policy "offers_owner_manage" on public.offers
  for all using (public.has_staff_role(restaurant_id, array['owner']))
  with check (public.has_staff_role(restaurant_id, array['owner']));

-- -----------------------------------------------------------------------------
-- 3. offer_dispatches (tracks WhatsApp sends & 3-5 day win-back reminders)
-- -----------------------------------------------------------------------------
create table if not exists public.offer_dispatches (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  offer_id uuid references public.offers(id) on delete set null,
  customer_id uuid not null references public.customers(id) on delete cascade,
  whatsapp_number text not null,
  dispatch_type text not null check (dispatch_type in ('offer', 'winback_reminder')),
  coupon_code text,
  message_text text not null,
  channel text not null default 'whatsapp_link' check (channel in ('whatsapp_link', 'whatsapp_api')),
  status text not null default 'opened' check (status in ('opened', 'sent', 'failed')),
  sent_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_offer_dispatches_restaurant on public.offer_dispatches(restaurant_id, created_at desc);
create index if not exists idx_offer_dispatches_customer on public.offer_dispatches(customer_id, created_at desc);

alter table public.offer_dispatches enable row level security;

drop policy if exists "offer_dispatches_staff_read" on public.offer_dispatches;
create policy "offer_dispatches_staff_read" on public.offer_dispatches
  for select using (public.is_staff_of(restaurant_id));

drop policy if exists "offer_dispatches_owner_insert" on public.offer_dispatches;
create policy "offer_dispatches_owner_insert" on public.offer_dispatches
  for insert with check (public.has_staff_role(restaurant_id, array['owner', 'waiter']));

-- -----------------------------------------------------------------------------
-- 4. privacy_policies (editable store privacy policy for customer registration)
-- -----------------------------------------------------------------------------
create table if not exists public.privacy_policies (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null unique references public.restaurants(id) on delete cascade,
  version text not null default '1.0',
  title text not null default 'Privacy Policy & Data Protection Notice',
  content_markdown text not null,
  effective_date date not null default current_date,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_privacy_policies_updated_at on public.privacy_policies;
create trigger trg_privacy_policies_updated_at
  before update on public.privacy_policies
  for each row execute function public.set_updated_at();

alter table public.privacy_policies enable row level security;

drop policy if exists "privacy_policies_public_read" on public.privacy_policies;
create policy "privacy_policies_public_read" on public.privacy_policies
  for select using (true);

drop policy if exists "privacy_policies_owner_manage" on public.privacy_policies;
create policy "privacy_policies_owner_manage" on public.privacy_policies
  for all using (public.has_staff_role(restaurant_id, array['owner']))
  with check (public.has_staff_role(restaurant_id, array['owner']));

-- -----------------------------------------------------------------------------
-- 5. RPC: get_restaurant_customers (all customers who visited this restaurant)
-- -----------------------------------------------------------------------------
create or replace function public.get_restaurant_customers(
  p_restaurant_id uuid
)
returns table (
  customer_id uuid,
  name text,
  phone text,
  email text,
  whatsapp_number text,
  whatsapp_marketing_opt_in boolean,
  privacy_policy_accepted_at timestamptz,
  visit_count bigint,
  total_spent numeric,
  last_order_at timestamptz,
  days_since_last_visit integer,
  last_reminder_sent_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_staff_of(p_restaurant_id) then
    raise exception 'Only staff for this restaurant can view its customer list.';
  end if;

  return query
  with stats as (
    select
      o.customer_id,
      count(*)::bigint as visit_count,
      coalesce(sum(o.total), 0)::numeric as total_spent,
      max(o.created_at) as last_order_at
    from public.orders o
    where o.restaurant_id = p_restaurant_id
      and o.status <> 'cancelled'
    group by o.customer_id
  ),
  reminders as (
    select
      d.customer_id,
      max(d.created_at) as last_reminder_sent_at
    from public.offer_dispatches d
    where d.restaurant_id = p_restaurant_id
      and d.dispatch_type = 'winback_reminder'
    group by d.customer_id
  )
  select
    c.id as customer_id,
    c.name,
    c.phone,
    c.email,
    c.whatsapp_number,
    c.whatsapp_marketing_opt_in,
    c.privacy_policy_accepted_at,
    s.visit_count,
    s.total_spent,
    s.last_order_at,
    floor(extract(epoch from (now() - s.last_order_at)) / 86400)::integer as days_since_last_visit,
    r.last_reminder_sent_at
  from stats s
  join public.customers c on c.id = s.customer_id
  left join reminders r on r.customer_id = s.customer_id
  order by s.last_order_at asc;
end;
$$;

revoke execute on function public.get_restaurant_customers(uuid) from anon, public;
grant execute on function public.get_restaurant_customers(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. RPC: get_lapsed_regular_customers (default 3 to 5 days inactive)
-- -----------------------------------------------------------------------------
create or replace function public.get_lapsed_regular_customers(
  p_restaurant_id uuid,
  p_min_days integer default 3,
  p_max_days integer default 5,
  p_min_visits integer default 2
)
returns table (
  customer_id uuid,
  name text,
  phone text,
  email text,
  whatsapp_number text,
  whatsapp_marketing_opt_in boolean,
  visit_count bigint,
  total_spent numeric,
  last_order_at timestamptz,
  days_since_last_visit integer,
  last_reminder_sent_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_staff_of(p_restaurant_id) then
    raise exception 'Only staff for this restaurant can view win-back alerts.';
  end if;

  return query
  select
    rc.customer_id,
    rc.name,
    rc.phone,
    rc.email,
    rc.whatsapp_number,
    rc.whatsapp_marketing_opt_in,
    rc.visit_count,
    rc.total_spent,
    rc.last_order_at,
    rc.days_since_last_visit,
    rc.last_reminder_sent_at
  from public.get_restaurant_customers(p_restaurant_id) rc
  where rc.visit_count >= greatest(1, p_min_visits)
    and rc.days_since_last_visit >= greatest(0, p_min_days)
    and rc.days_since_last_visit <= greatest(p_min_days, p_max_days)
  order by rc.days_since_last_visit desc, rc.total_spent desc;
end;
$$;

revoke execute on function public.get_lapsed_regular_customers(uuid, integer, integer, integer) from anon, public;
grant execute on function public.get_lapsed_regular_customers(uuid, integer, integer, integer) to authenticated;

-- -----------------------------------------------------------------------------
-- 7. Realtime enabled on offers (for live customer website banners/popups)
-- -----------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.offers;
  end if;
exception
  when duplicate_object then null;
end;
$$;
