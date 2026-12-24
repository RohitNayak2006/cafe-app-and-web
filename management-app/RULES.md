# Project Rules — Cafe Management App (Plan 2)

Every contributor and AI agent working in `d:\Documents\cafe app & web\management-app` must follow these rules:

1. **Stack**: React with Vite, Tailwind CSS, and Supabase (TypeScript preferred).
2. **Mobile-First & Installable PWA**: Every screen must be mobile-friendly, touch-friendly (large tap targets), and installable to phone/tablet home screens via Web App Manifest + Service Worker.
3. **Environment Secrets Only**: Never hardcode Supabase URLs, keys, or payment credentials in source code. Read them strictly from `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_CUSTOMER_WEBSITE_URL`).
4. **Single Shared Database**: This Management App and the Customer Website (`../customer-website`) share **one single Supabase project**. Never create a second database.
5. **Exact Table Names**: Always use the canonical table names defined in `supabase/migrations/001_initial_schema.sql`:
   - `restaurants`, `staff`, `tables`, `menu_items`, `customers`, `coupons`, `orders`, `order_items`, `bills`, `service_requests`, `complaints`
6. **Row Level Security Everywhere**: Every table must have RLS enabled. Staff can read and modify only rows belonging to their own `restaurant_id`. Customers can read menus/restaurant info, create orders/service requests/complaints, and view only their own orders/bills.
7. **Online Payment Integrity**: Online `paid` status may only be set by a trusted server function (`confirm_online_payment` via `service_role`) after payment gateway verification. Live Razorpay integration is intentionally deferred—keep clean placeholders without live SDK calls.
8. **Actionable Error Messages**: Every error shown to users must clearly explain what went wrong and what to do next.
9. **Role-Based Screens**: `owner`, `kitchen`, and `waiter` roles see role-appropriate navigation and actions.
