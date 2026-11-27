/* ==========================================================================
   AURELIA — CHECKOUT CONTROLLER

   Prices never come from this file. The form collects the customer's details
   and item ids/quantities only, then Supabase's create_order(payload) RPC
   recalculates every amount. Its order_no and totals are the single source of
   truth for the success page and the WhatsApp confirmation message.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.Aurelia;
  var DT = window.AureliaDateTime;
  if (!A) { console.error("Aurelia checkout.js requires main.js."); return; }
  if (!DT) { console.error("Aurelia checkout.js requires datetime.js."); return; }

  var form = document.getElementById("checkoutForm");
  var summaryBox = document.getElementById("checkoutSummary");
  var placing = false;

  function selectedOrderType() {
    var checked = document.querySelector('input[name="orderType"]:checked');
    var lower = String((checked && checked.value) || "Delivery").toLowerCase();
    if (lower === "dine-in" || lower === "dine_in") return "dine_in";
    if (lower === "takeaway" || lower === "pickup") return "takeaway";
    return "delivery";
  }

  function renderSummary() {
    if (!summaryBox) return;
    var cart = A.cart.getCart();
    if (!cart.length) {
      summaryBox.innerHTML =
        '<div class="empty-state text-center">' +
          '<h3>Your bag is empty</h3>' +
          '<p class="body-copy">Add a few dishes before checking out.</p>' +
          '<a class="btn btn-gold mt-md" href="menu.html">Browse the menu</a>' +
        '</div>';
      return;
    }
    /* Same calculation as create_order(): menu price × quantity, delivery only
       for delivery orders and the database coupon. The RPC still confirms it. */
    var t = A.cart.totals(selectedOrderType());
    var lines = cart.map(function (line) {
      var price = Number(line.unitPrice) || 0;
      return '<div class="summary-row checkout-line">' +
        '<img class="dish-photo" src="' + A.escapeHtml(A.imageSrc(line.image, line.name)) + '" alt="' + A.escapeHtml(line.name) + '" ' +
          'width="56" height="56" loading="lazy" data-fallback-name="' + A.escapeHtml(line.name) + '">' +
        '<span>' + A.escapeHtml(line.name) + ' <span class="text-muted">× ' + A.clampQty(line.qty) + '</span></span>' +
        '<span>' + A.formatPrice(A.roundMoney(price * A.clampQty(line.qty))) + '</span></div>';
    }).join("");

    summaryBox.innerHTML =
      '<h2 class="card-title mb-md" style="font-size:1.4rem">Your order</h2>' +
      '<div class="checkout-lines">' + lines + '</div>' +
      '<hr class="divider mt-md mb-md">' +
      '<div class="summary-row"><span>Subtotal</span><span>' + A.formatPrice(t.subtotal) + '</span></div>' +
      (t.discount ? '<div class="summary-row"><span>Coupon ' + A.escapeHtml(t.coupon) + '</span><span>−' + A.formatPrice(t.discount) + '</span></div>' : '') +
      '<div class="summary-row"><span>Delivery</span><span>' + (t.delivery === 0 ? 'Not applicable' : A.formatPrice(t.delivery)) + '</span></div>' +
      '<div class="summary-row total"><span>Estimated total</span><span>' + A.formatPrice(t.total) + '</span></div>' +
      '<p class="form-note mt-sm">Final prices are confirmed by the restaurant when you place the order.</p>';
    A.bindImageFallbacks(summaryBox);
  }

  function syncType() {
    var type = document.querySelector('input[name="orderType"]:checked');
    var needAddress = type && type.value === "Delivery";
    var addressBox = document.getElementById("addressFields");
    if (addressBox) addressBox.hidden = !needAddress;
    var label = document.getElementById("timeLabel");
    if (label) label.textContent = type ? (type.value === "Delivery" ? "Delivery time" : type.value === "Takeaway" ? "Pickup time" : "Arrival time") : "Time";
  }

  function syncPayment() {
    var payment = document.querySelector('input[name="payment"]:checked');
    var cardBox = document.getElementById("cardFields");
    if (cardBox) cardBox.hidden = !(payment && payment.value === "Card");
  }

  function makeOrderId() {
    var config = window.AURELIA_CONFIG || {};
    var prefix = config.orderNumberPrefix || "AUR";
    var stamp = DT.karachiDateKey(new Date()).replace(/-/g, "");
    var random = String(Math.floor(Math.random() * 9000) + 1000);
    return prefix + "-" + stamp + "-" + random;
  }

  function value(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function setError(id, message) {
    var field = document.getElementById(id);
    if (field && A.setFieldError) A.setFieldError(field, message);
  }

  function setStatus(message, isError) {
    var status = document.getElementById("checkoutStatus");
    if (!status) return;
    status.textContent = message || "";
    status.className = "form-status" + (isError ? " is-error" : "");
  }

  function setBusy(busy) {
    if (!form) return;
    var buttons = form.querySelectorAll('button[type="submit"]');
    Array.prototype.forEach.call(buttons, function (button) {
      button.disabled = busy;
      if (busy) {
        /* Keep the real markup (including the WhatsApp icon) so it can be
           restored exactly after the RPC succeeds or fails. */
        if (button.dataset.originalHtml === undefined) button.dataset.originalHtml = button.innerHTML;
        button.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>Placing your order…';
        button.setAttribute("aria-busy", "true");
      } else {
        if (button.dataset.originalHtml !== undefined) {
          button.innerHTML = button.dataset.originalHtml;
          delete button.dataset.originalHtml;
        }
        button.removeAttribute("aria-busy");
      }
    });
  }

  /* Validate once, without inventing a price or an order number. */
  function collectCustomer() {
    if (!form) return null;

    var fields = Array.prototype.slice.call(form.querySelectorAll("[data-rules]"));
    var visibleFields = fields.filter(function (field) { return !field.closest("[hidden]"); });
    var firstInvalid = null;

    visibleFields.forEach(function (field) {
      var message = A.validateField(field);
      A.setFieldError(field, message);
      if (message && !firstInvalid) firstInvalid = field;
    });

    var type = (document.querySelector('input[name="orderType"]:checked') || {}).value || "Delivery";
    var payment = (document.querySelector('input[name="payment"]:checked') || {}).value || "Cash on Delivery";
    var customer = {
      name: value("customerName"),
      email: value("customerEmail"),
      phone: value("customerPhone"),
      address: value("customerAddress"),
      city: value("customerCity"),
      pincode: value("customerPincode"),
      note: value("orderNote"),
      type: type
    };

    var WA = window.AureliaWhatsApp;
    var phoneResult = WA && typeof WA.validateCustomer === "function"
      ? WA.validateCustomer(customer)
      : { ok: true, errors: {} };

    if (phoneResult.errors.name) setError("customerName", phoneResult.errors.name);
    if (phoneResult.errors.phone) setError("customerPhone", phoneResult.errors.phone);
    if (phoneResult.errors.address) setError("customerAddress", phoneResult.errors.address);

    if (!A.cart.getCart().length) {
      setStatus("Your bag is empty. Add a dish first.", true);
      A.toast("Your bag is empty. Add a dish first.", true);
      return null;
    }
    if (firstInvalid || !phoneResult.ok) {
      var first = firstInvalid || document.getElementById(
        phoneResult.errors.name ? "customerName" :
        phoneResult.errors.phone ? "customerPhone" : "customerAddress"
      );
      if (first && first.focus) first.focus();
      setStatus("Please check the highlighted fields.", true);
      A.toast("Please check the highlighted fields.", true);
      return null;
    }

    /* Store and display one canonical phone format: 923XXXXXXXXX. */
    customer.phone = A.normalizePakistaniPhone(customer.phone);
    return { customer: customer, type: type, payment: payment };
  }

  /* Kept for whatsapp-order.js / older tests. It is no longer used to place
     an order; it only builds a local object for non-Supabase previews. */
  function prepareWhatsappOrder() {
    var collected = collectCustomer();
    if (!collected) return null;
    var t = A.cart.totals();
    return {
      id: makeOrderId(),
      placedAt: new Date().toISOString(),
      type: collected.type,
      status: "Confirmed",
      channel: "fallback",
      items: A.cart.getCart(),
      totals: {
        subtotal: t.subtotal, discount: t.discount, coupon: t.coupon,
        tax: t.tax, delivery: t.delivery, total: t.total
      },
      customer: collected.customer,
      payment: collected.payment,
      time: value("orderTime") || "ASAP",
      eta: collected.type === "Delivery" ? 35 : (collected.type === "Takeaway" ? 20 : 25)
    };
  }

  function apiOrderType(type) {
    var lower = String(type || "delivery").toLowerCase();
    if (lower === "dine-in" || lower === "dine_in") return "dine_in";
    if (lower === "takeaway" || lower === "pickup") return "takeaway";
    return "delivery";
  }

  function buildPayload(customer, cart) {
    var orderType = apiOrderType(customer.type);
    var phone = A.normalizePakistaniPhone(customer.phone);
    if (!phone) {
      setError("customerPhone", "Use a Pakistani number like 03XX XXXXXXX.");
      throw new Error("Use a Pakistani number like 03XX XXXXXXX.");
    }
    var items = cart.map(function (line) {
      var qty = Number(line.qty);
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(line.id || ""))) {
        throw new Error("Your bag has an old item. Please clear it and add dishes from the menu again.");
      }
      if (!isFinite(qty) || qty < 1 || qty > 20) {
        throw new Error("Please use a quantity between 1 and 20 for each dish.");
      }
      return { menu_item_id: line.id, quantity: qty };
    });

    var time = value("orderTime");
    var notes = customer.note || "";
    /* orders has no coupon_code column, so the real applied code travels in
       notes; the owner portal parses it back out for the order receipt. */
    var coupon = A.cart.coupon() || "";
    if (coupon) notes = (notes ? notes + " · " : "") + "Coupon: " + coupon;
    if (time && time !== "ASAP") notes = (notes ? notes + " · " : "") + "Preferred time: " + time;

    return {
      customer_name: customer.name,
      customer_phone: phone,
      order_type: orderType,
      address: orderType === "delivery"
        ? [customer.address, customer.city, customer.pincode].filter(Boolean).join(", ")
        : "",
      notes: notes,
      payment_method: "cod",
      coupon_code: A.cart.coupon() || "",
      source: "website",
      items: items
    };
  }

  function number(value_) {
    var parsed = Number(value_);
    return isFinite(parsed) ? parsed : 0;
  }

  /* The RPC returns order_no + server-computed totals. Dish names and unit
     prices are read back from the live menu in memory, never from the cart's
     cached localStorage price. */
  function serverOrder(result, customer, type, cart) {
    var M = window.AureliaMenu;
    var items = cart.map(function (line) {
      var live = M && typeof M.find === "function" ? M.find(line.id) : null;
      var rawImage = live ? (live.image || "") : (line.image || "");
      var image = A.hasRealImage(rawImage) ? rawImage : "";
      return {
        key: line.key,
        id: line.id,
        name: live ? live.name : line.name,
        unitPrice: live ? number(live.price) : number(line.unitPrice),
        qty: number(line.qty),
        size: line.size || "Regular",
        addons: line.addons || [],
        note: line.note || "",
        image: image,
        category: live ? live.category : line.category
      };
    });

    return {
      id: result.order_no,
      order_no: result.order_no,
      placedAt: new Date().toISOString(),
      type: type,
      status: result.status || "pending",
      channel: "website",
      source: "website",
      items: items,
      totals: {
        subtotal: number(result.subtotal),
        discount: number(result.discount),
        coupon: A.cart.coupon() || "",
        tax: number(result.tax),
        delivery: number(result.delivery_fee),
        total: number(result.total)
      },
      customer: customer,
      payment: "Cash on delivery (COD)",
      payment_method: "cod",
      time: value("orderTime") || "ASAP",
      eta: type === "Delivery" ? 35 : (type === "Takeaway" ? 20 : 25)
    };
  }

  function submitOrder(e) {
    if (e) e.preventDefault();
    if (placing) return;

    var collected = collectCustomer();
    if (!collected) return;

    var helper = window.AureliaSupabase;
    if (!helper || typeof helper.whenReady !== "function" || !helper.isConfigured()) {
      var message = "Ordering is unavailable right now. Please try again in a moment.";
      setStatus(message, true);
      A.toast(message, true);
      return;
    }

    var cart = A.cart.getCart();
    var payload;
    try {
      payload = buildPayload(collected.customer, cart);
    } catch (error) {
      setStatus(error.message, true);
      A.toast(error.message, true);
      return;
    }

    placing = true;
    setBusy(true);
    setStatus("Placing your order securely…", false);

    helper.whenReady().then(function (client) {
      return helper.withTimeout(client.rpc("create_order", { payload: payload }), "create_order", 15000);
    }).then(function (result) {
      if (result.error) throw result.error;
      var data = result.data;
      if (typeof data === "string") data = JSON.parse(data);
      if (!data || !data.order_no || data.total === undefined) {
        throw new Error("We could not confirm your order. Please contact us before trying again.");
      }

      var order = serverOrder(data, collected.customer, collected.type, cart);
      var WA = window.AureliaWhatsApp;
      if (WA && typeof WA.saveOrder === "function") WA.saveOrder(order);

      setStatus("Order " + order.order_no + " placed. Opening WhatsApp to confirm…", false);
      if (WA && typeof WA.openCheckoutConfirmation === "function") {
        WA.openCheckoutConfirmation(order);
      } else {
        A.cart.clear();
        window.location.href = "order-success.html?id=" + encodeURIComponent(order.order_no);
      }
    }).catch(function (error) {
      console.error("[AURELIA][Checkout] create_order failed:", error);
      var friendly = helper.friendlyError(error);
      setStatus(friendly, true);
      A.toast(friendly, true);
    }).then(function () {
      placing = false;
      setBusy(false);
    });
  }

  function boot() {
    if (!form) return;
    renderSummary();
    syncType();
    syncPayment();
    setStatus("", false);

    form.addEventListener("submit", submitOrder);
    document.querySelectorAll('input[name="orderType"]').forEach(function (input) {
      input.addEventListener("change", function () { syncType(); renderSummary(); });
    });
    document.querySelectorAll('input[name="payment"]').forEach(function (input) { input.addEventListener("change", syncPayment); });

    form.querySelectorAll("[data-rules]").forEach(function (field) {
      field.addEventListener("blur", function () { A.setFieldError(field, A.validateField(field)); });
      field.addEventListener("input", function () {
        if (field.classList.contains("is-invalid")) A.setFieldError(field, A.validateField(field));
      });
    });

    document.addEventListener("aurelia:cart-change", renderSummary);
  }

  window.AureliaCheckout = {
    prepareWhatsappOrder: prepareWhatsappOrder,
    renderSummary: renderSummary,
    placeOrder: submitOrder
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
