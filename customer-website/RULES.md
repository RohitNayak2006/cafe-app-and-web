# Customer Website Project Rules

These rules govern `d:\Documents\cafe app & web\customer-website` and must be followed by every contributor and automation workflow without exception.

## 1. Technology Stack
- **Frontend**: React, TypeScript, Vite, Tailwind CSS (`tailwindcss` + `@tailwindcss/vite`), React Router (`react-router-dom`), `qrcode`, and `lucide-react`.
- **Backend & Realtime**: Supabase (`@supabase/supabase-js`) for PostgreSQL, Auth (Email / Gmail OTP), Row Level Security (RLS), RPCs, and Realtime subscriptions.
- **Payment Gateway**: No live payment gateway SDK (such as Razorpay or Stripe) is integrated yet. Keep checkout payment handling behind a clean modular adapter interface so live verification can be wired later via `supabase/functions/confirm-payment/index.ts`.

## 2. Mobile-First Design
- Design for a mobile viewport baseline of **`390x844`** first, then scale cleanly up to tablet and desktop.
- Every interactive button, tab, quantity control, and navigation item must meet a **`>= 44px`** minimum touch target height (`min-h-[44px]`).
- Avoid horizontal overflow, keep images lightweight with graceful local SVG fallbacks, and ensure the persistent Call Waiter action never overlaps the floating cart bar.

## 3. Environment Keys & Secrets
- **Never hardcode** Supabase URLs, anon keys, service-role keys, or any other secrets in `src/`, `public/`, tests, or config files.
- Always read client configuration strictly from `.env` via Vite environment variables:
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Never commit `.env` or `.env.*.local` files. Keep `.env.example` up to date as the non-secret template.
- If environment variables are missing at runtime, render an actionable setup banner (`isSupabaseConfigured`) instead of crashing.

## 4. Single Shared Database & Exact Table Names
- **Never create a second database.** Both `customer-website` (Plan 1) and `management-app` (Plan 2) connect to the exact same single Supabase project and identical canonical schema (`supabase/migrations/001_initial_schema.sql`).
- Always use these **exact 11 shared table names**:
  1. `restaurants`
  2. `staff`
  3. `tables`
  4. `menu_items`
  5. `customers`
  6. `coupons`
  7. `orders`
  8. `order_items`
  9. `bills`
  10. `service_requests`
  11. `complaints`

## 5. Strict Read/Write & Payment Privilege Boundaries
- The Customer Website is **strictly read-only** on `restaurants`, `tables`, and `menu_items`.
- Customers can never modify restaurant settings, table configuration, menu item availability, or menu prices, and can never read or mutate other customers' orders, bills, or profiles.
- Customers must **never directly mark an online order `paid`**. Online `payment_status = 'paid'` is exclusively set server-side via `service_role` (`public.confirm_online_payment` / `confirm-payment` Edge Function) after verified webhook confirmation, or by authorized cafe staff (`mark_offline_order_paid`) for cash/in-person settlement.
- Menu browsing, cart editing, `localStorage` cart persistence, and Call Waiter (`service_requests`) must work without requiring login; authentication triggers only on Place Order or when visiting `/account` or an authenticated `/orders/:orderId` route.
- The 15% WhatsApp welcome coupon may be granted **at most once** per customer account, only on the first order lifecycle, never resets on profile edits, and rejects duplicate WhatsApp numbers already used on another account.

## 6. Actionable Error Message Discipline
- **Every customer-facing error message** (inline validation, toast/banner, auth error, payment failure, network error) must clearly state two things in plain English:
  1. **What went wrong** (never expose raw SQLSTATE codes, Postgres internals, or stack traces).
  2. **What to do next** (a concrete next step, retry button, or fallback action such as paying by cash or clearing a duplicate WhatsApp number).
