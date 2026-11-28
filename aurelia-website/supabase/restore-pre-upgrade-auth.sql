-- AURELIA — restore pre-upgrade authorization.
-- Run in Supabase Dashboard -> SQL Editor -> New query -> Run.
--
-- Scope: reverses only the authorization/staff/password changes introduced by
-- supabase/pro_upgrade.sql. It does NOT drop tables, delete rows, touch Auth
-- users/passwords, change prices/menu/orders/reservations, or weaken RLS
-- globally. Existing reservation/audit/owner/photo policies are preserved with
-- their original pre-upgrade expressions.

-- 0. Safety gate. If a live 'owner' role was created, stop instead of silently
--    changing data. Resolve that account manually before continuing.
do $$
begin
  if exists (select 1 from public.profiles where role = 'owner') then
    raise exception 'Found profile(s) with role owner. Decide manually before reverting the role constraint.';
  end if;
end $$;

-- 1. Restore the original role helpers.
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_staff()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','kitchen'));
$$;

drop function if exists public.is_owner();

-- 2. Remove the new staff-protection objects and restore the original role trigger function.
drop trigger if exists trg_protect_staff_delete on public.profiles;
drop function if exists public.protect_staff_delete();
drop function if exists public.enforce_owner_limit();

create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;

-- 3. Remove password-setup and login-time helpers.
drop function if exists public.complete_staff_setup();
drop function if exists public.record_staff_login();

-- 4. Restore the original role constraint. The added profile columns
--    (email, is_active, last_login, must_set_password) are intentionally left
--    in place so no existing information is discarded; they are no longer used
--    for authorization once the policies below are restored.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('customer','admin','kitchen'));

-- 5. Restore pre-upgrade RLS expressions on the policies changed by pro_upgrade.sql.

-- profiles
drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "profiles admin all" on public.profiles;
create policy "profiles admin all" on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- categories
drop policy if exists "categories public read" on public.categories;
create policy "categories public read" on public.categories for select
  using (is_active or public.is_admin());

drop policy if exists "categories admin all" on public.categories;
create policy "categories admin all" on public.categories for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- menu_items
drop policy if exists "menu public read" on public.menu_items;
create policy "menu public read" on public.menu_items for select
  using (is_available or public.is_admin());

drop policy if exists "menu admin all" on public.menu_items;
create policy "menu admin all" on public.menu_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- orders
drop policy if exists "orders admin all" on public.orders;
create policy "orders admin all" on public.orders for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "orders staff read" on public.orders;
create policy "orders staff read" on public.orders for select to authenticated
  using (public.is_staff());

drop policy if exists "orders staff update" on public.orders;
create policy "orders staff update" on public.orders for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "orders own read" on public.orders;
create policy "orders own read" on public.orders for select to authenticated
  using (user_id = auth.uid());

-- order_items
drop policy if exists "order_items admin all" on public.order_items;
create policy "order_items admin all" on public.order_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "order_items staff read" on public.order_items;
create policy "order_items staff read" on public.order_items for select to authenticated
  using (public.is_staff());

drop policy if exists "order_items own read" on public.order_items;
create policy "order_items own read" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- order_status_history
drop policy if exists "history staff read" on public.order_status_history;
create policy "history staff read" on public.order_status_history for select to authenticated
  using (public.is_staff());

-- contact_messages
drop policy if exists "contact admin all" on public.contact_messages;
create policy "contact admin all" on public.contact_messages for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- coupons
drop policy if exists "coupons admin all" on public.coupons;
create policy "coupons admin all" on public.coupons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- site_settings
drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select using (true);

drop policy if exists "settings admin all" on public.site_settings;
create policy "settings admin all" on public.site_settings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- owner_contacts (originally added by the pre-upgrade phase3_owners migration)
drop policy if exists "owner contacts admin all" on public.owner_contacts;
create policy "owner contacts admin all" on public.owner_contacts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- audit_log (originally added by the pre-upgrade phase3_audit_log migration)
drop policy if exists "audit admin read" on public.audit_log;
create policy "audit admin read" on public.audit_log for select to authenticated
  using (public.is_admin());

-- reservations admin policies: restore the reservation_flow versions. The
-- public pending-insert policy from that migration is deliberately untouched.
drop policy if exists "reservations admin read" on public.reservations;
create policy "reservations admin read" on public.reservations for select to authenticated
  using (public.is_admin());

drop policy if exists "reservations admin update" on public.reservations;
create policy "reservations admin update" on public.reservations for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- storage: restore the pre-upgrade photo bucket policy.
drop policy if exists "menu images admin write" on storage.objects;
create policy "menu images admin write" on storage.objects for all to authenticated
  using (bucket_id = 'menu-images' and public.is_admin())
  with check (bucket_id = 'menu-images' and public.is_admin());

-- 6. Remove the Auth email-sync trigger added by the upgrade. The profiles.email
--    column is left in place so no information is discarded.
drop trigger if exists pro_sync_auth_email on auth.users;
drop function if exists public.pro_sync_auth_email();

notify pgrst, 'reload schema';

-- Verification queries (read-only):
-- select proname, pg_get_functiondef(oid) from pg_proc p
--   join pg_namespace n on n.oid = p.pronamespace
--  where n.nspname='public' and proname in ('is_admin','is_staff');
-- select conname, pg_get_constraintdef(oid) from pg_constraint
--  where conrelid='public.profiles'::regclass and contype='c';
-- select policyname, tablename from pg_policies where schemaname='public' order by tablename, policyname;
