-- =============================================================================
-- AURELIA — Reservation flow fix (idempotent; additive only)
--
-- Run in Supabase SQL Editor. No existing row, table or data is deleted.
-- Fixes:
--   1. Guests may INSERT only status = 'pending' (replaces the weaker
--      with check (true) policy that would allow a fake confirmed request).
--   2. Owners can read/update reservations explicitly.
--   3. The browser inserts the pending row directly (no .select(), no RPC),
--      using its generated uuid as the real stored id/reference.
--   4. Reservations is added to supabase_realtime for owner-only alerts.
-- No create-table/add-column is needed: the live table already has every column.
-- =============================================================================

alter table public.reservations enable row level security;

grant usage on schema public to anon, authenticated;
grant insert on public.reservations to anon, authenticated;
grant select, update on public.reservations to authenticated;

-- Guests: pending inserts only. Permissive policies are OR'd, so the old
-- with check (true) policy must be removed for this restriction to hold.
drop policy if exists "reservations public insert" on public.reservations;
drop policy if exists "Public can request reservations" on public.reservations;
create policy "reservations public insert"
  on public.reservations for insert to anon, authenticated
  with check (status = 'pending');

-- Owners: explicit read/update policies. Existing admin "all" policies are
-- deliberately left untouched.
drop policy if exists "reservations admin read" on public.reservations;
create policy "reservations admin read"
  on public.reservations for select to authenticated
  using (public.is_admin());

drop policy if exists "reservations admin update" on public.reservations;
create policy "reservations admin update"
  on public.reservations for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Realtime: new-reservation toast/sound/badge in the owner portal (admin only,
-- enforced by the portal role gate and the SELECT policy above).
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reservations'
  ) then
    alter publication supabase_realtime add table public.reservations;
  end if;
end $$;

notify pgrst, 'reload schema';
