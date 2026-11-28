-- =============================================================================
-- AURELIA — Newsletter subscribers
--
-- Additive only. New table, new indexes, new policies and explicit grants.
-- No existing table, row, role, password or policy is changed.
--
-- Public visitors receive INSERT only. There is no SELECT, UPDATE or DELETE
-- grant for anon, and no RLS policy that would allow those operations.
-- Admins can read the list through the existing is_admin() helper.
-- =============================================================================

create table if not exists public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null check (char_length(email) between 3 and 254),
  created_at timestamptz not null default now()
);

-- Case-insensitive uniqueness: Foo@Example.com and foo@example.com are one row.
create unique index if not exists newsletter_subscribers_email_lower_uidx
  on public.newsletter_subscribers (lower(email));

create index if not exists newsletter_subscribers_created_idx
  on public.newsletter_subscribers (created_at desc);

alter table public.newsletter_subscribers enable row level security;

-- Explicit grants are required because new public tables are no longer exposed
-- to the Data API automatically. RLS still controls which rows are accessible.
revoke all on public.newsletter_subscribers from anon, authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;

drop policy if exists "newsletter public insert only" on public.newsletter_subscribers;
create policy "newsletter public insert only"
  on public.newsletter_subscribers for insert to anon, authenticated
  with check (
    email = lower(btrim(email))
    and char_length(email) between 3 and 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
  );

drop policy if exists "newsletter admin read only" on public.newsletter_subscribers;
create policy "newsletter admin read only"
  on public.newsletter_subscribers for select to authenticated
  using (public.is_admin());

notify pgrst, 'reload schema';
