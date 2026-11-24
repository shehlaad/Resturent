-- AURELIA public content schema for the static site.
-- Paste into Supabase Dashboard > SQL Editor. Safe to re-run.
--
-- These are the ONLY tables the static site reads over the Data API:
--   dishes, sources, gallery_items
-- The menu_items / categories / item_options / site_settings tables belong to
-- the separate Express + Prisma backend database (see server/prisma/schema.prisma)
-- and must NOT be created here just to silence the site's fallback notice.
--
-- Since Supabase stopped exposing new tables automatically, both steps are
-- required: explicit GRANT SELECT and a public SELECT policy alongside RLS.

grant usage on schema public to anon, authenticated;

create table if not exists public.sources (
  id text primary key,
  slug text not null,
  name text not null,
  category text not null,
  location text not null default '',
  short_description text not null default '',
  description text not null default '',
  supplies text[] not null default '{}'::text[],
  why_chosen text not null default '',
  image_url text not null,
  image_alt text not null default '',
  image_width integer not null default 1200,
  image_height integer not null default 900,
  created_at timestamptz not null default now()
);

create table if not exists public.dishes (
  id text primary key,
  slug text not null,
  name text not null,
  description text not null default '',
  price numeric(8, 2) not null default 0 check (price >= 0),
  category text not null,
  image_url text not null,
  alt_text text not null default '',
  tags text[] not null default '{}'::text[],
  source_id text not null references public.sources (id) on update cascade on delete restrict,
  rating numeric(2, 1) not null default 0 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0 check (review_count >= 0),
  calories integer not null default 0 check (calories >= 0),
  prep_time_minutes integer not null default 0 check (prep_time_minutes >= 0),
  is_chefs_pick boolean not null default false,
  ingredients text[] not null default '{}'::text[],
  nutrition jsonb not null default '{}'::jsonb,
  gallery_images text[] not null default '{}'::text[],
  badges text[] not null default '{}'::text[],
  is_veg boolean not null default false,
  is_spicy boolean not null default false,
  is_halal boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id text primary key,
  slug text not null,
  title text not null,
  category text not null,
  category_label text not null default '',
  image_url text not null,
  alt_text text not null default '',
  caption text not null default '',
  ratio text not null default '4 / 3',
  width integer not null default 1200,
  height integer not null default 900,
  loading_strategy text not null default 'lazy',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists sources_slug_idx on public.sources (slug);
create unique index if not exists dishes_slug_idx on public.dishes (slug);
create unique index if not exists gallery_items_slug_idx on public.gallery_items (slug);

create index if not exists sources_category_idx on public.sources (category);
create index if not exists dishes_category_idx on public.dishes (category);
create index if not exists dishes_source_id_idx on public.dishes (source_id);
create index if not exists gallery_items_category_idx on public.gallery_items (category);
create index if not exists gallery_items_sort_order_idx on public.gallery_items (sort_order);

-- Public read-only access. No insert/update/delete policies are created.
alter table public.sources enable row level security;
alter table public.dishes enable row level security;
alter table public.gallery_items enable row level security;

revoke all on table public.sources from public, anon, authenticated;
revoke all on table public.dishes from public, anon, authenticated;
revoke all on table public.gallery_items from public, anon, authenticated;

grant select on table public.sources to anon, authenticated;
grant select on table public.dishes to anon, authenticated;
grant select on table public.gallery_items to anon, authenticated;

drop policy if exists "Public sources are readable" on public.sources;
drop policy if exists "Public dishes are readable" on public.dishes;
drop policy if exists "Public gallery items are readable" on public.gallery_items;

create policy "Public sources are readable"
  on public.sources for select
  to anon, authenticated
  using (true);

create policy "Public dishes are readable"
  on public.dishes for select
  to anon, authenticated
  using (true);

create policy "Public gallery items are readable"
  on public.gallery_items for select
  to anon, authenticated
  using (true);

-- PostgREST caches the schema. Without this NOTIFY the first browser requests
-- can still return PGRST205 immediately after the tables are created.
notify pgrst, 'reload schema';
