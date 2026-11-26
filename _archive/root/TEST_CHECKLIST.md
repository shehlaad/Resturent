# AURELIA — Test Checklist

## Automated checks (run in this environment)

- [x] `cd client && npm run typecheck` — passed
- [x] `cd client && npm run build` — passed (Next.js 16.4.6, Turbopack)
- [x] `aurelia_fixes.sql` executed against a scratch PostgreSQL 17 database with Supabase stubs — passed
- [x] `create_order` RPC smoke test — returned order_no, calculated totals server-side, applied coupon
- [x] `track_order` RPC smoke test — matched +92/03 phone formats; rejected wrong phone

## Manual / Supabase project checks

### SQL setup
- [ ] Run original `aurelia_database.sql` in Supabase SQL Editor (if you have it)
- [ ] Run `aurelia_fixes.sql` in Supabase SQL Editor
- [ ] Confirm tables exist: profiles, categories, menu_items, orders, order_items, order_status_history, reservations, contact_messages, coupons, site_settings, reviews
- [ ] Confirm RLS is enabled on all public tables
- [ ] Confirm `menu-images` storage bucket exists and is public

### Public website
- [ ] Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_*`) in `client/.env.local`
- [ ] `cd client && npm run dev` — homepage loads without console errors
- [ ] Menu page loads live categories/items from Supabase
- [ ] Add item to cart, checkout as guest with only menu_item_id+quantity sent to RPC
- [ ] Order confirmation shows returned `order_no` and `total`
- [ ] Track order page finds order with order number + matching phone
- [ ] Track order rejects wrong phone number
- [ ] Reservation form inserts row with `status='pending'`
- [ ] Contact form inserts row with `is_read=false`; message > 2000 chars rejected
- [ ] WhatsApp floating button uses `site_settings.whatsapp_number`
- [ ] When `restaurant_open=false`, checkout shows RPC rejection

### Admin / Kitchen
- [ ] Create first admin user in Supabase Auth, then run first-admin SQL (see README)
- [ ] Admin can log in at `/admin/login`
- [ ] Admin sees all dashboard pages
- [ ] Kitchen user can log in and only access `/admin/live-orders`
- [ ] Customer/non-staff profile is redirected away from `/admin`
- [ ] Live Orders receives Realtime insert/update, plays sound and shows toast
- [ ] Kitchen can change only order status (trigger/RLS prevents money field changes)
- [ ] Admin can change payment status and cancel orders
- [ ] Print ticket produces 80mm layout
- [ ] Menu Manager CRUD works; image upload accepts jpeg/png/webp <= 5MB
- [ ] Reservations/Messages/Coupons/Settings/Staff pages save correctly
- [ ] Customers/Reports CSV export downloads

### Security / RLS spot checks
- [ ] Anonymous client cannot select from `orders` table directly
- [ ] Anonymous client cannot insert reservation with `status != 'pending'`
- [ ] Anonymous client cannot insert contact message with `is_read=true`
- [ ] Anonymous client cannot read non-public site settings
- [ ] No `service_role` key present in client code or env examples
- [ ] No `dangerouslySetInnerHTML` with user data
