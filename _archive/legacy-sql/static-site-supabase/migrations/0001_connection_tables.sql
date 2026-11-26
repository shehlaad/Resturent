-- AURELIA — connection-critical tables for the static website.
-- Run once in Supabase Dashboard > SQL Editor. Safe to re-run.
-- Public read only: no INSERT/UPDATE/DELETE policies for anon or authenticated.

create extension if not exists pgcrypto;

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  image_url text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint categories_name_not_empty check (length(btrim(name)) > 0),
  constraint categories_slug_not_empty check (length(btrim(slug)) > 0),
  constraint categories_sort_order_non_negative check (sort_order >= 0)
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on update cascade on delete restrict,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price numeric(10, 2) not null default 0,
  image_url text not null default '',
  is_available boolean not null default true,
  is_veg boolean not null default false,
  is_spicy boolean not null default false,
  is_halal boolean not null default false,
  is_featured boolean not null default false,
  calories integer not null default 0,
  prep_time_min integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint menu_items_name_not_empty check (length(btrim(name)) > 0),
  constraint menu_items_slug_not_empty check (length(btrim(slug)) > 0),
  constraint menu_items_price_non_negative check (price >= 0),
  constraint menu_items_calories_non_negative check (calories >= 0),
  constraint menu_items_prep_time_non_negative check (prep_time_min >= 0)
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint site_settings_key_not_empty check (length(btrim(key)) > 0)
);

create index if not exists categories_active_sort_idx on public.categories (is_active, sort_order);
create index if not exists menu_items_category_idx on public.menu_items (category_id);
create index if not exists menu_items_available_idx on public.menu_items (is_available);
create index if not exists menu_items_featured_idx on public.menu_items (is_featured);

grant usage on schema public to anon, authenticated;

alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.site_settings enable row level security;

revoke all on table public.categories from public, anon, authenticated;
revoke all on table public.menu_items from public, anon, authenticated;
revoke all on table public.site_settings from public, anon, authenticated;

grant select on table public.categories to anon, authenticated;
grant select on table public.menu_items to anon, authenticated;
grant select on table public.site_settings to anon, authenticated;

drop policy if exists "Public active categories are readable" on public.categories;
drop policy if exists "Public available menu items are readable" on public.menu_items;
drop policy if exists "Public site settings are readable" on public.site_settings;

create policy "Public active categories are readable"
  on public.categories for select
  to anon, authenticated
  using (is_active = true);

create policy "Public available menu items are readable"
  on public.menu_items for select
  to anon, authenticated
  using (is_available = true);

create policy "Public site settings are readable"
  on public.site_settings for select
  to anon, authenticated
  using (key in (
    'restaurant_name', 'whatsapp_number', 'delivery_fee', 'tax_percent',
    'opening_hours', 'currency', 'restaurant_address', 'restaurant_email'
  ));

-- PostgREST caches the schema; reload it so the first browser request succeeds.
notify pgrst, 'reload schema';

-- Verification: all three rows should show rows >= 0, t = true, f = true.
select 'categories' as table_name,
       (select count(*) from public.categories) as rows,
       (select relrowsecurity from pg_class where oid = 'public.categories'::regclass) as rls_enabled,
       has_table_privilege('anon', 'public.categories', 'SELECT') as anon_can_select
union all
select 'menu_items',
       (select count(*) from public.menu_items),
       (select relrowsecurity from pg_class where oid = 'public.menu_items'::regclass),
       has_table_privilege('anon', 'public.menu_items', 'SELECT')
union all
select 'site_settings',
       (select count(*) from public.site_settings),
       (select relrowsecurity from pg_class where oid = 'public.site_settings'::regclass),
       has_table_privilege('anon', 'public.site_settings', 'SELECT')
order by table_name;
