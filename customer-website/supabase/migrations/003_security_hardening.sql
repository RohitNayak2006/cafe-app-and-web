-- =============================================================================
-- Security Hardening (003)
-- Applied to shared Supabase project mhsvzsnxqvqcjjgmcrcc:
--   1. Pin search_path on helper functions
--   2. Explicitly revoke anon/public EXECUTE on authenticated/service_role RPCs
-- =============================================================================

alter function public.set_updated_at() set search_path = public;
alter function public.normalize_phone(text) set search_path = public;
alter function public.prevent_coupon_reset() set search_path = public;

revoke execute on function public.complete_customer_registration(text, text, text, text) from anon, public;
revoke execute on function public.update_customer_profile(text, text, text, boolean) from anon, public;
revoke execute on function public.mark_offline_order_paid(uuid, text) from anon, public;
revoke execute on function public.place_customer_order(uuid, uuid, jsonb, text, text, boolean) from anon, public;
revoke execute on function public.record_order_payment_failure(uuid, text, text) from anon, public;
revoke execute on function public.switch_order_to_cash(uuid) from anon, public;
revoke execute on function public.confirm_online_payment(uuid, text, text) from anon, authenticated, public;

grant execute on function public.complete_customer_registration(text, text, text, text) to authenticated;
grant execute on function public.update_customer_profile(text, text, text, boolean) to authenticated;
grant execute on function public.mark_offline_order_paid(uuid, text) to authenticated;
grant execute on function public.place_customer_order(uuid, uuid, jsonb, text, text, boolean) to authenticated;
grant execute on function public.record_order_payment_failure(uuid, text, text) to authenticated;
grant execute on function public.switch_order_to_cash(uuid) to authenticated;
grant execute on function public.confirm_online_payment(uuid, text, text) to service_role;
