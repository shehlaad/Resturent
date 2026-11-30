-- =============================================================================
-- AURELIA - Partner disable / enable / remove (idempotent, additive only)
--
-- OWNER SAFETY RULES APPLIED THROUGHOUT THIS FILE:
--   * No statement writes, deletes, disables, demotes or signs out the owner.
--   * The only new column is nullable, and NO existing row is updated here;
--     a legacy owner row keeps exactly the data it had before this migration.
--   * Every mutating statement below carries explicit owner exclusions
--     (admin_roles.kind, auth.users.email and/or role <> 'owner'), and a trigger
--     blocks all profile updates on the owner row.
--   * NULL is_active means "active", so legacy rows keep working unchanged.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Active flag. Nullable on purpose: no backfill, so the owner row is untouched.
-- -----------------------------------------------------------------------------
alter table public.profiles add column if not exists is_active boolean;

comment on column public.profiles.is_active is
  'Partner access flag. NULL/true = active, false = disabled. The owner row is never written by partner-management code.';

-- -----------------------------------------------------------------------------
-- 2. Session validity. A revoked token must not be enough for admin access.
--    Internal helper only: never callable directly by anon/authenticated.
-- -----------------------------------------------------------------------------
create or replace function public.session_is_valid()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from auth.sessions s
    where s.user_id = auth.uid()
      and s.id::text = (auth.jwt() ->> 'session_id')
  );
$$;

revoke all on function public.session_is_valid() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. RLS helpers now reject disabled admins and dead sessions.
--    The owner is explicitly carved out of the is_active gate, so the owner can
--    never be locked out by this change (and is never disabled by any action).
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.session_is_valid() and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and (
        coalesce(p.is_active, true)
        or exists (
          select 1 from public.admin_roles o
          where o.user_id = p.id and o.kind = 'owner'
        )
      )
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.session_is_valid() and exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin', 'kitchen')
      and (
        p.role <> 'admin'
        or coalesce(p.is_active, true)
        or exists (
          select 1 from public.admin_roles o
          where o.user_id = p.id and o.kind = 'owner'
        )
      )
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.session_is_valid() and exists (
    select 1
    from public.admin_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid()
      and r.kind = 'owner'
      and (coalesce(p.is_active, true) or r.kind = 'owner')
  );
$$;

revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- These helpers are used by authenticated RLS policies only. Explicit grants
-- keep the new session check out of the public/anon API surface.
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- -----------------------------------------------------------------------------
-- 4. Database-level owner firewall. Even a service-role caller cannot disable,
--    demote or re-flag the owner through profiles.
-- -----------------------------------------------------------------------------
create or replace function public.protect_owner_account()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- The owner is identified in admin_roles, not by profiles.role, so the guard
  -- must check that table (and the configured owner email) on every update.
  if exists (
    select 1 from public.admin_roles r
    where r.user_id = old.id and r.kind = 'owner'
  ) or exists (
    select 1 from auth.users u
    where u.id = old.id and lower(u.email) = lower('shehlaahmadxai18@gmail.com')
  ) then
    raise exception 'AURELIA owner account cannot be changed here';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_owner_account on public.profiles;
create trigger trg_protect_owner_account
  before update on public.profiles
  for each row execute function public.protect_owner_account();

-- -----------------------------------------------------------------------------
-- 5. Sign out every session of a target. Service role only; refuses the owner.
-- -----------------------------------------------------------------------------
create or replace function public.revoke_partner_sessions(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.admin_roles r
    where r.user_id = p_user_id and r.kind = 'owner'
  ) or exists (
    select 1 from auth.users u
    where u.id = p_user_id and lower(u.email) = lower('shehlaahmadxai18@gmail.com')
  ) then
    raise exception 'The owner account cannot be signed out here';
  end if;

  delete from auth.refresh_tokens where user_id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
end $$;

revoke all on function public.revoke_partner_sessions(uuid) from public, anon, authenticated;
grant execute on function public.revoke_partner_sessions(uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 6. Read-only validation shared by the Edge Function and the write RPC.
--    No writes. Refuses owner targets, self-targets and non-partner targets.
--    An Edge Function MUST call this before touching Auth (ban/unban), so a
--    malicious caller can never make us ban the owner.
-- -----------------------------------------------------------------------------
create or replace function public.validate_partner_target(p_target uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_actor_kind text;
  v_actor_active boolean;
  v_target_email text;
  v_target_role text;
  v_target_active boolean;
  v_target_kind text;
begin
  if p_target is null or p_actor is null then
    raise exception 'A target and an actor are required';
  end if;

  select r.kind into v_actor_kind
  from public.admin_roles r where r.user_id = p_actor and r.kind = 'owner';

  select p.is_active into v_actor_active
  from public.profiles p where p.id = p_actor;

  if v_actor_kind is distinct from 'owner' or coalesce(v_actor_active, true) = false then
    raise exception 'Only the owner can manage partner accounts';
  end if;

  if p_target = p_actor then
    raise exception 'The owner cannot manage their own account here';
  end if;

  select lower(u.email), p.role, coalesce(p.is_active, true)
  into v_target_email, v_target_role, v_target_active
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = p_target;

  if not found then
    raise exception 'Partner account not found';
  end if;

  -- Explicit owner email firewall, in addition to the id/kind checks above.
  if v_target_email = lower('shehlaahmadxai18@gmail.com') then
    raise exception 'The owner account cannot be managed here';
  end if;

  select r.kind into v_target_kind
  from public.admin_roles r where r.user_id = p_target and r.kind = 'partner';

  if v_target_kind is distinct from 'partner' or v_target_role <> 'admin' then
    raise exception 'Only partner accounts can be managed here';
  end if;

  return jsonb_build_object(
    'user_id', p_target,
    'email', v_target_email,
    'role', v_target_role,
    'is_active', v_target_active
  );
end $$;

revoke all on function public.validate_partner_target(uuid, uuid) from public, anon, authenticated;
grant execute on function public.validate_partner_target(uuid, uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 7. The single write path for disable / enable / remove. Re-validates before
--    every write; every UPDATE/DELETE excludes the owner explicitly.
-- -----------------------------------------------------------------------------
create or replace function public.manage_partner_lifecycle(
  p_action text,
  p_target uuid,
  p_actor uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_info jsonb := public.validate_partner_target(p_target, p_actor);
  v_was_active boolean := (v_info ->> 'is_active')::boolean;
  v_new_active boolean;
  v_new_role text := 'admin';
begin
  if p_action not in ('disable', 'enable', 'remove') then
    raise exception 'Unsupported partner action';
  end if;

  v_new_active := (p_action = 'enable');

  update public.profiles
  set is_active = v_new_active
  where id = p_target
    and role <> 'owner'
    and id <> p_actor
    and not exists (
      select 1 from public.admin_roles r
      where r.user_id = p_target and r.kind = 'owner'
    )
    and not exists (
      select 1 from auth.users u
      where u.id = p_target and lower(u.email) = lower('shehlaahmadxai18@gmail.com')
    );

  if not found then
    raise exception 'Partner account could not be updated';
  end if;

  if p_action = 'remove' then
    v_new_role := 'customer';

    update public.profiles
    set role = 'customer'
    where id = p_target
      and role <> 'owner'
      and role = 'admin'
      and id <> p_actor
      and not exists (
        select 1 from public.admin_roles r
        where r.user_id = p_target and r.kind = 'owner'
      )
      and not exists (
        select 1 from auth.users u
        where u.id = p_target and lower(u.email) = lower('shehlaahmadxai18@gmail.com')
      );

    delete from public.admin_roles
    where user_id = p_target and kind = 'partner' and kind <> 'owner';
  end if;

  perform public.revoke_partner_sessions(p_target);

  return jsonb_build_object(
    'user_id', p_target,
    'email', v_info ->> 'email',
    'action', p_action,
    'previous_is_active', v_was_active,
    'is_active', v_new_active,
    'role', v_new_role,
    'sessions_revoked', true
  );
end $$;

revoke all on function public.manage_partner_lifecycle(text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.manage_partner_lifecycle(text, uuid, uuid) to service_role;

-- -----------------------------------------------------------------------------
-- 8. Realtime: let a signed-in partner see their own profile change and leave
--    the portal immediately when it is disabled. RLS still limits the payload
--    to the caller's own row (or admin visibility for the owner).
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'profiles'
  ) then
    alter publication supabase_realtime add table public.profiles;
  end if;
end $$;

notify pgrst, 'reload schema';
