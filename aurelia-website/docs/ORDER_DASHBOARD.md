# Orders: checkout → database → owner portal

This is the end-to-end reference for the live order path.

## What the code does

- `checkout.html` + `js/checkout.js` validate name, Pakistani phone and (for delivery only) address, then call `create_order` with **ids and quantities only**. No price is sent from the browser. Both submit buttons show a spinner and are disabled while the RPC runs; failures appear in `#checkoutStatus` and the cart is kept.
- `src`/`source` is always `website`, `payment_method` is always `cod`. The RPC returns `order_no`, `subtotal`, `delivery_fee`, `discount` and `total`; those values are saved locally and shown on `order-success.html`.
- If a coupon is applied, checkout appends `Coupon: CODE` to the order notes because the `orders` table has no `coupon_code` column. The portal parses that value back out for the receipt.
- `owners-portal/index.html` (the active dashboard; there is no `admin/aurelia-admin.html`) subscribes with `postgres_changes` to `INSERT` and `UPDATE` on `public.orders`. A new order reloads the list, updates the pending badge/stat card, plays a short beep and shows a toast with the order number — no refresh needed.
- The order modal shows date/time, type, payment method, source, customer name/phone with a WhatsApp link, address, notes, every dish with photo/qty/unit price/line total, subtotal, delivery, discount with coupon code, total, handling owner, a live status dropdown and a print button. Printing uses a dedicated `@media print` stylesheet so only the receipt is printed on white paper.

## Live test (two windows)

1. Sign in as an owner at `/owners-portal/` in window A and leave **Overview** open.
2. In window B, add three dishes with different quantities to the bag, open `checkout.html`, choose **Delivery**, fill a real address, add a note, optionally apply `AURELIA10`, and press **Place order**.
3. Window A must show the toast and beep within 1–2 seconds, with the new order at the top of Recent orders and the pending count increased — without clicking Refresh.
4. Click **View** on the new order, check every line, then change the status in the modal dropdown. The table and the receipt must both reflect the new status.
5. Press **Print receipt** and confirm the preview contains only the order details.

## Verify the saved rows in Supabase

Orders are protected by RLS, so the public anon key intentionally returns `[]`. In the Supabase SQL Editor run:

```sql
select id, order_no, customer_name, customer_phone, order_type, address, notes,
       subtotal, delivery_fee, discount, total, payment_method, source, status, created_at
from public.orders
order by created_at desc
limit 5;

select o.order_no, i.item_name, i.image_url, i.unit_price, i.quantity, i.line_total
from public.order_items i
join public.orders o on o.id = i.order_id
where o.order_no = 'AUR-20261126-0003'
order by i.created_at;
```

## Known limits

- Guest checkout creates orders with `user_id = null`; RLS allows only admins/staff to read them. `order-tracking.html` and `my-orders.html` therefore display the **server-confirmed** order saved locally after the RPC succeeds — they do not query `orders`. A public order-lookup RPC would need a database change and was deliberately not added.
- WhatsApp crawler previews cannot be guaranteed on a static receipt page because crawlers do not execute JavaScript; the real public image URL is included in the WhatsApp message and used as a best-effort `og:image` update.
