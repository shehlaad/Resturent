-- Generated from live public Supabase data by scripts/generate-live-seed.mjs.
-- Public rows only: active categories, available menu items and public site settings.
-- Re-runnable. New database changes belong in supabase/migrations/, not here.

insert into public.categories (id, name, slug, image_url, sort_order, is_active, created_at)
values
  ('b6d0ecdc-1c32-4d78-bf81-2b5ace6db3dd', 'Starters', 'starters', null, 1, true, '2026-11-25T08:39:51.065355+00:00'),
  ('58e7eacd-80c2-4b9f-9f40-22db45b17a01', 'Main Course', 'main-course', null, 2, true, '2026-11-25T08:39:51.065355+00:00'),
  ('4b819291-0a94-43fd-afb3-854065cb6ebd', 'Charcoal & Grill', 'grill', null, 3, true, '2026-11-25T08:39:51.065355+00:00'),
  ('a2292729-4b0e-4c77-9a97-f181f27f4ffd', 'Burgers', 'burgers', null, 4, true, '2026-11-25T08:39:51.065355+00:00'),
  ('28793e22-4512-4273-a47a-8faf50b055a2', 'Desserts', 'desserts', null, 5, true, '2026-11-25T08:39:51.065355+00:00'),
  ('9a08e821-fe61-4870-84d0-2b4c0a991a99', 'Drinks', 'drinks', null, 6, true, '2026-11-25T08:39:51.065355+00:00')
on conflict (id) do update set
  name = excluded.name,
  slug = excluded.slug,
  image_url = excluded.image_url,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  created_at = excluded.created_at;

insert into public.menu_items (id, category_id, name, slug, description, price, image_url, is_available, is_veg, is_spicy, is_halal, is_featured, calories, prep_time_min, created_at, updated_at)
values
  ('354b247c-d2f2-4ea9-8f9d-551d4c6f5f1e', '28793e22-4512-4273-a47a-8faf50b055a2', 'Dark Chocolate Fondant', 'dark-chocolate-fondant', 'Warm molten chocolate centre with vanilla bean ice cream.', 100, null, true, true, false, true, true, 430, 12, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T10:15:13.570869+00:00'),
  ('213ab3f2-32b9-44d9-a26d-d9d9d7897b5c', '28793e22-4512-4273-a47a-8faf50b055a2', 'Rose Panna Cotta', 'rose-panna-cotta', 'Silky rose-scented panna cotta with pistachio crumb.', 369, null, true, true, false, true, true, 260, 7, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('e13d862b-1277-4adc-a7e8-06bf50a3318b', '28793e22-4512-4273-a47a-8faf50b055a2', 'Saffron Kheer', 'saffron-kheer', 'Slow-cooked rice pudding with saffron and almonds.', 329, null, true, true, false, true, false, 300, 5, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('6913ac89-6375-4c07-a36a-c46058580109', '28793e22-4512-4273-a47a-8faf50b055a2', 'Sticky Toffee Pudding', 'sticky-toffee-pudding', 'Date sponge with warm toffee sauce.', 379, null, true, true, false, true, false, 460, 10, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('94e23978-3164-43de-a21e-4f0a4bbca1d1', '4b819291-0a94-43fd-afb3-854065cb6ebd', 'Beef Tenderloin Steak', 'beef-tenderloin-steak', 'Prime tenderloin with peppercorn sauce and roasted vegetables.', 1899, null, true, false, false, true, false, 680, 25, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('48b36bf8-9eac-4cbe-a7b5-bfc15fcd2eed', '4b819291-0a94-43fd-afb3-854065cb6ebd', 'Charcoal Tandoori Chicken', 'charcoal-tandoori-chicken', 'Spiced yoghurt-marinated chicken roasted in a clay tandoor.', 769, null, true, false, true, true, true, 520, 20, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('464a7cd7-0699-4b2b-bcc6-0169e0cd1988', '4b819291-0a94-43fd-afb3-854065cb6ebd', 'Mixed Grill Platter', 'mixed-grill-platter', 'Chicken tikka, kebab, lamb chop and grilled vegetables.', 2199, null, true, false, true, true, true, 950, 30, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('4b4f7058-e44b-4706-90ef-3905054a946f', '4b819291-0a94-43fd-afb3-854065cb6ebd', 'Seekh Kebab Platter', 'seekh-kebab-platter', 'Minced beef kebabs with mint chutney and warm naan.', 899, null, true, false, true, true, false, 580, 20, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('baa02ac8-9517-4460-b4e7-3d6c3b21409d', '58e7eacd-80c2-4b9f-9f40-22db45b17a01', 'Butter Chicken', 'butter-chicken', 'Slow-simmered tomato and butter gravy with tender chicken.', 849, null, true, false, false, true, true, 610, 20, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('b2e96075-d72d-4ea0-a9bf-c22d01c118cb', '58e7eacd-80c2-4b9f-9f40-22db45b17a01', 'Garlic Butter Prawns', 'garlic-butter-prawns', 'Juicy prawns pan-seared in garlic butter and herbs.', 1299, null, true, false, false, true, false, 450, 18, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('fba6c294-91dd-4d23-b8b3-f4a5c18a9715', '58e7eacd-80c2-4b9f-9f40-22db45b17a01', 'Lamb Karahi', 'lamb-karahi', 'Wok-cooked lamb with tomato, ginger and green chilli.', 1499, null, true, false, true, true, true, 720, 30, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('d4d34b59-60d2-4491-824f-b2841c16c723', '58e7eacd-80c2-4b9f-9f40-22db45b17a01', 'Mushroom Risotto', 'mushroom-risotto', 'Creamy arborio rice with wild mushrooms and parmesan.', 799, null, true, true, false, true, false, 540, 22, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('c7546b68-2025-472c-b719-709cb85201ef', '9a08e821-fe61-4870-84d0-2b4c0a991a99', 'Iced Caramel Latte', 'iced-caramel-latte', 'Espresso, milk and salted caramel over ice.', 349, null, true, true, false, true, false, 210, 5, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('46c4befb-66b8-4ee7-b2bc-2ee8679d5569', '9a08e821-fe61-4870-84d0-2b4c0a991a99', 'Mango Lassi', 'mango-lassi', 'Thick chilled yoghurt and ripe mango.', 299, null, true, true, false, true, true, 230, 4, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('e54f5995-85a8-4100-b409-d99e8ac2b5be', '9a08e821-fe61-4870-84d0-2b4c0a991a99', 'Mint Lemonade', 'mint-lemonade', 'Fresh lemon, mint and a touch of sea salt.', 249, null, true, true, false, true, false, 120, 4, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('6a8a7eba-0aa3-4dc4-85bd-cf5b8098f5f9', '9a08e821-fe61-4870-84d0-2b4c0a991a99', 'Rose Falooda', 'rose-falooda', 'Rose milk, vermicelli, basil seeds and ice cream.', 399, null, true, true, false, true, true, 380, 7, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('62e28382-37b9-4203-9583-85757d6f0626', 'a2292729-4b0e-4c77-9a97-f181f27f4ffd', 'Aurelia Signature Burger', 'aurelia-signature-burger', 'Aged cheddar, caramelised onion, smoked aioli on toasted brioche.', 1000, null, true, false, false, true, true, 590, 15, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T09:16:43.478144+00:00'),
  ('12c0b528-6885-4d43-a19a-4691489ff609', 'a2292729-4b0e-4c77-9a97-f181f27f4ffd', 'Crispy Chicken Burger', 'crispy-chicken-burger', 'Buttermilk fried chicken, slaw and spicy mayo.', 749, null, true, false, true, true, false, 690, 14, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('72167e2c-654a-47e8-bcaf-8f128fcc9eb2', 'a2292729-4b0e-4c77-9a97-f181f27f4ffd', 'Garden Veggie Burger', 'garden-veggie-burger', 'Crisp vegetable patty with avocado and tomato relish.', 649, null, true, true, false, true, false, 520, 14, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('8f3ea871-ef1b-499d-b22a-acdc6f14fd92', 'a2292729-4b0e-4c77-9a97-f181f27f4ffd', 'Smoked Cheddar Burger', 'smoked-cheddar-burger', 'Beef patty, smoked cheddar, pickles and house sauce.', 849, null, true, false, false, true, false, 740, 15, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('71023666-1516-46df-b554-4ce591c79f39', 'b6d0ecdc-1c32-4d78-bf81-2b5ace6db3dd', 'Chicken Malai Tikka Bites', 'chicken-malai-tikka-bites', 'Creamy marinated chicken bites grilled over charcoal.', 599, null, true, false, false, true, true, 310, 15, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('bf77f8d2-8e29-4da8-b088-0631e82d7db5', 'b6d0ecdc-1c32-4d78-bf81-2b5ace6db3dd', 'Crispy Calamari', 'crispy-calamari', 'Lightly spiced golden calamari with lemon aioli.', 549, null, true, false, false, true, false, 380, 12, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('aec930cc-1eb4-493c-8ac1-924b9f4ce848', 'b6d0ecdc-1c32-4d78-bf81-2b5ace6db3dd', 'Paneer Tikka Skewers', 'paneer-tikka-skewers', 'Smoky paneer with peppers and mint chutney.', 569, null, true, true, true, true, false, 330, 14, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T08:39:51.065355+00:00'),
  ('8b2f7058-1240-43e5-8f0d-b1b8e38507cd', 'b6d0ecdc-1c32-4d78-bf81-2b5ace6db3dd', 'Truffle Fries', 'truffle-fries', 'Hand-cut fries with truffle oil, parmesan and herbs.', 50, null, true, true, false, true, false, 420, 10, '2026-11-25T08:39:51.065355+00:00', '2026-11-25T10:13:28.90088+00:00')
on conflict (id) do update set
  category_id = excluded.category_id,
  name = excluded.name,
  slug = excluded.slug,
  description = excluded.description,
  price = excluded.price,
  image_url = excluded.image_url,
  is_available = excluded.is_available,
  is_veg = excluded.is_veg,
  is_spicy = excluded.is_spicy,
  is_halal = excluded.is_halal,
  is_featured = excluded.is_featured,
  calories = excluded.calories,
  prep_time_min = excluded.prep_time_min,
  created_at = excluded.created_at,
  updated_at = excluded.updated_at;

insert into public.site_settings (key, value)
values
  ('currency', 'Rs.'),
  ('delivery_fee', 150),
  ('restaurant_name', 'AURELIA'),
  ('whatsapp_number', '923329226843')
on conflict (key) do update set
  value = excluded.value;

