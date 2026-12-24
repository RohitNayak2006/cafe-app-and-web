# CafeOps — Management App for Cafes & Hotels (Plan 2)

Installable mobile-first Progressive Web App (React + Vite + Tailwind CSS + Supabase) for owners, kitchen staff, and waiters. Shares **one single Supabase project** with `../customer-website`.

## Quick Start (Local Preview)

```bash
npm install
npm run dev
```

When `.env` is not configured yet, the app opens in **Local Preview Mode** with role preview buttons (**Owner**, **Kitchen**, **Waiter**) seeded with **Bocca Cafe (Bhubaneswar, Odisha, INR)**.

## Shared Supabase Setup (Single Database Rule)

1. Create **one** free Supabase project (shared by both apps).
2. Run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
3. Run `supabase/seed.sql` to populate Bocca Cafe, tables 1–8, and the menu.
4. (Optional check) Run `supabase/tests/rls_isolation_test.sql` to verify cross-restaurant RLS isolation and customer price/order locks.
5. Copy `.env.example` to `.env` and fill in:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_CUSTOMER_WEBSITE_URL` (for table QR codes)
6. Create staff auth users in **Supabase Auth -> Users**, then link them in `public.staff` with roles `owner`, `kitchen`, or `waiter` (example SQL at the bottom of `supabase/seed.sql`).

## Payment Gateway Placeholder

Live Razorpay SDK / webhook integration is intentionally deferred.
- Cash and physical card orders remain highlighted as `payment_pending` until staff taps **Mark Paid & Receipt** (RPC: `mark_offline_order_paid`).
- Online `paid` status is locked to `service_role` via `confirm_online_payment` inside `supabase/functions/confirm-payment/index.ts`.

## Deploy

Ready for Vercel (`vercel.json`) or Netlify (`netlify.toml`).
- Build command: `npm run build`
- Output directory: `dist`
- Install on phones/tablets via **Add to Home Screen** (`public/manifest.webmanifest` + `public/sw.js`).
