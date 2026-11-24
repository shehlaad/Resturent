# Supabase setup for the static Aurelia site

## Why the site shows "Using locally cached content"

`js/supabase-bootstrap.js` reads three tables from Supabase: **dishes**, **sources**, and **gallery_items**.
The browser's publishable key is valid, but those tables do not exist in the hosted project yet, so
PostgREST returns `PGRST205` ("Could not find the table ... in the schema cache"). The bootstrap then
keeps the local `js/*-data.js` arrays and shows the fallback notice.

This is **not** a key problem and **not** an RLS policy problem — you cannot have an RLS problem on a
table that does not exist.

> `menu_items`, `categories`, `item_options` and `site_settings` are **not** static-site tables. They
> belong to the separate Express + Prisma backend database (`server/prisma/schema.prisma`). Do not
> create them in this Supabase project to make the notice disappear; they are intentionally queried
> through the backend API, not through Supabase's Data API.

## One-time fix (Dashboard, ~2 minutes)

1. Open the project at <https://supabase.com/dashboard/project/mpmcyzlsyzbgpopoegoe>.
2. Go to **SQL Editor** → **New query**.
3. Paste the entire contents of [`setup.sql`](./setup.sql) and click **Run**.
   - It creates the three tables and indexes.
   - Enables RLS and adds public `SELECT` policies.
   - Grants `SELECT` to `anon` and `authenticated` (required now that tables are no longer exposed
     to the Data API automatically).
   - Seeds 12 sources, 42 dishes and 20 gallery items.
   - Runs `notify pgrst, 'reload schema';` so the first browser request does not hit a stale cache.
   - Ends with read-only checks: expect `rows > 0`, `rls_enabled = true`, `anon_can_select = true`.
4. Reload the website. The notice should be gone.

The script is idempotent — running it again updates seed rows instead of duplicating them.

## Verify from the command line

```bash
cd aurelia-website
node scripts/check-supabase.mjs
```

It uses the exact same public URL, publishable key and query strings as the browser code. A passing
run prints `PASS: the site can load live content from Supabase.` and exits `0`.

Common results:

| Result | Meaning | Fix |
| --- | --- | --- |
| `PGRST205` | Table missing from the schema cache | Run `setup.sql` |
| `42501` | Table exists but `anon` has no `SELECT` | Check the `grant select` lines in `schema.sql` |
| `401` | Key rejected | Regenerate `js/supabase-config.js` with `node scripts/generate-supabase-config.mjs` |
| `200` with `[]` | Table reachable but empty | Re-run the seed section of `setup.sql` |

## Editing the SQL later

`setup.sql` is generated. Edit [`schema.sql`](./schema.sql) and/or [`seed.sql`](./seed.sql), then run:

```bash
node scripts/build-setup.mjs
```

## Security

Only the public project URL and `sb_publishable_...` key are used in the browser and in
`check-supabase.mjs`. **Never put a `service_role` key, secret key or database password in
`js/`, in `NEXT_PUBLIC_*` variables, or in any file served to the browser.** The public tables are
read-only: there are no `INSERT`, `UPDATE` or `DELETE` policies for `anon`/`authenticated`.
