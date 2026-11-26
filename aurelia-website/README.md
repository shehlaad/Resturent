# AURELIA — one project, one setup

This folder is the single AURELIA project: public website, Supabase migrations, seed data, edge functions and owner operations.

- Project root: `aurelia-website/`
- Public site: `http://localhost:3000/`
- Owner portal: `http://localhost:3000/owners-portal/` (production: `https://<your-domain>/owners-portal/`)
- Design tokens: black `#0B0B0C`, gold `#C9A24D`, ivory `#F6F1E7`. Currency: `Rs.`.

Legacy Next.js/Express implementations and duplicated files are preserved, not deleted, in the repository `_archive/` folder. They are not part of the deployed site.

## 1. Install and run

Requires Node.js 18 or newer.

```bash
cd aurelia-website
npm install
npm run dev
```

Open:

```text
http://localhost:3000/
```

Useful scripts:

| Command | Purpose |
|---|---|
| `npm run dev` | Serve the site on port 3000. |
| `npm run check` | Scan browser-served files for private credentials. |
| `npm run db:check` | Check the live Supabase project with the public key. |
| `npm run db:seed:live` | Regenerate `supabase/seed.sql` from live public rows. |

## 2. Supabase configuration

The browser reads only:

- `js/supabase-config.js` — public project URL and anon/publishable key.
- `js/config.js` — restaurant details and WhatsApp number.

Never put a `service_role` key, secret key, database password or provider token in `js/`, `*.html`, `css/`, `assets/`, or any `NEXT_PUBLIC_*` variable.

To regenerate the public config:

1. Create `aurelia-website/.env.local` from `.env.example`.
2. Fill only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Run:

```bash
node scripts/generate-supabase-config.mjs
```

`.env.local` is ignored by Git and must not be deployed.

## 3. Database

Live database reference: `aurelia_database.sql` (historical, do not edit).

All **new** database changes go into new, numbered, idempotent files in `supabase/migrations/`. Rules are documented in `supabase/migrations/README.md`.

To apply a migration: Supabase Dashboard → **SQL Editor** → **New query**, paste the entire migration file, then **Run**. Each migration is idempotent, so running it twice is safe. No database password or `service_role` key is stored in this repository.

Public seed data is generated into `supabase/seed.sql` from the live site with:

```bash
npm run db:seed:live
```

Legacy SQL lineages (the Next.js repair file and the older `dishes`/`sources` setup) are archived under `_archive/legacy-sql/`.

## 4. Owner portal and owners

The only owner portal is `owners-portal/index.html`, served at `/owners-portal/`. It has no public link, is disallowed in `robots.txt`, and is marked `noindex`/`noarchive`. It requires a Supabase Auth session and a profile with `role = 'admin'`; a non-admin is signed out and sees a plain "Not authorized" page. Idle sessions sign out after 30 minutes.

To add one of the three owners, follow the exact SQL and MFA steps in `docs/OWNERS.md`. A trigger prevents a fourth admin. Owner WhatsApp numbers are private to admins (`owner_contacts` RLS) and editable only in the portal's Owners page.

A hidden URL is **not** security. Authentication, the role check and Row Level Security are what protect the data. See `docs/SECURITY.md`. For quantity selectors and real dish photos, see `docs/PHOTOS_AND_QUANTITY.md`. For the checkout → database → owner dashboard order flow and its live test steps, see `docs/ORDER_DASHBOARD.md`.

Apply the Phase 3 migrations before using the portal:

- `supabase/migrations/20261126_phase3_owners.sql`
- `supabase/migrations/20261126_phase3_audit_log.sql`

## 5. Deploy

Deploy this folder (`aurelia-website/`) as a static site.

- Vercel project root: `aurelia-website`
- Build command: none required
- Output directory: `.` (static HTML/CSS/JS)
- Do not upload `.env.local`, `server/.env` (archived) or any secret file.
- `vercel.json` supplies security headers and `no-store`/`noindex` headers for admin paths.

After deploying, confirm:

```bash
npm run check
```

## 6. Backups

Supabase Dashboard:

1. Project Settings → Database → Backups.
2. Export/dump the database on a schedule.
3. Store the export in a private, access-controlled location.

Supabase CLI:

```bash
supabase link --project-ref mpmcyzlsyzbgpopoegoe
supabase db dump --linked > backup-$(Get-Date -Format yyyy-MM-dd).sql
```

Recommended routine: weekly database dump plus a dump before any migration. The Supabase free plan does not include point-in-time recovery, so keep your own dated backups.

## 7. Current phase status

Phase 1 complete:

- One active project root.
- One command to run locally.
- One credential scan script.
- One setup guide.
- Admin no longer asks for a pasted key.
- Legacy implementations archived, not deleted.

Later phases add owner-only portal hardening, abuse limits, secure order tracking, WhatsApp edge function, full security audit and final live tests.
