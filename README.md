# AURELIA — Supabase Restaurant Website + Admin Dashboard

AURELIA is a Next.js (App Router) restaurant website connected to Supabase for live menu data, guest checkout, order tracking, reservations, contact messages, and a role-based admin/kitchen dashboard.

## What was added

- **`aurelia_fixes.sql`** — idempotent Supabase SQL fixes/bootstrap. Creates missing tables/columns, enables RLS, adds secure policies, fixes reservation/contact inserts, adds kitchen-only order status trigger, implements secure `create_order` and `track_order` RPCs, adds `reviews`, required `site_settings`, `menu-images` storage policies, Realtime publication, and seed data.
- **Supabase client** — `client/src/lib/supabase.js` using anon/publishable key only.
- **Public website** — live menu from Supabase, checkout via `create_order` RPC, `/track` via `track_order`, reservation/contact forms, WhatsApp button from `site_settings`.
- **Admin dashboard** — `/admin/login` + role-guarded `/admin/*` pages: Overview, Live Orders, Menu Manager, Reservations, Messages, Coupons, Customers/Reports CSV, Settings, Staff.

## Tech stack

- Next.js 16 (App Router), React 19, Tailwind 4
- Supabase (`@supabase/supabase-js`) — Postgres, Auth, RLS, RPC, Storage, Realtime
- Zustand, Sonner, Framer Motion, Lucide

## Setup

### 1. Install dependencies

```bash
cd client
npm install
```

### 2. Configure environment variables

Create `client/.env.local` (or copy from `client/.env.example`):

```env
# Use anon/publishable key ONLY. Never add service_role key.
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY

# Next.js browser-exposed equivalents (also supported)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_ANON_OR_PUBLISHABLE_KEY
```

> The app accepts both `VITE_*` and `NEXT_PUBLIC_*` names. `next.config.ts` maps VITE vars for browser builds. **Do not use a service_role key.**

### 3. Run SQL in Supabase SQL Editor

**Exact run order:**

1. Run your original `aurelia_database.sql` first **if you have it**.
2. Run `aurelia_fixes.sql` second.
3. If you do **not** have the original `aurelia_database.sql`, run **only `aurelia_fixes.sql`**. It is self-contained and idempotent.

`aurelia_fixes.sql` includes:
- RLS enabled + explicit grants on all required tables
- Reservation insert policy: `status = 'pending'`
- Contact insert policy: `is_read = false AND length(message) <= 2000`
- Kitchen trigger: kitchen may change only `orders.status`; admins may change money/payment/customer fields
- `create_order(payload jsonb)` RPC: server-side pricing only, coupon `FOR UPDATE`, rejects when `restaurant_open=false`, waives delivery fee above `free_delivery_over`, never accepts browser prices
- `track_order(p_order_no, p_phone)` RPC: `SECURITY DEFINER`, matches order number + phone (normalizes +92/03 formats)
- `reviews` table with admin approval
- `site_settings` keys: `restaurant_open`, `free_delivery_over`, `opening_hours` (+ restaurant/WhatsApp/delivery/tax keys)
- `menu-images` storage bucket policies
- Realtime publication for `orders`
- Seed categories/menu items/coupons/settings

### 4. Create first admin user

1. In Supabase Dashboard → Authentication → Users, create a user with email/password.
2. Copy the user's UUID.
3. Run this in SQL Editor:

```sql
-- Replace with your real Auth user UUID and email
insert into public.profiles (id, full_name, name, email, role)
values (
  '00000000-0000-0000-0000-000000000000',
  'AURELIA Admin',
  'AURELIA Admin',
  'admin@aurelia.pk',
  'admin'
)
on conflict (id) do update
set full_name = excluded.full_name,
    name = excluded.name,
    email = excluded.email,
    role = 'admin',
    updated_at = now();
```

To create a kitchen user, use the same pattern with `role = 'kitchen'`.

### 5. Run locally

```bash
cd client
npm run dev
```

Open http://localhost:3000.

## Important routes

| Route | Purpose |
|---|---|
| `/` | Home |
| `/menu` | Live Supabase menu |
| `/checkout` | Guest checkout via `create_order` RPC |
| `/track` | Track order via `track_order` RPC |
| `/reserve` | Reservation request (inserts `pending`) |
| `/contact` | Contact form (validated insert) |
| `/admin/login` | Supabase email/password staff login |
| `/admin` | Admin overview |
| `/admin/live-orders` | Live Orders Kanban/table + Realtime + print ticket |
| `/admin/menu` | Menu Manager + image upload |
| `/admin/reservations` | Reservation management |
| `/admin/messages` | Contact inbox |
| `/admin/coupons` | Coupon CRUD |
| `/admin/reports` | Customers/revenue + CSV export |
| `/admin/settings` | Site settings |
| `/admin/staff` | Profile role management |

## Security notes

- **Anon key only** in frontend. No `service_role` key is used or requested.
- **RLS is authoritative**. UI role guards are convenience only.
- `create_order` calculates all prices/totals server-side from `menu_items`. Browser sends only `menu_item_id` and `quantity` (plus customer/contact fields).
- `track_order` is the only public order-read path and requires matching order number + phone.
- Reservation inserts are forced to `status='pending'`.
- Contact inserts are forced to `is_read=false` and `length(message)<=2000`.
- User input is rendered as text; no `dangerouslySetInnerHTML` with user data.

## Build / verification

```bash
cd client
npm run typecheck
npm run build
```

See `TEST_CHECKLIST.md` for manual and automated checks.

## Deploy (Vercel / Netlify)

1. Push the repo to Git.
2. Set project root to `client/` (or configure build command accordingly).
3. Build command: `npm run build`
4. Output: Next.js default (`.next`)
5. Add environment variables in hosting dashboard:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_*` equivalents)
6. Ensure Supabase Auth Site URL / Redirect URLs include your deployed domain (especially for `/admin/login`).
7. Deploy. Run SQL in Supabase before first use.

## Notes

- `aurelia_database.sql` was not present in this repository; `aurelia_fixes.sql` was made idempotent and self-contained based on the exact table names you specified.
- The old Express/Prisma backend remains in `server/` but the AURELIA Supabase flows use Supabase directly from the Next.js client.
- Times are displayed in **Asia/Karachi**; money is formatted as **Rs. 1,299**.
