/* ==========================================================================
   AURELIA — SHARED UI COMPONENTS
   Small presentational builders used by the menu and gallery controllers.
   All visible dish/gallery copy is supplied by the data files; these helpers
   only turn that data into consistent markup.
   ========================================================================== */

(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  var TAG_META = {
    "Most loved": ["badge-popular", "Most loved"],
    "Chef's Pick": ["badge-chef", "Chef's Pick"],
    "New": ["badge-new", "New"],
    "Vegetarian": ["badge-veg", "Vegetarian"],
    "Vegan": ["badge-veg", "Vegan"],
    "Spicy": ["badge-spicy", "Spicy"],
    "Halal": ["badge-halal", "Halal"],
    "Gluten-free": ["badge-gluten-free", "Gluten-free"]
  };

  /* Badge accepts either a human-readable tag from menu-data.js or a legacy
     badge slug, so older saved links and item-details.html keep working. */
  function badge(tag) {
    var key = String(tag || "");
    var lower = key.toLowerCase();
    var aliases = {
      popular: "Most loved", chef: "Chef's Pick", chefspick: "Chef's Pick",
      pick: "Chef's Pick", new: "New", veg: "Vegetarian",
      vegetarian: "Vegetarian", vegan: "Vegan", spicy: "Spicy",
      halal: "Halal", "gluten-free": "Gluten-free", glutenfree: "Gluten-free"
    };
    var canonical = TAG_META[key] ? key : (aliases[lower] || key);
    var entry = TAG_META[canonical] || ["", canonical];
    return '<span class="badge ' + escapeHtml(entry[0]) + '">' + escapeHtml(entry[1]) + "</span>";
  }

  function sectionHead(eyebrow, heading, intro) {
    return "" +
      '<div class="section-head reveal">' +
        (eyebrow ? '<span class="eyebrow">' + escapeHtml(eyebrow) + "</span>" : "") +
        "<h2>" + escapeHtml(heading) + "</h2>" +
        (intro ? '<p class="section-intro">' + escapeHtml(intro) + "</p>" : "") +
      "</div>";
  }

  function categoryTabs(items, activeId, dataAttribute, labels) {
    return items.map(function (entry) {
      var id = typeof entry === "string" ? entry : entry.id;
      var label = (labels && labels[id]) || (typeof entry === "string" ? entry : entry.label) || id;
      var active = id === activeId;
      return '<button class="pill' + (active ? " is-active" : "") + '" type="button" role="tab" ' +
        'data-' + escapeHtml(dataAttribute) + '="' + escapeHtml(id) + '" ' +
        'aria-selected="' + String(active) + '" tabindex="' + (active ? "0" : "-1") + '">' +
        escapeHtml(label) + "</button>";
    }).join("");
  }

  /* One stepper everywhere: menu cards, quick view, dish details and the bag.
     Buttons keep the exact accessible names required by the quantity task;
     the dish name lives on the input and in the polite live region. */
  function quantityControl(item, options) {
    var settings = options || {};
    var A = settings.A || window.Aurelia || {};
    var name = settings.label || (item && item.name) || "dish";
    var current = settings.quantity == null ? 1 : (A.clampQty ? A.clampQty(settings.quantity) :
      Math.max(1, Math.min(20, parseInt(settings.quantity, 10) || 1)));
    var escapedName = escapeHtml(name);
    var wrapperClass = "qty-stepper" + (settings.className ? " " + settings.className : "");
    var cartKey = settings.cartKey ? ' data-cart-key="' + escapeHtml(settings.cartKey) + '"' : "";
    var id = settings.id ? ' id="' + escapeHtml(settings.id) + '"' : "";
    var annotation = settings.annotate === false ? "" : '<span class="qty-stepper-label">Quantity</span>';
    return annotation +
      '<div class="' + escapeHtml(wrapperClass) + '"' + cartKey + id + '>' +
        '<button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button>' +
        '<input type="number" name="qty" min="1" max="20" step="1" inputmode="numeric" ' +
          'value="' + current + '" aria-label="Quantity for ' + escapedName + '" data-qty-name="' + escapedName + '">' +
        '<button type="button" data-qty-step="1" aria-label="Increase quantity">+</button>' +
        '<span class="sr-only" data-qty-announce aria-live="polite"></span>' +
      "</div>";
  }

  function dishCard(item, options) {
    var settings = options || {};
    var A = settings.A || window.Aurelia || {};
    var formatPrice = settings.formatPrice || A.formatPrice || function (value) { return String(value); };
    var dishAlt = settings.dishAlt || A.dishAlt || function (dish) { return dish.name || ""; };
    var tags = (item.tags || item.badges || []).map(badge).join("");
    var ratingText = Number(item.reviews) > 0
      ? "★ " + escapeHtml(item.rating) + " (" + escapeHtml(item.reviews) + " reviews)"
      : "New on the menu";
    var metaText = ratingText + " · " + escapeHtml(item.calories) + " kcal · " + escapeHtml(item.prep);
    var sourceLine = "";

    if (settings.sourceLabel && item.sourceId) {
      sourceLine = '<p class="dish-source" data-source-id="' + escapeHtml(item.sourceId) + '">' +
        '<span class="dish-source-label">Sourced from</span> ' +
        '<a class="dish-source-link" href="quality-sourcing.html?source=' + encodeURIComponent(item.sourceId) + '">' +
        escapeHtml(settings.sourceLabel) + "</a></p>";
    } else if (settings.sourceLabel) {
      sourceLine = '<p class="dish-source"><span class="dish-source-label">Sourced from</span> <strong>' +
        escapeHtml(settings.sourceLabel) + "</strong></p>";
    }

    return "" +
      '<article class="card dish-card" data-tilt data-item-id="' + escapeHtml(item.id) + '">' +
        '<div class="media media-4x3 dish-media">' +
          '<img class="dish-photo" src="' + escapeHtml(A.imageSrc ? A.imageSrc(item) : item.image) + '" alt="' + escapeHtml(dishAlt(item)) + '" loading="lazy" ' +
            'width="800" height="600" data-fallback-name="' + escapeHtml(item.name) + '">' +
        "</div>" +
        '<div class="dish-body">' +
          '<div class="dish-title-row"><h3 class="card-title">' + escapeHtml(item.name) + "</h3>" +
            '<span class="price">' + escapeHtml(formatPrice(item.price)) + "</span></div>" +
          "<p>" + escapeHtml(item.description) + "</p>" +
          (tags ? '<div class="dish-badges">' + tags + "</div>" : "") +
          sourceLine +
          '<p class="form-note mt-sm">' + metaText + "</p>" +
          '<div class="dish-actions">' +
            quantityControl(item, { A: A, className: "dish-qty", annotate: false }) +
            '<button class="add-btn dish-action-add" type="button" data-add-to-cart="' + escapeHtml(item.id) + '">' +
              '<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 7h13l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 4.5a1.5 1.5 0 0 0-1.5-1.3H2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 9V7a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
              '<span>Add to bag</span>' +
            "</button>" +
            '<button class="btn btn-outline dish-action-quick" type="button" data-quick-view="' + escapeHtml(item.id) +
              '" aria-label="Quick view: ' + escapeHtml(item.name) + '">' +
              '<svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6Z" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>' +
              "<span>Quick view</span>" +
            "</button>" +
            '<button class="btn btn-whatsapp dish-action-wa" type="button" data-whatsapp-item="' + escapeHtml(item.id) +
              '" aria-label="Order ' + escapeHtml(item.name) + ' via WhatsApp">' +
              "<svg class='wa-icon' viewBox='0 0 24 24' aria-hidden='true' focusable='false'><path d='M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z'/></svg>" +
              '<span class="wa-label-full">Order via WhatsApp</span><span class="wa-label-short">Order</span>' +
            "</button>" +
          "</div>" +
        "</div>" +
      "</article>";
  }

  function galleryCard(item, index) {
    var category = item.categoryLabel || item.category || "";
    var loading = item.loading || "lazy";
    var fallbacks = window.AURELIA_GALLERY_FALLBACKS || {};
    var fallback = fallbacks[item.category] || fallbacks.default || "assets/images/page-gallery.webp";
    return "" +
      '<figure class="gallery-item" ' +
        'data-gallery-index="' + index + '" data-category="' + escapeHtml(item.category) + '" ' +
        'data-lightbox-title="' + escapeHtml(item.title) + '" tabindex="0" role="button" ' +
        'aria-label="Open image: ' + escapeHtml(item.title) + '">' +
        '<div class="gallery-media">' +
          '<img src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.alt || item.title) + '" ' +
            'width="' + escapeHtml(item.width || 1200) + '" height="' + escapeHtml(item.height || 900) + '" ' +
            'loading="' + escapeHtml(loading) + '" decoding="async" ' +
            'data-gallery-fallback="' + escapeHtml(fallback) + '" ' +
            'data-fallback-name="' + escapeHtml(item.title) + '">' +
          '<div class="gallery-overlay" aria-hidden="true">' +
            '<span class="gallery-zoom"><svg viewBox="0 0 24 24" focusable="false"><circle cx="11" cy="11" r="6.5"></circle><path d="M20 20l-4.2-4.2M11 8v6M8 11h6"></path></svg></span>' +
            '<figcaption><span class="gallery-caption-category">' + escapeHtml(category) + "</span>" +
              "<strong>" + escapeHtml(item.title) + "</strong></figcaption>" +
          "</div>" +
        "</div>" +
      "</figure>";
  }

  function galleryLightbox() {
    return "" +
      '<div class="gallery-lightbox" id="galleryLightbox" role="dialog" aria-modal="true" ' +
        'aria-label="Gallery image viewer" hidden>' +
        '<div class="gallery-lightbox-backdrop" data-gallery-close></div>' +
        '<div class="gallery-lightbox-dialog" tabindex="-1">' +
          '<button class="gallery-lightbox-close" type="button" data-gallery-close aria-label="Close image viewer">×</button>' +
          '<button class="lightbox-nav gallery-lightbox-prev" type="button" data-gallery-prev aria-label="Previous image">‹</button>' +
          '<button class="lightbox-nav gallery-lightbox-next" type="button" data-gallery-next aria-label="Next image">›</button>' +
          "<figure>" +
            '<img src="" alt="" width="1200" height="900" loading="eager" decoding="async" data-gallery-image>' +
            '<figcaption data-gallery-caption></figcaption>' +
          "</figure>" +
          '<p class="gallery-lightbox-status" aria-live="polite" data-gallery-status></p>' +
        "</div>" +
      "</div>";
  }

  window.AureliaUI = {
    escapeHtml: escapeHtml,
    badge: badge,
    sectionHead: sectionHead,
    categoryTabs: categoryTabs,
    quantityControl: quantityControl,
    dishCard: dishCard,
    galleryCard: galleryCard,
    galleryLightbox: galleryLightbox
  };
})();
