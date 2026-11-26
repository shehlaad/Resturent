/* ==========================================================================
   AURELIA — CART ENGINE
   Depends on js/main.js (window.Aurelia) and js/menu-data.js (window.AureliaMenu).
   Everything is stored in localStorage, so the cart survives page reloads and
   works on file:// URLs. No backend required.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.Aurelia;
  if (!A) { console.error("Aurelia cart.js requires main.js to be loaded first."); return; }

  var CART_KEY = "aurelia_cart";
  var COUPON_KEY = "aurelia_coupon";

  var UI = window.AureliaUI || {};
  var moneyConfig = window.AURELIA_CONFIG || {};

  /* create_order() charges menu price × quantity, adds delivery only for
     delivery orders and subtracts the database coupon. There is no client-side
     tax, free-delivery threshold or surcharge for size/add-ons, so the browser
     estimate can never disagree with the server-confirmed total. */
  var TAX_RATE = 0;
  var DELIVERY_FEE = Number(moneyConfig.deliveryFee);
  if (!isFinite(DELIVERY_FEE) || DELIVERY_FEE <= 0) DELIVERY_FEE = 150;

  var SIZE_PRICES = { Regular: 0, Large: 0, Family: 0 };
  var ADDON_PRICES = {
    "Extra Cheese": 0,
    "Extra Patty": 0,
    "Avocado": 0,
    "Crispy Bacon": 0,
    "Extra Sauce": 0
  };

  /* Exactly the coupons seeded in public.coupons. Percent coupons have no cap
     on the server, so the estimate must not invent one here either. */
  var COUPONS = {
    AURELIA10:  { type: "percent", value: 10, min: 1000, label: "10% off orders above Rs. 1,000" },
    WELCOME200: { type: "fixed",   value: 200, min: 1500, label: "Rs. 200 off orders above Rs. 1,500" },
    EID15:      { type: "percent", value: 15, min: 2000, label: "15% off orders above Rs. 2,000" }
  };

  /* --------------------------------------------------------------------- */
  /* Core storage                                                           */
  /* --------------------------------------------------------------------- */

  function getCart() {
    var cart = A.store.json(CART_KEY, []);
    return Array.isArray(cart) ? cart : [];
  }

  function saveCart(cart) {
    A.store.set(CART_KEY, JSON.stringify(cart));
    renderBadge();
    document.dispatchEvent(new CustomEvent("aurelia:cart-change", { detail: cart }));
  }

  function makeKey(id, options) {
    var size = (options && options.size) || "Regular";
    var addons = (options && options.addons) || [];
    return id + "::" + size + "::" + addons.slice().sort().join(",");
  }

  /* Pass the already-loaded cart when you intend to mutate it: getCart()
     returns a freshly parsed array, so looking the line up in a second copy
     would silently discard the quantity change. */
  function findLine(key, cart) {
    var lines = cart || getCart();
    for (var i = 0; i < lines.length; i += 1) {
      if (lines[i].key === key) return lines[i];
    }
    return null;
  }

  /* Resolve bag thumbnails from the live menu so stale localStorage lines
     cannot keep an old image or an outdated alt after a menu-data fix. */
  function lineMedia(line) {
    var menu = window.AureliaMenu;
    var item = menu && menu.find ? menu.find(line.id) : null;
    return {
      image: item && item.image ? item.image : line.image,
      alt: item ? A.dishAlt(item) : (line.alt || line.name)
    };
  }

  function unitPrice(item, options) {
    var price = Number(item.price) || 0;
    if (options.size && SIZE_PRICES[options.size] != null) price += SIZE_PRICES[options.size];
    (options.addons || []).forEach(function (addon) {
      if (ADDON_PRICES[addon] != null) price += ADDON_PRICES[addon];
    });
    return A.roundMoney(price);
  }

  function add(id, qty, options) {
    var menu = window.AureliaMenu;
    var item = menu && menu.find ? menu.find(id) : null;
    if (!item) { A.toast("That item is no longer available.", true); return false; }

    options = options || {};
    options.size = options.size || "Regular";
    options.addons = options.addons || [];
    options.note = options.note || "";

    var amount = A.clampQty ? A.clampQty(qty) : Math.max(1, Math.min(20, parseInt(qty, 10) || 1));
    var key = makeKey(id, options);
    var cart = getCart();
    var line = findLine(key, cart);

    if (line) {
      /* Same dish + same options is ONE line. Adding twice aggregates, and the
         total can never exceed the 20-per-dish stepper limit. */
      line.qty = (A.clampQty ? A.clampQty(line.qty + amount) : Math.max(1, Math.min(20, line.qty + amount)));
      line.note = options.note || line.note;
    } else {
      cart.push({
        key: key,
        id: item.id,
        name: item.name,
        image: item.image,
        alt: A.dishAlt(item),
        category: item.category,
        unitPrice: unitPrice(item, options),
        size: options.size,
        addons: options.addons.slice(),
        note: options.note,
        qty: amount
      });
    }

    saveCart(cart);
    bounceBadge();
    A.toast(item.name + " added to your bag.");
    return true;
  }

  function remove(key) {
    var cart = getCart().filter(function (line) { return line.key !== key; });
    saveCart(cart);
    A.toast("Item removed from your bag.");
  }

  function setQty(key, qty) {
    var amount = parseInt(qty, 10);
    if (!isFinite(amount)) return;
    var cart = getCart();
    if (amount <= 0) {
      cart = cart.filter(function (line) { return line.key !== key; });
    } else {
      cart.forEach(function (line) {
        if (line.key === key) line.qty = A.clampQty ? A.clampQty(amount) : Math.max(1, Math.min(20, amount));
      });
    }
    saveCart(cart);
  }

  function increment(key, delta) {
    var line = findLine(key);
    if (line) setQty(key, A.clampQty ? A.clampQty(line.qty + delta) : Math.max(1, Math.min(20, line.qty + delta)));
  }

  function clear() {
    saveCart([]);
    A.store.remove(COUPON_KEY);
  }

  function count() {
    return getCart().reduce(function (sum, line) { return sum + line.qty; }, 0);
  }

  function subtotal() {
    return A.roundMoney(getCart().reduce(function (sum, line) { return sum + line.unitPrice * line.qty; }, 0));
  }

  function getCoupon() { return A.store.get(COUPON_KEY) || ""; }

  function totals(orderType) {
    var sub = subtotal();
    var discount = 0;
    var code = getCoupon().toUpperCase();
    var coupon = COUPONS[code];
    var type = String(orderType || "delivery").toLowerCase();

    if (coupon && sub > 0 && sub >= (coupon.min || 0)) {
      discount = A.roundMoney(coupon.type === "percent"
        ? sub * coupon.value / 100
        : coupon.value);
      discount = Math.min(discount, sub);
    }

    var delivery = sub > 0 && type === "delivery" ? A.roundMoney(DELIVERY_FEE) : 0;
    var total = A.roundMoney(Math.max(0, sub - discount) + delivery);
    return {
      subtotal: sub,
      discount: discount,
      shippingDiscount: 0,
      tax: 0,
      delivery: delivery,
      total: total,
      coupon: discount > 0 ? code : "",
      couponLabel: coupon ? coupon.label : ""
    };
  }

  /* A bag is persisted so it survives reloads, but its prices are not. Once
     Supabase (or the emergency local data) has hydrated, every stored line is
     re-priced from that live menu. A price changed in the admin panel is
     therefore visible after an ordinary page reload. */
  function refreshLivePrices() {
    var cart = getCart();
    var menu = window.AureliaMenu;
    if (!menu || typeof menu.find !== "function") return;
    var changed = false;
    cart.forEach(function (line) {
      var item = menu.find(line.id);
      if (!item) return;
      var price = unitPrice(item, { size: line.size, addons: line.addons || [] });
      /* Keep the raw image_url only. An empty value renders as a clean
         placeholder; it must never become a data URL that WhatsApp could send. */
      var image = item.image || "";
      var alt = A.dishAlt(item);
      var category = item.category || line.category;
      if (line.unitPrice !== price || line.name !== item.name || line.image !== image ||
          line.alt !== alt || line.category !== category) {
        line.unitPrice = price;
        line.name = item.name;
        line.image = image;
        line.alt = alt;
        line.category = category;
        changed = true;
      }
    });
    if (changed) saveCart(cart);
  }

  function applyCoupon(rawCode) {
    var code = String(rawCode || "").trim().toUpperCase();
    if (!code) return { ok: false, message: "Enter a coupon code first." };
    if (!COUPONS[code]) return { ok: false, message: "That coupon code is not valid." };
    if (subtotal() <= 0) return { ok: false, message: "Add an item before applying a coupon." };
    if (COUPONS[code].min && subtotal() < COUPONS[code].min) {
      return { ok: false, message: "Add " + A.formatPrice(A.roundMoney(COUPONS[code].min - subtotal())) + " more to use " + code + "." };
    }
    A.store.set(COUPON_KEY, code);
    document.dispatchEvent(new CustomEvent("aurelia:cart-change", { detail: getCart() }));
    return { ok: true, message: code + " applied — " + COUPONS[code].label + "." };
  }

  function removeCoupon() {
    A.store.remove(COUPON_KEY);
    document.dispatchEvent(new CustomEvent("aurelia:cart-change", { detail: getCart() }));
  }

  /* --------------------------------------------------------------------- */
  /* Badge and fly animation                                                */
  /* --------------------------------------------------------------------- */

  function renderBadge() {
    var total = count();
    document.querySelectorAll("[data-cart-count]").forEach(function (el) {
      el.textContent = String(total);
      if (el.hasAttribute("hidden")) {
        if (total > 0) el.removeAttribute("hidden");
        else el.setAttribute("hidden", "");
      }
    });
  }

  function bounceBadge() {
    document.querySelectorAll("[data-cart-count]").forEach(function (el) {
      el.classList.remove("bounce");
      void el.offsetWidth;
      el.classList.add("bounce");
    });
  }

  function flyToCart(sourceImage) {
    if (A.reduceMotion || !sourceImage) return;
    var target = document.querySelector("[data-cart-target]") || document.getElementById("cartBadge");
    if (!target) return;
    var from = sourceImage.getBoundingClientRect();
    var to = target.getBoundingClientRect();
    var fly = document.createElement("img");
    fly.src = sourceImage.src;
    fly.alt = "";
    fly.className = "fly-image";
    fly.style.left = from.left + "px";
    fly.style.top = from.top + "px";
    fly.style.setProperty("--fly-x", (to.left - from.left) + "px");
    fly.style.setProperty("--fly-y", (to.top - from.top) + "px");
    document.body.appendChild(fly);
    window.setTimeout(function () { if (fly.parentNode) fly.parentNode.removeChild(fly); }, 850);
  }

  /* --------------------------------------------------------------------- */
  /* Rendering                                                              */
  /* --------------------------------------------------------------------- */

  function lineAddons(line) {
    if (!line.addons || !line.addons.length) return "";
    return "<span class=\"mini-meta\">" + line.addons.map(A.escapeHtml).join(" · ") + "</span>";
  }

  /* The bag uses the same stepper markup as the menu. data-cart-key tells
     main.js's shared stepper events which localStorage line to update. */
  function lineStepper(line, className) {
    if (UI.quantityControl) {
      return UI.quantityControl({ name: line.name }, {
        A: A,
        cartKey: line.key,
        quantity: line.qty,
        annotate: false,
        className: className || "line-qty"
      });
    }
    return '<div class="qty-stepper" data-cart-key="' + A.escapeHtml(line.key) + '">' +
      '<button type="button" data-qty-step="-1" aria-label="Decrease quantity">−</button>' +
      '<input type="number" name="qty" min="1" max="20" step="1" inputmode="numeric" value="' + A.clampQty(line.qty) + '" ' +
        'data-qty-name="' + A.escapeHtml(line.name) + '" aria-label="Quantity for ' + A.escapeHtml(line.name) + '">' +
      '<button type="button" data-qty-step="1" aria-label="Increase quantity">+</button>' +
      '<span class="sr-only" data-qty-announce aria-live="polite"></span></div>';
  }

  function renderMiniCart(container) {
    if (!container) return;
    var cart = getCart();
    var t = totals();

    if (!cart.length) {
      container.innerHTML =
        "<div class=\"mini-cart-summary\">" +
          "<div class=\"mini-cart-head\">" +
            "<h3 class=\"card-title\">Your bag</h3>" +
          "</div>" +
          "<div class=\"mini-cart-empty\">" +
            "<div class=\"mini-cart-empty-icon\" aria-hidden=\"true\">" +
              "<svg viewBox=\"0 0 24 24\"><path d=\"M6 7h13l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8L5 4.5a1.5 1.5 0 0 0-1.5-1.3H2\"/><path d=\"M9 9V7a3 3 0 0 1 6 0v2\"/></svg>" +
            "</div>" +
            "<p class=\"card-title\" style=\"font-size:1.1rem\">Your bag is empty</p>" +
            "<p class=\"card-text\">Add something delicious from the menu to get started.</p>" +
            "<a class=\"btn btn-gold btn-block mt-md\" href=\"menu.html\">Explore the menu</a>" +
          "</div>" +
        "</div>";
      return;
    }

    var rows = cart.map(function (line) {
      var media = lineMedia(line);
      var lineTotal = A.formatPrice(A.roundMoney(line.unitPrice * line.qty));
      return "" +
        "<div class=\"mini-cart-line\">" +
          "<img class=\"dish-photo\" src=\"" + A.escapeHtml(A.imageSrc(media.image, media.alt)) + "\" alt=\"" + A.escapeHtml(media.alt) + "\" loading=\"lazy\" width=\"72\" height=\"72\" data-fallback-name=\"" + A.escapeHtml(media.alt) + "\">" +
          "<div class=\"mini-cart-line-body\">" +
            "<div class=\"mini-cart-line-top\">" +
              "<div style=\"min-width:0\">" +
                "<strong>" + A.escapeHtml(line.name) + "</strong>" +
                "<span class=\"mini-meta\">" + A.escapeHtml(line.size) + (line.note ? " · " + A.escapeHtml(line.note) : "") + "</span>" +
                lineAddons(line) +
              "</div>" +
              "<button type=\"button\" class=\"mini-cart-remove\" data-cart-remove=\"" + A.escapeHtml(line.key) + "\" aria-label=\"Remove " + A.escapeHtml(line.name) + " from bag\">" +
                "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M3 6h18\"/><path d=\"M8 6V4h8v2\"/><path d=\"M19 6l-1 14H6L5 6\"/><path d=\"M10 11v6M14 11v6\"/></svg>" +
              "</button>" +
            "</div>" +
            "<div class=\"mini-cart-line-foot\">" +
              "<span>" + lineTotal + "</span>" +
              lineStepper(line, "mini-qty") +
            "</div>" +
          "</div>" +
        "</div>";
    }).join("");

    container.innerHTML =
      "<div class=\"mini-cart-summary\">" +
        "<div class=\"mini-cart-head\">" +
          "<h3 class=\"card-title\">Your bag</h3>" +
          "<span class=\"text-muted\">(" + count() + " items)</span>" +
        "</div>" +
        "<div class=\"mini-cart-lines\">" + rows + "</div>" +
        "<div class=\"mini-cart-footer\">" +
          "<div class=\"summary-row\"><span>Subtotal</span><span>" + A.formatPrice(t.subtotal) + "</span></div>" +
          "<div class=\"summary-row\"><span>Delivery</span><span>" + (t.delivery === 0 ? "Free" : A.formatPrice(t.delivery)) + "</span></div>" +
          (t.discount ? "<div class=\"summary-row\"><span>Discount (" + A.escapeHtml(t.coupon) + ")</span><span>−" + A.formatPrice(t.discount) + "</span></div>" : "") +
          "<div class=\"summary-row total\"><span>Total</span><span>" + A.formatPrice(t.total) + "</span></div>" +
          "<a class=\"btn btn-gold btn-block mt-md\" href=\"cart.html\">Checkout</a>" +
          "<button type=\"button\" class=\"btn btn-whatsapp btn-block mt-sm\" data-cart-whatsapp>" +
            "<svg class='wa-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z'/></svg>" +
            "Order on WhatsApp" +
          "</button>" +
        "</div>" +
      "</div>";

    A.bindImageFallbacks(container);
  }

  function renderCartPage(container) {
    if (!container) return;
    var cart = getCart();
    var t = totals();

    if (!cart.length) {
      container.innerHTML =
        "<div class=\"empty-state text-center\">" +
          "<div class=\"empty-icon\" aria-hidden=\"true\">◇</div>" +
          "<h2>Your bag is waiting</h2>" +
          "<p class=\"body-copy\">Nothing in here yet. Explore our menu and find something worth slowing down for.</p>" +
          "<a class=\"btn btn-gold btn-lg mt-md\" href=\"menu.html\">Browse the menu</a>" +
        "</div>";
      var emptySummary = document.getElementById("cartSummary");
      if (emptySummary) emptySummary.innerHTML = "";
      renderBadge();
      return;
    }

    var rows = cart.map(function (line) {
      var media = lineMedia(line);
      return "" +
        "<article class=\"cart-line\" data-line=\"" + A.escapeHtml(line.key) + "\">" +
          "<img class=\"cart-line-img dish-photo\" src=\"" + A.escapeHtml(A.imageSrc(media.image, media.alt)) + "\" alt=\"" + A.escapeHtml(media.alt) + "\" loading=\"lazy\" width=\"120\" height=\"90\" data-fallback-name=\"" + A.escapeHtml(media.alt) + "\">" +
          "<div class=\"cart-line-body\">" +
            "<div class=\"cart-line-top\">" +
              "<div>" +
                "<h3 class=\"card-title\">" + A.escapeHtml(line.name) + "</h3>" +
                "<p class=\"card-text\">" + A.escapeHtml(line.size) + lineAddons(line) + (line.note ? " · " + A.escapeHtml(line.note) : "") + "</p>" +
              "</div>" +
              "<strong class=\"price\">" + A.formatPrice(A.roundMoney(line.unitPrice * line.qty)) + "</strong>" +
            "</div>" +
            "<div class=\"cart-line-actions\">" +
              lineStepper(line, "cart-qty") +
              "<button type=\"button\" class=\"btn btn-ghost btn-sm\" data-cart-remove=\"" + A.escapeHtml(line.key) + "\">Remove</button>" +
            "</div>" +
          "</div>" +
        "</article>";
    }).join("");

    container.innerHTML = rows;
    A.bindImageFallbacks(container);

    var summary = document.getElementById("cartSummary");
    if (summary) {
      summary.innerHTML =
        "<h3 class=\"card-title mb-md\">Order summary</h3>" +
        "<div class=\"summary-row\"><span>Subtotal</span><span>" + A.formatPrice(t.subtotal) + "</span></div>" +
        (t.discount ? "<div class=\"summary-row\"><span>Discount (" + A.escapeHtml(t.coupon) + ")</span><span>−" + A.formatPrice(t.discount) + "</span></div>" : "") +
        (t.tax > 0 ? "<div class=\"summary-row\"><span>Tax</span><span>" + A.formatPrice(t.tax) + "</span></div>" : "") +
        "<div class=\"summary-row\"><span>Delivery</span><span>" + (t.delivery === 0 ? "Free" : A.formatPrice(t.delivery)) + "</span></div>" +
        "<div class=\"summary-row total\"><span>Total</span><span>" + A.formatPrice(t.total) + "</span></div>" +
        "<button type=\"button\" class=\"btn btn-whatsapp btn-block btn-lg mt-md\" id=\"cartWhatsappButton\">" +
          "<svg class='wa-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z'/></svg>" +
          "Order on WhatsApp" +
        "</button>" +
        "<a class=\"btn btn-outline btn-block mt-sm\" href=\"checkout.html\">Continue to checkout</a>" +
        "<p class=\"form-note mt-sm text-center\">Delivery is added for delivery orders only. Final totals are confirmed by the restaurant.</p>";
    }

    var couponField = document.getElementById("couponCode");
    if (couponField) couponField.value = t.coupon || "";
    var couponNote = document.getElementById("couponNote");
    if (couponNote) couponNote.textContent = t.couponLabel || "";

    renderBadge();
  }

  function refreshViews() {
    renderBadge();
    renderMiniCart(document.getElementById("miniCart"));
    renderCartPage(document.getElementById("cartItems"));
  }

  /* --------------------------------------------------------------------- */
  /* Event wiring                                                           */
  /* --------------------------------------------------------------------- */

  function bindAddButtons() {
    document.addEventListener("click", function (e) {
      var button = e.target.closest("[data-add-to-cart]");
      if (!button) return;
      e.preventDefault();

      var id = button.getAttribute("data-add-to-cart");
      var form = button.closest("form, .dish-card, .item-detail, .quick-view-body, .modal-dialog");
      var size = button.getAttribute("data-size");
      var addonsRaw = button.getAttribute("data-addons") || "";
      var note = button.getAttribute("data-note") || "";

      if (form) {
        var sizeControl = form.querySelector("[name=\"size\"]");
        if (!size && sizeControl) size = sizeControl.value;
        var addonControls = form.querySelectorAll("[name=\"addons\"]:checked");
        if (!addonsRaw && addonControls.length) {
          addonsRaw = Array.prototype.map.call(addonControls, function (c) { return c.value; }).join(",");
        }
        var noteControl = form.querySelector("[name=\"note\"]");
        if (!note && noteControl) note = noteControl.value;
      }

      var options = {
        size: size || "Regular",
        addons: addonsRaw.split(",").map(function (s) { return s.trim(); }).filter(Boolean),
        note: note
      };

      var qty = parseInt(button.getAttribute("data-qty"), 10) || 1;
      if (form) {
        var qtyControl = form.querySelector("[name=\"qty\"]");
        if (qtyControl) qty = parseInt(qtyControl.value, 10) || qty;
      }

      var card = button.closest(".dish-card, .item-detail, .card");
      var image = card ? card.querySelector("img") : null;
      if (add(id, qty, options)) flyToCart(image);
    });
  }

  function bindCartActions() {
    /* A stepper decrement at 1 means "remove". Catch it before main.js's
       shared stepper clamps the value back to 1, and always ask first. */
    document.addEventListener("click", function (e) {
      if (!e.target || typeof e.target.closest !== "function") return;
      var minus = e.target.closest('[data-qty-step="-1"]');
      if (!minus) return;
      var pill = minus.closest(".qty-stepper[data-cart-key]");
      if (!pill) return;
      var input = pill.querySelector('input[name="qty"]');
      if (!input || (A.clampQty ? A.clampQty(input.value) : (parseInt(input.value, 10) || 1)) > 1) return;
      var line = findLine(pill.getAttribute("data-cart-key"));
      if (!line) return;
      e.preventDefault();
      e.stopPropagation();
      if (window.confirm("Remove " + line.name + " from your bag?")) remove(line.key);
    }, true);

    /* main.js owns the visual stepper; the bag only persists the new value. */
    document.addEventListener("aurelia:qty-change", function (e) {
      if (!e.target || typeof e.target.closest !== "function") return;
      if (e.detail && e.detail.immediate === false) return;
      var pill = e.target.closest(".qty-stepper[data-cart-key]");
      if (!pill) return;
      var key = pill.getAttribute("data-cart-key");
      var qty = A.clampQty ? A.clampQty(e.target.value) : Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1));
      var line = findLine(key);
      if (!line || line.qty === qty) return;
      var wasFocused = document.activeElement === e.target;
      setQty(key, qty);
      if (wasFocused) {
        var steppers = document.querySelectorAll('.qty-stepper[data-cart-key] input[name="qty"]');
        for (var i = 0; i < steppers.length; i += 1) {
          var host = steppers[i].closest(".qty-stepper");
          if (host && host.getAttribute("data-cart-key") === key) { steppers[i].focus(); break; }
        }
      }
    });

    document.addEventListener("click", function (e) {
      if (!e.target || typeof e.target.closest !== "function") return;
      var dec = e.target.closest("[data-cart-dec]");
      if (dec) { increment(dec.getAttribute("data-cart-dec"), -1); return; }
      var inc = e.target.closest("[data-cart-inc]");
      if (inc) { increment(inc.getAttribute("data-cart-inc"), 1); return; }
      var rem = e.target.closest("[data-cart-remove]");
      if (rem) { remove(rem.getAttribute("data-cart-remove")); }
    });
  }

  function bindCouponForms() {
    document.querySelectorAll("form[data-coupon-form]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var field = form.querySelector("input");
        if (!field) return;
        var result = applyCoupon(field.value);
        A.toast(result.message, !result.ok);
        if (result.ok) field.value = "";
        var note = document.getElementById("couponNote");
        if (note) note.textContent = result.ok ? result.message : "";
      });
    });
    document.querySelectorAll("[data-coupon-remove]").forEach(function (button) {
      button.addEventListener("click", function () {
        removeCoupon();
        A.toast("Coupon removed.");
      });
    });
  }

  /* --------------------------------------------------------------------- */
  /* Public API                                                             */
  /* --------------------------------------------------------------------- */

  A.cart = {
    getCart: getCart,
    add: add,
    remove: remove,
    setQty: setQty,
    increment: increment,
    clear: clear,
    count: count,
    subtotal: subtotal,
    totals: totals,
    coupon: getCoupon,
    applyCoupon: applyCoupon,
    removeCoupon: removeCoupon,
    coupons: COUPONS,
    renderBadge: renderBadge,
    refreshLivePrices: refreshLivePrices,
    renderMiniCart: renderMiniCart,
    renderCartPage: renderCartPage,
    flyToCart: flyToCart,
    bounceBadge: bounceBadge,
    refresh: refreshViews,
    sizePrices: SIZE_PRICES,
    addonPrices: ADDON_PRICES
  };

  /* --------------------------------------------------------------------- */
  /* Boot                                                                   */
  /* --------------------------------------------------------------------- */

  function boot() {
    bindAddButtons();
    bindCartActions();
    bindCouponForms();
    renderBadge();
    renderMiniCart(document.getElementById("miniCart"));
    renderCartPage(document.getElementById("cartItems"));

    document.addEventListener("aurelia:cart-change", function () {
      renderMiniCart(document.getElementById("miniCart"));
      renderCartPage(document.getElementById("cartItems"));
    });

    /* Re-price the saved bag as soon as the live menu is available. This is
       the only place stored prices are trusted for display. */
    if (window.AureliaSupabase && typeof window.AureliaSupabase.onDataReady === "function") {
      window.AureliaSupabase.onDataReady(function () {
        refreshLivePrices();
        renderMiniCart(document.getElementById("miniCart"));
        renderCartPage(document.getElementById("cartItems"));
      });
    } else {
      refreshLivePrices();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
