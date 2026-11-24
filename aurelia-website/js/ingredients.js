/* ==========================================================================
   AURELIA — INGREDIENT EXPLORER
   Single source of truth for the six ingredient cards and their story drawer.
   Edit the AURELIA_INGREDIENTS array below to change all card and drawer copy.
   ========================================================================== */

(function () {
  "use strict";

  var AURELIA_INGREDIENTS = (window.AURELIA_SOURCES && window.AURELIA_INGREDIENTS && window.AURELIA_INGREDIENTS.length) ? window.AURELIA_INGREDIENTS : [
    {
      id: "heirloom-tomatoes",
      name: "Heirloom Tomatoes",
      image: "assets/images/photo-1592924357228-91a4daadcfea.webp",
      heroImage: "assets/images/photo-1592924357228-91a4daadcfea.webp",
      alt: "Ripe heirloom tomatoes on the vine at Kulkarni Family Farm",
      heroAlt: "A generous harvest of ripe heirloom tomatoes ready for AURELIA's kitchen",
      supplier: "Kulkarni Family Farm",
      distance: "40 km away",
      summary: "Picked ripe, never refrigerated. They carry the salads, the sauces and our house ketchup from June to October.",
      story: "The Kulkarni family has grown tomatoes on this same red soil since 1998, and they still taste every variety before it earns a place in our kitchen. Fruit is picked by hand at full ripeness and driven to us the same morning, skipping the cold chain entirely. The result is a tomato that needs nothing more than salt, olive oil and a little patience.",
      season: "June – October",
      method: "Hand-picked at sunrise, delivered the same day",
      certification: "Certified natural farming",
      dishes: ["Garden Fresh Salad", "Garden Crispy Veg Burger", "The Aurelia Signature"],
      menuLink: "menu.html#menu"
    },
    {
      id: "stone-ground-wheat",
      name: "Stone-Ground Wheat",
      image: "assets/images/sourdough-bread.webp",
      heroImage: "assets/images/sourdough-bread.webp",
      alt: "Freshly baked sourdough loaves made with Shah Mill stone-ground wheat",
      heroAlt: "Crusty sourdough loaves cooling after baking with stone-ground wheat flour",
      supplier: "Shah Mill",
      distance: "95 km away",
      summary: "Milled slowly so the germ survives. It gives our sourdough its nutty flavour and our buns their soft crumb.",
      story: "Shah Mill is a century-old stone mill run by three brothers who still check the flour by feel between their fingers. Grinding slowly keeps the germ and its natural oils in the flour, which is why our bread tastes faintly sweet and nutty. We collect it weekly, and our bakers turn it into dough the same evening.",
      season: "Year-round",
      method: "Stone-milled in small batches, collected weekly",
      certification: "FSSAI registered mill",
      dishes: ["Garlic Butter Bread", "The Aurelia Signature", "Truffle Mushroom Melt"],
      menuLink: "menu.html#menu"
    },
    {
      id: "free-range-chicken",
      name: "Free-Range Chicken",
      image: "assets/images/free-range-hen.webp",
      heroImage: "assets/images/free-range-hen.webp",
      alt: "Free-range hen walking on a halal-certified farm with grass and straw",
      heroAlt: "A healthy free-range hen on Mehta Poultry's clean, sunlit farm",
      supplier: "Mehta Poultry",
      distance: "Certified halal · 30 km away",
      summary: "Air-chilled, never frozen and delivered within 24 hours of processing. Marinated in-house every morning.",
      story: "Mehta Poultry is a family-run farm where the birds have open sheds, clean straw and room to roam in natural daylight. Every bird is processed to certified halal standards, air-chilled rather than water-chilled, and on the road to us within hours. Our chefs receive it the following morning and marinate it by hand before service.",
      season: "Year-round",
      method: "Halal processed, air-chilled, delivered within 24 hours",
      certification: "Certified halal",
      dishes: ["Royal Tandoori Chicken", "Chicken Tikka Skewers", "Herb Roasted Chicken"],
      menuLink: "menu.html#menu"
    },
    {
      id: "green-herbs",
      name: "Green Herbs",
      image: "assets/images/green-herbs.webp",
      heroImage: "assets/images/green-herbs.webp",
      alt: "Fresh green coriander leaves from AURELIA's rooftop herb garden",
      heroAlt: "A close-up of freshly picked coriander leaves for AURELIA's dishes and drinks",
      supplier: "Rooftop garden",
      distance: "2 km away",
      summary: "Coriander, basil, mint and parsley arrive each dawn. What we do not use is dried for our own spice blends.",
      story: "Our herbs grow in raised beds on a rooftop two kilometres from the restaurant, cut at first light while the leaves are still cool. The team picks only what the day's service needs, so the bunch in your dish was often in the soil a few hours earlier. Anything left over is dried slowly and folded into our house spice blends.",
      season: "Year-round, with summer basil",
      method: "Hand-cut at dawn, dried in-house when surplus",
      certification: "Pesticide-free rooftop grow",
      dishes: ["Berry Basil Fizz", "Garden Fresh Salad", "Chicken Tikka Skewers"],
      menuLink: "menu.html#menu"
    },
    {
      id: "whole-milk",
      name: "Whole Milk",
      image: "assets/images/photo-1550583724-b2692b85b150.webp",
      heroImage: "assets/images/photo-1550583724-b2692b85b150.webp",
      alt: "Fresh whole milk in a glass jug from Desai Dairy",
      heroAlt: "A jug of full-fat whole milk ready for AURELIA's desserts and coffee",
      supplier: "Desai Dairy",
      distance: "18 km away",
      summary: "Full-fat, non-homogenised milk for our panna cotta, cheesecake and the butter we churn twice a week.",
      story: "Desai Dairy is a third-generation family herd just outside the city, milked before sunrise and bottled without homogenisation. We take delivery every morning, which gives the pastry kitchen a rich, clean cream that sets into silky panna cotta. Twice a week, the same milk is churned in-house into the butter served with our bread.",
      season: "Year-round",
      method: "Collected cold each morning, never powdered",
      certification: "FSSAI certified dairy",
      dishes: ["Vanilla Bean Cheesecake", "Rose Panna Cotta", "Gold Filter Coffee"],
      menuLink: "menu.html#menu"
    },
    {
      id: "hardwood-charcoal",
      name: "Hardwood Charcoal",
      image: "assets/images/hardwood-charcoal.webp",
      heroImage: "assets/images/hardwood-charcoal.webp",
      alt: "Hardwood charcoal glowing in AURELIA's grill",
      heroAlt: "Clean hardwood charcoal burning hot in the AURELIA kitchen grill",
      supplier: "Sustainable Forest Cooperative",
      distance: "120 km away",
      summary: "Made from offcuts, never whole trees. It burns clean and hot — the reason our grill tastes the way it does.",
      story: "The cooperative makes our charcoal from the offcuts left behind by local furniture makers, so no tree is felled for fuel. It is carbonised slowly in kilns and arrives in large, even pieces that light reliably and burn with a steady, clean heat. That deep, even glow is what gives our grilled chicken its smoky edge without any acrid bite.",
      season: "Year-round",
      method: "Kiln-carbonised offcuts, delivered by the sack",
      certification: "FSC-certified sourcing",
      dishes: ["Royal Tandoori Chicken", "Chicken Tikka Skewers", "Herb Roasted Chicken"],
      menuLink: "menu.html#menu"
    }
  ];

  window.AURELIA_INGREDIENTS = AURELIA_INGREDIENTS;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function ready(fn) {
    if (window.AureliaSupabase && typeof window.AureliaSupabase.onDataReady === "function") {
      window.AureliaSupabase.onDataReady(fn);
      return;
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  ready(function () {
    var grid = document.getElementById("ingredientGrid");
    var drawer = document.getElementById("ingredientDrawer");
    if (!grid || !drawer) return;

    var panel = drawer.querySelector(".ingredient-panel");
    var closeButton = drawer.querySelector("[data-ingredient-close].ingredient-close");
    var backdrop = drawer.querySelector(".ingredient-backdrop");
    var image = document.getElementById("ingredientDrawerImage");
    var title = document.getElementById("ingredientDrawerTitle");
    var supplier = document.getElementById("ingredientDrawerSupplier");
    var story = document.getElementById("ingredientDrawerStory");
    var facts = document.getElementById("ingredientDrawerFacts");
    var dishes = document.getElementById("ingredientDrawerDishes");
    var menuLink = document.getElementById("ingredientMenuLink");

    var lastTrigger = null;
    var isOpen = false;

    /* ---------- Cards (rendered from the data array) ---------- */
    grid.innerHTML = AURELIA_INGREDIENTS.map(function (item) {
      return '' +
        '<article class="card ingredient-card" role="button" tabindex="0" ' +
        'data-ingredient="' + escapeHtml(item.id) + '">' +
          '<div class="media">' +
            '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.alt) + '" width="1200" height="900" loading="lazy" decoding="async">' +
          '</div>' +
          '<div class="card-body">' +
            '<h3 class="card-title">' + escapeHtml(item.name) + '</h3>' +
            '<span class="ingredient-origin">' + escapeHtml(item.supplier) + ' · ' + escapeHtml(item.distance) + '</span>' +
            '<p class="card-text">' + escapeHtml(item.summary) + '</p>' +
            '<span class="view-story" aria-hidden="true">View story →</span>' +
          '</div>' +
        '</article>';
    }).join("");

    /* ---------- Drawer content ---------- */
    function populate(item) {
      image.src = item.heroImage || item.image;
      image.alt = item.heroAlt || item.alt;
      title.textContent = item.name;
      supplier.textContent = item.supplier + " · " + item.distance;
      story.textContent = item.story;

      facts.innerHTML = [
        { label: "Season", value: item.season },
        { label: "Harvest / delivery", value: item.method },
        { label: "Certification", value: item.certification }
      ].map(function (fact) {
        return '<div class="ingredient-fact"><dt>' + escapeHtml(fact.label) + '</dt><dd>' + escapeHtml(fact.value) + '</dd></div>';
      }).join("");

      var menuItems = (window.AureliaMenu && window.AureliaMenu.items) || window.AURELIA_MENU || [];
      dishes.innerHTML = (item.dishes || []).map(function (dish) {
        var label = dish;
        for (var i = 0; i < menuItems.length; i += 1) {
          if (menuItems[i].id === dish) { label = menuItems[i].name; break; }
        }
        return "<li>" + escapeHtml(label) + "</li>";
      }).join("");

      if (menuLink) menuLink.href = item.menuLink || "menu.html#menu";
    }

    /* ---------- Focus management ---------- */
    function focusableElements() {
      return Array.prototype.slice.call(
        panel.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter(function (el) { return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement; });
    }

    function openDrawer(item, trigger) {
      lastTrigger = trigger || null;
      populate(item);
      isOpen = true;
      drawer.classList.add("is-open");
      drawer.setAttribute("aria-hidden", "false");
      document.body.classList.add("no-scroll");
      window.requestAnimationFrame(function () {
        if (closeButton) closeButton.focus();
        else panel.focus();
      });
    }

    function closeDrawer() {
      if (!isOpen) return;
      isOpen = false;
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      document.body.classList.remove("no-scroll");
      if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
      lastTrigger = null;
    }

    /* ---------- Card interactions ---------- */
    grid.addEventListener("click", function (event) {
      var card = event.target.closest(".ingredient-card");
      if (!card) return;
      var item = AURELIA_INGREDIENTS.filter(function (entry) { return entry.id === card.getAttribute("data-ingredient"); })[0];
      if (item) openDrawer(item, card);
    });

    grid.addEventListener("keydown", function (event) {
      var card = event.target.closest(".ingredient-card");
      if (!card) return;
      if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
        card.click();
      }
    });

    /* ---------- Drawer interactions ---------- */
    if (closeButton) closeButton.addEventListener("click", closeDrawer);
    if (backdrop) backdrop.addEventListener("click", closeDrawer);
    if (menuLink) menuLink.addEventListener("click", closeDrawer);

    document.addEventListener("keydown", function (event) {
      if (!isOpen) return;

      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
        return;
      }

      if (event.key !== "Tab") return;
      var items = focusableElements();
      if (!items.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;

      if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    });
  });
})();
