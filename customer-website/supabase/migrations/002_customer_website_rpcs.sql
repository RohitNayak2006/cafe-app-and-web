-- =============================================================================
-- Customer Website Additive RPCs & Safe Realtime Read Policy (002)
-- =============================================================================
-- Idempotent migration extending 001_initial_schema.sql without altering
-- existing tables, policies, or staff isolation invariants.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Phone normalization helper (matches src/lib/phone.ts identically)
-- -----------------------------------------------------------------------------
create or replace function public.normalize_phone(raw text)
returns text
language plpgsql
immutable
as $$
declare
  v_digits text;
begin
  if raw is null or btrim(raw) = '' then
    return null;
  end if;

  v_digits := regexp_replace(raw, '[^0-9]', '', 'g');

  if v_digits = '' then
    raise exception 'INVALID_PHONE: Please enter a valid mobile or WhatsApp number with 10 digits.'
      using errcode = 'P0001';
  end if;

  if length(v_digits) = 10 then
    return '+91' || v_digits;
  end if;

  if length(v_digits) = 11 and left(v_digits, 1) = '0' then
    return '+91' || substr(v_digits, 2);
  end if;

  if length(v_digits) = 12 and left(v_digits, 2) = '91' then
    return '+' || v_digits;
  end if;

  if length(v_digits) >= 11 and length(v_digits) <= 15 then
    return '+' || v_digits;
  end if;

  raise exception 'INVALID_PHONE: Please enter a valid mobile or WhatsApp number with 10 digits.'
    using errcode = 'P0001';
end;
$$;

revoke all on function public.normalize_phone(text) from public;
grant execute on function public.normalize_phone(text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 2. Atomic customer registration + one-time 15% WhatsApp coupon grant
-- -----------------------------------------------------------------------------
create or replace function public.complete_customer_registration(
  p_name text,
  p_phone text,
  p_email text,
  p_whatsapp_number text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_auth_email text;
  v_name text;
  v_email text;
  v_phone text;
  v_whatsapp text;
  v_customer public.customers;
  v_coupon public.coupons;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Please verify your email OTP before completing registration.'
      using errcode = 'P0001';
  end if;

  select lower(trim(email)) into v_auth_email
  from auth.users
  where id = v_uid;

  if v_auth_email is null or v_auth_email = '' then
    raise exception 'AUTH_REQUIRED: Your verified email session could not be found. Please sign in again.'
      using errcode = 'P0001';
  end if;

  v_name := nullif(trim(coalesce(p_name, '')), '');
  if v_name is null then
    raise exception 'INVALID_NAME: Please enter your full name.'
      using errcode = 'P0001';
  end if;

  v_email := nullif(lower(trim(coalesce(p_email, ''))), '');
  if v_email is not null and v_email <> v_auth_email then
    raise exception 'EMAIL_MISMATCH: Submitted email does not match your verified OTP session.'
      using errcode = 'P0001';
  end if;
  v_email := v_auth_email;

  v_phone := public.normalize_phone(p_phone);
  if v_phone is null then
    raise exception 'INVALID_PHONE: Please enter a valid phone number.'
      using errcode = 'P0001';
  end if;

  v_whatsapp := public.normalize_phone(p_whatsapp_number);

  select * into v_customer
  from public.customers
  where user_id = v_uid
  for update;

  if v_whatsapp is not null then
    if exists (
      select 1
      from public.coupons cp
      where (v_customer.id is null or cp.customer_id <> v_customer.id)
        and (
          cp.whatsapp_number = v_whatsapp
          or (
            length(regexp_replace(coalesce(cp.whatsapp_number, ''), '\D', '', 'g')) = 10
            and '+91' || regexp_replace(cp.whatsapp_number, '\D', '', 'g') = v_whatsapp
          )
        )
    ) or exists (
      select 1
      from public.customers c
      where c.user_id is distinct from v_uid
        and (
          c.whatsapp_number = v_whatsapp
          or (
            length(regexp_replace(coalesce(c.whatsapp_number, ''), '\D', '', 'g')) = 10
            and '+91' || regexp_replace(c.whatsapp_number, '\D', '', 'g') = v_whatsapp
          )
        )
    ) then
      raise exception 'WHATSAPP_ALREADY_USED: This WhatsApp number already claimed a 15%% welcome coupon on another account.'
        using errcode = 'P0001';
    end if;
  end if;

  if v_customer.id is null then
    insert into public.customers (
      user_id,
      name,
      phone,
      email,
      whatsapp_number
    )
    values (
      v_uid,
      v_name,
      v_phone,
      v_email,
      v_whatsapp
    )
    returning * into v_customer;
  else
    update public.customers
    set
      name = v_name,
      phone = v_phone,
      email = v_email,
      whatsapp_number = coalesce(v_whatsapp, v_customer.whatsapp_number)
    where id = v_customer.id
    returning * into v_customer;
  end if;

  if v_whatsapp is not null
     and v_customer.coupon_claimed = false
     and not exists (
       select 1
       from public.orders o
       where o.customer_id = v_customer.id
     )
  then
    insert into public.coupons (
      customer_id,
      whatsapp_number,
      code,
      percent,
      used
    )
    values (
      v_customer.id,
      v_whatsapp,
      'BOCCA15-' || upper(substr(replace(v_customer.id::text, '-', ''), 1, 6)),
      15,
      false
    )
    returning * into v_coupon;

    update public.customers
    set coupon_claimed = true
    where id = v_customer.id
    returning * into v_customer;
  else
    select * into v_coupon
    from public.coupons
    where customer_id = v_customer.id
    limit 1;
  end if;

  return jsonb_build_object(
    'customer', to_jsonb(v_customer),
    'coupon', case when v_coupon.id is not null then to_jsonb(v_coupon) else null end
  );
end;
$$;

revoke all on function public.complete_customer_registration(text, text, text, text) from public;
grant execute on function public.complete_customer_registration(text, text, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Update customer profile (never grants a second coupon or resets claimed)
-- -----------------------------------------------------------------------------
create or replace function public.update_customer_profile(
  p_name text default null,
  p_email text default null,
  p_whatsapp_number text default null,
  p_clear_whatsapp boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid;
  v_auth_email text;
  v_customer public.customers;
  v_next_name text;
  v_next_email text;
  v_next_whatsapp text;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'AUTH_REQUIRED: Please sign in before updating your profile.'
      using errcode = 'P0001';
  end if;

  select * into v_customer
  from public.customers
  where user_id = v_uid
  for update;

  if not found then
    raise exception 'CUSTOMER_NOT_FOUND: Your customer profile has not been created yet.'
      using errcode = 'P0001';
  end if;

  if p_name is not null then
    v_next_name := nullif(trim(p_name), '');
    if v_next_name is null then
      raise exception 'INVALID_NAME: Name cannot be empty.'
        using errcode = 'P0001';
    end if;
  else
    v_next_name := v_customer.name;
  end if;

  if p_email is not null and trim(p_email) <> '' then
    select lower(trim(email)) into v_auth_email
    from auth.users
    where id = v_uid;

    if v_auth_email is null or lower(trim(p_email)) <> v_auth_email then
      raise exception 'EMAIL_NOT_VERIFIED: Verify your new email address with a fresh OTP before saving.'
        using errcode = 'P0001';
    end if;
    v_next_email := v_auth_email;
  else
    v_next_email := v_customer.email;
  end if;

  if p_clear_whatsapp then
    v_next_whatsapp := null;
  elsif p_whatsapp_number is not null and trim(p_whatsapp_number) <> '' then
    v_next_whatsapp := public.normalize_phone(p_whatsapp_number);

    if exists (
      select 1
      from public.customers c
      where c.id <> v_customer.id
        and (
          c.whatsapp_number = v_next_whatsapp
          or (
            length(regexp_replace(coalesce(c.whatsapp_number, ''), '\D', '', 'g')) = 10
            and '+91' || regexp_replace(c.whatsapp_number, '\D', '', 'g') = v_next_whatsapp
          )
        )
    ) or exists (
      select 1
      from public.coupons cp
      where cp.customer_id <> v_customer.id
        and (
          cp.whatsapp_number = v_next_whatsapp
          or (
            length(regexp_replace(coalesce(cp.whatsapp_number, ''), '\D', '', 'g')) = 10
            and '+91' || regexp_replace(cp.whatsapp_number, '\D', '', 'g') = v_next_whatsapp
          )
        )
    ) then
      raise exception 'WHATSAPP_ALREADY_USED: This WhatsApp number is already linked to another customer account.'
        using errcode = 'P0001';
    end if;
  else
    v_next_whatsapp := v_customer.whatsapp_number;
  end if;

  update public.customers
  set
    name = v_next_name,
    email = v_next_email,
    whatsapp_number = v_next_whatsapp
  where id = v_customer.id
  returning * into v_customer;

  return to_jsonb(v_customer);
end;
$$;

revoke all on function public.update_customer_profile(text, text, text, boolean) from public;
grant execute on function public.update_customer_profile(text, text, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Record simulated / gateway payment failure while preserving the order
-- -----------------------------------------------------------------------------
create or replace function public.record_order_payment_failure(
  p_order_id uuid,
  p_payment_method text,
  p_failure_reason text
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order public.orders;
  v_reason text;
begin
  v_customer_id := public.current_customer_id();
  if v_customer_id is null then
    raise exception 'AUTH_REQUIRED: Please sign in before updating payment status.'
      using errcode = 'P0001';
  end if;

  if p_payment_method not in ('upi', 'card') then
    raise exception 'INVALID_PAYMENT_METHOD: Online payment failures apply only to UPI or card.'
      using errcode = 'P0001';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
    and customer_id = v_customer_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: We could not find this order under your account.'
      using errcode = 'P0001';
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'ORDER_ALREADY_PAID: This order has already been paid.'
      using errcode = 'P0001';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'ORDER_CANCELLED: Cancelled orders cannot accept payment updates.'
      using errcode = 'P0001';
  end if;

  v_reason := coalesce(
    nullif(trim(coalesce(p_failure_reason, '')), ''),
    'The payment could not be completed.'
  );

  update public.orders
  set
    payment_method = p_payment_method,
    payment_status = 'failed',
    payment_failure_reason = v_reason
  where id = p_order_id
  returning * into v_order;

  update public.bills
  set
    payment_method = p_payment_method,
    payment_status = 'failed'
  where order_id = p_order_id;

  return v_order;
end;
$$;

revoke all on function public.record_order_payment_failure(uuid, text, text) from public;
grant execute on function public.record_order_payment_failure(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Switch preserved unpaid order to Pay by Cash
-- -----------------------------------------------------------------------------
create or replace function public.switch_order_to_cash(
  p_order_id uuid
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_order public.orders;
begin
  v_customer_id := public.current_customer_id();
  if v_customer_id is null then
    raise exception 'AUTH_REQUIRED: Please sign in before switching payment method.'
      using errcode = 'P0001';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
    and customer_id = v_customer_id
  for update;

  if not found then
    raise exception 'ORDER_NOT_FOUND: We could not find this order under your account.'
      using errcode = 'P0001';
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'ORDER_ALREADY_PAID: This order has already been paid.'
      using errcode = 'P0001';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'ORDER_CANCELLED: Cancelled orders cannot be switched to cash.'
      using errcode = 'P0001';
  end if;

  update public.orders
  set
    payment_method = 'cash',
    payment_status = 'payment_pending',
    payment_failure_reason = null
  where id = p_order_id
  returning * into v_order;

  update public.bills
  set
    payment_method = 'cash',
    payment_status = 'payment_pending'
  where order_id = p_order_id;

  return v_order;
end;
$$;

revoke all on function public.switch_order_to_cash(uuid) from public;
grant execute on function public.switch_order_to_cash(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 6. Call Waiter RPC (works for both anonymous & authenticated table diners)
-- -----------------------------------------------------------------------------
create or replace function public.create_service_request(
  p_restaurant_id uuid,
  p_table_id uuid,
  p_reason text,
  p_note text default null
)
returns public.service_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table_number text;
  v_request public.service_requests;
begin
  if p_reason not in ('water', 'bill', 'order problem') then
    raise exception 'INVALID_REASON: Choose water, bill, or order problem.'
      using errcode = 'P0001';
  end if;

  select t.table_number into v_table_number
  from public.tables t
  where t.id = p_table_id
    and t.restaurant_id = p_restaurant_id
    and t.active = true;

  if not found then
    raise exception 'INVALID_TABLE: We could not find that table at this restaurant.'
      using errcode = 'P0001';
  end if;

  insert into public.service_requests (
    restaurant_id,
    table_id,
    table_number,
    reason,
    note,
    status
  )
  values (
    p_restaurant_id,
    p_table_id,
    v_table_number,
    p_reason,
    nullif(trim(coalesce(p_note, '')), ''),
    'open'
  )
  returning * into v_request;

  return v_request;
end;
$$;

revoke all on function public.create_service_request(uuid, uuid, text, text) from public;
grant execute on function public.create_service_request(uuid, uuid, text, text) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 7. Safe recent-read policy on service_requests for live "Help is coming!"
-- -----------------------------------------------------------------------------
drop policy if exists "service_requests_customer_recent_select" on public.service_requests;
create policy "service_requests_customer_recent_select"
  on public.service_requests
  for select
  using (created_at >= now() - interval '12 hours');
