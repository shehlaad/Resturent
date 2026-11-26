# AURELIA owners

There are exactly **three** owner accounts. Each has its own Supabase Auth user and a `profiles` row with `role = 'admin'`. Every owner sees every order in real time. A database trigger rejects a fourth admin.

Owner phone numbers are private: they live in `owner_contacts`, which is readable and writable **only by admins** through RLS. No public page, API or anonymous key can read them.

## Create or promote an owner

Do this once per owner, in **Supabase Dashboard → Authentication → Users** and then **SQL Editor**. Replace both placeholders with the real values. Do not commit real emails or phone numbers to this repository.

### 1. Create the Auth user

Supabase Dashboard → Authentication → Users → **Add user** → enter the owner's real email and a strong unique password, then create the user. Send the password to the owner through a private channel.

### 2. Promote the profile and add private contact details

```sql
-- Replace both placeholders. Phone format MUST be 923XXXXXXXXX (no +, no spaces).
with promoted as (
  update public.profiles
  set role = 'admin', updated_at = now()
  where id = 'OWNER_AUTH_USER_UUID'
  returning id
)
insert into public.owner_contacts (profile_id, display_name, whatsapp_number, notify_whatsapp)
select id, 'OWNER_DISPLAY_NAME', '923XXXXXXXXX', true
from promoted
on conflict (profile_id) do update
set display_name = excluded.display_name,
    whatsapp_number = excluded.whatsapp_number,
    notify_whatsapp = excluded.notify_whatsapp;
```

The `at most 3 admins` trigger raises a clear error if a fourth user is promoted. To replace an owner, first remove the old owner's row from `owner_contacts`, then demote their profile back to `customer` in the SQL Editor, then promote the new one. Delete the old Auth user separately in Supabase Authentication when appropriate.

### 3. Required before go-live: MFA (TOTP)

MFA must be enabled on each of the three owner accounts before the system goes live.

1. Supabase Dashboard → Authentication → Providers → confirm **Email** is enabled.
2. Dashboard → Authentication → Users → open each owner → **Multi-factor authentication** → **Enroll** with an authenticator app (TOTP).
3. The owner scans the QR code with Google Authenticator, 1Password or Authy and saves the recovery codes offline.
4. Verify a 6-digit code in the dashboard to activate MFA.
5. Sign in to the owner portal with the owner account and confirm the MFA challenge appears.
6. Record completion in your own private checklist. Do not record codes or secrets in Git.

Until step 5 is confirmed for all three owners, treat the portal as **not ready for production**.

## Using the portal

Final URL: `<site>/owners-portal/`

- There is no link to it from the public website, and `robots.txt` disallows it.
- A hidden URL is **not** security. The real protection is Supabase Auth, the `role = 'admin'` check performed before any UI or data renders, activity-based sign-out after 30 minutes, and Row Level Security on every table.
- The **Owners** page lists the three owners, lets an admin edit a WhatsApp number and toggle notifications, and deliberately has no "add admin" control.
- The **Accept** button on an order records who is handling it. All owners still see the order and its status changes live.
