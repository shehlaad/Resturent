/* ==========================================================================
   AURELIA — GALLERY DATA SOURCE
   Single source of truth for gallery cards, filters and the lightbox.
   All photographs are local royalty-free assets; no identifiable faces.
   ========================================================================== */

(function () {
  "use strict";

  var CATEGORIES = [
    { id: "all", label: "All", title: "All photos" },
    { id: "dishes", label: "Dishes", title: "Plated dishes" },
    { id: "ingredients", label: "Ingredients", title: "Fresh ingredients" },
    { id: "kitchen", label: "Kitchen", title: "Kitchen & fire" },
    { id: "desserts", label: "Desserts", title: "Desserts" },
    { id: "drinks", label: "Drinks", title: "Drinks" }
  ];

  var ITEMS = [
    {
      id: "aurelia-signature-closeup",
      title: "The Aurelia Signature",
      category: "dishes",
      image: "assets/images/dish-the-aurelia-signature-detail-2.webp",
      alt: "Close-up of the flame-grilled Aurelia signature burger with melted cheddar",
      ratio: "4 / 3", width: 1200, height: 900, loading: "eager",
      caption: "Our namesake burger, finished at the pass"
    },
    {
      id: "hardwood-charcoal",
      title: "Charcoal at Full Heat",
      category: "kitchen",
      image: "assets/images/hardwood-charcoal.webp",
      alt: "Hardwood charcoal glowing red-hot in the AURELIA grill",
      ratio: "3 / 2", width: 800, height: 532,
      caption: "Clean hardwood fire — the flavour behind the grill"
    },
    {
      id: "heirloom-tomatoes",
      title: "Heirloom Tomatoes",
      category: "ingredients",
      image: "assets/images/photo-1592924357228-91a4daadcfea.webp",
      alt: "Ripe heirloom tomatoes ready for the kitchen",
      ratio: "2 / 3", width: 1200, height: 1726,
      caption: "Picked ripe from Kulkarni Family Farm"
    },
    {
      id: "dark-chocolate-fondant",
      title: "Dark Chocolate Fondant",
      category: "desserts",
      image: "assets/images/gallery-chocolate-fondant.webp",
      alt: "Dark chocolate fondant with a molten centre",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Seventy percent chocolate, molten in the middle"
    },
    {
      id: "berry-basil-fizz",
      title: "Berry Basil Fizz",
      category: "drinks",
      image: "assets/images/gallery-berry-basil-fizz.webp",
      alt: "Tall glass of chilled raspberry lemonade with ice",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Rooftop basil, berries and sparkling water"
    },
    {
      id: "royal-tandoori",
      title: "Royal Tandoori Chicken",
      category: "dishes",
      image: "assets/images/gallery-royal-tandoori.webp",
      alt: "Tandoori chicken platter with chutney and flatbread",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Overnight spiced yoghurt, roasted in the clay tandoor"
    },
    {
      id: "fresh-herbs",
      title: "Fresh Herbs at Dawn",
      category: "ingredients",
      image: "assets/images/fresh-herbs-vegetables.webp",
      alt: "Fresh coriander, basil and vegetables prepared for service",
      ratio: "3 / 2", width: 1200, height: 800,
      caption: "Cut at first light from our rooftop garden"
    },
    {
      id: "sourdough-loaves",
      title: "Stone-Ground Sourdough",
      category: "ingredients",
      image: "assets/images/gallery-sourdough.webp",
      alt: "Rustic sourdough loaf on a board",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Shah Mill flour, baked every morning"
    },
    {
      id: "chicken-tikka",
      title: "Chicken Tikka Skewers",
      category: "dishes",
      image: "assets/images/gallery-chicken-tikka.webp",
      alt: "Charred tandoori chicken pieces on a platter",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Yoghurt-marinated chicken, charred over hardwood"
    },
    {
      id: "saffron-gulab-jamun",
      title: "Saffron Gulab Jamun",
      category: "desserts",
      image: "assets/images/dish-saffron-gulab-jamun-detail-2.webp",
      alt: "Warm gulab jamun in saffron cardamom syrup with pistachio",
      ratio: "2 / 3", width: 1200, height: 1800,
      caption: "Saffron syrup, cardamom and pistachio"
    },
    {
      id: "gold-filter-coffee",
      title: "Gold Filter Coffee",
      category: "drinks",
      image: "assets/images/filter-coffee.webp",
      alt: "Freshly brewed single-origin filter coffee in a glass cup",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Slow-brewed, clean and naturally sweet"
    },
    {
      id: "garden-fresh-salad",
      title: "Garden Fresh Salad",
      category: "dishes",
      image: "assets/images/gallery-garden-salad.webp",
      alt: "Bowl of garden salad with fresh leaves and vegetables",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Heirloom leaves, cucumber and lemon vinaigrette"
    },
    {
      id: "truffle-parmesan-fries",
      title: "Truffle Parmesan Fries",
      category: "dishes",
      image: "assets/images/gallery-truffle-fries.webp",
      alt: "Fries tossed with parmesan and herbs",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Twice-fried potatoes, truffle and shaved parmesan"
    },
    {
      id: "the-pass",
      title: "The Pass Before Service",
      category: "kitchen",
      image: "assets/images/story-kitchen.webp",
      alt: "The open AURELIA kitchen and charcoal grill before service",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Everything in its place before the first ticket"
    },
    {
      id: "masala-cola",
      title: "Spiced Masala Cola",
      category: "drinks",
      image: "assets/images/gallery-masala-cola.webp",
      alt: "Chilled glass of cola with ice",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Cumin, pepper, ginger and lime over ice"
    },
    {
      id: "rose-panna-cotta",
      title: "Rose Panna Cotta",
      category: "desserts",
      image: "assets/images/gallery-rose-panna-cotta.webp",
      alt: "Panna cotta with a blackberry sauce",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Desai Dairy cream, rose water and pistachio"
    },
    {
      id: "whole-milk",
      title: "Whole Milk for Pastry",
      category: "ingredients",
      image: "assets/images/photo-1550583724-b2692b85b150.webp",
      alt: "Fresh whole milk in a glass jug ready for the pastry kitchen",
      ratio: "2 / 3", width: 1200, height: 1800,
      caption: "Non-homogenised milk from Desai Dairy"
    },
    {
      id: "herb-roasted-chicken",
      title: "Herb Roasted Chicken",
      category: "dishes",
      image: "assets/images/gallery-herb-roasted-chicken.webp",
      alt: "Roast chicken with herbs and lemon",
      ratio: "4 / 3", width: 1200, height: 900,
      caption: "Rosemary, thyme, lemon and pan juices"
    },
    {
      id: "vanilla-bean-cheesecake",
      title: "Vanilla Bean Cheesecake",
      category: "desserts",
      image: "assets/images/dish-vanilla-bean-cheesecake-detail-2.webp",
      alt: "Baked vanilla bean cheesecake slice with berry compote",
      ratio: "3 / 2", width: 1200, height: 800,
      caption: "Real vanilla specks and a buttery biscuit base"
    },
    {
      id: "tomato-harvest",
      title: "Tomato Harvest",
      category: "ingredients",
      image: "assets/images/page-sourcing.webp",
      alt: "Fresh tomatoes and cucumbers in a rustic market box",
      ratio: "3 / 4", width: 1800, height: 2352,
      caption: "Seasonal produce delivered the same morning"
    }
  ];

  var CATEGORY_TITLES = {};
  CATEGORIES.forEach(function (category) { CATEGORY_TITLES[category.id] = category.title; });

  /* Every card uses one uniform frame. The card controller also normalises
     Supabase rows to this ratio, so a row with a different stored ratio can
     never stretch a grid cell and leave an empty dark patch under the photo. */
  var CARD_RATIO = "4 / 5";

  /* Known-good local photographs used when a record has a missing, empty or
     broken image URL (both the cached fallback and live Supabase rows). */
  var IMAGE_FALLBACKS = {
    dishes: "assets/images/gallery-garden-salad.webp",
    ingredients: "assets/images/fresh-herbs-vegetables.webp",
    kitchen: "assets/images/story-kitchen.webp",
    desserts: "assets/images/gallery-chocolate-fondant.webp",
    drinks: "assets/images/gallery-berry-basil-fizz.webp",
    default: "assets/images/page-gallery.webp"
  };

  ITEMS.forEach(function (item) {
    item.categoryLabel = CATEGORY_TITLES[item.category] || item.category;
    item.ratio = CARD_RATIO;
    if (!item.image || typeof item.image !== "string") {
      item.image = IMAGE_FALLBACKS[item.category] || IMAGE_FALLBACKS.default;
    }
  });

  window.AURELIA_GALLERY = { categories: CATEGORIES, items: ITEMS, cardRatio: CARD_RATIO };
  window.AURELIA_GALLERY_FALLBACKS = IMAGE_FALLBACKS;
})();
