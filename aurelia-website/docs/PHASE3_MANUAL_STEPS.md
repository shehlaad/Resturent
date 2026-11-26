# Phase 3 — steps that must be run in Supabase

Nothing in this file requires a `service_role` key or a database password in the repository. Use **Supabase Dashboard → SQL Editor → New query**.

## 1. Apply migrations in this exact order

Paste each whole file into the SQL Editor and click **Run**. All three are idempotent.

1. `supabase/migrations/20261126_phase2_public_forms.sql`
2. `supabase/migrations/20261126_phase3_owners.sql`
3. `supabase/migrations/20261126_phase3_audit_log.sql`
4. `supabase/migrations/20261126_photos_storage.sql` (public `menu-images` bucket for real dish photos)

Verify:

```sql
select tablename, policyname, cmd
from pg_policies
where tablename in ('reservations','contact_messages','owner_contacts','audit_log')
order by tablename, policyname;

select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'orders'
  and column_name in ('handled_by','handled_at');
```

Expected: INSERT policies for the two public forms; admin-only policies on `owner_contacts` and `audit_log`; both hand-off columns present on `orders`.

For photos, confirm the public bucket and storage policies:

```sql
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'menu-images';

select policyname, cmd, roles
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and policyname in ('menu images public read', 'menu images admin write');
```

## 2. Create the three owners

Follow `docs/OWNERS.md` exactly. Do not commit real emails or phone numbers. Enrol and verify TOTP MFA on each account before go-live.

## 3. Test the portal

Final URL: `<site>/owners-portal/` (locally `http://localhost:3000/owners-portal/`).

- Signed out: only the sign-in card is shown.
- Non-admin account: after sign-in, a plain **Not authorized** page is shown and no admin UI or data renders.
- Owner account: Overview, Orders, Menu, Categories, Reservations, Messages, Coupons, Owners and Activity are available.
- Leave the portal idle for 30 minutes: it signs out automatically.
- Owners page: edit each owner's WhatsApp number and toggle notifications. There is no "add admin" control.
- Accept an order from owner A; owner B sees the handling name after the live update.
- Change a dish price in Menu; an Activity row `menu_price_change` appears.

## 4. Live-order check with two owners

Sign in as two different owners in two separate browsers/private windows. Place a test order from a third window as a customer. Both owner sessions should show a toast and play a sound; a status change in one session should appear in the other.

Warn the owners to delete the test order afterwards (with approval) — the agent will not delete rows without an explicit request.
