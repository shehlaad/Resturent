/* ==========================================================================
   AURELIA — SOURCES DATA
   Single source of truth for supplier/source stories used by Our Food,
   Sources, and Menu pages. Keep IDs stable: menu-data.js references them.
   ========================================================================== */

(function () {
  "use strict";

  var SOURCES = [
    {
      id: "heirloom-tomatoes",
      name: "Kulkarni Family Farm",
      category: "Farms",
      location: "Nashik, Maharashtra · 40 km away",
      shortDescription: "Ripe heirloom tomatoes, chillies and seasonal greens grown for flavour, not shelf life.",
      description: "The Kulkarni family has grown tomatoes on the same red soil since 1998, tasting every variety before it earns a place in our kitchen. Fruit is picked by hand at full ripeness and driven to us the same morning, skipping the cold chain entirely. The result is a tomato that needs nothing more than salt, olive oil and a little patience.",
      supply: ["Heirloom tomatoes", "Green chillies", "Seasonal salad leaves"],
      whyChosen: "They harvest to order for flavour and deliver within hours, which gives our salads, chutneys and sauces their bright, clean taste.",
      image: "assets/images/farm-harvest.webp",
      imageAlt: "Golden farmland at sunrise where AURELIA's tomatoes and greens are grown",
      imageWidth: 1200,
      imageHeight: 675,
      dishes: ["garden-fresh-salad","tomato-coriander-chaat","garden-salad-side","tomato-chutney"]
    },
    {
      id: "stone-ground-wheat",
      name: "Shah Stone Mill",
      category: "Bakery",
      location: "Pune, Maharashtra · 95 km away",
      shortDescription: "Slow stone-ground flour that gives our breads a nutty flavour and soft, honest crumb.",
      description: "Shah Mill is a century-old stone mill run by three brothers who still check the flour by feel between their fingers. Grinding slowly keeps the germ and its natural oils in the flour, which is why our bread tastes faintly sweet and nutty. We collect it weekly, and our bakers turn it into dough the same evening.",
      supply: ["Stone-ground whole wheat flour", "Semolina", "Bakery grain blends"],
      whyChosen: "Their slow milling preserves flavour and nutrition, giving our sourdough, buns and breads the texture you can taste.",
      image: "assets/images/source-shah-stone-mill.webp",
      imageAlt: "Traditional stone grinding mill used for whole wheat flour",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["garlic-butter-sourdough","garlic-butter-bread"]
    },
    {
      id: "free-range-chicken",
      name: "Mehta Poultry",
      category: "Meat & Fish",
      location: "Satara, Maharashtra · 30 km away",
      shortDescription: "Certified halal, free-range chicken air-chilled and delivered within 24 hours of processing.",
      description: "Mehta Poultry is a family-run farm where birds have open sheds, clean straw and room to roam in natural daylight. Every bird is processed to certified halal standards, air-chilled rather than water-chilled, and on the road to us within hours. Our chefs receive it the following morning and marinate it by hand before service.",
      supply: ["Free-range whole chicken", "Chicken breast", "Chicken wings"],
      whyChosen: "Their halal certification, humane handling and same-day freshness give our grill and tandoor dishes clean flavour and tenderness.",
      image: "assets/images/free-range-hen.webp",
      imageAlt: "Free-range hen on a clean halal-certified farm",
      imageWidth: 800,
      imageHeight: 533,
      dishes: ["tandoori-wings","peri-peri-chicken-bites","herb-roasted","peri-peri-chicken","golden-fried"]
    },
    {
      id: "green-herbs",
      name: "Aurelia Rooftop Garden",
      category: "Farms",
      location: "Old Haji Camp rooftop · 2 km away",
      shortDescription: "Coriander, basil, mint and parsley cut at dawn, with surplus dried for house blends.",
      description: "Our herbs grow in raised beds on a rooftop two kilometres from the restaurant, cut at first light while the leaves are still cool. The team picks only what the day's service needs, so the bunch in your dish was often in the soil a few hours earlier. Anything left over is dried slowly and folded into our house spice blends.",
      supply: ["Coriander", "Mint", "Basil", "Parsley"],
      whyChosen: "Growing herbs nearby means unmatched freshness, zero unnecessary transport, and flavours that lift every plate and drink.",
      image: "assets/images/green-herbs.webp",
      imageAlt: "Fresh green herbs ready for the kitchen",
      imageWidth: 1024,
      imageHeight: 680,
      dishes: ["crispy-herb-veg-cakes","charred-garden-burger","truffle-fries","herb-slaw","mint-lime-fizz","berry-basil-spritz"]
    },
    {
      id: "whole-milk",
      name: "Desai Dairy",
      category: "Dairy",
      location: "Kolhapur, Maharashtra · 18 km away",
      shortDescription: "Full-fat, non-homogenised milk for desserts, coffee and the butter we churn in-house.",
      description: "Desai Dairy is a third-generation family herd just outside the city, milked before sunrise and bottled without homogenisation. We take delivery every morning, which gives the pastry kitchen a rich, clean cream that sets into silky panna cotta. Twice a week, the same milk is churned in-house into the butter served with our bread.",
      supply: ["Whole milk", "Cream", "Cultured butter"],
      whyChosen: "Their rich, minimally processed dairy gives our desserts their silky texture and our coffee its natural sweetness.",
      image: "assets/images/source-desai-dairy.webp",
      imageAlt: "Dairy cows being milked at a family farm",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["loaded-cheese-fries","dark-choco","vanilla-bean","rose-panna","gold-gulab","cardamom-panna","chocolate-salt-fondant"]
    },
    {
      id: "hardwood-charcoal",
      name: "Konkan Forest Cooperative",
      category: "Wood & Fire",
      location: "Konkan, Maharashtra · 120 km away",
      shortDescription: "Clean-burning charcoal made from offcuts, never whole trees, for our grill and tandoor.",
      description: "The cooperative makes our charcoal from the offcuts left behind by local furniture makers, so no tree is felled for fuel. It is carbonised slowly in kilns and arrives in large, even pieces that light reliably and burn with a steady, clean heat. That deep, even glow is what gives our grilled chicken its smoky edge without any acrid bite.",
      supply: ["Hardwood charcoal", "Smoking wood chips"],
      whyChosen: "It burns clean and hot with a steady glow, giving our grill its signature smoke without bitterness or wasteful sourcing.",
      image: "assets/images/source-konkan-forest.webp",
      imageAlt: "Traditional charcoal kilns used to make clean-burning charcoal",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["aurelia-signature","tikka-skewers","charcoal-signature-burger","grilled-peri-burger","charred-herb-chicken","charred-potatoes"]
    },
    {
      id: "coastal-catch",
      name: "Arabian Coast Collective",
      category: "Meat & Fish",
      location: "Karachi Harbour, Sindh · daily catch",
      shortDescription: "Responsibly sourced seafood selected at dawn auctions for freshness and traceability.",
      description: "Our seafood comes through a small collective of harbour buyers who work directly with day-boat crews. Fish is selected at dawn auctions, iced immediately, and transported in temperature-controlled crates. We only buy what is in season and abundant, which keeps the menu honest and the ocean respected.",
      supply: ["Seasonal white fish", "Prawns", "Harbour catch of the day"],
      whyChosen: "Day-boat sourcing gives us traceable, fresh seafood and lets us adapt the menu to what the sea responsibly offers.",
      image: "assets/images/source-coastal-catch.webp",
      imageAlt: "Fresh fish on ice at a coastal market",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: []
    },
    {
      id: "spice-merchants",
      name: "Rahim Spice Merchants",
      category: "Spices",
      location: "Saddar Spice Market, Karachi · 6 km away",
      shortDescription: "Whole spices roasted and ground in small batches for our marinades, masalas and chai.",
      description: "Rahim Spice Merchants has supplied Old City kitchens for over forty years. We buy whole spices — cumin, cardamom, black pepper, Kashmiri chilli — and roast them in-house before grinding. Buying whole and fresh means our marinades smell alive, our masala cola has real warmth, and our desserts carry true cardamom rather than dust.",
      supply: ["Whole cumin", "Green cardamom", "Black pepper", "Kashmiri chilli", "Garam masala blends"],
      whyChosen: "Fresh whole spices give our food depth and aroma that pre-ground blends simply cannot match.",
      image: "assets/images/source-spice-merchants.webp",
      imageAlt: "Bowls of colourful whole spices at a market",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["smoky-chicken-tikka","royal-tandoori","charcoal-tandoori-chicken","masala-cola","ginger-masala-cola"]
    },
    {
      id: "orchard-produce",
      name: "Sangli Orchard Collective",
      category: "Farms",
      location: "Sangli, Maharashtra · 210 km away",
      shortDescription: "Seasonal berries, citrus and stone fruit picked ripe for drinks, desserts and compotes.",
      description: "The Sangli collective brings together small family orchards that focus on seasonal fruit rather than year-round uniformity. We receive weekly crates of berries, citrus and stone fruit at peak ripeness. The pastry team turns them into compotes and syrups, while the bar muddles them fresh into coolers and spritzes.",
      supply: ["Seasonal berries", "Citrus", "Stone fruit", "Fruit compotes base"],
      whyChosen: "Peak-season fruit means natural sweetness and colour in our desserts and drinks, with less need for added sugar.",
      image: "assets/images/source-orchard-produce.webp",
      imageAlt: "Fresh berries and seasonal fruit at an orchard market",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["berry-fizz"]
    },
    {
      id: "artisan-bakery",
      name: "Nawab Bakers",
      category: "Bakery",
      location: "Burns Road, Karachi · 4 km away",
      shortDescription: "A neighbourhood bakery supplying fresh buns, brioche and dessert bases every morning.",
      description: "Nawab Bakers is a family bakery we have worked with since our first pop-up. They proof slowly, bake early, and deliver before lunch service. Their brioche buns hold up to a juicy patty without losing softness, and their biscuit bases give our cheesecakes the buttery crunch we want under every slice.",
      supply: ["Brioche buns", "Potato buns", "Biscuit crumb bases", "Morning rolls"],
      whyChosen: "Their consistent morning bake gives us reliable texture for burgers and desserts, while keeping another local craft alive.",
      image: "assets/images/source-nawab-bakers.webp",
      imageAlt: "Fresh bread rolls cooling at a neighbourhood bakery",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["truffle-mushroom","berry-cheesecake"]
    },
    {
      id: "smoked-meats",
      name: "Qureshi Halal Butchers",
      category: "Meat & Fish",
      location: "Mumbai, Maharashtra · 12 km away",
      shortDescription: "Certified halal beef, smoked low and slow for our brisket and bacon stacks.",
      description: "Qureshi Halal Butchers supplies whole briskets and cured turkey bacon from a single, audited halal chain. We receive vacuum-sealed cuts with full traceability, trim them in-house, and smoke them overnight over clean hardwood. That gives our stacked burgers deep smoke without compromising certification or freshness.",
      supply: ["Halal beef brisket", "Turkey bacon", "Beef trimmings for burgers"],
      whyChosen: "Their certified halal supply and consistent brisket grading make our smoked stacks both traceable and reliably tender.",
      image: "assets/images/source-smoked-meats.webp",
      imageAlt: "Certified halal beef cuts at a butcher's market stall",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["smoked-bbq","smoked-brisket-stack"]
    },
    {
      id: "coffee-roasters",
      name: "Nilgiri Coffee Roasters",
      category: "Drinks",
      location: "Coimbatore, Tamil Nadu · weekly delivery",
      shortDescription: "Small-batch single-origin beans roasted weekly for our gold filter and iced coffee.",
      description: "Nilgiri Coffee Roasters buys from high-altitude smallholdings and roasts in small batches so the beans arrive aromatic rather than oily. We grind coarsely in-house and brew slowly through gold-toned filters for a clean, naturally sweet cup that works just as well over ice.",
      supply: ["Single-origin filter coffee", "Weekly roasted beans", "Coarse grind for filter brewing"],
      whyChosen: "Weekly roasting and careful grinding give our filter coffee clarity and sweetness without bitterness.",
      image: "assets/images/source-coffee-roasters.webp",
      imageAlt: "Freshly roasted coffee beans ready for filter coffee",
      imageWidth: 1200,
      imageHeight: 900,
      dishes: ["gold-filter-coffee","iced-filter-coffee"]
    },
  ];

  var CATEGORIES = ["All", "Farms", "Meat & Fish", "Bakery", "Spices", "Dairy", "Wood & Fire", "Drinks"];

  function findSource(id) {
    for (var i = 0; i < SOURCES.length; i += 1) {
      if (SOURCES[i].id === id) return SOURCES[i];
    }
    return null;
  }

  function byCategory(category) {
    if (!category || category === "All") return SOURCES.slice();
    return SOURCES.filter(function (s) { return s.category === category; });
  }

  function dishesForSource(sourceId) {
    var source = findSource(sourceId);
    if (!source) return [];
    var menu = (window.AureliaMenu && window.AureliaMenu.items) || window.AURELIA_MENU || [];
    return menu.filter(function (item) {
      return source.dishes.indexOf(item.id) !== -1;
    });
  }

  window.AURELIA_SOURCES = SOURCES;
  window.AURELIA_SOURCE_CATEGORIES = CATEGORIES;
  window.AureliaSources = {
    items: SOURCES,
    categories: CATEGORIES,
    find: findSource,
    byCategory: byCategory,
    dishesForSource: dishesForSource
  };

  /* Backward compatibility for existing menu/ingredient code. */
  window.AURELIA_INGREDIENTS = SOURCES.map(function (s) {
    return {
      id: s.id,
      name: s.name,
      image: s.image,
      heroImage: s.image,
      alt: s.imageAlt,
      heroAlt: s.imageAlt,
      supplier: s.name,
      distance: s.location,
      summary: s.shortDescription,
      story: s.description,
      season: "Seasonal / year-round",
      method: s.supply.join(", "),
      certification: "Verified supplier",
      dishes: s.dishes,
      menuLink: "menu.html#menu",
      category: s.category,
      location: s.location,
      supply: s.supply,
      whyChosen: s.whyChosen
    };
  });
})();