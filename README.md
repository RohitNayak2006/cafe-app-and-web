# Cafe App & Web (`cafe-app-and-web`)

Monorepo housing both apps for the QR-based cafe & hotel ordering system (**Bocca Cafe**, Bhubaneswar, Odisha, INR), sharing **one single Supabase project**:

- **`customer-website/`** (Plan 1 — QR Customer Ordering Website): Mobile-first React + Vite + Tailwind CSS v4 + Supabase app that opens when a diner scans a table QR code. Includes QR link directory (`/qr`, `/tables`), unauthenticated menu browsing with Today's Specials & sold-out states, persistent cart with kitchen notes, Email/Gmail OTP registration & login, one-time 15% WhatsApp coupon (`WHATSAPP_ALREADY_USED` enforcement), modular checkout/bill structure (payment gateway placeholder), live Realtime order tracking, Call Waiter button on every screen, order-linked complaints, account management, Playwright mobile + slow-network E2E tests, and Vercel config.
- **`management-app/`** (Plan 2 — CafeOps PWA): Mobile-first installable management app for owners, kitchen staff, and waiters. Includes role-aware screens, live orders & kitchen display with chime alerts, menu manager, printable Table 1–8 QR codes, cash/card settlement & printable receipts, waiter calls & complaints, daily sales totals, appearance settings, PWA manifest/service worker, and Vercel config.

## Single Shared Database

Both apps share the exact same Supabase URL, public anon key (`.env` only — zero hardcoded secrets), and 11 canonical tables:
- `restaurants`, `staff`, `tables`, `menu_items`, `customers`, `coupons`, `orders`, `order_items`, `bills`, `service_requests`, `complaints`

Run in order on your single Supabase project:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_customer_website_rpcs.sql`
3. `supabase/seed.sql`
4. *(Optional test)* `management-app/supabase/tests/rls_isolation_test.sql`

## Vercel Deployment (Two Projects, One Repo)

1. **Customer Website**: Root Directory `customer-website`
   - Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`
   - Copy its live Vercel URL (e.g. `https://bocca-cafe.vercel.app`)
2. **Management App**: Root Directory `management-app`
   - Env vars: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CUSTOMER_WEBSITE_URL` (set to the Customer Website Vercel URL so QR codes open the live site)
3. **Supabase Auth**: Add the Customer Website Vercel URL to **Authentication → URL Configuration** (Site URL / Redirect URLs) so Gmail/email OTP redirects work cleanly.

## Deferred Payment Integration

Live Razorpay SDK / webhook integration is intentionally left as a clean placeholder (`customer-website/src/services/payment.ts` and `management-app/supabase/functions/confirm-payment/index.ts`). Online `paid` status is locked strictly to the `service_role` RPC `confirm_online_payment`.
