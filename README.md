# Cafe App & Web (`cafe-app-and-web`)

Monorepo housing both apps for the QR-based cafe & hotel ordering system, sharing **one single Supabase project**:

- **`management-app/`** (Plan 2 — CafeOps PWA): Mobile-first installable management app for owners, kitchen staff, and waiters. Includes the canonical shared Supabase migration (`supabase/migrations/001_initial_schema.sql`), Bocca Cafe (Bhubaneswar, Odisha, INR) seed data, RLS isolation test, deferred Razorpay webhook placeholder, role-aware screens, printable table QR codes, live orders & kitchen display, payment settlement & printable receipts, waiter calls & complaints, daily sales totals, and Vercel deployment config.
- **`customer-website/`** (Plan 1): Mobile-first QR customer ordering website (will be committed once all automated tests pass).

## Single Shared Database

Both apps connect to the same Supabase URL and public anon key (`.env` only — zero hardcoded keys):
- Canonical tables: `restaurants`, `staff`, `tables`, `menu_items`, `customers`, `coupons`, `orders`, `order_items`, `bills`, `service_requests`, `complaints`

## Vercel Deployment

Deploy two Vercel projects from this single repository:
1. **Customer Website**: Root Directory `customer-website` → env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
2. **Management App**: Root Directory `management-app` → env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CUSTOMER_WEBSITE_URL`.
