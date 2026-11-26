-- =============================================================================
-- AURELIA — Phase 2: public form submissions
--
-- Problem: anon/authenticated visitors could not submit the reservation or
-- contact forms; PostgREST returned 42501 "new row violates row-level security
-- policy". The admin-only SELECT policies are correct and are NOT changed.
--
-- This migration grants INSERT only. Anonymous visitors still cannot SELECT,
-- UPDATE or DELETE any row in these tables. No service_role key is used.
--
-- Safe to run repeatedly: every statement is idempotent.
-- =============================================================================

alter table public.reservations     enable row level security;
alter table public.contact_messages enable row level security;

-- Supabase grants table privileges by default; these are explicit so the
-- migration also works on projects where defaults were tightened. INSERT only.
grant insert on public.reservations     to anon, authenticated;
grant insert on public.contact_messages to anon, authenticated;

-- Drop only the two policies owned by this migration. Admin policies
-- ("reservations admin all", "contact admin all") are deliberately untouched.
drop policy if exists "reservations public insert" on public.reservations;
create policy "reservations public insert"
  on public.reservations for insert
  to anon, authenticated
  with check (true);

drop policy if exists "contact public insert" on public.contact_messages;
create policy "contact public insert"
  on public.contact_messages for insert
  to anon, authenticated
  with check (true);

-- Note: rate limiting / honeypot / field length limits for these public forms
-- are added in Phase 4 (abuse protection), together with create_order limits.
