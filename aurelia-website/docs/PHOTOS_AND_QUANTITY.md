# Real dish photos and quantity selectors — combined guide

This covers the two completed tasks together: exact dish quantities from menu to
receipt, and real `menu_items.image_url` photos from the owner portal to the
customer and WhatsApp.

## What changed

### Quantity and cart

- `js/ui-components.js` — one shared, accessible stepper used by menu cards,
  quick view, item details and the bag. Buttons are named exactly
  **Decrease quantity** / **Increase quantity**; the number input is clamped to
  `1..20` and announces changes politely.
- `js/main.js` — shared `clampQty`, `setStepperValue`, `bindQuantitySteppers` and
  image helpers.
- `js/menu.js`, `item-details.html` — cards, quick view and dish details use
  the shared stepper. Size/add-on rows now say **Included** because the server
  does not charge for them.
- `js/cart.js` — adds aggregate into one line, never duplicate; quantities are
  integers `1..20`; decrementing below `1` asks before removing; totals use
  menu price × quantity, delivery only for delivery, and the exact seeded
  coupon rules. No tax, free-delivery threshold or size/add-on surcharge.
- `js/checkout.js`, `order-success.html`, `js/tracking.js`, `my-orders.html` —
  show the exact quantity and real photo (or clean placeholder) in the order
  summary, receipt, tracking and order history.
- `css/style.css` — consistent stepper, photo frame, skeleton and checkout
  thumbnail styling.

### Photos and WhatsApp

- `js/supabase-bootstrap.js` — keeps raw `image_url` / `imageUrl`; an empty
  value is **not** replaced with a placeholder in the data model.
- `js/main.js` — `imageSrc()` renders a branded SVG only in the UI; the raw URL
  stays available to orders and WhatsApp.
- `js/whatsapp-order.js` — prints one real public photo URL per dish using the
  🖼️ constant, skips placeholders/missing images, normalizes phone numbers to
  `923XXXXXXXXX`, and best-effort appends the first real photo to the success
  URL / `og:image`.
- `owners-portal/index.html` — menu thumbnails, order-modal photos, paste-URL
  preview, upload preview and a missing-photo banner instead of broken images.
- `supabase/migrations/20261126_photos_storage.sql` — idempotent public
  `menu-images` bucket plus public-read / admin-write storage policies.

The checkout RPC payload is unchanged: item ids and quantities only, never
prices. The server remains the source of truth for the order number and totals.

## Manual test

1. Apply `supabase/migrations/20261126_photos_storage.sql` in **Supabase
   Dashboard → SQL Editor → New query**. Run it even if the bucket exists; it
   updates the bucket to public/5 MB/JPEG-PNG-WEBP and replaces the two storage
   policies idempotently.
2. Start locally with `npm run dev`, then open `http://localhost:3000/menu.html`.
3. In a dish card, set the stepper to **3** and choose *Add to bag* for a Zinger
   Burger. Use quick view or item details to add **2** Rose Panna Cottas.
4. Confirm the bag has two lines with quantities `3` and `2`, not five lines.
   Add the same dish again: its quantity aggregates into the same line. Try
   typing `0`, `21` and `abc`: the value clamps back to `1..20`. Press `−` at
   `1`: a confirmation asks before removing the line.
5. At the current seed prices (Rs. 1,000 and Rs. 650), the delivery estimate is
   subtotal Rs. 4,300 + delivery Rs. 150 = **Rs. 4,450**. With `AURELIA10` it is
   Rs. 4,020. Switching to dine-in removes only delivery: Rs. 3,870 with the
   coupon, Rs. 4,300 without it. The checkout summary must show the same
   quantities and dish thumbnails.
6. Sign in at `http://localhost:3000/owners-portal/`, open **Menu → Edit** on a
   dish. Paste a public `https://` photo URL or upload a JPG/PNG/WEBP up to
   5 MB; the preview appears before saving. Save, then reload the menu. The
   same real photo appears in cards, quick view, item details, bag, checkout,
   tracking, my orders, receipt, portal list and order modal.
7. Place one approved test order from the menu. In `order_items`, confirm
   `quantity` is `3` / `2` and `image_url` is the real URL for uploaded dishes.
   Open the WhatsApp hand-off: real photos are printed as `🖼️ <https URL>`;
   dishes without a photo have no image line at all. A dish with no photo
   shows the branded placeholder in the UI only.
8. Delete the test order only after explicit approval; do not leave test rows
   in the live database.

## Known live limits

- The Phase 2 public-form migrations and Phase 3 owner/audit migrations still
  need to be applied in Supabase. Until then, reservations and contact inserts
  can fail with RLS `42501`, and `owner_contacts` / `audit_log` return `404`.
- No Supabase CLI, database password, `service_role`, owner credentials or
  storage access are available in this workspace. Live upload, owner-only role
  guard, MFA, two-owner realtime, audit triggers and a live price change could
  not be exercised here.
- `og:image` on the receipt is best-effort only: crawlers do not run the page's
  JavaScript. Set `WEBSITE_BASE_URL` in `js/config.js` to the public site URL
  for image previews in shared links.
- No invented keys, phone numbers or fake dish photos were added. Only the
  public publishable key is used in browser files.
