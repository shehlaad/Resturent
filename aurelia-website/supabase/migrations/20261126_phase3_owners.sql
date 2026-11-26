-- =============================================================================
-- AURELIA — Phase 3: three owners, owner contact details, order hand-off
--
-- Idempotent. No existing table or data is dropped. No secrets or real owner
-- phone numbers appear in this file.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Private owner contact details
-- -----------------------------------------------------------------------------
create table if not exists public.owner_contacts (
  profile_id      uuid primary key references public.profiles(id) on delete cascade,
  display_name    text,
  whatsapp_number text,
  notify_whatsapp boolean not null default true,
  created_at      timestamptz not null default now(),
  constraint owner_contacts_whatsapp_format
    check (whatsapp_number is null or whatsapp_number ~ '^923[0-9]{9}$')
);

comment on table public.owner_contacts is
  'Private owner WhatsApp details. Admins only; never exposed to anon or customers.';

alter table public.owner_contacts enable row level security;

-- Defence in depth: anon gets no privilege at all; authenticated is controlled
-- by the admin-only RLS policy below.
revoke all on public.owner_contacts from anon;
grant select, insert, update, delete on public.owner_contacts to authenticated;

drop policy if exists "owner contacts admin all" on public.owner_contacts;
create policy "owner contacts admin all"
  on public.owner_contacts for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- 2. At most three admins. The existing protect_role() trigger (only an admin
--    may change roles) is left untouched; this adds the owner count ceiling.
-- -----------------------------------------------------------------------------
create or replace function public.enforce_owner_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admins integer;
begin
  if new.role = 'admin' and (tg_op = 'INSERT' or old.role is distinct from 'admin') then
    select count(*) into v_admins
    from public.profiles
    where role = 'admin' and id <> new.id;

    if v_admins >= 3 then
      raise exception 'AURELIA allows at most 3 owners. Remove an owner before adding another.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trg_owner_limit on public.profiles;
create trigger trg_owner_limit
  before insert or update on public.profiles
  for each row execute function public.enforce_owner_limit();

-- -----------------------------------------------------------------------------
-- 3. Order hand-off: every owner still sees every order; these two columns
--    prevent two owners from working on the same order.
-- -----------------------------------------------------------------------------
alter table public.orders add column if not exists handled_by uuid references public.profiles(id) on delete set null;
alter table public.orders add column if not exists handled_at timestamptz;

comment on column public.orders.handled_by is 'Owner who accepted the order; all owners still see the order.';
