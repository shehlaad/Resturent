-- AURELIA — public SELECT policies for the connection-test tables.
-- Run in Supabase Dashboard > SQL Editor if a table exists but the browser
-- reports 42501 / "permission denied" / "row-level security".
-- These policies are read-only. No anon write access is granted.

grant usage on schema public to anon, authenticated;

-- categories
alter table public.categories enable row level security;
grant select on public.categories to anon, authenticated;
drop policy if exists "Public active categories are readable" on public.categories;
create policy "Public active categories are readable"
  on public.categories for select to anon, authenticated
  using (is_active = true);

-- menu_items
alter table public.menu_items enable row level security;
grant select on public.menu_items to anon, authenticated;
drop policy if exists "Public available menu items are readable" on public.menu_items;
create policy "Public available menu items are readable"
  on public.menu_items for select to anon, authenticated
  using (is_available = true);

-- item_options (only when the table exists)
do $$
begin
  if to_regclass('public.item_options') is not null then
    execute 'alter table public.item_options enable row level security';
    execute 'grant select on public.item_options to anon, authenticated';
    execute 'drop policy if exists "Public item options are readable" on public.item_options';
    execute 'create policy "Public item options are readable" on public.item_options for select to anon, authenticated using (true)';
  end if;
end $$;

-- site_settings: only the public configuration keys are readable
alter table public.site_settings enable row level security;
grant select on public.site_settings to anon, authenticated;
drop policy if exists "Public site settings are readable" on public.site_settings;
create policy "Public site settings are readable"
  on public.site_settings for select to anon, authenticated
  using (key in (
    'restaurant_name', 'whatsapp_number', 'delivery_fee', 'tax_percent',
    'opening_hours', 'currency', 'restaurant_address', 'restaurant_email'
  ));

notify pgrst, 'reload schema';

-- Every row must be t (RLS on) and t (anon can SELECT).
select c.relname as table_name,
       c.relrowsecurity as rls_enabled,
       has_table_privilege('anon', c.oid, 'SELECT') as anon_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in ('categories', 'menu_items', 'item_options', 'site_settings')
order by c.relname;
