/* ==========================================================================
   AURELIA — WHATSAPP ORDERING (Supabase first, WhatsApp second)

   Reads the public restaurant settings from js/config.js. Every customer
   order path calls the create_order RPC first, then builds the WhatsApp
   message from the REAL order_no and server-confirmed totals, opens wa.me
   and hands off to order-success.html. No tokens or secrets live here.
   ========================================================================== */

(function () {
  "use strict";

  var win = typeof window !== "undefined" ? window : {};
  var doc = typeof document !== "undefined" ? document : null;
  var A = win.Aurelia || {};
  var config = win.AURELIA_CONFIG || {};
  var contact = config.contact || {};

  /* Emoji constants keep WhatsApp copy consistent. The image marker is only
     printed when the dish has a real public photo. */
  var E = { image: "\uD83D\uDDBC\uFE0F" };

  var WA_NUMBER = String(config.whatsappNumber || contact.whatsapp || "");
  var CURRENCY = String(config.currencySymbol || "Rs.");
  var RESTAURANT = String(config.restaurantName || "AURELIA");
  var BASE_URL = String(config.websiteBaseUrl || config.siteBaseUrl || "");
  var CHAT_URL = String((config.urls && config.urls.whatsapp) || "");

  var modal = null;
  var modalBody = null;
  var confirmButton = null;
  var currentConfirm = null;
  var lastTrigger = null;
  var directItems = [];
  var directBaseTotals = null;
  var placing = false;

  /* --------------------------------------------------------------------- */
  /* Storage helpers                                                        */
  /* --------------------------------------------------------------------- */

  function storeGet(key) {
    if (A.store && typeof A.store.get === "function") return A.store.get(key);
    try { return win.localStorage ? win.localStorage.getItem(key) : null; } catch (e) { return null; }
  }

  function storeSet(key, value) {
    if (A.store && typeof A.store.set === "function") { A.store.set(key, value); return; }
    try { if (win.localStorage) win.localStorage.setItem(key, value); } catch (e) { /* ignored */ }
  }

  function storeJson(key, fallback) {
    if (A.store && typeof A.store.json === "function") return A.store.json(key, fallback);
    var raw = storeGet(key);
    if (!raw) return fallback;
    try { return JSON.parse(raw); } catch (e) { return fallback; }
  }

  function pad(value, size) {
    var text = String(value);
    while (text.length < size) text = "0" + text;
    return text;
  }

  function toast(message, isError) {
    if (A.toast) A.toast(message, isError);
    else if (win.console) win.console.warn(message);
  }

  /* --------------------------------------------------------------------- */
  /* Formatting                                                             */
  /* --------------------------------------------------------------------- */

  function money(value) {
    var number = Number(value);
    if (!isFinite(number)) number = 0;
    var hasFraction = Math.abs(number - Math.round(number)) > 0.000001;
    return CURRENCY + " " + number.toLocaleString("en-US", {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2
    });
  }

  function formatDate(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) date = new Date();
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var hour = date.getHours();
    var suffix = hour >= 12 ? "PM" : "AM";
    hour = hour % 12;
    if (hour === 0) hour = 12;
    return pad(date.getDate(), 2) + " " + months[date.getMonth()] + " " + date.getFullYear() +
      ", " + hour + ":" + pad(date.getMinutes(), 2) + " " + suffix;
  }

  function absoluteImageUrl(path) {
    var value = String(path || "").trim();
    if (!value || /^(data|blob):/i.test(value)) return "";
    if (/^(https?:)?\/\//i.test(value)) return value;
    var base = BASE_URL.replace(/\/+$/, "");
    if (!base) return value;
    if (value.charAt(0) === "/") return base + value;
    return base + "/" + value.replace(/^\.\//, "");
  }

  /* Best-effort social preview: the first real dish photo from an order. */
  function firstOrderImage(order) {
    var items = (order && order.items) || [];
    for (var i = 0; i < items.length; i += 1) {
      var image = absoluteImageUrl(items[i] && items[i].image);
      if (image) return image;
    }
    return "";
  }

  function setOgImage(url) {
    if (!doc || !url || !/^https?:\/\//i.test(url)) return;
    var meta = doc.querySelector('meta[property="og:image"]');
    if (meta) meta.setAttribute("content", url);
  }

  function normalizePhone(value) {
    var digits = String(value || "").replace(/\D/g, "");
    if (digits.length === 14 && digits.slice(0, 4) === "0092") digits = "0" + digits.slice(4);
    if (digits.length === 12 && digits.slice(0, 2) === "92") digits = "0" + digits.slice(2);
    if (!/^03\d{9}$/.test(digits)) return "";
    /* One canonical stored format everywhere: 923XXXXXXXXX. */
    return "92" + digits.slice(1);
  }

  function cleanText(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  /* --------------------------------------------------------------------- */
  /* Order number, totals and persistence                                   */
  /* --------------------------------------------------------------------- */

  function generateOrderNumber(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) date = new Date();
    var stamp = String(date.getFullYear()) + pad(date.getMonth() + 1, 2) + pad(date.getDate(), 2);
    var key = "aurelia_order_number_" + stamp;
    var next = parseInt(storeGet(key), 10);
    if (!isFinite(next) || next < 0) next = 0;
    next += 1;
    storeSet(key, String(next));
    var prefix = String(config.orderNumberPrefix || "AUR");
    return prefix + "-" + stamp + "-" + pad(next, 4);
  }

  function calculateTotals(items) {
    var subtotal = (items || []).reduce(function (sum, line) {
      return sum + (Number(line.unitPrice) || 0) * (Number(line.qty) || 0);
    }, 0);
    var deliveryFee = Number(config.deliveryFee);
    if (!isFinite(deliveryFee)) deliveryFee = 0;
    var subtotalRounded = Math.round((subtotal + Number.EPSILON) * 100) / 100;
    return {
      subtotal: subtotalRounded,
      discount: 0,
      coupon: "",
      tax: 0,
      delivery: deliveryFee,
      total: Math.round((subtotalRounded + deliveryFee + Number.EPSILON) * 100) / 100
    };
  }

  /* Dine-in and takeaway never pay a delivery fee. Totals coming from the
     cart already include it, so remove that one component when needed. */
  function adjustedTotals(totals, type) {
    var source = totals || {};
    var result = {
      subtotal: Number(source.subtotal) || 0,
      discount: Number(source.discount) || 0,
      coupon: source.coupon || "",
      tax: Number(source.tax) || 0,
      delivery: Number(source.delivery) || 0,
      total: Number(source.total) || 0
    };
    if (type !== "Delivery" && result.delivery) {
      result.delivery = 0;
      result.total = A.roundMoney ? A.roundMoney(result.total - Number(source.delivery)) :
        Math.round((result.total - Number(source.delivery) + Number.EPSILON) * 100) / 100;
    }
    return result;
  }

  function saveOrder(order) {
    if (!order || !order.id) return false;
    var keys = ["aurelia_orders", "aurelia_whatsapp_orders"];
    keys.forEach(function (key) {
      var orders = storeJson(key, []);
      if (!Array.isArray(orders)) orders = [];
      orders = orders.filter(function (entry) { return entry && entry.id !== order.id; });
      orders.unshift(order);
      storeSet(key, JSON.stringify(orders.slice(0, 60)));
    });
    return true;
  }

  function createOrder(items, customer, totals, options) {
    var settings = options || {};
    var chosenTotals = totals || calculateTotals(items);
    var type = customer.type || "Delivery";
    return {
      id: generateOrderNumber(),
      placedAt: new Date().toISOString(),
      type: type,
      status: "Confirmed",
      channel: "whatsapp",
      items: items || [],
      totals: chosenTotals,
      customer: {
        name: cleanText(customer.name),
        phone: normalizePhone(customer.phone) || cleanText(customer.phone),
        email: cleanText(customer.email),
        address: cleanText(customer.address),
        city: cleanText(customer.city),
        pincode: cleanText(customer.pincode),
        note: cleanText(customer.note)
      },
      payment: settings.payment || "Cash on Delivery",
      time: settings.time || "ASAP",
      eta: type === "Delivery" ? 35 : (type === "Takeaway" ? 20 : 25)
    };
  }

  /* --------------------------------------------------------------------- */
  /* Message                                                                */
  /* --------------------------------------------------------------------- */

  function buildOrderMessage(order) {
    if (!order) return "";
    var customer = order.customer || {};
    var totals = order.totals || calculateTotals(order.items);
    var lines = [];

    lines.push("🍽️ *NEW ORDER* - " + RESTAURANT);
    lines.push("🧾 Order No: " + (order.id || (String(config.orderNumberPrefix || "AUR") + "-PENDING")));
    lines.push("📅 " + formatDate(order.placedAt));
    lines.push("");

    lines.push("👤 *Customer*");
    lines.push("Name: " + (cleanText(customer.name) || "—"));
    lines.push("Phone: " + (cleanText(customer.phone) || "—"));
    lines.push("Type: " + (cleanText(order.type) || "Delivery"));
    lines.push("Address: " + (cleanText(customer.address) || "Not required"));
    lines.push("");

    lines.push("🛒 *Items*");
    var items = order.items || [];
    if (!items.length) {
      lines.push("No items in this order.");
    } else {
      items.forEach(function (line, index) {
        var qty = Number(line.qty) || 0;
        var unit = Number(line.unitPrice) || 0;
        var lineTotal = Math.round((unit * qty + Number.EPSILON) * 100) / 100;
        lines.push((index + 1) + ") *" + (cleanText(line.name) || "Dish") + "*");
        if (cleanText(line.size) && cleanText(line.size) !== "Regular") {
          lines.push("   Size: " + cleanText(line.size));
        }
        if (line.addons && line.addons.length) {
          lines.push("   Add-ons: " + cleanText(line.addons.join(", ")));
        }
        lines.push("   Qty: " + qty + " x " + money(unit) + " = " + money(lineTotal));
        if (cleanText(line.note)) lines.push("   Note: " + cleanText(line.note));
        var image = absoluteImageUrl(line.image);
        /* Real public photos only. Branded SVG placeholders are for the site,
           never for the kitchen's WhatsApp message. */
        if (image) lines.push("   " + E.image + " " + image);
        lines.push("");
      });
    }

    lines.push("💰 Subtotal: " + money(totals.subtotal));
    lines.push("🚚 Delivery: " + money(totals.delivery));
    lines.push("🎟️ Discount: - " + money(totals.discount || 0));
    if (Number(totals.tax) > 0) lines.push("🧾 Tax: " + money(totals.tax));
    lines.push("✅ *TOTAL: " + money(totals.total) + "*");
    lines.push("");
    lines.push("💳 Payment: " + (cleanText(order.payment) || "Cash on Delivery"));
    lines.push("📝 Notes: " + (cleanText(customer.note) || "—"));

    return lines.join("\n");
  }

  function sendOrderToWhatsApp(order) {
    if (!WA_NUMBER) {
      toast("WhatsApp number is missing from js/config.js.", true);
      return "";
    }
    var message = buildOrderMessage(order);
    var url = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(message);
    saveOrder(order);

    /* A real link click is more reliable than window.open(): on mobile it
       opens the WhatsApp app, on desktop it opens WhatsApp Web, and it does
       not replace this page before the success screen is shown. */
    if (doc && doc.body) {
      var link = doc.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.style.display = "none";
      doc.body.appendChild(link);
      link.click();
      doc.body.removeChild(link);
    }
    return url;
  }

  /* --------------------------------------------------------------------- */
  /* Shared modal                                                           */
  /* --------------------------------------------------------------------- */

  function whatsappIcon() {
    return '<svg class="wa-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path d="M12.04 2C6.5 2 2.1 6.4 2.1 11.94c0 1.75.46 3.46 1.34 4.96L2 22l5.25-1.38c1.5.78 3.17 1.19 4.79 1.19 5.54 0 10.04-4.4 10.04-9.94C22.08 6.4 17.58 2 12.04 2Zm5.83 14.09c-.25.69-1.44 1.32-1.99 1.4-.53.08-1.06.12-1.72-.11-.4-.15-.91-.3-1.56-.58-2.75-1.19-4.54-3.95-4.67-4.14-.13-.19-1.11-1.48-1.11-2.83 0-1.34.7-2 .95-2.27.25-.27.55-.34.73-.34.19 0 .37 0 .53.01.17.01.4-.06.62.48.23.55.79 1.92.86 2.06.07.14.12.3.02.49-.1.19-.14.28-.28.43-.14.15-.29.34-.42.45-.14.14-.28.29-.12.57.16.28.72 1.19 1.55 1.93 1.06.95 1.96 1.24 2.24 1.38.28.14.44.12.6-.07.17-.19.68-.79.86-1.06.18-.27.36-.22.61-.13.25.08 1.6.75 1.87.89.27.13.45.2.52.31.07.1.07.6-.18 1.29Z"/>' +
      '</svg>';
  }

  function injectStyles() {
    if (!doc || doc.getElementById("aurelia-whatsapp-styles")) return;
    var link = doc.createElement("link");
    link.id = "aurelia-whatsapp-styles";
    link.rel = "stylesheet";
    link.href = "css/whatsapp.css";
    (doc.head || doc.documentElement).appendChild(link);
  }

  function setButtonLoading(button, loading, label) {
    if (!button) return;
    if (loading) {
      if (button.dataset.loading === "true") return;
      button.dataset.loading = "true";
      button.classList.add("is-loading");
      if (!button.dataset.originalHtml) button.dataset.originalHtml = button.innerHTML;
      var isFloat = button.classList.contains("wa-float");
      var text = label || "Opening WhatsApp...";
      button.innerHTML = isFloat
        ? '<span class="wa-spinner" aria-hidden="true"></span>'
        : '<span class="wa-spinner" aria-hidden="true"></span><span>' + escapeHtml(text) + '</span>';
      if (button.disabled !== undefined && button.tagName !== "A") button.disabled = true;
      button.setAttribute("aria-busy", "true");
    } else {
      button.dataset.loading = "false";
      button.classList.remove("is-loading");
      if (button.dataset.originalHtml) {
        button.innerHTML = button.dataset.originalHtml;
        delete button.dataset.originalHtml;
      }
      if (button.disabled !== undefined && button.tagName !== "A") button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  }

  function bindButtonEffects() {
    if (!doc) return;
    doc.addEventListener("pointerdown", function (event) {
      var button = event.target.closest(".btn-whatsapp");
      if (!button) return;
      var rect = button.getBoundingClientRect();
      var size = Math.max(rect.width, rect.height);
      var ripple = doc.createElement("span");
      ripple.className = "wa-ripple";
      ripple.style.width = ripple.style.height = size + "px";
      ripple.style.left = (event.clientX - rect.left - size / 2) + "px";
      ripple.style.top = (event.clientY - rect.top - size / 2) + "px";
      button.appendChild(ripple);
      ripple.addEventListener("animationend", function () { ripple.remove(); });
    });
  }

  function addFloatingButton() {
    if (!doc || !doc.body || doc.getElementById("waFloat")) return;
    var anchor = doc.createElement("a");
    anchor.id = "waFloat";
    anchor.className = "wa-float";
    anchor.href = CHAT_URL || ("https://wa.me/" + WA_NUMBER);
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.setAttribute("aria-label", "Chat with " + RESTAURANT + " on WhatsApp");
    anchor.innerHTML = whatsappIcon() + '<span class="wa-float-label">Chat with us on WhatsApp</span>';
    anchor.addEventListener("pointerenter", function () { anchor.classList.add("is-engaged"); });
    anchor.addEventListener("focus", function () { anchor.classList.add("is-engaged"); });
    anchor.addEventListener("click", function (event) {
      if (anchor.dataset.loading === "true") { event.preventDefault(); return; }
      event.preventDefault();
      var href = anchor.href;
      setButtonLoading(anchor, true);
      window.setTimeout(function () {
        setButtonLoading(anchor, false);
        window.open(href, "_blank", "noopener,noreferrer");
      }, 1000);
    });
    doc.body.appendChild(anchor);
  }

  function buildModal() {
    if (!doc || doc.getElementById("whatsappOrderModal")) return;
    var wrapper = doc.createElement("div");
    wrapper.className = "modal wa-modal";
    wrapper.id = "whatsappOrderModal";
    wrapper.setAttribute("role", "dialog");
    wrapper.setAttribute("aria-modal", "true");
    wrapper.setAttribute("aria-labelledby", "waModalTitle");
    wrapper.hidden = true;
    wrapper.innerHTML = '' +
      '<div class="modal-backdrop" data-wa-close></div>' +
      '<div class="modal-dialog wa-dialog">' +
        '<div class="modal-header">' +
          '<div>' +
            '<span class="wa-kicker">' + whatsappIcon() + 'WhatsApp order</span>' +
            '<h2 id="waModalTitle">Order on WhatsApp</h2>' +
          '</div>' +
          '<button class="modal-close" type="button" data-wa-close aria-label="Close WhatsApp order">×</button>' +
        '</div>' +
        '<div class="modal-body" id="waModalBody"></div>' +
        '<div class="modal-footer">' +
          '<button class="btn btn-outline" type="button" data-wa-close>Cancel</button>' +
          '<button class="btn btn-whatsapp" type="button" id="waConfirm">' + whatsappIcon() + 'Open WhatsApp</button>' +
        '</div>' +
      '</div>';
    doc.body.appendChild(wrapper);

    modal = wrapper;
    modalBody = doc.getElementById("waModalBody");
    confirmButton = doc.getElementById("waConfirm");

    wrapper.addEventListener("click", function (event) {
      if (event.target.closest("[data-wa-close]")) closeModal();
    });
    confirmButton.addEventListener("click", function () {
      if (typeof currentConfirm === "function") currentConfirm();
    });
    doc.addEventListener("keydown", function (event) {
      if (!modal || !modal.classList.contains("is-open")) return;
      if (event.key === "Escape") { closeModal(); return; }
      if (event.key !== "Tab") return;
      var focusable = modal.querySelectorAll('button, input, select, textarea, a[href]');
      var visible = [];
      for (var i = 0; i < focusable.length; i += 1) {
        if (!focusable[i].disabled && focusable[i].offsetParent !== null) visible.push(focusable[i]);
      }
      if (!visible.length) return;
      var first = visible[0];
      var last = visible[visible.length - 1];
      if (event.shiftKey && doc.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && doc.activeElement === last) { event.preventDefault(); first.focus(); }
    });
  }

  function openModal(html, onConfirm) {
    buildModal();
    if (!modal || !modalBody) return;
    lastTrigger = doc.activeElement;
    currentConfirm = onConfirm;
    /* One persistent in-modal message for RPC/network failures. It sits below
       the form and never replaces the customer's typed details. */
    modalBody.innerHTML = html +
      '<p class="wa-error wa-form-error" id="waFormError" role="alert" hidden></p>';
    modal.hidden = false;
    modal.classList.add("is-open");
    doc.body.classList.add("modal-open");
    syncAddressVisibility();

    var firstField = modalBody.querySelector("input, select, textarea");
    if (firstField) firstField.focus();
    else if (confirmButton) confirmButton.focus();
  }

  function closeModal(force) {
    if (!modal || (placing && force !== true)) return;
    modal.classList.remove("is-open");
    modal.hidden = true;
    doc.body.classList.remove("modal-open");
    currentConfirm = null;
    if (lastTrigger && typeof lastTrigger.focus === "function") lastTrigger.focus();
  }

  function formValue(id) {
    var field = doc.getElementById(id);
    return field ? String(field.value || "").trim() : "";
  }

  function checkedValue(name) {
    var field = doc.querySelector('input[name="' + name + '"]:checked');
    return field ? field.value : "Delivery";
  }

  function setError(id, message) {
    var field = doc.getElementById(id);
    if (field) field.textContent = message || "";
  }

  function setModalError(message) {
    var box = doc.getElementById("waFormError");
    if (!box) return;
    box.textContent = message || "";
    box.hidden = !message;
  }

  function clearModalError() {
    setModalError("");
  }

  function syncAddressVisibility() {
    var wrap = doc.getElementById("waAddressWrap");
    if (!wrap) return;
    wrap.hidden = checkedValue("waOrderType") !== "Delivery";
  }

  function summaryHtml(items, totals) {
    var lines = (items || []).map(function (line) {
      var photo = A.imageSrc ? A.imageSrc(line.image, line.name) : (line.image || "");
      return '<div class="summary-row wa-line"><img class="dish-photo" src="' + escapeHtml(photo) +
        '" alt="' + escapeHtml(line.name) + '" width="44" height="44" loading="lazy" style="width:44px;height:44px;object-fit:cover;border-radius:10px;flex:none">' +
        '<span style="flex:1;min-width:0">' + escapeHtml(line.name) + ' × ' + (Number(line.qty) || 0) +
        '</span><span>' + money((Number(line.unitPrice) || 0) * (Number(line.qty) || 0)) + '</span></div>';
    }).join("");
    return '' +
      '<div class="wa-summary" id="waSummary">' +
        '<h3>' + (items || []).length + ' item' + ((items || []).length === 1 ? '' : 's') + ' in this order</h3>' +
        (lines || '<p class="form-note">Add a dish before ordering.</p>') +
        '<hr class="divider mt-sm mb-sm">' +
        '<div class="summary-row"><span>Subtotal</span><span>' + money(totals.subtotal) + '</span></div>' +
        '<div class="summary-row"><span>Delivery</span><span>' + money(totals.delivery) + '</span></div>' +
        (Number(totals.discount) > 0 ? '<div class="summary-row"><span>Discount</span><span>− ' + money(totals.discount) + '</span></div>' : '') +
        (Number(totals.tax) > 0 ? '<div class="summary-row"><span>Tax</span><span>' + money(totals.tax) + '</span></div>' : '') +
        '<div class="summary-row total"><span>Total</span><span>' + money(totals.total) + '</span></div>' +
      '</div>';
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function confirmNote() {
    return '<p class="wa-confirm-note">' + whatsappIcon() +
      '<span>Your order will open in WhatsApp. Press Send there to confirm.</span></p>';
  }

  function validateCustomer(customer) {
    var errors = {};
    if (cleanText(customer.name).length < 2) errors.name = "Enter your name.";
    if (!normalizePhone(customer.phone)) errors.phone = "Use a Pakistani number like 03XX XXXXXXX.";
    if (customer.type === "Delivery" && cleanText(customer.address).length < 5) {
      errors.address = "Enter a delivery address.";
    }
    return { ok: Object.keys(errors).length === 0, errors: errors };
  }

  /* --------------------------------------------------------------------- */
  /* Supabase create_order — the ONLY way a customer order is persisted      */
  /* --------------------------------------------------------------------- */

  function apiOrderType(type) {
    var lower = String(type || "delivery").toLowerCase();
    if (lower === "dine-in" || lower === "dine_in") return "dine_in";
    if (lower === "takeaway" || lower === "pickup") return "takeaway";
    return "delivery";
  }

  function displayOrderType(type) {
    var lower = String(type || "delivery").toLowerCase();
    if (lower === "dine-in" || lower === "dine_in") return "Dine-in";
    if (lower === "takeaway" || lower === "pickup") return "Takeaway";
    return "Delivery";
  }

  function number(value_) {
    var parsed = Number(value_);
    return isFinite(parsed) ? parsed : 0;
  }

  function currentCoupon() {
    if (A.cart && typeof A.cart.coupon === "function") return cleanText(A.cart.coupon());
    return "";
  }

  function resolvedCoupon(coupon) {
    return coupon === undefined || coupon === null ? currentCoupon() : cleanText(coupon);
  }

  /* Exactly the payload shape used by checkout.html. Prices are recalculated
     by the RPC from menu_items; the browser sends ids and quantities only. */
  function buildRpcPayload(items, customer, coupon) {
    var type = apiOrderType(customer && customer.type);
    var phone = normalizePhone(customer && customer.phone) || cleanText(customer && customer.phone);
    if (!phone) throw new Error("Use a Pakistani number like 03XX XXXXXXX.");

    var lines = (items || []).map(function (line) {
      var id = String((line && (line.id || line.menu_item_id)) || "");
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
        throw new Error("Your bag has an old item. Please clear it and add dishes from the menu again.");
      }
      var qty = Number(line.qty != null ? line.qty : line.quantity);
      if (!isFinite(qty) || qty < 1 || qty > 20) {
        throw new Error("Please use a quantity between 1 and 20 for each dish.");
      }
      return { menu_item_id: id, quantity: Math.floor(qty) };
    });
    if (!lines.length) throw new Error("Add a dish before ordering on WhatsApp.");

    var code = resolvedCoupon(coupon);
    var notes = cleanText(customer && customer.note);
    /* orders has no coupon_code column; the owner dashboard reads the real
       code back out of notes, exactly as checkout.js does. */
    if (code) notes = (notes ? notes + " · " : "") + "Coupon: " + code;

    return {
      customer_name: cleanText(customer && customer.name),
      customer_phone: phone,
      order_type: type,
      address: type === "delivery" ? cleanText(customer && customer.address) : "",
      notes: notes,
      payment_method: "cod",
      coupon_code: code,
      source: "whatsapp",
      items: lines
    };
  }

  /* Turn the RPC reply into the local order used by the message and success
     page. order_no and every total come from the database, never the cart. */
  function serverOrder(result, customer, items, coupon) {
    var menu = win.AureliaMenu || {};
    var type = displayOrderType(customer && customer.type);
    var lines = (items || []).map(function (line) {
      var live = menu && typeof menu.find === "function" ? menu.find(line.id) : null;
      var rawImage = live ? (live.image || "") : (line.image || "");
      var realImage = A.hasRealImage ? A.hasRealImage(rawImage) : Boolean(absoluteImageUrl(rawImage));
      return {
        key: line.key,
        id: line.id,
        name: live ? live.name : (line.name || "Dish"),
        unitPrice: live ? number(live.price) : number(line.unitPrice),
        qty: number(line.qty != null ? line.qty : line.quantity),
        size: line.size || "Regular",
        addons: line.addons || [],
        note: line.note || "",
        image: realImage ? rawImage : "",
        category: live ? live.category : line.category
      };
    });

    return {
      id: result.order_no,
      order_no: result.order_no,
      placedAt: new Date().toISOString(),
      type: type,
      status: "Confirmed",
      channel: "whatsapp",
      source: "whatsapp",
      items: lines,
      totals: {
        subtotal: number(result.subtotal),
        discount: number(result.discount),
        coupon: resolvedCoupon(coupon),
        tax: number(result.tax),
        delivery: number(result.delivery_fee),
        total: number(result.total)
      },
      customer: {
        name: cleanText(customer && customer.name),
        phone: normalizePhone(customer && customer.phone) || cleanText(customer && customer.phone),
        email: cleanText(customer && customer.email),
        address: apiOrderType(customer && customer.type) === "delivery" ? cleanText(customer && customer.address) : "",
        city: cleanText(customer && customer.city),
        pincode: cleanText(customer && customer.pincode),
        note: cleanText(customer && customer.note)
      },
      payment: "Cash on delivery (COD)",
      payment_method: "cod",
      time: cleanText(customer && customer.time) || "ASAP",
      eta: type === "Delivery" ? 35 : (type === "Takeaway" ? 20 : 25)
    };
  }

  /* Save first. WhatsApp is opened only after create_order succeeds. */
  function persistWhatsappOrder(details) {
    if (placing) return;
    var settings = details || {};
    var items = settings.items || [];
    if (!items.length) {
      setModalError("Add a dish before ordering on WhatsApp.");
      return;
    }

    var helper = win.AureliaSupabase;
    if (!helper || typeof helper.whenReady !== "function" || !helper.isConfigured()) {
      setModalError("Ordering is unavailable right now. Please try again in a moment.");
      return;
    }

    var payload;
    try {
      payload = buildRpcPayload(items, settings.customer || {}, settings.coupon);
    } catch (error) {
      setModalError(error && error.message ? error.message : "Please check your details and try again.");
      return;
    }

    placing = true;
    clearModalError();
    setButtonLoading(confirmButton, true, "Saving order...");

    helper.whenReady().then(function (client) {
      return helper.withTimeout(client.rpc("create_order", { payload: payload }), "create_order", 15000);
    }).then(function (result) {
      if (result && result.error) throw result.error;
      var data = result && result.data;
      if (typeof data === "string") data = JSON.parse(data);
      if (Array.isArray(data)) data = data[0];
      if (!data || !data.order_no || data.total === undefined) {
        throw new Error("We could not confirm your order. Please try again.");
      }

      var order = serverOrder(data, settings.customer || {}, items, settings.coupon);
      saveOrder(order);
      openSavedOrder(order, settings.clearCart === true, "Opening WhatsApp...");
    }).catch(function (error) {
      console.error("[AURELIA][WhatsApp] create_order failed:", error);
      setButtonLoading(confirmButton, false);
      var message = helper.friendlyError ? helper.friendlyError(error)
        : "We could not save your order. Please try again.";
      setModalError(message);
      placing = false;
    });
  }

  function customerFormHtml() {
    return '' +
      '<div class="wa-grid">' +
        '<label class="form-field"><span>Full name</span>' +
          '<input class="input" id="waCustomerName" type="text" autocomplete="name" placeholder="e.g. Ali &amp; Sons">' +
          '<span class="wa-error" id="waNameError"></span></label>' +
        '<label class="form-field"><span>Phone number</span>' +
          '<input class="input" id="waCustomerPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="03XX XXXXXXX">' +
          '<span class="wa-error" id="waPhoneError"></span></label>' +
        '<div class="form-field wa-span-2"><span>Order type</span>' +
          '<div class="choice-grid">' +
            '<label class="choice"><span><input type="radio" name="waOrderType" value="Dine-in"><strong>Dine-in</strong></span></label>' +
            '<label class="choice"><span><input type="radio" name="waOrderType" value="Takeaway"><strong>Takeaway</strong></span></label>' +
            '<label class="choice"><span><input type="radio" name="waOrderType" value="Delivery" checked><strong>Delivery</strong></span></label>' +
          '</div></div>' +
        '<label class="form-field wa-span-2" id="waAddressWrap"><span>Delivery address</span>' +
          '<input class="input" id="waCustomerAddress" type="text" autocomplete="street-address" placeholder="House, street, city">' +
          '<span class="wa-error" id="waAddressError"></span></label>' +
        '<label class="form-field wa-span-2"><span>Notes for the kitchen (optional)</span>' +
          '<input class="input" id="waNotes" type="text" placeholder="e.g. Less spicy please">' +
          '</label>' +
      '</div>';
  }

  /* Used only for orders that are ALREADY in Supabase (checkout.html calls
     create_order itself). It never writes to the database a second time. */
  function openSavedOrder(order, clearCart, label) {
    setButtonLoading(confirmButton, false);
    setButtonLoading(confirmButton, true, label || "Opening WhatsApp...");
    win.setTimeout(function () {
      var url = sendOrderToWhatsApp(order);
      if (!url) {
        setButtonLoading(confirmButton, false);
        setModalError("WhatsApp is not configured. Please contact the restaurant.");
        placing = false;
        return;
      }
      setButtonLoading(confirmButton, false);
      placing = false;
      closeModal(true);
      if (clearCart && A.cart && typeof A.cart.clear === "function") A.cart.clear();
      win.setTimeout(function () {
        var href = "order-success.html?id=" + encodeURIComponent(order.id);
        var photo = firstOrderImage(order);
        if (photo) href += "&img=" + encodeURIComponent(photo);
        win.location.href = href;
      }, 200);
    }, 800);
  }

  function finishOrder(order, clearCart) {
    if (placing) return;
    placing = true;
    openSavedOrder(order, clearCart, "Opening WhatsApp...");
  }

  function openDirectOrder(options) {
    var settings = options || {};
    var items = settings.items || [];
    if (!items.length) {
      toast("Add a dish before ordering on WhatsApp.", true);
      return;
    }
    var baseTotals = settings.totals || calculateTotals(items);
    directItems = items;
    directBaseTotals = baseTotals;
    var html = summaryHtml(items, baseTotals) + customerFormHtml() + confirmNote();

    openModal(html, function () {
      var customer = {
        name: formValue("waCustomerName"),
        phone: formValue("waCustomerPhone"),
        type: checkedValue("waOrderType"),
        address: formValue("waCustomerAddress"),
        note: formValue("waNotes")
      };
      var result = validateCustomer(customer);
      setError("waNameError", result.errors.name);
      setError("waPhoneError", result.errors.phone);
      setError("waAddressError", result.errors.address);
      clearModalError();

      if (!result.ok) {
        var firstId = result.errors.name ? "waCustomerName" : (result.errors.phone ? "waCustomerPhone" : "waCustomerAddress");
        var first = doc.getElementById(firstId);
        if (first) first.focus();
        setModalError("Please check the highlighted fields.");
        return;
      }

      /* Save in Supabase first. The cart is left untouched until this works. */
      persistWhatsappOrder({
        items: items,
        customer: customer,
        coupon: settings.clearCart === true ? currentCoupon() : "",
        clearCart: settings.clearCart === true
      });
    });
  }

  function openCheckoutConfirmation(order) {
    if (!order) return;
    var html = summaryHtml(order.items, order.totals) + confirmNote();
    openModal(html, function () { finishOrder(order, true); });
  }

  /* --------------------------------------------------------------------- */
  /* Item / cart / checkout hooks                                           */
  /* --------------------------------------------------------------------- */

  function findMenuItem(id) {
    var menu = win.AureliaMenu || {};
    if (typeof menu.find === "function") {
      var found = menu.find(id);
      if (found) return found;
    }
    var items = menu.items || win.AURELIA_MENU || [];
    for (var i = 0; i < items.length; i += 1) {
      if (items[i].id === id) return items[i];
    }
    return null;
  }

  function itemFromButton(button) {
    var id = button.getAttribute("data-whatsapp-item");
    var item = findMenuItem(id);
    if (!item) {
      toast("That dish is not available right now.", true);
      return null;
    }

    /* Read the choices from the button's own form/card so a dish detail page
       sends the selected size, add-ons, note and quantity, not a global qty. */
    var scope = button.closest("form, .dish-card, .item-detail, .modal-dialog") || doc;
    function fieldValue(selector) {
      var field = scope.querySelector ? scope.querySelector(selector) : null;
      return field ? String(field.value || "").trim() : "";
    }

    var size = button.getAttribute("data-size") || fieldValue('[name="size"]') || "Regular";
    var addonsRaw = button.getAttribute("data-addons") || "";
    if (!addonsRaw && scope.querySelectorAll) {
      addonsRaw = Array.prototype.map.call(scope.querySelectorAll('[name="addons"]:checked'), function (input) {
        return input.value;
      }).join(",");
    }
    var addons = addonsRaw.split(",").map(function (value) { return value.trim(); }).filter(Boolean);
    var note = button.getAttribute("data-note") || fieldValue('[name="note"]') || "";
    var qty = parseInt(button.getAttribute("data-wa-qty") || fieldValue('[name="qty"]') || "1", 10);
    if (!isFinite(qty) || qty < 1) qty = 1;
    qty = Math.min(qty, 20);

    var cartApi = A.cart || {};
    var unit = Number(item.price) || 0;
    if (cartApi.sizePrices && cartApi.sizePrices[size] != null) unit += Number(cartApi.sizePrices[size]);
    addons.forEach(function (addon) {
      if (cartApi.addonPrices && cartApi.addonPrices[addon] != null) unit += Number(cartApi.addonPrices[addon]);
    });
    unit = A.roundMoney ? A.roundMoney(unit) : Math.round(unit * 100) / 100;

    return {
      key: "wa::" + item.id + "::" + size + "::" + addons.slice().sort().join(","),
      id: item.id,
      name: item.name,
      image: item.image,
      alt: item.alt,
      category: item.category,
      unitPrice: unit,
      size: size,
      addons: addons,
      note: note,
      qty: qty
    };
  }

  function bindActions() {
    if (!doc) return;
    doc.addEventListener("change", function (event) {
      if (!event.target || event.target.name !== "waOrderType") return;
      syncAddressVisibility();
      var summaryBox = doc.getElementById("waSummary");
      if (summaryBox && directBaseTotals) {
        summaryBox.outerHTML = summaryHtml(directItems, adjustedTotals(directBaseTotals, event.target.value));
      }
    });

    doc.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== "function") return;

      var itemButton = target.closest("[data-whatsapp-item]");
      if (itemButton) {
        event.preventDefault();
        var line = itemFromButton(itemButton);
        if (line) openDirectOrder({ items: [line], clearCart: false });
        return;
      }

      if (target.closest("#cartWhatsappButton") || target.closest("[data-cart-whatsapp]")) {
        event.preventDefault();
        if (!A.cart || typeof A.cart.getCart !== "function") return;
        openDirectOrder({
          items: A.cart.getCart(),
          totals: A.cart.totals(),
          clearCart: true
        });
        return;
      }

      if (target.closest("#checkoutWhatsappButton")) {
        event.preventDefault();
        /* Legacy hook (and any restored markup): never open WhatsApp from a
           browser-only order. Checkout's own handler saves via create_order. */
        if (!win.AureliaCheckout || typeof win.AureliaCheckout.placeOrder !== "function") {
          toast("Checkout is still loading. Try again in a moment.", true);
          return;
        }
        win.AureliaCheckout.placeOrder();
      }
    });
  }

  function getQueryParam(name) {
    var query = String((win.location && win.location.search) || "").replace(/^\?/, "");
    var pairs = query.split("&");
    for (var i = 0; i < pairs.length; i += 1) {
      var pair = pairs[i].split("=");
      if (decodeURIComponent(pair[0]) === name) return decodeURIComponent((pair[1] || "").replace(/\+/g, " "));
    }
    return "";
  }

  /* If a browser blocks the new tab, the customer can open WhatsApp again
     from the success page without losing the saved order. */
  function hydrateSuccessPage() {
    if (!doc || !/order-success\.html/i.test(String((win.location && win.location.pathname) || ""))) return;
    var id = getQueryParam("id");
    if (!id) return;

    var orders = storeJson("aurelia_whatsapp_orders", []);
    if (!Array.isArray(orders) || !orders.length) orders = storeJson("aurelia_orders", []);
    if (!Array.isArray(orders)) return;

    var order = null;
    for (var i = 0; i < orders.length; i += 1) {
      if (orders[i] && orders[i].id === id) { order = orders[i]; break; }
    }
    setOgImage(firstOrderImage(order) || getQueryParam("img"));

    if (!order) return;

    var wrap = doc.getElementById("waSuccessWrap");
    if (wrap) wrap.hidden = false;
    var link = doc.getElementById("waReopenLink");
    if (link) {
      link.href = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(buildOrderMessage(order));
      link.hidden = false;
    }
    var note = doc.getElementById("waSuccessNote");
    if (note) {
      note.textContent = "WhatsApp did not open? Use the button above to resend order " + order.id + ".";
      note.hidden = false;
    }
  }

  function dispatchReady() {
    if (!doc) return;
    if (typeof CustomEvent === "function") {
      doc.dispatchEvent(new CustomEvent("aurelia:whatsapp-ready"));
      return;
    }
    var event = doc.createEvent("CustomEvent");
    event.initCustomEvent("aurelia:whatsapp-ready", false, false, null);
    doc.dispatchEvent(event);
  }

  function boot() {
    injectStyles();
    addFloatingButton();
    buildModal();
    bindActions();
    bindButtonEffects();
    hydrateSuccessPage();
    dispatchReady();
  }

  win.AureliaWhatsApp = {
    buildOrderMessage: buildOrderMessage,
    sendOrderToWhatsApp: sendOrderToWhatsApp,
    generateOrderNumber: generateOrderNumber,
    absoluteImageUrl: absoluteImageUrl,
    firstOrderImage: firstOrderImage,
    setOgImage: setOgImage,
    E: E,
    normalizePhone: normalizePhone,
    validateCustomer: validateCustomer,
    calculateTotals: calculateTotals,
    createOrder: createOrder,
    saveOrder: saveOrder,
    buildRpcPayload: buildRpcPayload,
    serverOrder: serverOrder,
    persistWhatsappOrder: persistWhatsappOrder,
    openDirectOrder: openDirectOrder,
    openCheckoutConfirmation: openCheckoutConfirmation,
    whatsappIcon: whatsappIcon
  };

  if (!doc || doc.readyState === "loading") {
    if (doc) doc.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
