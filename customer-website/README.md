# Bocca Cafe — Customer QR Ordering Website

Mobile-first QR table ordering, live kitchen tracking, digital bills, Call Waiter requests, and customer account management for **Bocca Cafe** (`customer-website`), sharing a single Supabase database with `management-app`.

## 1. Local Setup

1. **Install dependencies**:
   ```bash
   cd customer-website
   npm install
   ```

2. **Configure environment variables** (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Fill in your Supabase project values in `.env`:
   - `VITE_SUPABASE_URL` — your Supabase project URL (`https://<project-ref>.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` — your Supabase project `anon` public key

   > If these variables are missing at runtime, the app displays an actionable setup banner instead of crashing.

3. **Run local dev server**:
   ```bash
   npm run dev
   ```

4. **Typecheck & production build**:
   ```bash
   npm run typecheck
   npm run build
   ```

---

## 2. Shared Supabase Database Migrations & Seed

Both `customer-website` and `management-app` connect to the **exact same Supabase project and 11 shared tables** (`restaurants`, `staff`, `tables`, `menu_items`, `customers`, `coupons`, `orders`, `order_items`, `bills`, `service_requests`, `complaints`).

Apply the SQL files in order via the Supabase SQL Editor or Supabase CLI (`supabase db push`):

1. `supabase/migrations/001_initial_schema.sql` — Canonical 11-table schema, RLS policies, Realtime publication (`orders`, `service_requests`, `complaints`), and `place_customer_order` RPC.
2. `supabase/migrations/002_customer_website_rpcs.sql` — Additive customer-website RPCs (`normalize_phone`, `complete_customer_registration`, `update_customer_profile`, `record_order_payment_failure`, `switch_order_to_cash`, `create_service_request`) and the 12-hour `service_requests_customer_recent_select` policy for live `"Help is coming!"` updates.
3. `supabase/seed.sql` — Pilot data for **Bocca Cafe** (`11111111-1111-4111-8111-111111111111`), 8 tables, and 15 menu items.

> **Payment Gateway Note**: No live Razorpay/Stripe SDK is installed yet. Online payment confirmation uses `src/services/payment.ts` (placeholder adapter) and `supabase/functions/confirm-payment/index.ts` (server-side webhook stub).

---

## 3. Vercel Deployment Guide

1. **Import Project in Vercel**:
   - Connect your repository and set **Root Directory** to `customer-website`.
   - Vercel automatically picks up `vercel.json` (`framework: "vite"`, `buildCommand: "npm run build"`, `outputDirectory: "dist"`, SPA rewrite fallback to `/index.html`, and immutable asset caching).
2. **Configure Environment Variables** (Project Settings → Environment Variables):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Configure Supabase Auth URLs for Email / Gmail OTP**:
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - Set **Site URL** to your production Vercel URL (e.g. `https://bocca-cafe.vercel.app`).
     - Add **Redirect URLs** for `https://bocca-cafe.vercel.app/**` and preview/local URLs (e.g. `https://*.vercel.app/**`, `http://localhost:5173/**`).
   - In **Authentication → Providers → Email**, ensure Email OTP / Magic Link sign-in is enabled.

*(For Netlify deployments, `netlify.toml` provides the equivalent `npm run build` / `dist` publish config and `/* -> /index.html 200` SPA fallback.)*

---

## 4. Playwright End-to-End Tests

Run the mobile-first (`390x844`) and slow-network E2E test suite:

```bash
npm run test:e2e
# or
npx playwright test
```
