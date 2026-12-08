-- AURELIA backend schema (tables used by api/*.js and api/_lib/*.js)
-- Safe to run more than once.
-- Backend access uses the Supabase service-role key; no public/anon RLS policies are added.

begin;

-- ---------------------------------------------------------------------------
-- profiles (used by: api/_lib/supabase-admin.js)
-- Columns used: id, role, is_active
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  role text not null default 'customer',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- site_settings (used by: api/_lib/knowledge.js)
-- Columns used: key, value
-- ---------------------------------------------------------------------------
create table if not exists public.site_settings (
  key text primary key,
  value text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- categories (used by: api/_lib/knowledge.js)
-- Columns used: id, name, slug, sort_order, is_active
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_active_sort
  on public.categories (is_active, sort_order, name);

-- ---------------------------------------------------------------------------
-- menu_items (used by: api/_lib/knowledge.js)
-- Columns used: id, name, description, price, image_url, is_available, is_veg,
--               is_spicy, is_halal, is_featured, calories, prep_time_min, category_id
-- ---------------------------------------------------------------------------
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text,
  description text,
  price numeric(10,2) not null default 0,
  image_url text,
  is_available boolean not null default true,
  is_veg boolean not null default false,
  is_spicy boolean not null default false,
  is_halal boolean not null default false,
  is_featured boolean not null default false,
  calories integer,
  prep_time_min integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_menu_items_category_id
  on public.menu_items (category_id);
create index if not exists idx_menu_items_name
  on public.menu_items (name);

-- ---------------------------------------------------------------------------
-- orders (used by: api/_lib/knowledge.js)
-- Columns used: order_no (filter), status (select)
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_order_no
  on public.orders (order_no);
create index if not exists idx_orders_status
  on public.orders (status);

-- ---------------------------------------------------------------------------
-- chat_conversations (used by: api/chat.js, api/human-request.js, api/admin-reply.js)
-- Columns used: id, customer_name, customer_contact, detected_language, status,
--               human_takeover, ai_enabled, last_message_at, created_at, updated_at
-- ---------------------------------------------------------------------------
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  customer_contact text,
  detected_language text,
  status text not null default 'ai'
    check (status in ('ai', 'waiting_human', 'human', 'resolved')),
  human_takeover boolean not null default false,
  ai_enabled boolean not null default true,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chat_conversations_last
  on public.chat_conversations (last_message_at desc);
create index if not exists idx_chat_conversations_status
  on public.chat_conversations (status);

-- ---------------------------------------------------------------------------
-- chat_messages (used by: api/chat.js, api/human-request.js, api/admin-reply.js)
-- Columns used: id, conversation_id, sender_type, message_text, detected_language, created_at
-- ---------------------------------------------------------------------------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('customer', 'ai', 'admin', 'system')),
  message_text text not null,
  detected_language text,
  created_at timestamptz not null default now()
);

-- Indexes on conversation columns (chat message lookups by conversation).
create index if not exists idx_chat_messages_conversation_id
  on public.chat_messages (conversation_id);
create index if not exists idx_chat_messages_conv_created
  on public.chat_messages (conversation_id, created_at);

-- ---------------------------------------------------------------------------
-- Row Level Security (enabled on every table; no public policies).
-- The backend uses the secret/service-role key, which bypasses RLS.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

commit;

notify pgrst, 'reload schema';
