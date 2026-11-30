# Partner accounts in the Owner Portal

## What the Manage Admins page does

The signed-in owner sees one protected owner row and up to two partner rows.

- **Add partner** creates the account immediately with the temporary password entered in the form, or promotes an existing customer account and replaces its password.
- **Disable** and **Enable** are reversible. A disabled partner is signed out immediately, cannot sign in again, and keeps all orders and activity history.
- **Remove** asks for confirmation with the partner email and the words "cannot be undone". It removes the partner role and login access and keeps the activity log history.
- The owner row never shows these controls and is never changed by partner actions.

## Deploy

1. In Supabase Dashboard → SQL Editor, run the full contents of `supabase/migrations/20261130_partner_lifecycle.sql`. It is re-runnable and does not change the owner row.
2. Deploy both Edge Functions (Dashboard → Edge Functions, or Supabase CLI):

   ```bash
   supabase functions deploy admin-actions
   supabase functions deploy auth-flow
   ```

   No new secrets are needed. Existing `RESEND_API_KEY`, `EMAIL_FROM` and `SITE_BASE_URL` secrets are unchanged.

3. Publish the updated `owners-portal/index.html`.

## Manual checks (do these yourself in the dashboard)

1. Sign in as the owner and open **Manage Admins**. The owner row shows "Protected owner"; partner rows show Disable/Enable and Remove.
2. Sign in as a partner in another browser, then click **Disable** on that partner. The partner tab must leave the portal immediately; a fresh sign-in must fail.
3. Click **Enable**. That partner can sign in again; the Disabled badge disappears.
4. Click **Remove**, confirm the dialog shows the partner email and "cannot be undone". The row disappears, the counter drops, and that partner can no longer sign in.
5. Check **Activity Log**: disable, enable and remove entries show the owner as actor, the partner email, and Karachi 12-hour time.
6. Sign in as a partner and try to open **Manage Admins** or call the admin actions directly. It must be rejected.
7. Confirm the owner email, password, session and account data are unchanged after all checks.

No runtime test script is included. Do not put owner credentials, access tokens, or service keys in the repository.
