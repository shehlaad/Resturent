-- ============================================================================
-- AURELIA — Supabase fixes, security hardening and bootstrap seed
-- ============================================================================
-- Run this file in the Supabase SQL Editor AFTER the original schema file.
-- The original aurelia_database.sql was not present in this repository, so
-- this file is intentionally idempotent: it creates missing tables/columns and
-- is safe to re-run on a fresh or partially configured project.
--
-- It uses ONLY the exact table names you supplied:
-- profiles, categories, menu_items, orders, order_items, order_status_history,
-- reservations, contact_messages, coupons, site_settings, reviews.
--
-- No service_role key is used or required.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tables (create only what is missing; add expected columns defensively)
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  name text not null default '',
  email text,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin', 'kitchen')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  image_url text not null default '',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on update cascade on delete restrict,
  name text not null,
  slug text not null unique,
  description text not null default '',
  price numeric(10, 2) not null default 0 check (price >= 0),
  image_url text not null default '',
  is_available boolean not null default true,
  is_veg boolean not null default false,
  is_spicy boolean not null default false,
  is_halal boolean not null default false,
  is_featured boolean not null default false,
  calories integer not null default 0,
  prep_time_min integer not null default 0,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  customer_name text not null default '',
  customer_phone text not null default '',
  customer_email text not null default '',
  address text not null default '',
  notes text not null default '',
  order_type text not null default 'delivery',
  status text not null default 'pending',
  subtotal numeric(10, 2) not null default 0,
  discount numeric(10, 2) not null default 0,
  delivery_fee numeric(10, 2) not null default 0,
  tax numeric(10, 2) not null default 0,
  total numeric(10, 2) not null default 0,
  payment_method text not null default 'cash',
  payment_status text not null default 'pending',
  coupon_code text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  name text not null,
  image_url text not null default '',
  price numeric(10, 2) not null default 0,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  status text not null,
  notes text not null default '',
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null,
  reservation_date date not null,
  reservation_time time not null,
  guests integer not null default 2 check (guests between 1 and 20),
  status text not null default 'pending',
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservations_pending_only check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  constraint reservations_future_date check (reservation_date >= current_date),
  constraint reservations_phone_format check (phone ~ '^[0-9+() -]{7,20}$')
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  subject text not null default '',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  constraint contact_message_length check (length(message) <= 2000)
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  description text not null default '',
  type text not null default 'fixed' check (type in ('percent', 'fixed')),
  value numeric(10, 2) not null default 0 check (value >= 0),
  min_order numeric(10, 2) not null default 0,
  usage_limit integer,
  used_count integer not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid references public.menu_items (id) on delete cascade,
  customer_name text not null default 'Guest',
  rating integer not null check (rating between 1 and 5),
  comment text not null default '',
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  constraint review_comment_length check (length(comment) <= 1000)
);

-- Defensive column additions for projects that already had a partial schema.
alter table public.profiles add column if not exists full_name text not null default '';
alter table public.profiles add column if not exists name text not null default '';
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists role text not null default 'customer';
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

alter table public.categories add column if not exists description text not null default '';
alter table public.categories add column if not exists image_url text not null default '';
alter table public.categories add column if not exists sort_order integer not null default 0;
alter table public.categories add column if not exists is_active boolean not null default true;
alter table public.categories add column if not exists created_at timestamptz not null default now();
alter table public.categories add column if not exists updated_at timestamptz not null default now();

alter table public.menu_items add column if not exists description text not null default '';
alter table public.menu_items add column if not exists price numeric(10, 2) not null default 0;
alter table public.menu_items add column if not exists image_url text not null default '';
alter table public.menu_items add column if not exists is_available boolean not null default true;
alter table public.menu_items add column if not exists is_veg boolean not null default false;
alter table public.menu_items add column if not exists is_spicy boolean not null default false;
alter table public.menu_items add column if not exists is_halal boolean not null default false;
alter table public.menu_items add column if not exists is_featured boolean not null default false;
alter table public.menu_items add column if not exists calories integer not null default 0;
alter table public.menu_items add column if not exists prep_time_min integer not null default 0;
alter table public.menu_items add column if not exists sort_order integer not null default 0;
alter table public.menu_items add column if not exists created_at timestamptz not null default now();
alter table public.menu_items add column if not exists updated_at timestamptz not null default now();

alter table public.orders add column if not exists order_no text;
update public.orders
   set order_no = 'AUR-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6))
 where order_no is null;
create unique index if not exists orders_order_no_key on public.orders (order_no);
alter table public.orders add column if not exists customer_name text not null default '';
alter table public.orders add column if not exists customer_phone text not null default '';
alter table public.orders add column if not exists customer_email text not null default '';
alter table public.orders add column if not exists address text not null default '';
alter table public.orders add column if not exists notes text not null default '';
alter table public.orders add column if not exists order_type text not null default 'delivery';
alter table public.orders add column if not exists status text not null default 'pending';
alter table public.orders add column if not exists subtotal numeric(10, 2) not null default 0;
alter table public.orders add column if not exists discount numeric(10, 2) not null default 0;
alter table public.orders add column if not exists delivery_fee numeric(10, 2) not null default 0;
alter table public.orders add column if not exists tax numeric(10, 2) not null default 0;
alter table public.orders add column if not exists total numeric(10, 2) not null default 0;
alter table public.orders add column if not exists payment_method text not null default 'cash';
alter table public.orders add column if not exists payment_status text not null default 'pending';
alter table public.orders add column if not exists coupon_code text not null default '';
alter table public.orders add column if not exists created_at timestamptz not null default now();
alter table public.orders add column if not exists updated_at timestamptz not null default now();

alter table public.order_items add column if not exists menu_item_id uuid;
alter table public.order_items add column if not exists name text not null default '';
alter table public.order_items add column if not exists image_url text not null default '';
alter table public.order_items add column if not exists price numeric(10, 2) not null default 0;
alter table public.order_items add column if not exists quantity integer not null default 1;
alter table public.order_items add column if not exists created_at timestamptz not null default now();

alter table public.order_status_history add column if not exists status text not null default 'pending';
alter table public.order_status_history add column if not exists notes text not null default '';
alter table public.order_status_history add column if not exists changed_by uuid;
alter table public.order_status_history add column if not exists created_at timestamptz not null default now();

alter table public.reservations add column if not exists reservation_date date;
alter table public.reservations add column if not exists reservation_time time;
alter table public.reservations add column if not exists status text not null default 'pending';
alter table public.reservations add column if not exists notes text not null default '';
alter table public.reservations add column if not exists created_at timestamptz not null default now();
alter table public.reservations add column if not exists updated_at timestamptz not null default now();

alter table public.contact_messages add column if not exists phone text not null default '';
alter table public.contact_messages add column if not exists subject text not null default '';
alter table public.contact_messages add column if not exists is_read boolean not null default false;
alter table public.contact_messages add column if not exists created_at timestamptz not null default now();

alter table public.coupons add column if not exists description text not null default '';
alter table public.coupons add column if not exists type text not null default 'fixed';
alter table public.coupons add column if not exists value numeric(10, 2) not null default 0;
alter table public.coupons add column if not exists min_order numeric(10, 2) not null default 0;
alter table public.coupons add column if not exists usage_limit integer;
alter table public.coupons add column if not exists used_count integer not null default 0;
alter table public.coupons add column if not exists expires_at timestamptz;
alter table public.coupons add column if not exists active boolean not null default true;
alter table public.coupons add column if not exists created_at timestamptz not null default now();

alter table public.site_settings add column if not exists created_at timestamptz not null default now();
alter table public.site_settings add column if not exists updated_at timestamptz not null default now();

create index if not exists categories_active_sort_idx on public.categories (is_active, sort_order);
create index if not exists menu_items_category_sort_idx on public.menu_items (category_id, sort_order);
create index if not exists menu_items_available_idx on public.menu_items (is_available);
create index if not exists menu_items_featured_idx on public.menu_items (is_featured);
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists order_items_order_idx on public.order_items (order_id);
create index if not exists order_status_history_order_idx on public.order_status_history (order_id, created_at);
create index if not exists reservations_date_idx on public.reservations (reservation_date);
create index if not exists contact_messages_unread_idx on public.contact_messages (is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 2. Helper functions
-- ----------------------------------------------------------------------------

-- Reads a public site setting with a safe default. SECURITY INVOKER.
create or replace function public.aurelia_setting(p_key text, p_default jsonb default 'null'::jsonb)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  select coalesce((select value from public.site_settings where key = p_key), p_default);
$$;

revoke all on function public.aurelia_setting(text, jsonb) from public;
grant execute on function public.aurelia_setting(text, jsonb) to anon, authenticated;

-- Returns the caller's profile role. SECURITY DEFINER is used only to read the
-- caller's own role without recursive RLS; it never accepts a user-supplied id.
create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'customer');
$$;

revoke all on function public.current_app_role() from public;
grant execute on function public.current_app_role() to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Kitchen permission trigger — kitchen may change ONLY orders.status
-- ----------------------------------------------------------------------------

create or replace function public.enforce_order_update_permissions()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role text := public.current_app_role();
begin
  if v_role = 'kitchen' then
    if new.status is distinct from old.status then
      insert into public.order_status_history (order_id, status, changed_by)
      values (old.id, new.status, auth.uid());
    end if;

    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.customer_email := old.customer_email;
    new.address := old.address;
    new.notes := old.notes;
    new.order_type := old.order_type;
    new.subtotal := old.subtotal;
    new.discount := old.discount;
    new.delivery_fee := old.delivery_fee;
    new.tax := old.tax;
    new.total := old.total;
    new.payment_method := old.payment_method;
    new.payment_status := old.payment_status;
    new.coupon_code := old.coupon_code;
    new.order_no := old.order_no;
    new.created_at := old.created_at;
    new.updated_at := now();
    return new;
  end if;

  if v_role = 'admin' then
    if new.status is distinct from old.status then
      insert into public.order_status_history (order_id, status, notes, changed_by)
      values (old.id, new.status, 'Updated by admin', auth.uid());
    end if;
    new.updated_at := now();
    return new;
  end if;

  raise exception 'Only admin or kitchen staff may update orders';
end;
$$;

drop trigger if exists trg_enforce_order_update_permissions on public.orders;
create trigger trg_enforce_order_update_permissions
before update on public.orders
for each row execute function public.enforce_order_update_permissions();

-- ----------------------------------------------------------------------------
-- 4. create_order(payload jsonb) — server-side pricing only
-- ----------------------------------------------------------------------------

create or replace function public.create_order(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_items jsonb := coalesce(payload -> 'items', '[]'::jsonb);
  v_item jsonb;
  v_menu record;
  v_coupon record;
  v_qty integer;
  v_subtotal numeric(10, 2) := 0;
  v_discount numeric(10, 2) := 0;
  v_tax numeric(10, 2) := 0;
  v_delivery_fee numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_tax_percent numeric := coalesce((public.aurelia_setting('tax_percent', '0'::jsonb) #>> '{}')::numeric, 0);
  v_free_over numeric := coalesce((public.aurelia_setting('free_delivery_over', '0'::jsonb) #>> '{}')::numeric, 0);
  v_customer_name text := btrim(coalesce(payload ->> 'customer_name', ''));
  v_customer_phone text := btrim(coalesce(payload ->> 'customer_phone', ''));
  v_customer_email text := btrim(coalesce(payload ->> 'customer_email', ''));
  v_address text := btrim(coalesce(payload ->> 'address', ''));
  v_notes text := btrim(coalesce(payload ->> 'notes', ''));
  v_order_type text := coalesce(payload ->> 'order_type', 'delivery');
  v_payment_method text := coalesce(payload ->> 'payment_method', 'cash');
  v_coupon_code text := upper(btrim(coalesce(payload ->> 'coupon_code', '')));
  v_order_id uuid;
  v_order_no text;
begin
  if coalesce((public.aurelia_setting('restaurant_open', 'true'::jsonb) #>> '{}')::boolean, true) = false then
    raise exception 'AURELIA is closed right now. Please try again later.';
  end if;

  if jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    raise exception 'Your bag is empty.';
  end if;

  if jsonb_array_length(v_items) > 30 then
    raise exception 'Too many items in one order.';
  end if;

  if v_customer_name = '' or length(v_customer_name) > 100 then
    raise exception 'A valid customer name is required.';
  end if;

  if v_customer_phone !~ '^[0-9+() -]{7,20}$' then
    raise exception 'A valid phone number is required.';
  end if;

  if v_order_type not in ('delivery', 'takeaway', 'dine_in') then
    raise exception 'Invalid order type.';
  end if;

  if v_order_type = 'delivery' and v_address = '' then
    raise exception 'A delivery address is required.';
  end if;

  if v_payment_method not in ('cash', 'card', 'whatsapp') then
    raise exception 'Invalid payment method.';
  end if;

  if length(v_notes) > 1000 then
    raise exception 'Notes must be 1000 characters or fewer.';
  end if;

  -- Compute subtotal from database prices only. Browser never sends prices.
  for v_item in select * from jsonb_array_elements(v_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty < 1 or v_qty > 20 then
      raise exception 'Invalid quantity.';
    end if;

    select id, name, price into v_menu
      from public.menu_items
     where id = (v_item ->> 'menu_item_id')::uuid
       and is_available = true;

    if not found then
      raise exception 'One or more items are no longer available.';
    end if;

    v_subtotal := v_subtotal + round(v_menu.price * v_qty, 2);
  end loop;

  -- FOR UPDATE locks the coupon row so two simultaneous orders cannot both use
  -- the final use of a limited coupon.
  if v_coupon_code <> '' then
    select * into v_coupon
      from public.coupons
     where upper(code) = v_coupon_code
       and active = true
       and (expires_at is null or expires_at > now())
       and (usage_limit is null or used_count < usage_limit)
       for update;

    if not found then
      raise exception 'That coupon is invalid or expired.';
    end if;

    if v_subtotal >= v_coupon.min_order then
      if v_coupon.type = 'percent' then
        v_discount := round(v_subtotal * v_coupon.value / 100, 2);
      else
        v_discount := least(v_coupon.value, v_subtotal);
      end if;
      update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
    else
      raise exception 'That coupon requires a higher order total.';
    end if;
  end if;

  if v_order_type = 'delivery' then
    v_delivery_fee := coalesce((public.aurelia_setting('delivery_fee', '0'::jsonb) #>> '{}')::numeric, 0);
    if v_free_over > 0 and v_subtotal >= v_free_over then
      v_delivery_fee := 0;
    end if;
  end if;

  v_tax := round(greatest(v_subtotal - v_discount, 0) * v_tax_percent / 100, 2);
  v_total := round(greatest(v_subtotal - v_discount, 0) + v_tax + v_delivery_fee, 2);

  v_order_no := 'AUR-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMMDD') || '-' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 6));

  insert into public.orders (
    order_no, customer_name, customer_phone, customer_email, address, notes,
    order_type, status, subtotal, discount, delivery_fee, tax, total,
    payment_method, payment_status, coupon_code
  ) values (
    v_order_no, v_customer_name, v_customer_phone, v_customer_email, v_address, v_notes,
    v_order_type, 'pending', v_subtotal, v_discount, v_delivery_fee, v_tax, v_total,
    v_payment_method, 'pending', coalesce(v_coupon_code, '')
  ) returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(v_items)
  loop
    v_qty := (v_item ->> 'quantity')::integer;
    select id, name, price, image_url into v_menu
      from public.menu_items
     where id = (v_item ->> 'menu_item_id')::uuid;

    insert into public.order_items (order_id, menu_item_id, name, image_url, price, quantity)
    values (v_order_id, v_menu.id, v_menu.name, coalesce(v_menu.image_url, ''), v_menu.price, v_qty);
  end loop;

  insert into public.order_status_history (order_id, status, notes)
  values (v_order_id, 'pending', 'Order placed by guest');

  return jsonb_build_object(
    'id', v_order_id,
    'order_no', v_order_no,
    'status', 'pending',
    'subtotal', v_subtotal,
    'discount', v_discount,
    'delivery_fee', v_delivery_fee,
    'tax', v_tax,
    'total', v_total
  );
end;
$$;

revoke all on function public.create_order(jsonb) from public;
grant execute on function public.create_order(jsonb) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. track_order(p_order_no text, p_phone text) — guest tracking
-- ----------------------------------------------------------------------------

create or replace function public.track_order(p_order_no text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_order record;
  v_items jsonb;
begin
  select * into v_order
    from public.orders
   where upper(order_no) = upper(btrim(coalesce(p_order_no, '')))
     and right(regexp_replace(customer_phone, '[^0-9]', '', 'g'), 10) = right(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), 10);

  if not found then
    return jsonb_build_object('found', false);
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', oi.name,
        'quantity', oi.quantity,
        'price', oi.price,
        'line_total', round(oi.price * oi.quantity, 2)
      ) order by oi.created_at
    ),
    '[]'::jsonb
  ) into v_items
    from public.order_items oi
   where oi.order_id = v_order.id;

  return jsonb_build_object(
    'found', true,
    'id', v_order.id,
    'order_no', v_order.order_no,
    'status', v_order.status,
    'total', v_order.total,
    'subtotal', v_order.subtotal,
    'delivery_fee', v_order.delivery_fee,
    'discount', v_order.discount,
    'payment_status', v_order.payment_status,
    'customer_name', v_order.customer_name,
    'created_at', v_order.created_at,
    'items', v_items
  );
end;
$$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. RLS — enable everywhere, grant explicitly, then add least-privilege policies
-- ----------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.reservations enable row level security;
alter table public.contact_messages enable row level security;
alter table public.coupons enable row level security;
alter table public.site_settings enable row level security;
alter table public.reviews enable row level security;

revoke all on table public.profiles, public.categories, public.menu_items, public.orders,
  public.order_items, public.order_status_history, public.reservations,
  public.contact_messages, public.coupons, public.site_settings, public.reviews
  from public, anon, authenticated;

grant select on public.categories, public.menu_items, public.site_settings, public.reviews to anon, authenticated;
grant insert on public.reservations, public.contact_messages, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.profiles, public.categories, public.menu_items,
  public.orders, public.order_items, public.order_status_history, public.reservations,
  public.contact_messages, public.coupons, public.site_settings, public.reviews to authenticated;

-- profiles
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile" on public.profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Admins read all profiles" on public.profiles;
create policy "Admins read all profiles" on public.profiles for select to authenticated
  using (public.current_app_role() = 'admin');

drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles" on public.profiles for update to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- categories
drop policy if exists "Public active categories are readable" on public.categories;
create policy "Public active categories are readable" on public.categories for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Admins manage categories" on public.categories;
create policy "Admins manage categories" on public.categories for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- menu_items
drop policy if exists "Public available menu items are readable" on public.menu_items;
create policy "Public available menu items are readable" on public.menu_items for select to anon, authenticated
  using (is_available = true);

drop policy if exists "Admins manage menu items" on public.menu_items;
create policy "Admins manage menu items" on public.menu_items for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- site_settings (public keys only)
drop policy if exists "Public site settings are readable" on public.site_settings;
create policy "Public site settings are readable" on public.site_settings for select to anon, authenticated
  using (key in (
    'restaurant_name', 'whatsapp_number', 'delivery_fee', 'free_delivery_over',
    'restaurant_open', 'opening_hours', 'tax_percent', 'currency',
    'restaurant_address', 'restaurant_email'
  ));

drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings" on public.site_settings for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- orders / order_items / history — no public select; guests use track_order()
drop policy if exists "Staff read orders" on public.orders;
create policy "Staff read orders" on public.orders for select to authenticated
  using (public.current_app_role() in ('admin', 'kitchen'));

drop policy if exists "Staff update orders" on public.orders;
create policy "Staff update orders" on public.orders for update to authenticated
  using (public.current_app_role() in ('admin', 'kitchen'))
  with check (public.current_app_role() in ('admin', 'kitchen'));

drop policy if exists "Admins cancel orders" on public.orders;
create policy "Admins cancel orders" on public.orders for delete to authenticated
  using (public.current_app_role() = 'admin');

drop policy if exists "Staff read order items" on public.order_items;
create policy "Staff read order items" on public.order_items for select to authenticated
  using (public.current_app_role() in ('admin', 'kitchen'));

drop policy if exists "Staff read order status history" on public.order_status_history;
create policy "Staff read order status history" on public.order_status_history for select to authenticated
  using (public.current_app_role() in ('admin', 'kitchen'));

-- reservations — public insert MUST be pending only
drop policy if exists "Public can request reservations" on public.reservations;
create policy "Public can request reservations" on public.reservations for insert to anon, authenticated
  with check (status = 'pending');

drop policy if exists "Admins manage reservations" on public.reservations;
create policy "Admins manage reservations" on public.reservations for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- contact_messages — public insert MUST be unread and <= 2000 chars
drop policy if exists "Public can send messages" on public.contact_messages;
create policy "Public can send messages" on public.contact_messages for insert to anon, authenticated
  with check (is_read = false and length(message) <= 2000);

drop policy if exists "Admins manage messages" on public.contact_messages;
create policy "Admins manage messages" on public.contact_messages for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- coupons — admin only (create_order is the only guest entry point)
drop policy if exists "Admins manage coupons" on public.coupons;
create policy "Admins manage coupons" on public.coupons for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- reviews
drop policy if exists "Public reads approved reviews" on public.reviews;
create policy "Public reads approved reviews" on public.reviews for select to anon, authenticated
  using (is_approved = true);

drop policy if exists "Public submits unapproved reviews" on public.reviews;
create policy "Public submits unapproved reviews" on public.reviews for insert to anon, authenticated
  with check (is_approved = false and length(comment) <= 1000);

drop policy if exists "Admins manage reviews" on public.reviews;
create policy "Admins manage reviews" on public.reviews for all to authenticated
  using (public.current_app_role() = 'admin')
  with check (public.current_app_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 7. Storage bucket "menu-images"
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('menu-images', 'menu-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Menu images are publicly readable" on storage.objects;
create policy "Menu images are publicly readable" on storage.objects for select to anon, authenticated
  using (bucket_id = 'menu-images');

drop policy if exists "Admins manage menu images" on storage.objects;
create policy "Admins manage menu images" on storage.objects for all to authenticated
  using (bucket_id = 'menu-images' and public.current_app_role() = 'admin')
  with check (bucket_id = 'menu-images' and public.current_app_role() = 'admin');

-- ----------------------------------------------------------------------------
-- 8. Realtime for Live Orders
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'orders'
  ) then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'order_status_history'
  ) then
    alter publication supabase_realtime add table public.order_status_history;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 9. Required site settings (does NOT overwrite values you already changed)
-- ----------------------------------------------------------------------------

insert into public.site_settings (key, value) values
  ('restaurant_name', '"AURELIA"'::jsonb),
  ('whatsapp_number', '"923001234567"'::jsonb),
  ('currency', '"Rs."'::jsonb),
  ('restaurant_open', 'true'::jsonb),
  ('free_delivery_over', '1500'::jsonb),
  ('delivery_fee', '80'::jsonb),
  ('tax_percent', '5'::jsonb),
  ('opening_hours', '{"monday":"12:00-23:00","tuesday":"12:00-23:00","wednesday":"12:00-23:00","thursday":"12:00-23:00","friday":"12:00-00:00","saturday":"12:00-00:00","sunday":"12:00-23:00"}'::jsonb),
  ('restaurant_address', '"Old Haji Camp Road, Peshawar, Pakistan"'::jsonb),
  ('restaurant_email', '"hello@aurelia.pk"'::jsonb)
on conflict (key) do nothing;

-- ----------------------------------------------------------------------------
-- 10. Seed menu data so the site is not empty (re-runnable by slug)
-- ----------------------------------------------------------------------------

insert into public.categories (name, slug, description, image_url, sort_order, is_active) values
  ('Starters', 'starters', 'Small plates to open the table', '/images/dish-chicken-tikka-skewers.webp', 1, true),
  ('Mains', 'mains', 'Signature plates and comfort favourites', '/images/hero-home.webp', 2, true),
  ('Grill / BBQ', 'grill-bbq', 'Hardwood fire and charcoal', '/images/dish-charcoal-chicken-tikka.webp', 3, true),
  ('Sides', 'sides', 'For the table', '/images/dish-truffle-parmesan-fries.webp', 4, true),
  ('Desserts', 'desserts', 'Sweet endings', '/images/dish-dark-chocolate-fondant.webp', 5, true),
  ('Drinks', 'drinks', 'Coolers, coffee and spritz', '/images/dish-gold-filter-coffee.webp', 6, true)
on conflict (slug) do update set
  name = excluded.name, description = excluded.description,
  image_url = excluded.image_url, sort_order = excluded.sort_order,
  is_active = excluded.is_active, updated_at = now();

insert into public.menu_items (category_id, name, slug, description, price, image_url, is_available, is_veg, is_spicy, is_halal, is_featured, calories, prep_time_min, sort_order)
select c.id, v.name, v.slug, v.description, v.price, v.image_url, true, v.is_veg, v.is_spicy, v.is_halal, v.is_featured, v.calories, v.prep_time_min, v.sort_order
from public.categories c
join (values
  ('starters', 'Charcoal Chicken Tikka', 'charcoal-chicken-tikka', 'Yoghurt-marinated chicken skewers charred over hardwood with peppers, onion and lime.', 629::numeric, '/images/dish-charcoal-chicken-tikka.webp', false, true, true, true, 420, 22, 1),
  ('starters', 'Tandoori Chicken Wings', 'tandoori-wings', 'Sticky clay-oven wings with ginger, garlic and smoked paprika.', 479::numeric, '/images/dish-tandoori-chicken-wings.webp', false, true, true, false, 380, 20, 2),
  ('starters', 'Garden Fresh Salad', 'garden-fresh-salad', 'Heirloom leaves, cucumber, cherry tomato and lemon-herb vinaigrette.', 329::numeric, '/images/garden-salad.webp', true, false, false, false, 210, 9, 3),
  ('mains', 'The Aurelia Signature', 'aurelia-signature', 'Flame-grilled beef patty, aged cheddar, caramelised onion and smoked aioli on brioche.', 649::numeric, '/images/hero-home.webp', false, false, true, true, 780, 20, 1),
  ('mains', 'Royal Tandoori Chicken', 'royal-tandoori', 'Bone-in chicken marinated overnight and roasted in a clay tandoor.', 729::numeric, '/images/dish-royal-tandoori-chicken.webp', false, false, true, true, 560, 28, 2),
  ('mains', 'Wild Mushroom Melt', 'wild-mushroom-melt', 'Wild mushrooms, truffle Swiss cheese and porter sauce on a potato bun.', 699::numeric, '/images/dish-wild-mushroom-melt.webp', true, false, false, true, 620, 22, 3),
  ('grill-bbq', 'Smoked BBQ Bacon Stack', 'smoked-bbq', 'Slow-smoked brisket, turkey bacon and bourbon BBQ glaze.', 679::numeric, '/images/smoked-bbq-bacon-stack.webp', false, true, true, false, 840, 24, 1),
  ('grill-bbq', 'Charred Garden Veg Burger', 'charred-garden-burger', 'Chickpea and herb patty with avocado, tomato and lemon tahini.', 569::numeric, '/images/dish-charred-garden-veg-burger.webp', true, false, false, false, 480, 18, 2),
  ('sides', 'Truffle Parmesan Fries', 'truffle-fries', 'Twice-fried potatoes, truffle oil, parmesan and garlic aioli.', 299::numeric, '/images/dish-truffle-parmesan-fries.webp', true, false, false, true, 430, 12, 1),
  ('desserts', 'Dark Chocolate Fondant', 'dark-choco', 'Warm 70% chocolate fondant with vanilla ice cream and sea-salt crumb.', 399::numeric, '/images/dish-dark-chocolate-fondant.webp', true, false, false, true, 520, 16, 1),
  ('desserts', 'Rose Panna Cotta', 'rose-panna', 'Rose-infused cream with pistachio crumble and berry syrup.', 369::numeric, '/images/dish-rose-panna-cotta-detail-3.webp', true, false, false, false, 350, 8, 2),
  ('drinks', 'Gold Filter Coffee', 'gold-filter-coffee', 'Single-origin beans slow-brewed through a gold-toned filter.', 199::numeric, '/images/dish-gold-filter-coffee.webp', true, false, false, true, 15, 6, 1)
) as v(cat_slug, name, slug, description, price, image_url, is_veg, is_spicy, is_halal, is_featured, calories, prep_time_min, sort_order)
  on v.cat_slug = c.slug
where not exists (select 1 from public.menu_items m where m.slug = v.slug);

insert into public.coupons (code, description, type, value, min_order, usage_limit, used_count, active) values
  ('WELCOME10', '10% off your first order', 'percent', 10, 500, 1000, 0, true),
  ('AURELIA100', 'Rs. 100 off above Rs. 800', 'fixed', 100, 800, 500, 0, true)
on conflict (code) do nothing;

notify pgrst, 'reload schema';

-- Verification helper — run this SELECT after the file to sanity-check RLS.
select 'profiles' as table_name, (select count(*) from public.profiles) as rows,
       (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass) as rls_enabled
union all select 'categories', (select count(*) from public.categories),
       (select relrowsecurity from pg_class where oid = 'public.categories'::regclass)
union all select 'menu_items', (select count(*) from public.menu_items),
       (select relrowsecurity from pg_class where oid = 'public.menu_items'::regclass)
union all select 'orders', (select count(*) from public.orders),
       (select relrowsecurity from pg_class where oid = 'public.orders'::regclass)
order by table_name;
