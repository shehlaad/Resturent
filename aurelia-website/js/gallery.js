/* ==========================================================================
   AURELIA — GALLERY PAGE CONTROLLER
   Renders gallery cards and category filters from js/gallery-data.js, then
   drives an accessible lightbox (buttons, swipe, keyboard and focus trap).
   ========================================================================== */

(function () {
  "use strict";

  var data = window.AURELIA_GALLERY;
  var UI = window.AureliaUI;
  if (!data || !UI) {
    console.error("Aurelia gallery.js requires ui-components.js and gallery-data.js.");
    return;
  }

  var root = document.getElementById("galleryLightboxRoot");
  var grid = document.getElementById("galleryGrid");
  var tabs = document.getElementById("galleryFilterTabs");
  var count = document.getElementById("galleryCount");
  if (!root || !grid || !tabs) return;

  var categories = data.categories || [];
  var labels = {};
  categories.forEach(function (category) { labels[category.id] = category.label || category.title; });

  var fallbacks = window.AURELIA_GALLERY_FALLBACKS || { default: "assets/images/page-gallery.webp" };
  var cardRatio = data.cardRatio || "4 / 5";

  function fallbackFor(category) {
    return fallbacks[category] || fallbacks.default || "assets/images/page-gallery.webp";
  }
  function safeImage(value, category) {
    return typeof value === "string" && value.trim() ? value.trim() : fallbackFor(category);
  }

  /* Normalise both cached rows and live Supabase rows to one card shape.
     A missing image URL or a stored tall/short ratio can no longer produce a
     blank card or stretch the grid. */
  var items = (data.items || []).map(function (item) {
    var copy = {};
    Object.keys(item).forEach(function (key) { copy[key] = item[key]; });
    copy.image = safeImage(item.image, item.category);
    copy.ratio = cardRatio;
    copy.alt = item.alt || item.title || "AURELIA photograph";
    copy.caption = item.caption || copy.alt;
    copy.categoryLabel = item.categoryLabel || labels[item.category] || item.category || "";
    return copy;
  });

  var state = { filter: "all", index: 0, open: false };
  var lastTrigger = null;
  var touchStart = null;

  root.innerHTML = UI.galleryLightbox();
  var lightbox = document.getElementById("galleryLightbox");
  var dialog = lightbox.querySelector(".gallery-lightbox-dialog");
  var image = lightbox.querySelector("[data-gallery-image]");
  var caption = lightbox.querySelector("[data-gallery-caption]");
  var status = lightbox.querySelector("[data-gallery-status]");

  function visibleItems() {
    return items.filter(function (item) {
      return state.filter === "all" || item.category === state.filter;
    });
  }

  function renderFilters() {
    tabs.innerHTML = UI.categoryTabs(categories, state.filter, "gallery-filter", labels);
  }

  function revealImage(img) {
    img.classList.remove("is-pending");
    img.classList.add("is-loaded");
    var frame = img.closest ? img.closest(".gallery-media") : img.parentNode;
    if (frame) frame.classList.add("is-loaded");
  }

  function swapToFallback(img) {
    if (img.getAttribute("data-fallback-shown") === "true") {
      revealImage(img);
      return;
    }
    img.setAttribute("data-fallback-shown", "true");
    var card = img.closest ? img.closest(".gallery-item") : null;
    var category = card ? card.getAttribute("data-category") : "";
    var fallback = img.getAttribute("data-gallery-fallback") || fallbackFor(category);
    if (fallback && img.src.indexOf(fallback) === -1) img.src = fallback;
    revealImage(img);
  }

  function bindGalleryImages() {
    grid.querySelectorAll(".gallery-media img").forEach(function (img) {
      if (img.dataset.skeletonBound === "true") return;
      img.dataset.skeletonBound = "true";
      img.addEventListener("load", function () { revealImage(img); });
      img.addEventListener("error", function () { swapToFallback(img); });
      if (img.complete) {
        if (img.naturalWidth > 0) revealImage(img);
        else swapToFallback(img);
      } else {
        img.classList.add("is-pending");
        /* Safety net: reveal even if load/error never fires (observer/cache
           edge cases). The skeleton simply stops animating behind the photo. */
        window.setTimeout(function () { revealImage(img); }, 2500);
      }
    });
  }

  function renderCards() {
    grid.innerHTML = items.map(UI.galleryCard).join("");
    bindGalleryImages();
  }

  function applyFilter(filter) {
    state.filter = filter;
    tabs.querySelectorAll("[data-gallery-filter]").forEach(function (button) {
      var active = button.getAttribute("data-gallery-filter") === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
    });
    grid.querySelectorAll(".gallery-item").forEach(function (card) {
      var item = items[parseInt(card.getAttribute("data-gallery-index"), 10)];
      card.hidden = !(filter === "all" || item.category === filter);
    });
    if (count) {
      var total = visibleItems().length;
      count.textContent = total + (total === 1 ? " photograph" : " photographs");
    }
    if (state.open) closeLightbox();
  }

  function updateLightbox() {
    var visible = visibleItems();
    if (!visible.length) return;
    state.index = (state.index + visible.length) % visible.length;
    var item = visible[state.index];

    image.onerror = function () {
      image.onerror = null;
      image.src = fallbackFor(item.category);
    };
    image.src = safeImage(item.image, item.category);
    image.alt = item.alt || item.title;
    image.width = item.width || 1200;
    image.height = item.height || 900;
    caption.textContent = item.caption || item.title;
    status.textContent = (state.index + 1) + " / " + visible.length + " · " + item.title;
  }

  function openLightbox(id, trigger) {
    var visible = visibleItems();
    var found = -1;
    visible.forEach(function (item, index) { if (item.id === id) found = index; });
    if (found === -1) return;

    lastTrigger = trigger || null;
    state.index = found;
    state.open = true;
    updateLightbox();

    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    window.requestAnimationFrame(function () {
      var close = lightbox.querySelector("[data-gallery-close].gallery-lightbox-close");
      if (close) close.focus();
      else if (dialog) dialog.focus();
    });
  }

  function closeLightbox() {
    if (!state.open) return;
    state.open = false;
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");
    if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
    lastTrigger = null;
  }

  function step(delta) {
    if (!state.open) return;
    state.index += delta;
    updateLightbox();
  }

  function focusableElements() {
    return Array.prototype.slice.call(
      dialog.querySelectorAll('button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')
    ).filter(function (element) {
      return element.offsetWidth > 0 || element.offsetHeight > 0 || element === document.activeElement;
    });
  }

  renderFilters();
  renderCards();
  applyFilter("all");

  tabs.addEventListener("click", function (event) {
    var button = event.target.closest("[data-gallery-filter]");
    if (!button) return;
    applyFilter(button.getAttribute("data-gallery-filter"));
  });

  tabs.addEventListener("keydown", function (event) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    var buttons = Array.prototype.slice.call(tabs.querySelectorAll("[data-gallery-filter]"));
    var current = buttons.indexOf(document.activeElement);
    if (current === -1) return;
    event.preventDefault();
    var next = (current + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next].focus();
    buttons[next].click();
  });

  grid.addEventListener("click", function (event) {
    var card = event.target.closest(".gallery-item");
    if (!card) return;
    var item = items[parseInt(card.getAttribute("data-gallery-index"), 10)];
    if (item) openLightbox(item.id, card);
  });

  grid.addEventListener("keydown", function (event) {
    if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
    var card = event.target.closest(".gallery-item");
    if (!card) return;
    event.preventDefault();
    card.click();
  });

  lightbox.addEventListener("click", function (event) {
    if (event.target.closest("[data-gallery-close]")) closeLightbox();
    if (event.target.closest("[data-gallery-prev]")) step(-1);
    if (event.target.closest("[data-gallery-next]")) step(1);
  });

  document.addEventListener("keydown", function (event) {
    if (!state.open) return;

    if (event.key === "Escape") {
      event.preventDefault();
      closeLightbox();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1);
      return;
    }
    if (event.key !== "Tab") return;

    var focusable = focusableElements();
    if (!focusable.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    var active = document.activeElement;

    if (event.shiftKey && (active === first || !dialog.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
      event.preventDefault();
      first.focus();
    }
  });

  lightbox.addEventListener("touchstart", function (event) {
    var touch = event.changedTouches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
  }, { passive: true });

  lightbox.addEventListener("touchend", function (event) {
    if (!touchStart) return;
    var touch = event.changedTouches[0];
    var deltaX = touch.clientX - touchStart.x;
    var deltaY = touch.clientY - touchStart.y;
    if (Math.abs(deltaX) > 45 && Math.abs(deltaX) > Math.abs(deltaY)) step(deltaX < 0 ? 1 : -1);
    touchStart = null;
  }, { passive: true });
})();
