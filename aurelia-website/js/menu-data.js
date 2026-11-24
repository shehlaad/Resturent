/* ==========================================================================
   AURELIA — MENU DATA SOURCE
   One array of every dish. This is the only place menu content lives.
   Row shape:
   [id, name, category, description, price, imageId, alt, tags, sourceId,
    rating, reviews, calories, prep, ingredients, nutrition, galleryIds]
   Tags are human-readable; badges, dietary flags and the legacy gallery are
   derived below so cart.js, item-details.html and the menu controller agree.
   sourceId points at the supplier story in js/ingredients.js.
   ========================================================================== */

(function () {
  "use strict";

  var LOCAL_IMAGES = {
    "photo-1414235077428-338989a2e8c0": "assets/images/table-setting.webp",
    "photo-1438761681033-6461ffad8d80": "assets/images/guest-nisha.webp",
    "photo-1442512595331-e89e73853f31": "assets/images/dish-gold-filter-coffee-detail-3.webp",
    "photo-1488477181946-6428a0291777": "assets/images/dish-rose-panna-cotta-detail-3.webp",
    "photo-1490645935967-10de6ba17061": "assets/images/dish-garden-fresh-salad-detail-3.webp",
    "photo-1494790108377-be9c29b29330": "assets/images/guest-ananya.webp",
    "photo-1495474472287-4d71bcdd2085": "assets/images/filter-coffee.webp",
    "photo-1497534446932-c925b458314e": "assets/images/dish-berry-basil-fizz.webp",
    "photo-1498837167922-ddd27525d352": "assets/images/fresh-herbs-vegetables.webp",
    "photo-1499750310107-5fef28a66643": "assets/images/photo-1499750310107-5fef28a66643.webp",
    "photo-1500382017468-9049fed747ef": "assets/images/farm-harvest.webp",
    "photo-1500648767791-00dcc994a43e": "assets/images/guest-vikram.webp",
    "photo-1500937386664-56d1dfef3854": "assets/images/farmer-field.webp",
    "photo-1507003211169-0a1dd7228f2d": "assets/images/rider-kabir.webp",
    "photo-1509042239860-f550ce710b93": "assets/images/dish-gold-filter-coffee.webp",
    "photo-1509440159596-0249088772ff": "assets/images/sourdough-bread.webp",
    "photo-1512621776951-a57141f2eefd": "assets/images/garden-salad.webp",
    "photo-1517248135467-4c7edcad34c4": "assets/images/restaurant-interior.webp",
    "photo-1520072959219-c595dc870360": "assets/images/dish-garden-crispy-veg-burger.webp",
    "photo-1533134242443-d4fd215305ad": "assets/images/dish-vanilla-bean-cheesecake-detail-2.webp",
    "photo-1540420773420-3366772f4999": "assets/images/dish-garden-fresh-salad-detail-2.webp",
    "photo-1541123437800-1bb1317badc2": "assets/images/community-long-table.webp",
    "photo-1541592106381-b31e9677c0e5": "assets/images/dish-truffle-parmesan-fries-detail-2.webp",
    "photo-1546069901-ba9599a7e63c": "assets/images/photo-1546069901-ba9599a7e63c.webp",
    "photo-1550547660-d9450f859349": "assets/images/dish-the-aurelia-signature-detail-2.webp",
    "photo-1550583724-b2692b85b150": "assets/images/photo-1550583724-b2692b85b150.webp",
    "photo-1551024709-8f23befc6f87": "assets/images/dish-berry-basil-fizz-detail-2.webp",
    "photo-1552566626-52f8b828add9": "assets/images/photo-1552566626-52f8b828add9.webp",
    "photo-1554866585-cd94860890b7": "assets/images/dish-spiced-masala-cola.webp",
    "photo-1555396273-367ea4eb4db5": "assets/images/story-kitchen.webp",
    "photo-1556679343-c7306c1976bc": "assets/images/dish-berry-basil-fizz-detail-3.webp",
    "photo-1559027615-cd4628902d4a": "assets/images/community-volunteers.webp",
    "photo-1562967914-608f82629710": "assets/images/dish-peri-peri-chicken-burger.webp",
    "photo-1563805042-7684c019e1cb": "assets/images/dish-rose-panna-cotta-detail-3.webp",
    "photo-1568901346375-23c9450c58cd": "assets/images/hero-home.webp",
    "photo-1571091718767-18b5b1457add": "assets/images/dish-the-aurelia-signature-detail-3.webp",
    "photo-1573080496219-bb080dd4f877": "assets/images/dish-truffle-parmesan-fries.webp",
    "photo-1577219491135-ce391730fb2c": "assets/images/kitchen-team.webp",
    "photo-1578985545062-69928b1d9587": "assets/images/dish-dark-chocolate-fondant-detail-2.webp",
    "photo-1581006852262-e4307cf6283a": "assets/images/dish-spiced-masala-cola-detail-3.webp",
    "photo-1585937421612-70a008356fbe": "assets/images/dish-royal-tandoori-chicken-detail-3.webp",
    "photo-1589302168068-964664d93dc0": "assets/images/dish-saffron-gulab-jamun-detail-2.webp",
    "photo-1592924357228-91a4daadcfea": "assets/images/photo-1592924357228-91a4daadcfea.webp",
    "photo-1598103442097-8b74394b95c6": "assets/images/dish-herb-roasted-chicken.webp",
    "photo-1601050690597-df0568f70950": "assets/images/dish-saffron-gulab-jamun.webp",
    "photo-1603894584373-5ac82b2ae398": "assets/images/dish-chicken-tikka-skewers-detail-3.webp",
    "photo-1606313564200-e75d5e30476c": "assets/images/dish-dark-chocolate-fondant.webp",
    "photo-1606491956689-2ea866880c84": "assets/images/dish-royal-tandoori-chicken.webp",
    "photo-1606755962773-d324e0a13086": "assets/images/dish-peri-peri-chicken-burger-detail-2.webp",
    "photo-1626645738196-c2a7c87a8f58": "assets/images/dish-golden-fried-platter.webp",
    "photo-1633945274405-b6c8069047b0": "assets/images/dish-chicken-tikka-skewers.webp",
    "tomato-chilli-chutney": "assets/images/tomato-chilli-chutney.webp",
    "tomato-coriander-chaat": "assets/images/tomato-coriander-chaat.webp",
    "salted-chocolate-fondant": "assets/images/salted-chocolate-fondant.webp",
    "smoked-bbq-bacon-stack": "assets/images/smoked-bbq-bacon-stack.webp",
    "smoked-brisket-stack": "assets/images/smoked-brisket-stack.webp",
    "dish-charcoal-chicken-tikka": "assets/images/dish-charcoal-chicken-tikka.webp",
    "dish-tandoori-chicken-wings": "assets/images/dish-tandoori-chicken-wings.webp",
    "dish-grilled-peri-peri-burger": "assets/images/dish-grilled-peri-peri-burger.webp",
    "dish-charred-garden-veg-burger": "assets/images/dish-charred-garden-veg-burger.webp",
    "dish-garlic-butter-bread": "assets/images/dish-garlic-butter-bread.webp",
    "dish-wild-mushroom-melt": "assets/images/dish-wild-mushroom-melt.webp",
    "dish-charcoal-signature-burger": "assets/images/dish-charcoal-signature-burger.webp",
    "dish-loaded-cheese-fries": "assets/images/dish-loaded-cheese-fries.webp",
    "dish-charred-herb-potatoes": "assets/images/dish-charred-herb-potatoes.webp",
    "dish-vanilla-bean-cheesecake": "assets/images/dish-vanilla-bean-cheesecake.webp",
    "dish-berry-vanilla-cheesecake": "assets/images/dish-berry-vanilla-cheesecake.webp",
    "dish-cardamom-panna-cotta": "assets/images/dish-cardamom-panna-cotta.webp",
    "dish-iced-filter-coffee": "assets/images/dish-iced-filter-coffee.webp",
    "dish-charred-herb-chicken": "assets/images/dish-charred-herb-chicken.webp"

  };

  function photo(id) {
    return LOCAL_IMAGES[id] || ("assets/images/" + id + ".webp");
  }

  var ROWS = [
    /* ------------------------------------------------------------- STARTERS */
    ["smoky-chicken-tikka", "Smoky Chicken Tikka", "Starters",
      "Boneless chicken marinated overnight in spiced yoghurt, then charred until the edges catch. Served with mint chutney and a wedge of lime.",
      549, "photo-1633945274405-b6c8069047b0",
      "Charred chicken tikka skewers with peppers, onion and lime",
      "Spicy|Chef's Pick|Halal", "spice-merchants", 4.9, 246, 420, "22 min",
      "Boneless chicken|Spiced yoghurt|Mint chutney|Lime|Red onion",
      { protein: "45g", carbs: "14g", fat: "20g", sodium: "760mg" },
      ["photo-1633945274405-b6c8069047b0"]],

    ["tandoori-wings", "Tandoori Chicken Wings", "Starters",
      "Sticky clay-oven wings lacquered with ginger, garlic and smoked paprika. A cool yoghurt dip keeps the spice in check.",
      479, "dish-tandoori-chicken-wings",
      "Sticky spiced chicken wings with a cooling yoghurt dip",
      "Spicy|Halal", "free-range-chicken", 4.6, 132, 380, "20 min",
      "Chicken wings|Ginger-garlic paste|Smoked paprika|Yoghurt dip",
      { protein: "38g", carbs: "12g", fat: "22g", sodium: "810mg" }],

    ["peri-peri-chicken-bites", "Peri-Peri Chicken Bites", "Starters",
      "Bite-size chicken tossed in African bird's eye chilli and finished with lemon butter. Served with pickled red onion.",
      459, "photo-1606755962773-d324e0a13086",
      "Peri-peri chicken bites with pickled onion and herbs",
      "Spicy|Halal", "free-range-chicken", 4.5, 118, 350, "18 min",
      "Chicken breast|Peri-peri paste|Lemon butter|Pickled onion",
      { protein: "40g", carbs: "10g", fat: "18g", sodium: "720mg" }],

    ["garden-fresh-salad", "Garden Fresh Salad", "Starters",
      "Heirloom leaves, cucumber and cherry tomato with toasted pumpkin seeds. Dressed with a bright lemon-herb vinaigrette.",
      329, "photo-1512621776951-a57141f2eefd",
      "Garden fresh salad with heirloom leaves and cherry tomatoes",
      "Vegetarian|Gluten-free", "heirloom-tomatoes", 4.5, 176, 210, "9 min",
      "Heirloom leaves|Cucumber|Cherry tomato|Pumpkin seeds|Lemon vinaigrette",
      { protein: "6g", carbs: "18g", fat: "13g", sodium: "240mg" },
      ["photo-1512621776951-a57141f2eefd"]],

    ["tomato-coriander-chaat", "Tomato & Coriander Chaat", "Starters",
      "Ripe Kulkarni tomatoes with crisp chickpeas, coriander chutney and a squeeze of lime. Sweet, sharp and wonderfully messy.",
      349, "tomato-coriander-chaat",
      "Plated tomato chaat with chickpeas, coriander and lime",
      "Vegetarian|Chef's Pick", "heirloom-tomatoes", 4.7, 94, 240, "10 min",
      "Heirloom tomatoes|Chickpeas|Coriander chutney|Lime|Chaat masala",
      { protein: "8g", carbs: "32g", fat: "8g", sodium: "520mg" }],

    ["crispy-herb-veg-cakes", "Crispy Herb Veg Cakes", "Starters",
      "Chickpea and rooftop-herb patties fried until crisp, served with lemon tahini. Entirely plant-based and full of texture.",
      379, "photo-1520072959219-c595dc870360",
      "Crisp herb and chickpea patties with fresh vegetables",
      "Vegan", "green-herbs", 4.4, 87, 390, "15 min",
      "Chickpeas|Coriander|Mint|Lemon tahini|Baby spinach",
      { protein: "14g", carbs: "44g", fat: "16g", sodium: "540mg" }],

    ["garlic-butter-sourdough", "Garlic Butter Sourdough", "Starters",
      "Thick slices of stone-ground sourdough brushed with garlic butter, mozzarella and oregano. Served warm from the oven.",
      279, "photo-1509440159596-0249088772ff",
      "Sourdough loaves cooling on a rack before baking with garlic butter",
      "Vegetarian", "stone-ground-wheat", 4.6, 143, 340, "11 min",
      "Sourdough|Garlic butter|Mozzarella|Oregano|Parsley",
      { protein: "11g", carbs: "38g", fat: "16g", sodium: "520mg" }],

    /* ---------------------------------------------------------------- MAINS */
    ["aurelia-signature", "The Aurelia Signature", "Mains",
      "Our namesake burger: a flame-grilled beef patty, aged cheddar, caramelised onion, smoked aioli and butter lettuce on toasted brioche.",
      649, "photo-1568901346375-23c9450c58cd",
      "The Aurelia Signature flame-grilled burger on a dark plate",
      "Most loved|Chef's Pick|Halal", "hardwood-charcoal", 4.9, 318, 780, "20 min",
      "Flame-grilled beef patty|Aged cheddar|Caramelised onion|Smoked aioli|Brioche bun",
      { protein: "42g", carbs: "54g", fat: "38g", sodium: "980mg" },
      ["photo-1568901346375-23c9450c58cd", "photo-1571091718767-18b5b1457add"]],

    ["truffle-mushroom", "Wild Mushroom Melt", "Mains",
      "Wild mushrooms sautéed in garlic butter under truffle Swiss cheese, with a rich porter sauce on a soft potato bun.",
      699, "dish-wild-mushroom-melt",
      "Mushroom and Swiss cheese melt on a soft potato bun",
      "Vegetarian|New", "artisan-bakery", 4.8, 142, 620, "22 min",
      "Wild mushrooms|Truffle Swiss cheese|Porter sauce|Potato bun|Garlic butter",
      { protein: "24g", carbs: "51g", fat: "32g", sodium: "890mg" }],

    ["royal-tandoori", "Royal Tandoori Chicken", "Mains",
      "Bone-in chicken marinated overnight in spiced yoghurt and roasted in a clay tandoor. Served with mint chutney and warm naan.",
      729, "photo-1606491956689-2ea866880c84",
      "Royal tandoori chicken platter with mint chutney and naan",
      "Most loved|Chef's Pick|Halal", "spice-merchants", 4.9, 264, 560, "28 min",
      "Bone-in chicken|Spiced yoghurt|Mint chutney|Garlic naan|Pickled onion",
      { protein: "48g", carbs: "32g", fat: "26g", sodium: "940mg" },
      ["photo-1606491956689-2ea866880c84", "photo-1585937421612-70a008356fbe"]],

    ["herb-roasted", "Herb Roasted Chicken", "Mains",
      "Free-range chicken slow-roasted with rosemary, thyme and lemon, resting on buttered roots and its own pan juices.",
      749, "photo-1598103442097-8b74394b95c6",
      "Herb roasted chicken on buttered root vegetables",
      "Chef's Pick|Halal", "free-range-chicken", 4.8, 187, 640, "35 min",
      "Free-range chicken|Rosemary|Thyme|Lemon|Buttered roots|Pan jus",
      { protein: "50g", carbs: "22g", fat: "34g", sodium: "820mg" }],

    ["smoked-bbq", "Smoked BBQ Bacon Stack", "Mains",
      "Slow-smoked beef brisket, crisp turkey bacon, house bourbon BBQ glaze and pickled red onion for a sweet-and-smoky finish.",
      679, "smoked-bbq-bacon-stack",
      "Bacon cheeseburger with melted cheese and a toasted bun",
      "Spicy|Halal", "smoked-meats", 4.7, 176, 840, "24 min",
      "Turkey bacon|Slow-smoked brisket|Bourbon BBQ glaze|Pickled onion|Brioche bun",
      { protein: "46g", carbs: "58g", fat: "44g", sodium: "1120mg" }],

    ["peri-peri-chicken", "Peri-Peri Chicken Burger", "Mains",
      "Grilled chicken marinated in African bird's eye chilli, cooling yoghurt raita and fresh coriander on a toasted sesame bun.",
      599, "photo-1562967914-608f82629710",
      "Peri-peri grilled chicken burger with raita and slaw",
      "Spicy|Most loved|Halal", "free-range-chicken", 4.7, 233, 610, "18 min",
      "Grilled chicken|Peri-peri marinade|Yoghurt raita|Coriander|Sesame bun",
      { protein: "44g", carbs: "49g", fat: "24g", sodium: "890mg" }],

    ["golden-fried", "Golden Fried Platter", "Mains",
      "Buttermilk-brined chicken fried to a deep golden crust with paprika, served with honey butter and cabbage slaw.",
      799, "photo-1626645738196-c2a7c87a8f58",
      "Golden fried chicken platter with slaw and honey butter",
      "Spicy|Most loved|Halal", "free-range-chicken", 4.7, 189, 890, "25 min",
      "Buttermilk chicken|Paprika crust|Honey butter|Cabbage slaw|Pickle chips",
      { protein: "52g", carbs: "46g", fat: "48g", sodium: "1210mg" }],

    /* ---------------------------------------------------------- GRILL / BBQ */
    ["charcoal-tandoori-chicken", "Charcoal Tandoori Chicken", "Grill / BBQ",
      "Half a chicken marinated in yoghurt, ginger and garam masala, then finished over hardwood for a smoky edge. Mint chutney on the side.",
      769, "photo-1603894584373-5ac82b2ae398",
      "Charcoal-finished tandoori chicken with charred spices",
      "Chef's Pick|Halal", "spice-merchants", 4.8, 158, 590, "30 min",
      "Free-range chicken|Yoghurt marinade|Garam masala|Hardwood charcoal|Mint chutney",
      { protein: "49g", carbs: "18g", fat: "30g", sodium: "910mg" }],

    ["tikka-skewers", "Charcoal Chicken Tikka", "Grill / BBQ",
      "Yoghurt-marinated chicken skewers charred over the grill with peppers and onion. Finished with lime and smoked chaat masala.",
      629, "dish-charcoal-chicken-tikka",
      "Charred tandoori chicken pieces with charred spices",
      "Most loved|Halal", "hardwood-charcoal", 4.8, 276, 420, "22 min",
      "Chicken|Yoghurt marinade|Peppers|Red onion|Chaat masala|Lime",
      { protein: "45g", carbs: "14g", fat: "20g", sodium: "760mg" }],

    ["smoked-brisket-stack", "Smoked Brisket Stack", "Grill / BBQ",
      "Brisket smoked low and slow until it slices like butter, stacked with smoked gouda and bourbon glaze on a toasted bun.",
      749, "smoked-brisket-stack",
      "Smoked brisket burger with melted cheese and bourbon glaze",
      "Chef's Pick|Spicy|Halal", "smoked-meats", 4.8, 141, 860, "26 min",
      "Beef brisket|Smoked gouda|Bourbon glaze|Brioche bun|Pickled onion",
      { protein: "48g", carbs: "56g", fat: "46g", sodium: "1080mg" }],

    ["charcoal-signature-burger", "Charcoal Signature Burger", "Grill / BBQ",
      "The signature patty cooked directly over hardwood with aged cheddar, caramelised onion and house smoked aioli.",
      669, "dish-charcoal-signature-burger",
      "Charcoal-grilled signature burger with melted cheddar",
      "Most loved|Halal", "hardwood-charcoal", 4.8, 204, 760, "21 min",
      "Beef patty|Aged cheddar|Caramelised onion|Smoked aioli|Brioche bun",
      { protein: "42g", carbs: "54g", fat: "36g", sodium: "960mg" }],

    ["grilled-peri-burger", "Grilled Peri-Peri Burger", "Grill / BBQ",
      "Chicken charred over hardwood with peri-peri glaze, yoghurt raita and crisp red cabbage. Bright, smoky and unapologetically messy.",
      619, "dish-grilled-peri-peri-burger",
      "Grilled peri-peri chicken burger with cabbage slaw",
      "Spicy|Halal", "hardwood-charcoal", 4.6, 129, 600, "19 min",
      "Chicken breast|Peri-peri glaze|Yoghurt raita|Red cabbage|Sesame bun",
      { protein: "44g", carbs: "48g", fat: "23g", sodium: "880mg" }],

    ["charred-herb-chicken", "Charred Herb Chicken", "Grill / BBQ",
      "Free-range chicken half roasted with rosemary and lemon, then given a final blast over the coals for crisp, smoky skin.",
      779, "dish-charred-herb-chicken",
      "Charred herb chicken with crisp, smoky skin",
      "Chef's Pick|Halal", "hardwood-charcoal", 4.9, 112, 620, "32 min",
      "Free-range chicken|Rosemary|Lemon|Hardwood charcoal|Pan jus",
      { protein: "50g", carbs: "12g", fat: "34g", sodium: "800mg" }],

    ["charred-garden-burger", "Charred Garden Veg Burger", "Grill / BBQ",
      "A chickpea and herb patty charred on the grill with avocado, heirloom tomato and lemon tahini. Plant-based, smoke-kissed.",
      569, "dish-charred-garden-veg-burger",
      "Charred plant-based burger with avocado and tomato",
      "Vegan", "green-herbs", 4.5, 96, 480, "18 min",
      "Chickpea patty|Avocado|Heirloom tomato|Lemon tahini|Vegan bun",
      { protein: "18g", carbs: "56g", fat: "21g", sodium: "620mg" }],

    /* ---------------------------------------------------------------- SIDES */
    ["truffle-fries", "Truffle Parmesan Fries", "Sides",
      "Hand-cut potatoes fried twice, tossed in truffle oil and shaved parmesan with a side of garlic aioli.",
      299, "photo-1573080496219-bb080dd4f877",
      "Hand-cut fries with truffle oil, parmesan and parsley",
      "Most loved|Vegetarian", "green-herbs", 4.8, 312, 430, "12 min",
      "Hand-cut potatoes|Truffle oil|Parmesan|Parsley|Garlic aioli",
      { protein: "8g", carbs: "52g", fat: "20g", sodium: "680mg" },
      ["photo-1573080496219-bb080dd4f877", "photo-1541592106381-b31e9677c0e5"]],

    ["loaded-cheese-fries", "Loaded Cheese Fries", "Sides",
      "Golden fries under three-cheese sauce, crisp onions, jalapeños and a drizzle of house ranch. Made for sharing, or not.",
      349, "dish-loaded-cheese-fries",
      "Loaded fries with cheese sauce, onions and jalapeños",
      "Spicy|Vegetarian", "whole-milk", 4.5, 185, 620, "14 min",
      "Golden fries|Three-cheese sauce|Crispy onions|Jalapeños|House ranch",
      { protein: "12g", carbs: "58g", fat: "34g", sodium: "940mg" }],

    ["garden-salad-side", "Garden Salad", "Sides",
      "A smaller bowl of heirloom leaves, cucumber and cherry tomato with lemon-herb vinaigrette. The bright counterpoint to a smoky plate.",
      229, "photo-1540420773420-3366772f4999",
      "Bowl of garden salad with heirloom leaves and tomato",
      "Vegetarian|Gluten-free", "heirloom-tomatoes", 4.4, 131, 180, "8 min",
      "Heirloom leaves|Cucumber|Cherry tomato|Lemon vinaigrette",
      { protein: "5g", carbs: "14g", fat: "11g", sodium: "190mg" }],

    ["garlic-butter-bread", "Garlic Butter Bread", "Sides",
      "Sourdough slabs brushed with garlic butter, finished with mozzarella and oregano and served warm.",
      249, "dish-garlic-butter-bread",
      "Warm garlic bread topped with melted cheese",
      "Vegetarian", "stone-ground-wheat", 4.6, 164, 340, "11 min",
      "Sourdough|Garlic butter|Mozzarella|Oregano",
      { protein: "11g", carbs: "38g", fat: "16g", sodium: "520mg" }],

    ["herb-slaw", "Coriander & Herb Slaw", "Sides",
      "Crunchy cabbage and carrot tossed with coriander, mint and a light lime dressing. Fresh enough to reset the palate.",
      219, "photo-1490645935967-10de6ba17061",
      "Fresh herb slaw with cabbage, carrot and coriander",
      "Vegetarian|Vegan", "green-herbs", 4.3, 78, 160, "8 min",
      "Cabbage|Carrot|Coriander|Mint|Lime dressing",
      { protein: "3g", carbs: "18g", fat: "8g", sodium: "210mg" }],

    ["charred-potatoes", "Charred Herb Potatoes", "Sides",
      "Baby potatoes crushed and charred over the grill, then tossed with rosemary, garlic butter and sea salt.",
      269, "dish-charred-herb-potatoes",
      "Charred herb potatoes with rosemary and garlic",
      "Vegetarian", "hardwood-charcoal", 4.5, 91, 360, "14 min",
      "Baby potatoes|Rosemary|Garlic butter|Sea salt",
      { protein: "6g", carbs: "42g", fat: "16g", sodium: "490mg" }],

    ["tomato-chutney", "Tomato & Chilli Chutney", "Sides",
      "Kulkarni tomatoes cooked down with green chilli, ginger and a little jaggery. Spoon it over everything.",
      149, "tomato-chilli-chutney",
      "Bowl of thick red tomato and green chilli chutney",
      "Vegetarian|Vegan|Spicy", "heirloom-tomatoes", 4.6, 74, 90, "7 min",
      "Heirloom tomatoes|Green chilli|Ginger|Jaggery|Salt",
      { protein: "1g", carbs: "20g", fat: "1g", sodium: "320mg" }],

    /* -------------------------------------------------------------- DESSERTS */
    ["dark-choco", "Dark Chocolate Fondant", "Desserts",
      "Warm 70% chocolate fondant with a molten centre, vanilla bean ice cream and a sea-salt crumb.",
      399, "photo-1606313564200-e75d5e30476c",
      "Warm dark chocolate fondant with melting ice cream",
      "Vegetarian|Most loved", "whole-milk", 4.9, 303, 520, "16 min",
      "70% dark chocolate|Butter|Eggs|Vanilla ice cream|Sea-salt crumb",
      { protein: "9g", carbs: "58g", fat: "28g", sodium: "310mg" },
      ["photo-1606313564200-e75d5e30476c", "photo-1578985545062-69928b1d9587"]],

    ["vanilla-bean", "Vanilla Bean Cheesecake", "Desserts",
      "Baked New York-style cheesecake with real vanilla specks, a buttery biscuit base and berry compote.",
      379, "dish-vanilla-bean-cheesecake",
      "Baked vanilla bean cheesecake slice",
      "Vegetarian", "whole-milk", 4.7, 218, 460, "10 min",
      "Cream cheese|Vanilla bean|Biscuit base|Berry compote|Eggs",
      { protein: "8g", carbs: "46g", fat: "26g", sodium: "290mg" }],

    ["rose-panna", "Rose Panna Cotta", "Desserts",
      "Silky set cream infused with rose, topped with pistachio crumble and a drizzle of berry syrup.",
      369, "photo-1488477181946-6428a0291777",
      "Rose panna cotta with pistachio and berry syrup",
      "Vegetarian|Chef's Pick", "whole-milk", 4.6, 167, 350, "8 min",
      "Cream|Rose water|Pistachio|Berry syrup|Raw sugar",
      { protein: "6g", carbs: "34g", fat: "21g", sodium: "95mg" }],

    ["gold-gulab", "Saffron Gulab Jamun", "Desserts",
      "Warm milk dumplings soaked in saffron cardamom syrup, finished with edible gold leaf and pistachio.",
      329, "photo-1601050690597-df0568f70950",
      "Gulab jamun in saffron syrup with pistachio",
      "Vegetarian|Most loved", "whole-milk", 4.8, 254, 410, "12 min",
      "Milk solids|Saffron syrup|Cardamom|Pistachio|Gold leaf",
      { protein: "7g", carbs: "62g", fat: "14g", sodium: "110mg" }],

    ["cardamom-panna", "Cardamom Panna Cotta", "Desserts",
      "Desai Dairy cream set gently with green cardamom, served with pistachio dust and a thin berry syrup.",
      359, "dish-cardamom-panna-cotta",
      "Set cream panna cotta with pistachio and berry syrup",
      "Vegetarian|New", "whole-milk", 4.5, 89, 340, "9 min",
      "Cream|Green cardamom|Pistachio|Berry syrup|Raw sugar",
      { protein: "6g", carbs: "33g", fat: "20g", sodium: "90mg" }],

    ["berry-cheesecake", "Berry Vanilla Cheesecake", "Desserts",
      "The baked cheesecake with a generous berry compote spooned over the top and a crisp biscuit base.",
      389, "dish-berry-vanilla-cheesecake",
      "Vanilla cheesecake topped with berry compote",
      "Vegetarian", "artisan-bakery", 4.6, 121, 480, "10 min",
      "Cream cheese|Vanilla bean|Biscuit base|Berry compote",
      { protein: "8g", carbs: "49g", fat: "25g", sodium: "280mg" }],

    ["chocolate-salt-fondant", "Salted Chocolate Fondant", "Desserts",
      "Our fondant with an extra pinch of flaky sea salt and a raspberry coulis cutting through the richness.",
      419, "salted-chocolate-fondant",
      "Warm chocolate fondant with a molten centre",
      "Vegetarian|Chef's Pick", "whole-milk", 4.8, 103, 540, "16 min",
      "Dark chocolate|Butter|Eggs|Sea salt|Raspberry coulis",
      { protein: "9g", carbs: "60g", fat: "29g", sodium: "340mg" }],

    /* ---------------------------------------------------------------- DRINKS */
    ["gold-filter-coffee", "Gold Filter Coffee", "Drinks",
      "Single-origin beans slow-brewed through a gold-toned filter for a clean, naturally sweet cup.",
      199, "photo-1509042239860-f550ce710b93",
      "Freshly brewed single-origin filter coffee",
      "Vegetarian|Most loved", "coffee-roasters", 4.7, 191, 15, "6 min",
      "Single-origin coffee|Filtered water|Optional oat milk",
      { protein: "0g", carbs: "3g", fat: "0g", sodium: "5mg" },
      ["photo-1509042239860-f550ce710b93"]],

    ["berry-fizz", "Berry Basil Fizz", "Drinks",
      "Muddled berries, fresh basil and sparkling water over crushed ice — bright, herbal and refreshing.",
      249, "photo-1497534446932-c925b458314e",
      "Tall glass of berry basil fizz over crushed ice",
      "Vegetarian|Chef's Pick", "orchard-produce", 4.6, 158, 120, "7 min",
      "Mixed berries|Basil|Sparkling water|Lime|Crushed ice",
      { protein: "0g", carbs: "30g", fat: "0g", sodium: "12mg" },
      ["photo-1497534446932-c925b458314e"]],

    ["masala-cola", "Spiced Masala Cola", "Drinks",
      "Chilled cola shaken with roasted cumin, black pepper, ginger and a wedge of lime.",
      219, "photo-1554866585-cd94860890b7",
      "Masala cola with lime, ginger and roasted cumin",
      "Spicy|Vegetarian", "spice-merchants", 4.3, 144, 150, "5 min",
      "Cola|Roasted cumin|Black pepper|Ginger|Lime",
      { protein: "0g", carbs: "38g", fat: "0g", sodium: "18mg" }],

    ["iced-filter-coffee", "Iced Gold Filter Coffee", "Drinks",
      "The same slow-brewed filter coffee poured over ice with a splash of milk. Smooth, never bitter.",
      229, "dish-iced-filter-coffee",
      "Chilled iced filter coffee poured over ice with a splash of milk",
      "Vegetarian|New", "coffee-roasters", 4.5, 97, 90, "7 min",
      "Filter coffee|Ice|Whole milk|Raw sugar",
      { protein: "1g", carbs: "12g", fat: "2g", sodium: "24mg" }],

    ["mint-lime-fizz", "Mint & Lime Cooler", "Drinks",
      "Rooftop mint muddled with lime and a little raw sugar, topped with soda. The hottest-day answer.",
      229, "photo-1556679343-c7306c1976bc",
      "Mint and lime cooler with crushed ice and soda",
      "Vegetarian|Vegan", "green-herbs", 4.5, 112, 95, "6 min",
      "Mint|Lime|Raw sugar|Soda|Crushed ice",
      { protein: "0g", carbs: "24g", fat: "0g", sodium: "10mg" }],

    ["ginger-masala-cola", "Ginger Masala Cola", "Drinks",
      "Masala cola with extra fresh ginger and a long squeeze of lime, served over plenty of ice.",
      239, "photo-1581006852262-e4307cf6283a",
      "Ginger masala cola with lime and ice",
      "Spicy|Vegetarian", "spice-merchants", 4.2, 68, 155, "5 min",
      "Cola|Fresh ginger|Roasted cumin|Lime|Ice",
      { protein: "0g", carbs: "39g", fat: "0g", sodium: "20mg" }],

    ["berry-basil-spritz", "Berry Basil Spritz", "Drinks",
      "A lighter, sparkling spritz of mixed berries, basil and lime. Built for the first warm evening of the season.",
      259, "photo-1551024709-8f23befc6f87",
      "Berry basil spritz with lime and sparkling wine alternative",
      "Vegetarian", "green-herbs", 4.4, 83, 110, "7 min",
      "Mixed berries|Basil|Lime|Sparkling water|Ice",
      { protein: "0g", carbs: "26g", fat: "0g", sodium: "11mg" }]
  ];

  var TAG_BADGES = {
    "Most loved": "popular",
    "Chef's Pick": "chef",
    "New": "new",
    "Vegetarian": "veg",
    "Vegan": "veg",
    "Spicy": "spicy",
    "Halal": "halal",
    "Gluten-free": "gluten-free"
  };

  function hasTag(tags, name) { return tags.indexOf(name) !== -1; }

  function makeDish(row) {
    var tags = String(row[7]).split("|").filter(Boolean);
    var galleryIds = row[15] && row[15].length ? row[15] : [row[5]];
    return {
      id: row[0],
      name: row[1],
      category: row[2],
      description: row[3],
      price: row[4],
      image: photo(row[5]),
      alt: row[6],
      tags: tags,
      sourceId: row[8],
      rating: row[9],
      reviews: row[10],
      calories: row[11],
      prep: row[12],
      ingredients: String(row[13]).split("|").filter(Boolean),
      nutrition: row[14],
      gallery: galleryIds.map(photo),
      /* Legacy fields consumed by cart.js, menu.js and item-details.html. */
      badges: tags.map(function (tag) { return TAG_BADGES[tag]; }).filter(Boolean),
      spicy: hasTag(tags, "Spicy"),
      veg: hasTag(tags, "Vegetarian") || hasTag(tags, "Vegan"),
      halal: hasTag(tags, "Halal")
    };
  }

  var MENU = ROWS.map(makeDish);

  var CATEGORIES = ["All", "Starters", "Mains", "Grill / BBQ", "Sides", "Desserts", "Drinks"];
  var CATEGORY_LABELS = {
    All: "All dishes",
    Starters: "Starters",
    Mains: "Mains",
    "Grill / BBQ": "Tandoor & Grill",
    Sides: "Sides",
    Desserts: "Desserts",
    Drinks: "Drinks"
  };
  var COPY = {
    intro: "Charcoal, tandoor and slow-cooked favourites — every dish made from scratch, with halal meat and plenty for the table.",
    emptyTitle: "No dishes match",
    emptyText: "Try a different search or clear the filters to see everything again."
  };

  function find(id) {
    for (var i = 0; i < MENU.length; i += 1) {
      if (MENU[i].id === id) return MENU[i];
    }
    return null;
  }

  function byCategory(category) {
    if (!category || category === "All") return MENU.slice();
    return MENU.filter(function (item) { return item.category === category; });
  }

  function related(id, limit) {
    var item = find(id);
    if (!item) return [];
    var count = limit || 4;
    var same = MENU.filter(function (other) {
      return other.category === item.category && other.id !== id;
    });
    var rest = MENU.filter(function (other) {
      return other.category !== item.category && other.id !== id;
    });
    return same.concat(rest).slice(0, count);
  }

  /* Editorial copy for the home-page recommendation carousel. The dish itself
     always comes from AURELIA_MENU (Supabase rows when live, this cached menu
     data when offline). The nested dish object is a last-resort fallback if a
     live row for one of these ids is missing. */
  var RECOMMENDATIONS = [
    {
      id: "smoked-bbq",
      quote: "We smoke the brisket for nine hours. It is the kind of patience you can taste.",
      chef: "Meera Kapoor",
      title: "Executive Chef",
      dish: {
        name: "Smoked BBQ Bacon Stack", price: 679,
        description: "Slow-smoked brisket, turkey bacon and bourbon BBQ glaze.",
        image: "assets/images/smoked-bbq-bacon-stack.webp"
      }
    },
    {
      id: "tikka-skewers",
      quote: "The char is everything. We pull them off the grill the moment the edges blacken.",
      chef: "Meera Kapoor",
      title: "Executive Chef",
      dish: {
        name: "Charcoal Chicken Tikka", price: 629,
        description: "Charred skewers, smoked chaat masala and a squeeze of lime.",
        image: "assets/images/dish-charcoal-chicken-tikka.webp"
      }
    },
    {
      id: "rose-panna",
      quote: "Dessert should feel like an exhale. This one is light, floral and gone too quickly.",
      chef: "Meera Kapoor",
      title: "Executive Chef",
      dish: {
        name: "Rose Panna Cotta", price: 369,
        description: "Silky set cream, rose, pistachio crumble and berry syrup.",
        image: "assets/images/dish-rose-panna-cotta-detail-3.webp"
      }
    }
  ];

  window.AURELIA_MENU = MENU;
  window.AURELIA_RECOMMENDATIONS = RECOMMENDATIONS;
  window.AURELIA_CATEGORIES = CATEGORIES;
  window.AURELIA_CATEGORY_LABELS = CATEGORY_LABELS;
  window.AURELIA_MENU_COPY = COPY;
  window.AureliaMenu = {
    items: MENU,
    categories: CATEGORIES,
    categoryLabels: CATEGORY_LABELS,
    copy: COPY,
    find: find,
    byCategory: byCategory,
    related: related
  };

  if (window.Aurelia) {
    window.Aurelia.menuItems = MENU;
    window.Aurelia.menuCategories = CATEGORIES;
    window.Aurelia.recommendations = RECOMMENDATIONS;
    window.Aurelia.findMenuItem = find;
    window.Aurelia.menuByCategory = byCategory;
    window.Aurelia.relatedItems = related;
  }
})();
