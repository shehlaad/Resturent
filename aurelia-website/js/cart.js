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

  var moneyConfig = window.AURELIA_CONFIG || {};
  var TAX_RATE = Number(moneyConfig.taxRate);
  if (!isFinite(TAX_RATE)) TAX_RATE = 0.05;
  var DELIVERY_FEE = Number(moneyConfig.deliveryFee);
  if (!isFinite(DELIVERY_FEE)) DELIVERY_FEE = 49;
  var FREE_DELIVERY_ABOVE = Number(moneyConfig.freeDeliveryAbove);
  if (!isFinite(FREE_DELIVERY_ABOVE)) FREE_DELIVERY_ABOVE = 999;

  var SIZE_PRICES = { Regular: 0, Large: 120, Family: 220 };
  var ADDON_PRICES = {
    "Extra Cheese": 60,
    "Extra Patty": 150,
    "Avocado": 80,
    "Crispy Bacon": 90,
    "Extra Sauce": 30
  };

  var COUPONS = {
    AURELIA10: { type: "percent", value: 10, cap: 200, label: "10% off your order" },
    WELCOME10: { type: "percent", value: 10, cap: 150, label: "10% welcome discount" },
    ROYAL15:   { type: "percent", value: 15, cap: 300, label: "15% royal discount" },
    GOLD50:    { type: "flat", value: 50, min: 499, label: "Rs. 50 off orders above Rs. 499" },
    FREESHIP:  { type: "shipping", label: "Free delivery" }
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

  function findLine(key) {
    var cart = getCart();
    for (var i = 0; i < cart.length; i += 1) {
      if (cart[i].key === key) return cart[i];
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

    var amount = Math.max(1, parseInt(qty, 10) || 1);
    var key = makeKey(id, options);
    var cart = getCart();
    var line = findLine(key);

    if (line) {
      line.qty += amount;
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
    var amount = parseInt(qty, 10) || 0;
    var cart = getCart();
    if (amount <= 0) {
      cart = cart.filter(function (line) { return line.key !== key; });
    } else {
      cart.forEach(function (line) { if (line.key === key) line.qty = Math.min(amount, 99); });
    }
    saveCart(cart);
  }

  function increment(key, delta) {
    var line = findLine(key);
    if (line) setQty(key, line.qty + delta);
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

  function totals() {
    var sub = subtotal();
    var discount = 0;
    var shippingDiscount = 0;
    var code = getCoupon().toUpperCase();
    var coupon = COUPONS[code];

    if (coupon && sub > 0) {
      if (coupon.type === "percent") {
        discount = A.roundMoney(Math.min(sub * coupon.value / 100, coupon.cap || Infinity));
      } else if (coupon.type === "flat" && sub >= (coupon.min || 0)) {
        discount = A.roundMoney(coupon.value);
      } else if (coupon.type === "shipping") {
        shippingDiscount = A.roundMoney(DELIVERY_FEE);
      }
    }

    var taxable = A.roundMoney(Math.max(0, sub - discount));
    var tax = A.roundMoney(taxable * TAX_RATE);
    var delivery = A.roundMoney(sub >= FREE_DELIVERY_ABOVE ? 0 : Math.max(0, DELIVERY_FEE - shippingDiscount));
    if (sub === 0) { tax = 0; delivery = 0; }

    var total = A.roundMoney(taxable + tax + delivery);
    return {
      subtotal: sub,
      discount: discount,
      shippingDiscount: shippingDiscount,
      tax: tax,
      delivery: delivery,
      total: total,
      coupon: coupon ? code : "",
      couponLabel: coupon ? coupon.label : ""
    };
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
          "<img src=\"" + A.escapeHtml(media.image) + "\" alt=\"" + A.escapeHtml(media.alt) + "\" loading=\"lazy\" width=\"72\" height=\"72\" data-fallback-name=\"" + A.escapeHtml(media.alt) + "\">" +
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
              "<div class=\"qty\">" +
                "<button type=\"button\" data-cart-dec=\"" + A.escapeHtml(line.key) + "\" aria-label=\"Decrease quantity of " + A.escapeHtml(line.name) + "\">−</button>" +
                "<span>" + line.qty + "</span>" +
                "<button type=\"button\" data-cart-inc=\"" + A.escapeHtml(line.key) + "\" aria-label=\"Increase quantity of " + A.escapeHtml(line.name) + "\">+</button>" +
              "</div>" +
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
          "<img class=\"cart-line-img\" src=\"" + A.escapeHtml(media.image) + "\" alt=\"" + A.escapeHtml(media.alt) + "\" loading=\"lazy\" width=\"120\" height=\"90\" data-fallback-name=\"" + A.escapeHtml(media.alt) + "\">" +
          "<div class=\"cart-line-body\">" +
            "<div class=\"cart-line-top\">" +
              "<div>" +
                "<h3 class=\"card-title\">" + A.escapeHtml(line.name) + "</h3>" +
                "<p class=\"card-text\">" + A.escapeHtml(line.size) + lineAddons(line) + (line.note ? " · " + A.escapeHtml(line.note) : "") + "</p>" +
              "</div>" +
              "<strong class=\"price\">" + A.formatPrice(A.roundMoney(line.unitPrice * line.qty)) + "</strong>" +
            "</div>" +
            "<div class=\"cart-line-actions\">" +
              "<div class=\"qty\">" +
                "<button type=\"button\" data-cart-dec=\"" + A.escapeHtml(line.key) + "\" aria-label=\"Decrease quantity\">−</button>" +
                "<span>" + line.qty + "</span>" +
                "<button type=\"button\" data-cart-inc=\"" + A.escapeHtml(line.key) + "\" aria-label=\"Increase quantity\">+</button>" +
              "</div>" +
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
        "<div class=\"summary-row\"><span>Tax (5%)</span><span>" + A.formatPrice(t.tax) + "</span></div>" +
        "<div class=\"summary-row\"><span>Delivery</span><span>" + (t.delivery === 0 ? "Free" : A.formatPrice(t.delivery)) + "</span></div>" +
        "<div class=\"summary-row total\"><span>Total</span><span>" + A.formatPrice(t.total) + "</span></div>" +
        "<button type=\"button\" class=\"btn btn-whatsapp btn-block btn-lg mt-md\" id=\"cartWhatsappButton\">" +
          "<svg class='wa-icon' viewBox='0 0 24 24' aria-hidden='true'><path d='M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z'/></svg>" +
          "Order on WhatsApp" +
        "</button>" +
        "<a class=\"btn btn-outline btn-block mt-sm\" href=\"checkout.html\">Continue to checkout</a>" +
        "<p class=\"form-note mt-sm text-center\">Free delivery on orders above " + A.formatPrice(FREE_DELIVERY_ABOVE) + ".</p>";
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
    document.addEventListener("click", function (e) {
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

    /* Bag thumbnails resolve against live menu data, so refresh them after
       Supabase hydration without delaying cart controls. */
    if (window.AureliaSupabase && typeof window.AureliaSupabase.onDataReady === "function") {
      window.AureliaSupabase.onDataReady(function () {
        renderMiniCart(document.getElementById("miniCart"));
        renderCartPage(document.getElementById("cartItems"));
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
