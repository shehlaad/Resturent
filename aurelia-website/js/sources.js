/* ==========================================================================
   AURELIA — SOURCES PAGE
   Renders source cards, category filters, and a detail dialog. Data lives in
   js/sources-data.js. Dishes are resolved from AureliaMenu when available.
   ========================================================================== */

(function () {
  "use strict";

  var UI = window.AureliaUI || {};
  var esc = UI.escapeHtml || function (v) {
    return String(v == null ? "" : v).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  };

  var data = window.AureliaSources;
  if (!data) return;

  var grid = document.getElementById("sourcesGrid");
  var filters = document.getElementById("sourceFilters");
  var count = document.getElementById("sourcesCount");
  var dialog = document.getElementById("sourceDialog");
  if (!grid || !filters || !dialog) return;

  var state = { category: "All", openId: null };
  var lastTrigger = null;

  function menuItems() {
    return (window.AureliaMenu && window.AureliaMenu.items) || window.AURELIA_MENU || [];
  }

  function dishesFor(source) {
    var items = menuItems();
    var ids = source.dishes || [];
    return ids.map(function (id) {
      for (var i = 0; i < items.length; i += 1) if (items[i].id === id) return items[i];
      return null;
    }).filter(Boolean);
  }

  function renderFilters() {
    filters.innerHTML = data.categories.map(function (cat) {
      var active = cat === state.category;
      return '<button class="pill source-filter' + (active ? " is-active" : "") + '" type="button" role="tab"' +
        ' aria-selected="' + String(active) + '" data-source-filter="' + esc(cat) + '">' + esc(cat) + '</button>';
    }).join("");
  }

  function cardHtml(source) {
    var dishCount = (source.dishes || []).length;
    var meta = dishCount ? dishCount + (dishCount === 1 ? " dish" : " dishes") : "Seasonal partner";
    return '' +
      '<article class="card source-card reveal">' +
        '<button class="source-card-hit" type="button" data-source-open="' + esc(source.id) + '" aria-label="View source details: ' + esc(source.name) + '">' +
          '<div class="media source-card-media">' +
            '<img src="' + esc(source.image) + '" alt="' + esc(source.imageAlt) + '" loading="lazy" decoding="async" width="' + esc(source.imageWidth || 1200) + '" height="' + esc(source.imageHeight || 800) + '">' +
            '<span class="badge source-category-badge">' + esc(source.category) + '</span>' +
          '</div>' +
          '<div class="card-body source-card-body">' +
            '<p class="source-location">' + esc(source.location) + '</p>' +
            '<h3 class="card-title">' + esc(source.name) + '</h3>' +
            '<p class="card-text">' + esc(source.shortDescription) + '</p>' +
            '<div class="source-card-footer"><span class="source-meta">' + esc(meta) + '</span><span class="text-link source-card-cta">View story</span></div>' +
          '</div>' +
        '</button>' +
      '</article>';
  }

  function renderGrid() {
    var items = data.byCategory(state.category);
    grid.innerHTML = items.map(cardHtml).join("");
    if (count) count.textContent = items.length + (items.length === 1 ? " source" : " sources");
    observeReveals(grid);
  }

  function observeReveals(root) {
    var nodes = root.querySelectorAll(".reveal:not(.is-visible)");
    if (!nodes.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      Array.prototype.forEach.call(nodes, function (n) { n.classList.add("is-visible"); });
      return;
    }
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    Array.prototype.forEach.call(nodes, function (n) { obs.observe(n); });
  }

  function focusables(container) {
    return Array.prototype.slice.call(container.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'))
      .filter(function (el) { return el.offsetWidth > 0 || el.offsetHeight > 0 || el === document.activeElement; });
  }

  function updateUrl(id) {
    var url = new URL(window.location.href);
    if (id) url.searchParams.set("source", id); else url.searchParams.delete("source");
    history.replaceState({}, "", url.pathname + (url.search ? url.search : "") + url.hash);
  }

  function openSource(id, trigger) {
    var source = data.find(id);
    if (!source) return;
    lastTrigger = trigger || document.activeElement;
    state.openId = id;

    dialog.querySelector("[data-source-image]").src = source.image;
    dialog.querySelector("[data-source-image]").alt = source.imageAlt || source.name;
    dialog.querySelector("[data-source-image]").width = source.imageWidth || 1200;
    dialog.querySelector("[data-source-image]").height = source.imageHeight || 800;
    dialog.querySelector("[data-source-category]").textContent = source.category;
    dialog.querySelector("[data-source-title]").textContent = source.name;
    dialog.querySelector("[data-source-location]").textContent = source.location;
    dialog.querySelector("[data-source-description]").textContent = source.description;
    dialog.querySelector("[data-source-why]").textContent = source.whyChosen;

    var supply = dialog.querySelector("[data-source-supply]");
    supply.innerHTML = (source.supply || []).map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("");

    var dishWrap = dialog.querySelector("[data-source-dishes]");
    var dishes = dishesFor(source);
    if (dishes.length) {
      dishWrap.innerHTML = dishes.map(function (dish) {
        return '<li><a class="source-dish-link" href="menu.html?dish=' + encodeURIComponent(dish.id) + '#menu">' +
          '<span class="source-dish-name">' + esc(dish.name) + '</span>' +
          '<span class="source-dish-meta">' + esc(dish.category) + '</span></a></li>';
      }).join("");
    } else {
      dishWrap.innerHTML = '<li class="source-empty-dishes">Seasonal partner — ask our team about current dishes featuring this source.</li>';
    }

    dialog.hidden = false;
    dialog.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    updateUrl(id);
    var closeBtn = dialog.querySelector("[data-source-close]");
    window.requestAnimationFrame(function () { if (closeBtn) closeBtn.focus(); });
  }

  function closeSource() {
    if (dialog.hidden) return;
    dialog.hidden = true;
    dialog.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    state.openId = null;
    updateUrl(null);
    if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
  }

  filters.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-source-filter]");
    if (!btn) return;
    state.category = btn.getAttribute("data-source-filter");
    renderFilters();
    renderGrid();
  });

  grid.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-source-open]");
    if (!btn) return;
    openSource(btn.getAttribute("data-source-open"), btn);
  });

  dialog.addEventListener("click", function (e) {
    if (e.target.closest("[data-source-close]") || e.target === dialog.querySelector(".source-dialog-backdrop")) closeSource();
  });

  document.addEventListener("keydown", function (e) {
    if (dialog.hidden) return;
    if (e.key === "Escape") { e.preventDefault(); closeSource(); return; }
    if (e.key !== "Tab") return;
    var panel = dialog.querySelector(".source-dialog-panel");
    var items = focusables(panel);
    if (!items.length) { e.preventDefault(); panel.focus(); return; }
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
  });

  renderFilters();
  renderGrid();

  var params = new URLSearchParams(window.location.search);
  var initial = params.get("source");
  if (initial && data.find(initial)) openSource(initial, null);
})();