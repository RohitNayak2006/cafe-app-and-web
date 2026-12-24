-- =============================================================================
-- RLS Cross-Tenant Isolation Test (Step 3 Check)
-- Run in Supabase SQL Editor inside a transaction (rolls back automatically).
-- Confirms that staff of Restaurant A CANNOT read or modify Restaurant B's data,
-- and customers CANNOT edit menu prices or read another customer's orders.
-- =============================================================================

begin;

-- Simulate two restaurant IDs
-- Restaurant A = Bocca Cafe (11111111-1111-4111-8111-111111111111)
-- Restaurant B = Kalinga Roast House (22222222-2222-4222-8222-222222222222)

-- 1. Create fake auth users for testing inside transaction
insert into auth.users (id, email)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner-a@test.local'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'customer-a@test.local'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'customer-b@test.local')
on conflict (id) do nothing;

-- 2. Assign owner-a strictly to Restaurant A
insert into public.staff (user_id, restaurant_id, full_name, email, role)
values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '11111111-1111-4111-8111-111111111111', 'Owner A', 'owner-a@test.local', 'owner')
on conflict (user_id, restaurant_id) do nothing;

-- 3. Create Table B in Restaurant B & Customer B order in Restaurant B
insert into public.tables (id, restaurant_id, table_number, label)
values ('22222222-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'B1', 'Kalinga Table 1')
on conflict (restaurant_id, table_number) do nothing;

insert into public.customers (id, user_id, name, phone, email, whatsapp_number)
values
  ('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Cust A', '9800000001', 'customer-a@test.local', '9800000001'),
  ('cccccccc-0000-4000-8000-000000000001', 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'Cust B', '9800000002', 'customer-b@test.local', '9800000002')
on conflict (id) do nothing;

insert into public.orders (id, order_number, restaurant_id, table_id, table_number, customer_id, status, subtotal, total, payment_method, payment_status)
values (
  '99999999-0000-4000-8000-000000000001',
  'ORD-ISOLB1',
  '22222222-2222-4222-8222-222222222222',
  '22222222-0000-4000-8000-000000000001',
  'B1',
  'cccccccc-0000-4000-8000-000000000001',
  'received',
  500,
  500,
  'cash',
  'payment_pending'
)
on conflict (id) do nothing;

-- 4. Switch role to authenticated as Owner A (Restaurant A)
set local role authenticated;
set local "request.jwt.claims" = '{"sub":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","role":"authenticated"}';

do $$
declare
  v_count integer;
begin
  -- Test 1: Owner A tries to read Restaurant B's orders -> MUST BE 0
  select count(*) into v_count
  from public.orders
  where restaurant_id = '22222222-2222-4222-8222-222222222222';
  if v_count <> 0 then
    raise exception 'RLS FAILURE: Restaurant A staff read % orders from Restaurant B!', v_count;
  end if;

  -- Test 2: Owner A tries to update Restaurant B's name -> MUST affect 0 rows
  update public.restaurants set name = 'Hacked' where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS FAILURE: Restaurant A staff updated Restaurant B!';
  end if;
end;
$$;

-- 5. Switch role to authenticated as Customer A
set local "request.jwt.claims" = '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}';

do $$
declare
  v_count integer;
begin
  -- Test 3: Customer A tries to read Customer B's orders -> MUST BE 0
  select count(*) into v_count
  from public.orders
  where customer_id = 'cccccccc-0000-4000-8000-000000000001';
  if v_count <> 0 then
    raise exception 'RLS FAILURE: Customer A read % orders belonging to Customer B!', v_count;
  end if;

  -- Test 4: Customer A tries to edit menu prices -> MUST affect 0 rows
  update public.menu_items set price = 1 where restaurant_id = '11111111-1111-4111-8111-111111111111';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'RLS FAILURE: Customer A modified menu_items prices!';
  end if;

  raise notice 'ALL RLS ISOLATION TESTS PASSED (cross-restaurant read/write blocked, customer order privacy & menu price lock verified).';
end;
$$;

rollback;
