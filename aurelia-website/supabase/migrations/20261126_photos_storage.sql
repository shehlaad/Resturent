-- =============================================================================
-- AURELIA — real dish photos: public menu-images storage bucket
--
-- Idempotent. No existing object is deleted. The owner portal uploads into this
-- bucket; its public URLs are stored in menu_items.image_url and copied into
-- order_items.image_url by create_order(). No secrets appear in this file.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'menu-images',
  'menu-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Public read: customers, WhatsApp crawlers and receipt pages can load the
-- exact photo URL stored on the dish/order.
drop policy if exists "menu images public read" on storage.objects;
create policy "menu images public read"
  on storage.objects for select
  using (bucket_id = 'menu-images');

-- Owner-only writes: the same role gate used by every other admin table.
-- Anon and non-admin authenticated users have no write policy.
drop policy if exists "menu images admin write" on storage.objects;
create policy "menu images admin write"
  on storage.objects for all to authenticated
  using (bucket_id = 'menu-images' and public.is_admin())
  with check (bucket_id = 'menu-images' and public.is_admin());
