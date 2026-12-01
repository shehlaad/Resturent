-- =============================================================================
-- AURELIA — Gallery items (new table)
--
-- Re-runnable. Contains ONLY public.gallery_items: table, indexes, RLS and the
-- gallery seed rows from the archived static-site seed. No dishes/sources
-- tables, columns, policies or data are created here.
--
-- Columns match js/supabase-bootstrap.js (mapGallery) and js/gallery.js:
--   id, title, category, category_label, image_url, alt_text, caption,
--   width, height, loading_strategy, sort_order, created_at
-- slug is kept for the archived unique key and seed conflict handling.
-- is_active controls public visibility: visitors and signed-in non-admins can
-- only read active rows; the Owner/admin helper can manage every row.
-- =============================================================================

create table if not exists public.gallery_items (
  id               text primary key,
  slug             text not null,
  title            text not null,
  category         text not null,
  category_label   text not null default '',
  image_url        text not null,
  alt_text         text not null default '',
  caption          text not null default '',
  ratio            text not null default '4 / 3',
  width            integer not null default 1200,
  height           integer not null default 900,
  loading_strategy text not null default 'lazy',
  sort_order       integer not null default 0,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now()
);

-- Keeps this safe if an older gallery_items table already exists without the
-- visibility flag.
alter table public.gallery_items
  add column if not exists is_active boolean not null default true;

-- -----------------------------------------------------------------------------
-- Indexes (same keys as the archived gallery_items definition)
-- -----------------------------------------------------------------------------
create unique index if not exists gallery_items_slug_idx
  on public.gallery_items (slug);
create index if not exists gallery_items_category_idx
  on public.gallery_items (category);
create index if not exists gallery_items_sort_order_idx
  on public.gallery_items (sort_order);

-- -----------------------------------------------------------------------------
-- Row Level Security
--   * anon / authenticated non-admins: SELECT active rows only
--   * Owner / admins (current public.is_admin helper): full read/write
-- -----------------------------------------------------------------------------
alter table public.gallery_items enable row level security;

revoke all on table public.gallery_items from public, anon, authenticated;

grant select on table public.gallery_items to anon, authenticated;
grant insert, update, delete on table public.gallery_items to authenticated;

-- Replace the archived "read everything" policy if an old copy exists.
drop policy if exists "Public gallery items are readable" on public.gallery_items;
drop policy if exists "gallery public read" on public.gallery_items;
create policy "gallery public read"
  on public.gallery_items for select
  to anon, authenticated
  using (is_active);

drop policy if exists "gallery admin all" on public.gallery_items;
create policy "gallery admin all"
  on public.gallery_items for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Seed rows (copied from the archived static-site seed.sql).
-- on conflict do nothing keeps this re-runnable without duplicates.
-- -----------------------------------------------------------------------------
insert into public.gallery_items (
  id, slug, title, category, category_label, image_url, alt_text, caption, ratio, width, height, loading_strategy, sort_order
) values
  ('aurelia-signature-closeup', 'aurelia-signature-closeup', 'The Aurelia Signature', 'dishes', 'Plated dishes', 'assets/images/dish-the-aurelia-signature-detail-2.webp', 'Close-up of the flame-grilled Aurelia signature burger with melted cheddar', 'Our namesake burger, finished at the pass', '4 / 3', 1200, 900, 'eager', 0),
  ('hardwood-charcoal', 'hardwood-charcoal', 'Charcoal at Full Heat', 'kitchen', 'Kitchen & fire', 'assets/images/hardwood-charcoal.webp', 'Hardwood charcoal glowing red-hot in the AURELIA grill', 'Clean hardwood fire — the flavour behind the grill', '3 / 2', 800, 532, 'lazy', 1),
  ('heirloom-tomatoes', 'heirloom-tomatoes', 'Heirloom Tomatoes', 'ingredients', 'Fresh ingredients', 'assets/images/photo-1592924357228-91a4daadcfea.webp', 'Ripe heirloom tomatoes ready for the kitchen', 'Picked ripe from Kulkarni Family Farm', '2 / 3', 1200, 1726, 'lazy', 2),
  ('dark-chocolate-fondant', 'dark-chocolate-fondant', 'Dark Chocolate Fondant', 'desserts', 'Desserts', 'assets/images/gallery-chocolate-fondant.webp', 'Dark chocolate fondant with a molten centre', 'Seventy percent chocolate, molten in the middle', '4 / 3', 1200, 900, 'lazy', 3),
  ('berry-basil-fizz', 'berry-basil-fizz', 'Berry Basil Fizz', 'drinks', 'Drinks', 'assets/images/gallery-berry-basil-fizz.webp', 'Tall glass of chilled raspberry lemonade with ice', 'Rooftop basil, berries and sparkling water', '4 / 3', 1200, 900, 'lazy', 4),
  ('royal-tandoori', 'royal-tandoori', 'Royal Tandoori Chicken', 'dishes', 'Plated dishes', 'assets/images/gallery-royal-tandoori.webp', 'Tandoori chicken platter with chutney and flatbread', 'Overnight spiced yoghurt, roasted in the clay tandoor', '4 / 3', 1200, 900, 'lazy', 5),
  ('fresh-herbs', 'fresh-herbs', 'Fresh Herbs at Dawn', 'ingredients', 'Fresh ingredients', 'assets/images/fresh-herbs-vegetables.webp', 'Fresh coriander, basil and vegetables prepared for service', 'Cut at first light from our rooftop garden', '3 / 2', 1200, 800, 'lazy', 6),
  ('sourdough-loaves', 'sourdough-loaves', 'Stone-Ground Sourdough', 'ingredients', 'Fresh ingredients', 'assets/images/gallery-sourdough.webp', 'Rustic sourdough loaf on a board', 'Shah Mill flour, baked every morning', '4 / 3', 1200, 900, 'lazy', 7),
  ('chicken-tikka', 'chicken-tikka', 'Chicken Tikka Skewers', 'dishes', 'Plated dishes', 'assets/images/gallery-chicken-tikka.webp', 'Charred tandoori chicken pieces on a platter', 'Yoghurt-marinated chicken, charred over hardwood', '4 / 3', 1200, 900, 'lazy', 8),
  ('saffron-gulab-jamun', 'saffron-gulab-jamun', 'Saffron Gulab Jamun', 'desserts', 'Desserts', 'assets/images/dish-saffron-gulab-jamun-detail-2.webp', 'Warm gulab jamun in saffron cardamom syrup with pistachio', 'Saffron syrup, cardamom and pistachio', '2 / 3', 1200, 1800, 'lazy', 9),
  ('gold-filter-coffee', 'gold-filter-coffee', 'Gold Filter Coffee', 'drinks', 'Drinks', 'assets/images/filter-coffee.webp', 'Freshly brewed single-origin filter coffee in a glass cup', 'Slow-brewed, clean and naturally sweet', '4 / 3', 1200, 900, 'lazy', 10),
  ('garden-fresh-salad', 'garden-fresh-salad', 'Garden Fresh Salad', 'dishes', 'Plated dishes', 'assets/images/gallery-garden-salad.webp', 'Bowl of garden salad with fresh leaves and vegetables', 'Heirloom leaves, cucumber and lemon vinaigrette', '4 / 3', 1200, 900, 'lazy', 11),
  ('truffle-parmesan-fries', 'truffle-parmesan-fries', 'Truffle Parmesan Fries', 'dishes', 'Plated dishes', 'assets/images/gallery-truffle-fries.webp', 'Fries tossed with parmesan and herbs', 'Twice-fried potatoes, truffle and shaved parmesan', '4 / 3', 1200, 900, 'lazy', 12),
  ('the-pass', 'the-pass', 'The Pass Before Service', 'kitchen', 'Kitchen & fire', 'assets/images/story-kitchen.webp', 'The open AURELIA kitchen and charcoal grill before service', 'Everything in its place before the first ticket', '4 / 3', 1200, 900, 'lazy', 13),
  ('masala-cola', 'masala-cola', 'Spiced Masala Cola', 'drinks', 'Drinks', 'assets/images/gallery-masala-cola.webp', 'Chilled glass of cola with ice', 'Cumin, pepper, ginger and lime over ice', '4 / 3', 1200, 900, 'lazy', 14),
  ('rose-panna-cotta', 'rose-panna-cotta', 'Rose Panna Cotta', 'desserts', 'Desserts', 'assets/images/gallery-rose-panna-cotta.webp', 'Panna cotta with a blackberry sauce', 'Desai Dairy cream, rose water and pistachio', '4 / 3', 1200, 900, 'lazy', 15),
  ('whole-milk', 'whole-milk', 'Whole Milk for Pastry', 'ingredients', 'Fresh ingredients', 'assets/images/photo-1550583724-b2692b85b150.webp', 'Fresh whole milk in a glass jug ready for the pastry kitchen', 'Non-homogenised milk from Desai Dairy', '2 / 3', 1200, 1800, 'lazy', 16),
  ('herb-roasted-chicken', 'herb-roasted-chicken', 'Herb Roasted Chicken', 'dishes', 'Plated dishes', 'assets/images/gallery-herb-roasted-chicken.webp', 'Roast chicken with herbs and lemon', 'Rosemary, thyme, lemon and pan juices', '4 / 3', 1200, 900, 'lazy', 17),
  ('vanilla-bean-cheesecake', 'vanilla-bean-cheesecake', 'Vanilla Bean Cheesecake', 'desserts', 'Desserts', 'assets/images/dish-vanilla-bean-cheesecake-detail-2.webp', 'Baked vanilla bean cheesecake slice with berry compote', 'Real vanilla specks and a buttery biscuit base', '3 / 2', 1200, 800, 'lazy', 18),
  ('tomato-harvest', 'tomato-harvest', 'Tomato Harvest', 'ingredients', 'Fresh ingredients', 'assets/images/page-sourcing.webp', 'Fresh tomatoes and cucumbers in a rustic market box', 'Seasonal produce delivered the same morning', '3 / 4', 1800, 2352, 'lazy', 19)
on conflict do nothing;

notify pgrst, 'reload schema';
