# AURELIA — Phase 1 audit

Status: **audit completed before the approved archive/setup step**. The inventory below reflects the pre-archive layout. After approval, legacy files were moved into `_archive/`; no files were deleted.

Full raw file list with sizes: `PHASE1_FULL_FILE_LIST.txt`.

## 1. What is actually installed

There are **three overlapping implementations** in this folder:

| Area | Role | Status |
|---|---|---|
| `aurelia-website/` | Static HTML/CSS/JS storefront plus `admin/aurelia-admin.html` | **Active system** — this is the one currently connected to the live Supabase project |
| `client/` | Next.js 16 App Router storefront and admin pages | Legacy/alternative implementation; root `README.md` still describes this stack |
| `server/` | Express + Prisma REST API with JWT auth and Socket.io | Legacy/alternative backend; superseded by Supabase RPC/RLS |
| Root `package.json` | Only two Supabase dependencies; no scripts | Not usable as the one-command setup yet |

Live public config is in `aurelia-website/js/supabase-config.js`. It contains only the Supabase URL and `sb_publishable_...` anon/publishable key. No `service_role` key value was found in public files.

Env files found (values intentionally not shown):

| File | Keys present | Git status |
|---|---|---|
| `.env.local` | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ignored by `.gitignore` |
| `aurelia-website/.env.local` | same two keys | ignored by `aurelia-website/.gitignore` |
| `client/.env.local` | `NEXT_PUBLIC_API_URL` | ignored by root `.gitignore` |
| `server/.env` | database/JWT/Stripe/Cloudinary-style server secrets | ignored by root `.gitignore` |

`server/.env` must never be copied into a public/deployed folder.

## 2. Root files

| File | Purpose |
|---|---|
| `.env.example` | Legacy env template for the Next.js + Express setup. Needs consolidation. |
| `.env.local` | Local public Supabase URL/key values for scripts. Ignored by Git. |
| `.gitignore` | Ignores env files, dependencies, `.next`, `dist`, temp files. Needs `supabase/.temp` added and site-specific paths consolidated. |
| `aurelia_fixes.sql` | Large idempotent Supabase repair/bootstrap SQL written for the Next.js implementation. Overlaps with the live database and with `aurelia_database.sql`. |
| `package.json` | Only lists Supabase dependencies; no `dev`/`check` scripts. |
| `package-lock.json` | Lockfile for the root package. |
| `README.md` | Current setup guide, but it documents the Next.js `client/` stack, not the active static site. Must be rewritten. |
| `TEST_CHECKLIST.md` | Manual/automated checklist written for the Next.js + `aurelia_fixes.sql` setup. Needs rewriting for the final single setup. |

## 3. Active site — `aurelia-website/`

### Config, docs and database

| File | Purpose |
|---|---|
| `.env.example` | Template for the two public Supabase values. |
| `.env.local` | Local copy of the public Supabase values. Ignored. |
| `.gitignore` | Ignores local env files. |
| `IMAGE_SOURCES.md` | Credits and source URLs for local images; notes which chef portraits are originals vs optimized copies. |
| `aurelia_database.sql` | Full original-style Supabase schema for the live tables (`profiles`, `categories`, `menu_items`, `orders`, `order_items`, `reservations`, `contact_messages`, `coupons`, `site_settings`), RLS, `create_order`, storage and Realtime. This is the closest SQL to the live database. |
| `supabase/README.md` | Old setup guide claiming the site reads `dishes`, `sources`, `gallery_items`. Now stale — the live site reads `categories`/`menu_items`. |
| `supabase/IMAGE_STORAGE.md` | Notes about moving local image paths into a Storage bucket. Bucket name here (`food-images`) differs from the live bucket (`menu-images`). |
| `supabase/schema.sql` | Older static-site schema for `dishes`, `sources`, `gallery_items`. Does not match the live database. |
| `supabase/seed.sql` | Generated seed data for the older `sources`/`dishes`/`gallery_items` tables. |
| `supabase/setup.sql` | Generated concatenation of the older schema + seed. |
| `supabase/public-read-policies.sql` | Read-only policies for the older connection-test tables. |
| `supabase/migrations/0001_connection_tables.sql` | Older migration for connection-test tables; uses names that do not match the current live menu wiring. |

### Public pages

| File | Purpose |
|---|---|
| `index.html` | Home page; now hydrates featured/hero dishes from Supabase. |
| `menu.html` | Menu browser; primary Supabase menu/category page. |
| `item-details.html` | Dish detail page; hydrates one live `menu_items` row. |
| `checkout.html` | Guest checkout form; calls `create_order`. |
| `order-success.html` | Shows server-returned order number and totals; builds customer WhatsApp message. |
| `order-tracking.html` | Customer order tracking page; currently uses local/tracking helper, to be replaced by secure RPC in Phase 4. |
| `my-orders.html` | Local browser order history page. |
| `cart.html` | Shopping bag page. |
| `reservation.html` | Reservation form; inserts into `reservations`. |
| `contact.html` | Contact form; inserts into `contact_messages`. |
| `about.html` | Static editorial page. |
| `our-food.html` | Static food/ingredient story page. |
| `quality-sourcing.html` | Supplier/sourcing page. |
| `community.html` | Static community page. |
| `gallery.html` | Gallery page driven by `js/gallery-data.js`. |
| `blog.html` | Journal index. |
| `blog-post.html` | Single journal article. |
| `careers.html` | Careers page. |
| `offers.html` | Offers page. |
| `faq.html` | FAQ page. |
| `privacy-policy.html` | Privacy policy. |
| `terms.html` | Terms of use. |
| `404.html` | Not-found page. |
| `connection-test.html` | Diagnostic page for Supabase connectivity. Only linked from the old admin dashboard. Candidate for removal/archiving. |

### Admin

| File | Purpose |
|---|---|
| `admin/aurelia-admin.html` | **Active owner/admin dashboard.** Supabase Auth sign-in, role check (`role = 'admin'`), overview/orders/menu/reservations/messages/coupons, live Realtime order alerts and sound. Currently contains the “paste anon key” setup screen that Phase 1 must remove. No public page links to it. |
| `admin/dashboard.html` | Older, minimal admin/diagnostic dashboard. Duplicate/superseded. |
| `admin/status-badge.js` | Status badge helper used only by the older `dashboard.html`. |

### CSS

| File | Purpose |
|---|---|
| `css/style.css` | Global luxury black/gold/ivory design system. |
| `css/animations.css` | Shared animations and scroll-reveal states. |
| `css/admin.css` | Admin/kitchen layout styles; currently not loaded by `aurelia-admin.html`, which has inline CSS. |
| `css/sources.css` | Sourcing/our-food page styles. |
| `css/supabase.css` | Small status UI for Supabase loading/fallback notices. |
| `css/whatsapp.css` | WhatsApp order UI styling. |
| `css/ingredients.css` | Ingredient explorer styles — **no HTML/JS reference found**. Unused candidate. |

### JavaScript

| File | Purpose |
|---|---|
| `js/main.js` | Shared engine: utilities, theme, loader, navigation, validation, toast, modal, cart drawer. |
| `js/config.js` | Restaurant identity, WhatsApp number (`923329226843`), fees, hours. |
| `js/supabase-config.js` | Public Supabase URL and publishable/anon key only. |
| `js/supabase-client.js` | Shared Supabase JS loader/client, timeout and friendly-error helpers. |
| `js/supabase-bootstrap.js` | Hydrates menu/categories/gallery from Supabase and dispatches data-ready; falls back to local data. |
| `js/api.js` | Supabase read helpers with local fallback and user-facing fallback notice. |
| `js/menu-data.js` | Emergency local menu data. Must remain fallback only. |
| `js/menu.js` | Menu page controller. |
| `js/cart.js` | Cart state, totals, coupon handling, localStorage cart. |
| `js/checkout.js` | Checkout controller; sends only item IDs/quantities to `create_order`. |
| `js/whatsapp-order.js` | Builds the customer WhatsApp handoff from the server-confirmed order. |
| `js/tracking.js` | Legacy/local tracking controller used by `order-tracking.html`. |
| `js/ui-components.js` | Shared card/detail presentational helpers. |
| `js/contact-details.js` | Shared contact detail renderer from `js/config.js`. |
| `js/gallery-data.js` | Gallery content data. |
| `js/gallery.js` | Gallery page controller. |
| `js/ingredients.js` | Ingredient explorer data/controller used by menu/our-food content. |
| `js/sources-data.js` | Supplier copy data. |
| `js/sources.js` | Sourcing page controller. |
| `js/connection-test.js` | Diagnostic script for `connection-test.html`. Candidate for removal/archiving. |

### Scripts and vendor

| File | Purpose |
|---|---|
| `scripts/build-setup.mjs` | Builds `supabase/setup.sql` from schema + seed. Related to the older SQL lineage. |
| `scripts/check-supabase.mjs` | Command-line live Supabase connection check using public values. |
| `scripts/generate-seed.mjs` | Regenerates the older `supabase/seed.sql` from local JS data files. |
| `scripts/generate-supabase-config.mjs` | Writes `js/supabase-config.js` from `.env.local`. Keep and improve. |
| `vendor/supabase-js.js` | Vendored Supabase JS fallback if the CDN fails. |

### Images

All files under `assets/images/` and `chef image/` are local photography: dish photos, dish detail photos, source/farm photos, page heroes, gallery images, guest/team portraits, and favicon. `IMAGE_SOURCES.md` documents their licenses and credits. The complete individual filenames are in `PHASE1_FULL_FILE_LIST.txt`.

Notes:
- `chef image/*.jpg` are owner-supplied originals; the matching `.webp` files are optimized copies. `IMAGE_SOURCES.md` explicitly says to keep both.
- `client/public/images/*` contains 13 byte-identical copies of images also in `aurelia-website/assets/images/`.
- `about-chef-arjun.webp` and `about-chef-priya.webp` appear to be unused stock fallbacks. `about-chef-meera.webp` is still used as the `blog-post.html` author avatar.

## 4. Legacy Next.js app — `client/`

| File | Purpose |
|---|---|
| `.env.example` | Env template for public Supabase values. Duplicate template. |
| `.env.local` | Local API URL only. Ignored. |
| `AGENTS.md` | Next.js-version-specific agent rules injected by `next dev`. Must be respected if this folder is ever edited. |
| `next.config.ts` | Next.js configuration, including env mapping. |
| `next-env.d.ts` | Next.js generated TypeScript declarations. |
| `package.json` | Next.js 16 scripts and dependencies. |
| `package-lock.json` | Next dependency lockfile. |
| `postcss.config.mjs` | Tailwind/PostCSS config. |
| `tsconfig.json` | TypeScript config. |
| `tsconfig.tsbuildinfo` | Generated TypeScript build cache. |
| `public/images/*` | 13 image files, all byte-identical duplicates of images in the active site. |
| `src/app/page.tsx` | Next home page. |
| `src/app/menu/page.tsx`, `src/app/menu/[id]/page.tsx` | Next menu listing/detail pages. |
| `src/app/checkout/page.tsx` | Next checkout page using Supabase RPC. |
| `src/app/cart/page.tsx` | Next cart page. |
| `src/app/contact/page.tsx` | Next contact page. |
| `src/app/reserve/page.tsx` | Next reservation page. |
| `src/app/track/page.tsx` | Next order tracking page. |
| `src/app/orders/page.tsx`, `src/app/orders/[id]/page.tsx` | Stub/order pages. |
| `src/app/login/page.tsx`, `src/app/register/page.tsx` | Customer auth stubs. |
| `src/app/kitchen/page.tsx` | Kitchen stub page. |
| `src/app/admin/**` | Duplicate role-based admin implementation: overview, live orders, menu, messages, coupons, reports, reservations, settings, staff, login. |
| `src/components/admin-shell.tsx` | Admin layout/navigation for the duplicate admin. |
| `src/components/cart-drawer.tsx` | Cart drawer. |
| `src/components/menu-card.tsx` | Menu card. |
| `src/components/phase-one-showcase.tsx` | Phase-one smoke-test/showcase component. |
| `src/components/providers.tsx` | React context providers. |
| `src/components/site-footer.tsx`, `site-header.tsx` | Next site chrome. |
| `src/components/status-badge.tsx` | Duplicate status badge helper. |
| `src/components/whatsapp-float.tsx` | Floating WhatsApp button. |
| `src/lib/api.ts` | Fetch wrapper for the legacy Express API. |
| `src/lib/data.ts` | Supabase data layer for the Next app. |
| `src/lib/format.ts` | Currency/time formatting. |
| `src/lib/supabase.js` | Next browser Supabase client using env vars. |
| `src/lib/types.ts` | TypeScript types. |
| `src/store/auth.ts` | Zustand auth store. |
| `src/store/cart.ts` | Zustand cart store. |
| `src/app/globals.css` | Tailwind theme tokens. |
| `.next/**` | Generated Next build/dev/cache output. Reproducible; should not be kept in the final project. |

## 5. Legacy Express/Prisma server — `server/`

| File | Purpose |
|---|---|
| `.env` | Local server secrets. Ignored by Git. Must stay out of the public deploy root. |
| `.env.example` | Server env template (DB, JWT, rate limits, Stripe, Cloudinary). |
| `package.json`, `package-lock.json` | Express/Prisma dependencies and scripts. |
| `tsconfig.json` | TypeScript config. |
| `prisma/schema.prisma` | Separate database schema using Prisma enums. Duplicates/conflicts with the Supabase schema. |
| `prisma/migrations/20261119093423_init/migration.sql` | Initial Prisma migration. |
| `prisma/migrations/migration_lock.toml` | Prisma migration lock. |
| `prisma/seed.ts` | Seed script for the Prisma database. |
| `src/app.ts` | Express app factory. |
| `src/server.ts` | HTTP entry point. |
| `src/config/env.ts` | Zod env validation. |
| `src/config/logger.ts` | Structured JSON logger with secret redaction. |
| `src/config/prisma.ts` | Shared PrismaClient. |
| `src/lib/errors.ts` | Application error types. |
| `src/lib/request-id.ts` | Request ID helper. |
| `src/lib/response.ts` | JSON response envelope. |
| `src/lib/serializers.ts` | Decimal serialization. |
| `src/lib/token.ts` | JWT helpers using httpOnly cookies. |
| `src/middleware/auth.ts` | Auth/role middleware. |
| `src/middleware/error-handler.ts` | Central error handler. |
| `src/middleware/request-logger.ts` | Request logging middleware. |
| `src/realtime/socket.ts` | Socket.io realtime order/status channel. |
| `src/routes/admin.routes.ts` | Admin API endpoints. |
| `src/routes/auth.routes.ts` | Register/login/logout endpoints. |
| `src/routes/coupon.routes.ts` | Coupon lookup endpoint. |
| `src/routes/health.routes.ts` | Health endpoints. |
| `src/routes/menu.routes.ts` | Menu/review endpoints. |
| `src/routes/order.routes.ts` | Order creation/status endpoints with server-side pricing. |
| `src/routes/reservation.routes.ts` | Reservation endpoints. |
| `src/services/pricing.ts` | Server-side pricing service. |
| `dist/**` | Generated compiled JavaScript and source maps. Reproducible; should not be kept in the final project. |

## 6. Duplicate / overlapping items

### Clear duplicates or near-duplicates

1. **Two admin dashboards in the active site**
   - Keep: `aurelia-website/admin/aurelia-admin.html`
   - Legacy: `aurelia-website/admin/dashboard.html`, `aurelia-website/admin/status-badge.js`

2. **A second complete admin dashboard in Next.js**
   - `client/src/app/admin/**`, `client/src/components/admin-shell.tsx`, `client/src/components/status-badge.tsx`

3. **Two complete storefronts**
   - Active static site: `aurelia-website/*.html`
   - Legacy Next app: `client/src/app/**`

4. **Two backends**
   - Active: Supabase RPC/RLS + `create_order`
   - Legacy: `server/` Express/Prisma API with its own pricing/auth/realtime

5. **Four SQL lineages**
   - `aurelia-website/aurelia_database.sql` — closest to the live database
   - `aurelia_fixes.sql` — Next-app repair SQL, overlapping tables/functions
   - `aurelia-website/supabase/schema.sql` + `seed.sql` + `setup.sql` — older `dishes`/`sources`/`gallery_items` model
   - `server/prisma/migrations/.../migration.sql` — separate Prisma schema

6. **Duplicate env files**
   - `.env.local` and `aurelia-website/.env.local` have identical contents (public values only).
   - `client/.env.local` and `server/.env` are separate legacy configs; `server/.env` contains secrets.

7. **Duplicate images**
   - 13 files in `client/public/images/` are byte-identical copies of files in `aurelia-website/assets/images/`.

8. **Duplicate chef images by subject**
   - `chef image/*.jpg` originals and `chef image/*.webp` optimized copies. `IMAGE_SOURCES.md` says to keep both.

### Unused or orphan candidates

- `aurelia-website/connection-test.html` and `js/connection-test.js` — diagnostic only; effectively orphaned from the public site.
- `aurelia-website/admin/dashboard.html` and `admin/status-badge.js` — superseded admin.
- `aurelia-website/css/ingredients.css` — no reference found.
- `about-chef-arjun.webp`, `about-chef-priya.webp` — documented as not currently referenced.
- `client/`, `server/`, `.next/**`, `server/dist/**`, `client/tsconfig.tsbuildinfo` — legacy/generated.
- Older SQL files listed above — should be archived or replaced by new idempotent migrations, but **not dropped or edited in place** per your rules.

## 7. Proposed single-project structure

Adapted to what really exists, keeping the static site working:

```text
aurelia/                         (proposed project root; today this is aurelia-website/)
  package.json                   dev, check, db:types scripts
  README.md                      one setup guide
  .env.example                   names only, no secrets
  .gitignore                     include .env*, node_modules, supabase/.temp, editors
  vercel.json                    headers/security config
  index.html, menu.html, ...     public site pages
  js/ css/ assets/ vendor/       active site code
  owners-portal/                 ONE admin panel, non-obvious path (Phase 3)
  supabase/
    migrations/                  NEW idempotent migration files only
    functions/                   Edge functions (Phase 5)
    seed.sql                     final seed for the live schema
    config.toml                  optional Supabase CLI config
  docs/
    SECURITY.md
    OWNERS.md
    WHATSAPP_SETUP.md
```

Actions that need your approval before I do them:

- Move `aurelia-website/` to the single project root and decide whether to call it `aurelia/`.
- Remove/archive `client/` and `server/` legacy trees.
- Remove/archive the duplicate admin files, connection-test files, unused CSS, unused stock images, and generated build output.
- Decide what to do with the four SQL lineages. I recommend: keep `aurelia_database.sql` as historical reference, create all future changes as **new** files in `supabase/migrations/`, and archive the other SQL rather than dropping/editing existing database objects.

## 8. Security observations from the audit

- No `service_role` key value was found in public site files. The only `service_role` hits are warning text such as “never paste the service_role key here”.
- `js/supabase-config.js` correctly contains only the public URL and `sb_publishable_...` key.
- `server/.env` contains secret-shaped variables and is ignored by Git. It must not be included in any static deployment.
- The active admin currently accepts a pasted anon key and stores it in `localStorage` (`aurelia_anon_key`). Phase 1 task 4 will remove this screen and load `js/supabase-config.js` directly.
- The active admin already has an `esc()` helper used across rendered order/menu/message data; Phase 6 will verify every `innerHTML` path.
- Admin is not linked from public pages, which is good. Phase 3 will add `noindex`, `robots.txt`, MFA guidance, inactivity sign-out and a non-obvious path.

## 9. Phase 1 status

Completed in this audit:

- Opened and inspected real files.
- Counted and mapped the whole repository.
- Identified active vs legacy stacks.
- Identified duplicates, unused files and conflicting SQL lineages.
- Confirmed Git ignores the existing env files.

Not done yet, pending your approval:

- No files deleted.
- No files moved.
- No files renamed.
- No SQL changed.
- No database changed.
