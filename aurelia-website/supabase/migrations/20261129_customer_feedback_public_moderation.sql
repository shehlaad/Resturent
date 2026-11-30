-- AURELIA — Public customer feedback view and owner moderation
-- Additive only. No DROP or DELETE statements.

alter table public.customer_feedback
  add column if not exists visible boolean not null default true;

create index if not exists idx_customer_feedback_visible_created
  on public.customer_feedback (visible, created_at desc);

-- Public-safe projection: only visible rows, only safe columns.
-- Anonymous visitors must never access customer_feedback directly.
-- Do not expose email, phone, or any other private field.
create or replace view public.public_customer_feedback as
  select
    id,
    name,
    rating,
    comment,
    created_at
  from public.customer_feedback
  where visible = true
  order by created_at desc;

revoke all on public.public_customer_feedback from public;
revoke all on public.public_customer_feedback from anon;
revoke all on public.public_customer_feedback from authenticated;
grant select (id, name, rating, comment, created_at) on public.public_customer_feedback to anon;
grant select (id, name, rating, comment, created_at) on public.public_customer_feedback to authenticated;

notify pgrst, 'reload schema';
