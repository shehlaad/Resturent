-- AURELIA chatbot (ADDITIVE ONLY)
-- New tables only. No existing tables, data, RLS policies, auth, or functions are changed.
-- Run this in the Supabase SQL Editor for the SAME project used by the website.

create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  customer_name text,
  customer_contact text,                         -- phone/email if voluntarily given
  detected_language text,                        -- e.g. en, ur, ps, ar, hi, fr, es, de, zh
  status text not null default 'ai'              -- ai | waiting_human | human | resolved
    check (status in ('ai','waiting_human','human','resolved')),
  human_takeover boolean not null default false, -- AI paused when true
  ai_enabled boolean not null default true,      -- per-conversation toggle (admin control)
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('customer','ai','admin','system')),
  message_text text not null,
  detected_language text,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_conv_created
  on public.chat_messages (conversation_id, created_at);
create index if not exists idx_chat_conversations_last
  on public.chat_conversations (last_message_at desc);
create index if not exists idx_chat_conversations_status
  on public.chat_conversations (status);

-- Reuse existing updated_at trigger function (already present in AURELIA DB).
drop trigger if exists trg_chat_conversations_updated on public.chat_conversations;
create trigger trg_chat_conversations_updated
  before update on public.chat_conversations
  for each row execute function public.set_updated_at();

alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

-- IMPORTANT: no anon/public policies. Customers do NOT read/write these tables directly.
-- Customer chat goes through Vercel serverless /api endpoints using the service-role key.
-- Only authenticated admins (existing is_admin()) can access chat data in the dashboard.

drop policy if exists "chat_conversations_admin_all" on public.chat_conversations;
create policy "chat_conversations_admin_all" on public.chat_conversations
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "chat_messages_admin_all" on public.chat_messages;
create policy "chat_messages_admin_all" on public.chat_messages
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update, delete on public.chat_conversations to authenticated;
grant select, insert, update, delete on public.chat_messages to authenticated;
-- anon intentionally has no grants.

-- Optional: enable realtime for admin dashboard live updates (safe/additive).
-- If this errors because the table is already added, it can be ignored.
do $$
begin
  alter publication supabase_realtime add table public.chat_conversations;
exception when duplicate_object then null; when others then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null; when others then null;
end $$;
