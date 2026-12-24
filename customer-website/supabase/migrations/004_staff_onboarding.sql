-- =============================================================================
-- Staff Onboarding & Predefined Setup Passcode RPC (004)
-- =============================================================================
-- Allows new staff (owner, kitchen, waiter) to register directly inside the
-- Management App using a restaurant setup passcode verified server-side.
-- Immediately after registration, the UI pops up a mandatory password reset
-- modal to replace the predefined password with a private password.
--
-- The actual setup passcode is stored ONLY as a bcrypt hash in the locked
-- table `public.staff_invite_codes` (RLS enabled, no public policies).
-- =============================================================================

create table if not exists public.staff_invite_codes (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  code_hash text not null,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.staff_invite_codes enable row level security;

-- Intentionally ZERO select/insert/update/delete policies for anon/authenticated:
-- verification happens solely inside the SECURITY DEFINER RPC below.

-- Owner can rotate their restaurant's setup code from Settings later
create or replace function public.set_staff_invite_code(
  p_restaurant_id uuid,
  p_new_code text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.has_staff_role(p_restaurant_id, array['owner']) then
    raise exception 'Only the restaurant owner can update the staff setup passcode.';
  end if;
  if length(coalesce(trim(p_new_code), '')) < 8 then
    raise exception 'Setup passcode must be at least 8 characters long.';
  end if;

  insert into public.staff_invite_codes (restaurant_id, code_hash, active, updated_at)
  values (p_restaurant_id, crypt(p_new_code, gen_salt('bf')), true, now())
  on conflict (restaurant_id) do update
  set code_hash = excluded.code_hash, active = true, updated_at = now();

  return true;
end;
$$;

revoke execute on function public.set_staff_invite_code(uuid, text) from anon, public;
grant execute on function public.set_staff_invite_code(uuid, text) to authenticated;

-- Register / link the signed-in auth user as staff after verifying the setup code
create or replace function public.register_staff_account(
  p_restaurant_id uuid,
  p_full_name text,
  p_role text,
  p_setup_code text
)
returns public.staff
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_uid uuid;
  v_email text;
  v_invite public.staff_invite_codes;
  v_staff public.staff;
begin
  v_uid := auth.uid();
  if v_uid is null then
    raise exception 'Please sign in first before linking your staff account.';
  end if;

  if p_role not in ('owner', 'kitchen', 'waiter') then
    raise exception 'Choose a valid staff role: owner, kitchen, or waiter.';
  end if;

  select email into v_email from auth.users where id = v_uid;
  if v_email is null then
    raise exception 'Could not find your account email. Please sign up again.';
  end if;

  -- If already linked, return existing row
  select * into v_staff
  from public.staff
  where user_id = v_uid and restaurant_id = p_restaurant_id
  limit 1;
  if found then
    return v_staff;
  end if;

  select * into v_invite
  from public.staff_invite_codes
  where restaurant_id = p_restaurant_id and active = true;

  if not found then
    raise exception 'Staff self-registration is not enabled for this cafe yet. Ask the owner to set a setup passcode.';
  end if;

  if p_setup_code is null or v_invite.code_hash <> crypt(p_setup_code, v_invite.code_hash) then
    raise exception 'Incorrect setup passcode. Check with the cafe owner and try again.';
  end if;

  -- Prevent unauthorized extra owners once an owner exists (additional staff use kitchen/waiter)
  if p_role = 'owner' and exists (
    select 1 from public.staff
    where restaurant_id = p_restaurant_id and role = 'owner' and active = true
  ) then
    raise exception 'An owner account is already registered for this cafe. Register as kitchen or waiter instead, or sign in with the owner account.';
  end if;

  insert into public.staff (user_id, restaurant_id, full_name, email, role, active)
  values (
    v_uid,
    p_restaurant_id,
    coalesce(nullif(trim(p_full_name), ''), split_part(v_email, '@', 1)),
    lower(trim(v_email)),
    p_role,
    true
  )
  returning * into v_staff;

  return v_staff;
end;
$$;

revoke execute on function public.register_staff_account(uuid, text, text, text) from anon, public;
grant execute on function public.register_staff_account(uuid, text, text, text) to authenticated;

-- To enable initial self-registration in your Supabase SQL Editor (replace passcode):
-- insert into public.staff_invite_codes (restaurant_id, code_hash, active)
-- values ('11111111-1111-4111-8111-111111111111', crypt('<YOUR_SETUP_PASSCODE>', gen_salt('bf')), true)
-- on conflict (restaurant_id) do update set code_hash = excluded.code_hash, active = true;
