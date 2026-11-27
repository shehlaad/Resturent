-- AURELIA Pro upgrade — Part 1 & 2: staff accounts and login security.
--
-- Apply once (or many times): Supabase Dashboard -> SQL Editor -> New query -> Run.
-- This file is idempotent. Do NOT re-run aurelia_database.sql: it resets
-- policies that were added by later migrations.
-- Part 3 and Part 4 will add further idempotent sections to this same file.

-- ---------------------------------------------------------------------------
-- 1. Staff profile fields
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists is_active boolean not null default true;
alter table public.profiles add column if not exists last_login timestamptz;
alter table public.profiles add column if not exists must_set_password boolean not null default false;

-- The base schema has an unnamed check constraint on role. Replace it with a
-- named one so 'owner' is accepted while 'customer' remains the default.
do $$
declare c text;
begin
  select conname into c
  from pg_constraint
  where conrelid = 'public.profiles'::regclass
    and contype = 'c'
    and pg_get_constraintdef(conid) ilike '%role%'
  limit 1;
  if c is not null then
    execute format('alter table public.profiles drop constraint %I', c);
  end if;
end $$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'admin', 'kitchen', 'owner'));

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_is_active on public.profiles(is_active);

-- Keep the staff email column in sync with Supabase Auth. This runs server-side
-- only; no secret key and no auth schema writes from the browser.
create or replace function public.pro_sync_auth_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
     set email = new.email, updated_at = now()
   where id = new.id;
  return new;
end $$;

revoke all on function public.pro_sync_auth_email() from public, anon, authenticated;

drop trigger if exists pro_sync_auth_email on auth.users;
create trigger pro_sync_auth_email
  after insert or update of email on auth.users
  for each row execute function public.pro_sync_auth_email();

-- ---------------------------------------------------------------------------
-- 2. Active-aware role helpers
--    Disabled staff lose admin/staff privileges immediately, even if an old
--    JWT is still present in their browser (RLS calls these helpers).
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid())
       and p.is_active
       and p.role in ('admin', 'owner')
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid())
       and p.is_active
       and p.role in ('admin', 'owner', 'kitchen')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = (select auth.uid())
       and p.is_active
       and p.role = 'owner'
  );
$$;

-- ---------------------------------------------------------------------------
-- 3. Staff protection rules
--    - Nobody can change their own role or active flag from the dashboard.
--    - Other admins cannot disable, demote or remove the owner.
--    - Only an existing owner (or SQL Editor) can assign the owner role.
--    - At most 5 active admins/owners, and at most one owner.
--    auth.uid() is NULL for SQL Editor and for server-side Edge Function
--    clients, which is the intended recovery / management path.
-- ---------------------------------------------------------------------------
create or replace function public.protect_role()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null then
    return new;
  end if;

  if new.id = actor and (
       new.role is distinct from old.role
       or new.is_active is distinct from old.is_active
     ) then
    raise exception 'You cannot change your own role or active status';
  end if;

  if old.role = 'owner' and actor <> old.id then
    raise exception 'Only the owner can change this account';
  end if;

  if new.role = 'owner' and old.role is distinct from 'owner' then
    raise exception 'The owner role can only be assigned in the Supabase SQL Editor';
  end if;

  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'Only an admin can change roles';
  end if;

  return new;
end $$;

create or replace function public.protect_staff_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null then
    return old;
  end if;
  if old.id = actor then
    raise exception 'You cannot remove your own account';
  end if;
  if old.role = 'owner' then
    raise exception 'Only the owner account can be managed in the Supabase SQL Editor';
  end if;
  return old;
end $$;

drop trigger if exists trg_protect_staff_delete on public.profiles;
create trigger trg_protect_staff_delete
  before delete on public.profiles
  for each row execute function public.protect_staff_delete();

create or replace function public.enforce_owner_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  staff_count int;
begin
  if new.role = 'owner' and exists (
       select 1 from public.profiles p
        where p.role = 'owner' and p.id <> new.id
     ) then
    raise exception 'AURELIA has exactly one owner account';
  end if;

  if new.role in ('admin', 'owner') and new.is_active then
    select count(*) into staff_count
      from public.profiles p
     where p.role in ('admin', 'owner')
       and p.is_active
       and p.id <> new.id;
    if staff_count >= 5 then
      raise exception 'AURELIA allows at most 5 active admins/owners';
    end if;
  end if;

  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 4. First-login setup helper
--    The invite Edge Function sets must_set_password = true. The reset page
--    clears it after the invited person has chosen their own password.
-- ---------------------------------------------------------------------------
create or replace function public.complete_staff_setup()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  update public.profiles
     set must_set_password = false, updated_at = now()
   where id = (select auth.uid());
end $$;

revoke all on function public.complete_staff_setup() from public, anon;
grant execute on function public.complete_staff_setup() to authenticated;

-- Record the real server time when a staff member signs in. The browser only
-- calls this RPC; it cannot supply the timestamp.
create or replace function public.record_staff_login()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in';
  end if;
  update public.profiles
     set last_login = now(), updated_at = now()
   where id = (select auth.uid()) and is_active;
end $$;

revoke all on function public.record_staff_login() from public, anon;
grant execute on function public.record_staff_login() to authenticated;

-- ---------------------------------------------------------------------------
-- 5. RLS: disabled users lose access; staff can still read their own profile.
--    Helper calls are wrapped in SELECT so Supabase evaluates them once per
--    statement instead of once per row.
-- ---------------------------------------------------------------------------
drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin"
  on public.profiles for select to authenticated
  using ((id = (select auth.uid()) and is_active) or (select public.is_admin()));

drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) and is_active)
  with check (id = (select auth.uid()) and is_active);

drop policy if exists "profiles admin all" on public.profiles;
create policy "profiles admin all"
  on public.profiles for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "orders own read" on public.orders;
create policy "orders own read"
  on public.orders for select to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
       where p.id = (select auth.uid()) and p.is_active
    )
  );

drop policy if exists "order_items own read" on public.order_items;
create policy "order_items own read"
  on public.order_items for select to authenticated
  using (
    exists (
      select 1 from public.orders o
       where o.id = order_id and o.user_id = (select auth.uid())
    )
    and exists (
      select 1 from public.profiles p
       where p.id = (select auth.uid()) and p.is_active
    )
  );

-- ---------------------------------------------------------------------------
-- 5b. Refresh the pre-existing admin/staff policies. The helper definitions
--     above already made them active-aware; these recreate them with the
--     cached `(select public.is_*())` call and cover every table the portal
--     uses. Public insert/read policies are deliberately untouched.
-- ---------------------------------------------------------------------------
drop policy if exists "categories public read" on public.categories;
create policy "categories public read"
  on public.categories for select
  using (is_active or (select public.is_admin()));

drop policy if exists "categories admin all" on public.categories;
create policy "categories admin all"
  on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "menu public read" on public.menu_items;
create policy "menu public read"
  on public.menu_items for select
  using (is_available or (select public.is_admin()));

drop policy if exists "menu admin all" on public.menu_items;
create policy "menu admin all"
  on public.menu_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "orders admin all" on public.orders;
create policy "orders admin all"
  on public.orders for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "orders staff read" on public.orders;
create policy "orders staff read"
  on public.orders for select to authenticated
  using ((select public.is_staff()));

drop policy if exists "orders staff update" on public.orders;
create policy "orders staff update"
  on public.orders for update to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "order_items admin all" on public.order_items;
create policy "order_items admin all"
  on public.order_items for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "order_items staff read" on public.order_items;
create policy "order_items staff read"
  on public.order_items for select to authenticated
  using ((select public.is_staff()));

drop policy if exists "history staff read" on public.order_status_history;
create policy "history staff read"
  on public.order_status_history for select to authenticated
  using ((select public.is_staff()));

drop policy if exists "reservations admin all" on public.reservations;
create policy "reservations admin all"
  on public.reservations for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "reservations admin read" on public.reservations;
create policy "reservations admin read"
  on public.reservations for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "reservations admin update" on public.reservations;
create policy "reservations admin update"
  on public.reservations for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "contact admin all" on public.contact_messages;
create policy "contact admin all"
  on public.contact_messages for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "coupons admin all" on public.coupons;
create policy "coupons admin all"
  on public.coupons for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read"
  on public.site_settings for select
  using (true);

drop policy if exists "settings admin all" on public.site_settings;
create policy "settings admin all"
  on public.site_settings for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "owner contacts admin all" on public.owner_contacts;
create policy "owner contacts admin all"
  on public.owner_contacts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "audit admin read" on public.audit_log;
create policy "audit admin read"
  on public.audit_log for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "menu images admin write" on storage.objects;
create policy "menu images admin write"
  on storage.objects for all to authenticated
  using (bucket_id = 'menu-images' and (select public.is_admin()))
  with check (bucket_id = 'menu-images' and (select public.is_admin()));

notify pgrst, 'reload schema';
