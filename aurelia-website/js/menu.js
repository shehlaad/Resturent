/* ==========================================================================
   AURELIA — MENU PAGE CONTROLLER
   Requires main.js, ui-components.js, menu-data.js, ingredients.js and
   cart.js. Renders every card and category tab from the data files, then
   handles search, sorting, dietary filters and quick view.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.Aurelia;
  var M = window.AureliaMenu;
  var UI = window.AureliaUI;
  if (!A || !M || !UI) {
    console.error("Aurelia menu.js requires main.js, ui-components.js and menu-data.js.");
    return;
  }

  var state = {
    category: "All",
    search: "",
    sort: "recommended",
    veg: false,
    spicy: false,
    halal: false
  };

  var grid = document.getElementById("menuGrid");
  var tabs = document.getElementById("menuCategoryTabs");
  var countLabel = document.getElementById("menuCount");
  var emptyState = document.getElementById("menuEmpty");
  var intro = document.getElementById("menuIntro");
  if (!grid || !tabs) return;

  function sourceLabel(item) {
    var sources = (window.AureliaSources && window.AureliaSources.items) || window.AURELIA_SOURCES || window.AURELIA_INGREDIENTS || [];
    for (var i = 0; i < sources.length; i += 1) {
      if (sources[i].id === item.sourceId) return sources[i].supplier || sources[i].name || "";
    }
    return "";
  }

  function badges(item) {
    return (item.tags || item.badges || []).map(UI.badge).join("");
  }

  function cardHtml(item) {
    return UI.dishCard(item, { A: A, sourceLabel: sourceLabel(item) });
  }

  function currentItems() {
    var items = M.items.slice();

    if (state.category !== "All") {
      items = items.filter(function (item) { return item.category === state.category; });
    }
    if (state.search) {
      var term = state.search.toLowerCase();
      items = items.filter(function (item) {
        return (
          item.name + " " + item.description + " " + item.category + " " +
          item.ingredients.join(" ") + " " + item.tags.join(" ") + " " + sourceLabel(item)
        ).toLowerCase().indexOf(term) !== -1;
      });
    }
    if (state.veg) items = items.filter(function (item) { return item.veg; });
    if (state.spicy) items = items.filter(function (item) { return item.spicy; });
    if (state.halal) items = items.filter(function (item) { return item.halal; });

    items.sort(function (a, b) {
      if (state.sort === "price-low") return a.price - b.price;
      if (state.sort === "price-high") return b.price - a.price;
      if (state.sort === "popularity") return b.reviews - a.reviews;
      if (state.sort === "rating") return b.rating - a.rating;
      return a.name.localeCompare(b.name);
    });

    return items;
  }

  function setActiveCategory(category) {
    tabs.querySelectorAll("[data-category]").forEach(function (button) {
      var active = button.getAttribute("data-category") === category;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
  }

  function render() {
    var items = currentItems();
    grid.innerHTML = items.map(cardHtml).join("");
    A.bindImageFallbacks(grid);
    if (countLabel) countLabel.textContent = items.length + (items.length === 1 ? " dish" : " dishes");
    if (emptyState) {
      emptyState.hidden = items.length > 0;
      var heading = emptyState.querySelector("h2");
      var text = emptyState.querySelector("p");
      if (heading && M.copy) heading.textContent = M.copy.emptyTitle;
      if (text && M.copy) text.textContent = M.copy.emptyText;
    }

    if (!A.reduceMotion) {
      grid.querySelectorAll("[data-tilt]").forEach(function (card) {
        card.addEventListener("pointermove", function (e) {
          var rect = card.getBoundingClientRect();
          card.style.setProperty("--ry", (((e.clientX - rect.left) / rect.width) - .5) * 9 + "deg");
          card.style.setProperty("--rx", (.5 - ((e.clientY - rect.top) / rect.height)) * 9 + "deg");
        });
        card.addEventListener("pointerleave", function () {
          card.style.setProperty("--ry", "0deg");
          card.style.setProperty("--rx", "0deg");
        });
      });
    }
  }

  function openQuickView(id) {
    var item = M.find(id);
    var body = document.getElementById("quickViewBody");
    var title = document.getElementById("quickViewTitle");
    var modal = document.getElementById("quickViewModal");
    if (!item || !body || !modal) return;

    var nutrition = item.nutrition;
    var source = sourceLabel(item);
    title.textContent = item.name;
    body.innerHTML = "" +
      '<div class="grid" style="grid-template-columns:1fr;gap:24px" id="quickGrid">' +
        '<div class="media media-4x3 dish-media"><img class="dish-photo" src="' + A.escapeHtml(A.imageSrc(item)) + '" alt="' + A.escapeHtml(A.dishAlt(item)) +
          '" loading="lazy" width="800" height="600" data-fallback-name="' + A.escapeHtml(item.name) + '"></div>' +
        "<div>" +
          '<div class="dish-badges">' + badges(item) +
            (Number(item.reviews) > 0 ? '<span class="badge">★ ' + item.rating + "</span>" : "") + "</div>" +
          '<p class="body-copy mt-sm">' + A.escapeHtml(item.description) + "</p>" +
          (source ? '<p class="dish-source"><span class="dish-source-label">Sourced from</span> <a class="dish-source-link" href="quality-sourcing.html?source=' + encodeURIComponent(item.sourceId) + '">' + A.escapeHtml(source) + "</a></p>" : "") +
          '<dl class="nutrition-list mt-md">' +
            "<div><dt>Prep time</dt><dd>" + A.escapeHtml(item.prep) + "</dd></div>" +
            "<div><dt>Energy</dt><dd>" + item.calories + " kcal</dd></div>" +
            "<div><dt>Protein</dt><dd>" + A.escapeHtml(nutrition.protein) + "</dd></div>" +
            "<div><dt>Carbs</dt><dd>" + A.escapeHtml(nutrition.carbs) + "</dd></div>" +
            "<div><dt>Fat</dt><dd>" + A.escapeHtml(nutrition.fat) + "</dd></div>" +
            "<div><dt>Sodium</dt><dd>" + A.escapeHtml(nutrition.sodium) + "</dd></div>" +
          "</dl>" +
          "<h4 class=\"mt-md\">Ingredients</h4><p class=\"form-note\">" + item.ingredients.map(A.escapeHtml).join(", ") + "</p>" +
          '<div class="flex items-center justify-between gap-md mt-lg">' +
            '<strong class="price" style="font-size:1.5rem">' + A.formatPrice(item.price) + "</strong>" +
            '<div class="flex flex-wrap items-center gap-sm">' +
              UI.quantityControl(item, { A: A, annotate: false }) +
              '<button class="btn btn-gold" type="button" data-add-to-cart="' + A.escapeHtml(item.id) + '">Add to bag</button>' +
              '<button class="btn btn-whatsapp btn-sm" type="button" data-whatsapp-item="' + A.escapeHtml(item.id) + '">' +
                "<svg class='wa-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z'/></svg>" +
                "Order via WhatsApp" +
              "</button>" +
            "</div>" +
          "</div>" +
        "</div>" +
      "</div>";

    A.bindImageFallbacks(body);
    if (window.innerWidth >= 760) document.getElementById("quickGrid").style.gridTemplateColumns = "1fr 1fr";
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    var first = modal.querySelector("[data-modal-close]");
    if (first) first.focus();
  }

  function clearAll() {
    state = { category: "All", search: "", sort: "recommended", veg: false, spicy: false, halal: false };
    var search = document.getElementById("menuSearch");
    var sort = document.getElementById("menuSort");
    if (search) search.value = "";
    if (sort) sort.value = "recommended";
    ["filterVeg", "filterSpicy", "filterHalal"].forEach(function (id) {
      var input = document.getElementById(id);
      if (input) input.checked = false;
    });
    setActiveCategory("All");
    render();
  }

  function bind() {
    tabs.innerHTML = UI.categoryTabs(M.categories, state.category, "category", M.categoryLabels);
    if (intro && M.copy) intro.textContent = M.copy.intro;

    tabs.addEventListener("click", function (event) {
      var button = event.target.closest("[data-category]");
      if (!button) return;
      state.category = button.getAttribute("data-category");
      setActiveCategory(state.category);
      render();
    });

    tabs.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      var buttons = Array.prototype.slice.call(tabs.querySelectorAll("[data-category]"));
      var current = buttons.indexOf(document.activeElement);
      if (current === -1) return;
      event.preventDefault();
      var next = (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
      buttons[next].click();
    });

    var search = document.getElementById("menuSearch");
    if (search) {
      var timer;
      search.addEventListener("input", function () {
        window.clearTimeout(timer);
        timer = window.setTimeout(function () { state.search = search.value.trim(); render(); }, 120);
      });
    }

    var sort = document.getElementById("menuSort");
    if (sort) sort.addEventListener("change", function () { state.sort = sort.value; render(); });

    [["veg", "filterVeg"], ["spicy", "filterSpicy"], ["halal", "filterHalal"]].forEach(function (pair) {
      var input = document.getElementById(pair[1]);
      if (input) input.addEventListener("change", function () { state[pair[0]] = input.checked; render(); });
    });

    ["clearFilters", "clearFilters2"].forEach(function (id) {
      var button = document.getElementById(id);
      if (button) button.addEventListener("click", clearAll);
    });

    document.addEventListener("click", function (e) {
      var quick = e.target.closest("[data-quick-view]");
      if (quick) { e.preventDefault(); openQuickView(quick.getAttribute("data-quick-view")); }
    });
  }

  bind();
  render();

  var params = new URLSearchParams(window.location.search);
  var dishId = params.get("dish");
  if (dishId && M.find(dishId)) {
    window.setTimeout(function () { openQuickView(dishId); }, 60);
  }
})();
