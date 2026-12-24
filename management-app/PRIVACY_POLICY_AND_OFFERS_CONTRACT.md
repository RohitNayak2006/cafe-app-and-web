# Offers, Win-Back Reminders & Privacy Policy — Integration Contract

Per request, **`customer-website/` was NOT modified** in this update.
All database tables, policies, RPCs, and Management App controls are already live in the shared Supabase project (`mhsvzsnxqvqcjjgmcrcc`, migration `005_offers_winback_privacy.sql`).

Whenever you're ready to update `customer-website/`, wire these 3 tiny pieces:

## 1. Non-Intrusive Customer Web Offers (`public.offers`)
- Query active offers (`active = true`, `show_on_customer_web = true`, `restaurant_id = <id>`).
- Subscribe via Supabase Realtime on `public.offers`.
- Render gently by `display_style`:
  - `corner_toast`: small dismissible floating card in the corner (does not block menu tapping)
  - `banner`: slim top strip above Today's Specials
  - `popup`: once-per-session dismissible card (`sessionStorage`)
  - `menu_card`: inline card between menu sections
- Apply `banner_color`, `text_color`, `coupon_code`, `discount_percent`, and `min_order_amount`.

## 2. Privacy Policy Checkbox on New Registration (`public.privacy_policies`)
- Fetch `version`, `title`, `content_markdown` from `public.privacy_policies` (`restaurant_id = <id>`).
- Add a required checkbox in `AuthOtpModal.tsx` (Register tab only):
  > *"I agree to Bocca Cafe's Privacy Policy and consent to receiving order updates and bills. I understand WhatsApp offers/reminders are optional and I can opt out anytime."*
- Save consent timestamp on `public.customers`:
  - `privacy_policy_accepted_at = now()`
  - `privacy_policy_version = '<version>'`
  - `whatsapp_marketing_opt_in = <boolean>` (separate optional checkbox if sharing WhatsApp number)

## 3. Automated Background WhatsApp (Optional Future Upgrade)
- Currently, the Management App launches instant, free 1-tap `https://wa.me/<number>?text=<message>` links and logs every send in `public.offer_dispatches`.
- To enable fully automated server-side WhatsApp sending later, add Meta Cloud API / Twilio keys to `management-app/supabase/functions/send-whatsapp/index.ts`.
