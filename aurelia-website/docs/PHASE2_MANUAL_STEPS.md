# Phase 2 — steps that must be run in Supabase

These steps need dashboard access. No `service_role` key, database password or private token is required or wanted in this repository.

Open **Supabase Dashboard → SQL Editor → New query** for each block below.

## 1. Apply the public-form migration (blocks reservation and contact inserts)

Paste the **entire contents** of:

`supabase/migrations/20261126_phase2_public_forms.sql`

then click **Run**. The file is idempotent; running it twice is safe.

Verify:

```sql
select tablename, policyname, permissive, roles, cmd
from pg_policies
where tablename in ('reservations', 'contact_messages')
order by tablename, policyname;
```

Expected: `reservations public insert` and `contact public insert` exist for `anon` + `authenticated`, with `cmd = INSERT`. The admin policies must still be present.

## 2. Price-change check

1. Sign in to the owner admin panel and change one dish's price.
2. Reload `menu.html` normally (no hard refresh, no devtools cache clear needed).
3. Confirm the new price appears.
4. Optional SQL confirmation:

```sql
select name, price, updated_at
from public.menu_items
where name = 'Aurelia Signature Burger';
```

The site reads `menu_items` on every page load; `menu-data.js` is only used if Supabase fails. Saved cart lines are re-priced from that same live response, so stale localStorage prices cannot survive a reload.

## 3. Remove the Phase 2 test orders (only after previewing)

```sql
select id, order_no, customer_name, customer_phone, total, created_at
from public.orders
where order_no in ('AUR-20261125-0001', 'AUR-20261126-0002')
order by order_no;
```

If and only if the preview shows exactly those two test orders:

```sql
delete from public.orders
where order_no in ('AUR-20261125-0001', 'AUR-20261126-0002');
```

`order_items` and `order_status_history` cascade automatically. No other rows are affected.

## 4. Then tell the agent to continue

After step 1, reply `continue` so the reservation and contact inserts can be re-tested against the live project.
