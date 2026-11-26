# AURELIA security notes

## Owner portal URL

The owner portal lives at a deliberately non-obvious path: `<site>/owners-portal/`.

**A hidden URL is not security.** Anyone can guess or discover a URL. The controls that actually protect orders and customer data are:

1. Supabase Authentication (email + strong password, MFA required before go-live).
2. A profile check that requires `role = 'admin'` **before** any admin UI or data is rendered. Non-admins are signed out and see a plain "Not authorized" page.
3. Row Level Security on every table. Anonymous visitors and ordinary customers cannot read `orders`, `order_items`, `owner_contacts`, `audit_log`, `notification_log` or other people's profiles, even if they find the portal URL.
4. Automatic sign-out after 30 minutes of inactivity.

`robots.txt` disallows `/owners-portal/` and the host adds `noindex`/`noarchive` headers. Those reduce discovery; they are not access control.

## Secrets

- Only the public Supabase URL and publishable/anon key are in `js/supabase-config.js`. These are public by design.
- No `service_role` key, database password, WhatsApp token or private key belongs in this repository or in any browser file.
- Server-side secrets belong in Supabase Edge Function secrets and are listed by name only in `.env.example`.
- Owner phone numbers are private and live only in `owner_contacts` (admin-only RLS).

## Owner checklist

- [ ] Three owner accounts created in Supabase Authentication.
- [ ] Unique strong password on each account.
- [ ] MFA (TOTP) enrolled and verified on each account (see `OWNERS.md`) — **required before going live**.
- [ ] Recovery codes stored offline.
- [ ] Owner WhatsApp numbers entered through the portal.
- [ ] Tested: a non-admin account and an anonymous visitor are both refused by the portal and by RLS.
- [ ] Secrets rotated immediately if any key was ever pasted into chat, code or a screenshot.

Phase 6 adds the full access-control audit, storage rules, header verification and secret-history scan.
