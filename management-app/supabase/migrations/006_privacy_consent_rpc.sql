-- =============================================================================
-- Record Customer Privacy Policy & WhatsApp Marketing Consent RPC (006)
-- =============================================================================
create or replace function public.record_customer_privacy_consent(
  p_privacy_version text,
  p_whatsapp_marketing_opt_in boolean default false
)
returns public.customers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer public.customers;
begin
  if auth.uid() is null then
    raise exception 'AUTH_REQUIRED: Please sign in before recording privacy consent.' using errcode = 'P0001';
  end if;

  update public.customers
  set
    privacy_policy_accepted_at = now(),
    privacy_policy_version = coalesce(nullif(trim(coalesce(p_privacy_version, '')), ''), '1.0'),
    whatsapp_marketing_opt_in = coalesce(p_whatsapp_marketing_opt_in, false)
  where user_id = auth.uid()
  returning * into v_customer;

  if not found then
    raise exception 'CUSTOMER_NOT_FOUND: Customer profile not found.' using errcode = 'P0001';
  end if;

  return v_customer;
end;
$$;

revoke execute on function public.record_customer_privacy_consent(text, boolean) from anon, public;
grant execute on function public.record_customer_privacy_consent(text, boolean) to authenticated;
