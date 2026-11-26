-- =====================================================================
-- AURELIA RESTAURANT: COMPLETE SUPABASE DATABASE (run ONCE in SQL Editor)
-- Safe to run again: it will not duplicate data.
-- Creates: tables, order numbers, secure create_order(), security rules
-- (RLS), image storage bucket, realtime for orders, and sample data.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- helper: keep updated_at fresh ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- =====================================================================
-- TABLES
-- =====================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('customer','admin','kitchen')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  image_url text,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  is_veg boolean not null default false,
  is_spicy boolean not null default false,
  is_halal boolean not null default true,
  is_featured boolean not null default false,
  calories int,
  prep_time_min int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.order_no_seq;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text unique,
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  order_type text not null default 'delivery' check (order_type in ('dine_in','takeaway','delivery')),
  address text,
  notes text,
  subtotal numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  discount numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  payment_method text not null default 'cod' check (payment_method in ('cod','card','wallet')),
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  status text not null default 'pending' check (status in ('pending','confirmed','preparing','ready','out_for_delivery','delivered','cancelled')),
  source text not null default 'website' check (source in ('website','whatsapp')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  item_name text not null,
  image_url text,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  changed_by uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  email text,
  reservation_date date not null,
  reservation_time time not null,
  guests int not null default 2 check (guests > 0),
  notes text,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed')),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  phone text,
  subject text,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null check (discount_type in ('percent','fixed')),
  discount_value numeric(10,2) not null check (discount_value > 0),
  min_order numeric(10,2) not null default 0,
  max_uses int,
  used_count int not null default 0,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null
);

create index if not exists idx_menu_items_category on public.menu_items(category_id);
create index if not exists idx_orders_created on public.orders(created_at desc);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_order_items_order on public.order_items(order_id);

-- =====================================================================
-- ROLE HELPERS (used by security rules)
-- =====================================================================
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_staff()
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('admin','kitchen'));
$$;

-- =====================================================================
-- TRIGGERS
-- =====================================================================
-- new user -> profile row
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- only an admin may change someone's role (SQL Editor is allowed)
create or replace function public.protect_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and auth.uid() is not null and not public.is_admin() then
    raise exception 'Only an admin can change roles';
  end if;
  return new;
end $$;

drop trigger if exists trg_protect_role on public.profiles;
create trigger trg_protect_role before update on public.profiles
  for each row execute function public.protect_role();

-- updated_at
drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
drop trigger if exists trg_menu_updated on public.menu_items;
create trigger trg_menu_updated before update on public.menu_items for each row execute function public.set_updated_at();
drop trigger if exists trg_orders_updated on public.orders;
create trigger trg_orders_updated before update on public.orders for each row execute function public.set_updated_at();

-- order number like AUR-20261124-0001
create or replace function public.generate_order_no()
returns trigger language plpgsql as $$
begin
  if new.order_no is null then
    new.order_no := 'AUR-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMMDD') || '-' ||
                    lpad(nextval('public.order_no_seq')::text, 4, '0');
  end if;
  return new;
end $$;

drop trigger if exists trg_order_no on public.orders;
create trigger trg_order_no before insert on public.orders
  for each row execute function public.generate_order_no();

-- status history
create or replace function public.log_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists trg_order_status_log on public.orders;
create trigger trg_order_status_log after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- =====================================================================
-- SECURE ORDER FUNCTION (prices are recalculated here, never in the browser)
-- Call from the website:  supabase.rpc('create_order', { payload: {...} })
-- payload = { customer_name, customer_phone, order_type, address, notes,
--             payment_method, coupon_code, source,
--             items: [ { menu_item_id, quantity } ] }
-- =====================================================================
create or replace function public.create_order(payload jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order_id uuid;
  v_order_no text;
  v_type text := coalesce(payload->>'order_type', 'delivery');
  v_pay text := coalesce(payload->>'payment_method', 'cod');
  v_source text := coalesce(payload->>'source', 'website');
  v_code text := upper(nullif(trim(payload->>'coupon_code'), ''));
  v_item jsonb;
  v_menu public.menu_items%rowtype;
  v_coupon public.coupons%rowtype;
  v_qty int;
  v_subtotal numeric := 0;
  v_delivery numeric := 0;
  v_discount numeric := 0;
  v_total numeric;
begin
  if coalesce(trim(payload->>'customer_name'), '') = '' or coalesce(trim(payload->>'customer_phone'), '') = '' then
    raise exception 'Name and phone are required';
  end if;
  if v_type not in ('dine_in','takeaway','delivery') then raise exception 'Invalid order type'; end if;
  if v_pay not in ('cod','card','wallet') then raise exception 'Invalid payment method'; end if;
  if v_source not in ('website','whatsapp') then v_source := 'website'; end if;
  if v_type = 'delivery' and coalesce(trim(payload->>'address'), '') = '' then
    raise exception 'Address is required for delivery';
  end if;
  if jsonb_typeof(payload->'items') is distinct from 'array' or jsonb_array_length(payload->'items') = 0 then
    raise exception 'Order has no items';
  end if;

  insert into public.orders (user_id, customer_name, customer_phone, order_type, address, notes, payment_method, source)
  values (auth.uid(), trim(payload->>'customer_name'), trim(payload->>'customer_phone'), v_type,
          nullif(trim(payload->>'address'), ''), nullif(trim(payload->>'notes'), ''), v_pay, v_source)
  returning id, order_no into v_order_id, v_order_no;

  for v_item in select * from jsonb_array_elements(payload->'items') loop
    v_qty := greatest(1, least(50, coalesce((v_item->>'quantity')::int, 1)));
    select * into v_menu from public.menu_items
      where id = (v_item->>'menu_item_id')::uuid and is_available;
    if not found then raise exception 'One of the items is not available'; end if;

    insert into public.order_items (order_id, menu_item_id, item_name, image_url, unit_price, quantity, line_total)
    values (v_order_id, v_menu.id, v_menu.name, v_menu.image_url, v_menu.price, v_qty, v_menu.price * v_qty);
    v_subtotal := v_subtotal + v_menu.price * v_qty;
  end loop;

  if v_type = 'delivery' then
    select coalesce((value #>> '{}')::numeric, 150) into v_delivery from public.site_settings where key = 'delivery_fee';
    v_delivery := coalesce(v_delivery, 150);
  end if;

  if v_code is not null then
    select * into v_coupon from public.coupons
      where code = v_code and is_active
        and (expires_at is null or expires_at > now())
        and (max_uses is null or used_count < max_uses)
        and v_subtotal >= min_order;
    if found then
      v_discount := case when v_coupon.discount_type = 'percent'
                         then round(v_subtotal * v_coupon.discount_value / 100)
                         else least(v_coupon.discount_value, v_subtotal) end;
      update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    end if;
  end if;

  v_total := v_subtotal + v_delivery - v_discount;
  update public.orders set subtotal = v_subtotal, delivery_fee = v_delivery, discount = v_discount, total = v_total
   where id = v_order_id;

  return jsonb_build_object('id', v_order_id, 'order_no', v_order_no, 'subtotal', v_subtotal,
                            'delivery_fee', v_delivery, 'discount', v_discount, 'total', v_total);
end $$;

grant execute on function public.create_order(jsonb) to anon, authenticated;

-- =====================================================================
-- SECURITY (Row Level Security) on EVERY table
-- =====================================================================
alter table public.profiles             enable row level security;
alter table public.categories           enable row level security;
alter table public.menu_items           enable row level security;
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_status_history enable row level security;
alter table public.reservations         enable row level security;
alter table public.contact_messages     enable row level security;
alter table public.coupons              enable row level security;
alter table public.site_settings        enable row level security;

-- remove old policies so this file can be re-run safely
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- profiles
create policy "profiles read own or admin" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profiles update own"        on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles admin all"         on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- menu (public can read)
create policy "categories public read" on public.categories for select using (is_active or public.is_admin());
create policy "categories admin all"   on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "menu public read"       on public.menu_items for select using (is_available or public.is_admin());
create policy "menu admin all"         on public.menu_items for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- orders (customers only through create_order())
create policy "orders admin all"    on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "orders staff read"   on public.orders for select to authenticated using (public.is_staff());
create policy "orders staff update" on public.orders for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "orders own read"     on public.orders for select to authenticated using (user_id = auth.uid());

create policy "order_items admin all"  on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "order_items staff read" on public.order_items for select to authenticated using (public.is_staff());
create policy "order_items own read"   on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

create policy "history staff read" on public.order_status_history for select to authenticated using (public.is_staff());

-- reservations + contact: anyone can send, only admin reads
create policy "reservations public insert" on public.reservations for insert with check (true);
create policy "reservations admin all"     on public.reservations for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "contact public insert"      on public.contact_messages for insert with check (true);
create policy "contact admin all"          on public.contact_messages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- coupons: admin only (customers use them through create_order)
create policy "coupons admin all" on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- settings: public read, admin write
create policy "settings public read" on public.site_settings for select using (true);
create policy "settings admin all"   on public.site_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- =====================================================================
-- STORAGE: menu image bucket (public read, admin upload)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu-images', 'menu-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "menu images public read" on storage.objects;
drop policy if exists "menu images admin write" on storage.objects;
create policy "menu images public read" on storage.objects for select using (bucket_id = 'menu-images');
create policy "menu images admin write" on storage.objects for all to authenticated
  using (bucket_id = 'menu-images' and public.is_admin())
  with check (bucket_id = 'menu-images' and public.is_admin());

-- =====================================================================
-- REALTIME: live new-order alerts in the dashboard
-- =====================================================================
do $$ begin
  alter publication supabase_realtime add table public.orders;
exception when others then null;
end $$;

-- =====================================================================
-- SAMPLE DATA
-- =====================================================================
insert into public.categories (name, slug, sort_order) values
  ('Starters', 'starters', 1),
  ('Main Course', 'main-course', 2),
  ('Charcoal & Grill', 'grill', 3),
  ('Burgers', 'burgers', 4),
  ('Desserts', 'desserts', 5),
  ('Drinks', 'drinks', 6)
on conflict (slug) do nothing;

insert into public.menu_items (category_id, name, slug, description, price, is_veg, is_spicy, is_halal, is_featured, calories, prep_time_min)
select c.id, v.name, v.slug, v.descr, v.price, v.veg, v.spicy, true, v.feat, v.cal, v.prep
from (values
  ('starters','Crispy Calamari','crispy-calamari','Lightly spiced golden calamari with lemon aioli.',549,false,false,false,380,12),
  ('starters','Chicken Malai Tikka Bites','chicken-malai-tikka-bites','Creamy marinated chicken bites grilled over charcoal.',599,false,false,true,310,15),
  ('starters','Truffle Fries','truffle-fries','Hand-cut fries with truffle oil, parmesan and herbs.',449,true,false,false,420,10),
  ('starters','Paneer Tikka Skewers','paneer-tikka-skewers','Smoky paneer with peppers and mint chutney.',569,true,true,false,330,14),
  ('main-course','Butter Chicken','butter-chicken','Slow-simmered tomato and butter gravy with tender chicken.',849,false,false,true,610,20),
  ('main-course','Lamb Karahi','lamb-karahi','Wok-cooked lamb with tomato, ginger and green chilli.',1499,false,true,true,720,30),
  ('main-course','Mushroom Risotto','mushroom-risotto','Creamy arborio rice with wild mushrooms and parmesan.',799,true,false,false,540,22),
  ('main-course','Garlic Butter Prawns','garlic-butter-prawns','Juicy prawns pan-seared in garlic butter and herbs.',1299,false,false,false,450,18),
  ('grill','Charcoal Tandoori Chicken','charcoal-tandoori-chicken','Spiced yoghurt-marinated chicken roasted in a clay tandoor.',769,false,true,true,520,20),
  ('grill','Seekh Kebab Platter','seekh-kebab-platter','Minced beef kebabs with mint chutney and warm naan.',899,false,true,false,580,20),
  ('grill','Beef Tenderloin Steak','beef-tenderloin-steak','Prime tenderloin with peppercorn sauce and roasted vegetables.',1899,false,false,false,680,25),
  ('grill','Mixed Grill Platter','mixed-grill-platter','Chicken tikka, kebab, lamb chop and grilled vegetables.',2199,false,true,true,950,30),
  ('burgers','Aurelia Signature Burger','aurelia-signature-burger','Aged cheddar, caramelised onion, smoked aioli on toasted brioche.',899,false,false,true,780,15),
  ('burgers','Smoked Cheddar Burger','smoked-cheddar-burger','Beef patty, smoked cheddar, pickles and house sauce.',849,false,false,false,740,15),
  ('burgers','Crispy Chicken Burger','crispy-chicken-burger','Buttermilk fried chicken, slaw and spicy mayo.',749,false,true,false,690,14),
  ('burgers','Garden Veggie Burger','garden-veggie-burger','Crisp vegetable patty with avocado and tomato relish.',649,true,false,false,520,14),
  ('desserts','Rose Panna Cotta','rose-panna-cotta','Silky rose-scented panna cotta with pistachio crumb.',369,true,false,true,260,7),
  ('desserts','Dark Chocolate Fondant','dark-chocolate-fondant','Warm molten chocolate centre with vanilla bean ice cream.',399,true,false,true,430,12),
  ('desserts','Saffron Kheer','saffron-kheer','Slow-cooked rice pudding with saffron and almonds.',329,true,false,false,300,5),
  ('desserts','Sticky Toffee Pudding','sticky-toffee-pudding','Date sponge with warm toffee sauce.',379,true,false,false,460,10),
  ('drinks','Mint Lemonade','mint-lemonade','Fresh lemon, mint and a touch of sea salt.',249,true,false,false,120,4),
  ('drinks','Mango Lassi','mango-lassi','Thick chilled yoghurt and ripe mango.',299,true,false,true,230,4),
  ('drinks','Iced Caramel Latte','iced-caramel-latte','Espresso, milk and salted caramel over ice.',349,true,false,false,210,5),
  ('drinks','Rose Falooda','rose-falooda','Rose milk, vermicelli, basil seeds and ice cream.',399,true,false,true,380,7)
) as v(cat, name, slug, descr, price, veg, spicy, feat, cal, prep)
join public.categories c on c.slug = v.cat
on conflict (slug) do nothing;

insert into public.coupons (code, discount_type, discount_value, min_order) values
  ('AURELIA10', 'percent', 10, 1000),
  ('WELCOME200', 'fixed', 200, 1500),
  ('EID15', 'percent', 15, 2000)
on conflict (code) do nothing;

insert into public.site_settings (key, value) values
  ('restaurant_name', '"AURELIA"'),
  ('whatsapp_number', '"923329226843"'),
  ('delivery_fee', '150'),
  ('currency', '"Rs."')
on conflict (key) do nothing;

-- create profile rows for users that already exist
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- =====================================================================
-- LAST STEP (do this AFTER you create your login user, see instructions):
-- make YOUR account the admin. Replace the email, then run only this line.
--
-- update public.profiles set role = 'admin'
--  where id = (select id from auth.users where email = 'YOUR_EMAIL@example.com');
-- =====================================================================
