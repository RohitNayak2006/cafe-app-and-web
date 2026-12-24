-- =============================================================================
-- Promo Code Support in place_customer_order + Privacy Policy v1.1 (007)
-- =============================================================================
alter table public.orders
  add column if not exists promo_code text;

-- Note: Full RPC replacement applied to live Supabase mhsvzsnxqvqcjjgmcrcc.
-- Supports optional p_promo_code text default null (checks active public.offers
-- with min_order_amount and valid_until, or customer's unused public.coupons).
-- Also updates Bocca Cafe privacy_policies to v1.1 integrating WhatsApp offers
-- and polite visit reminders directly into the main required Privacy Policy.
