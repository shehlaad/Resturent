/* ==========================================================================
   AURELIA — CHECKOUT CONTROLLER
   Requires main.js, menu-data.js, cart.js and whatsapp-order.js.
   Validates the checkout form, builds the order and hands it to the WhatsApp
   confirmation popup. The order is saved and the cart is cleared only after
   the customer confirms, inside whatsapp-order.js.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.Aurelia;
  if (!A) { console.error("Aurelia checkout.js requires main.js."); return; }

  var form = document.getElementById("checkoutForm");
  var summaryBox = document.getElementById("checkoutSummary");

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
    var t = A.cart.totals();
    var lines = cart.map(function (line) {
      return '<div class="summary-row"><span>' + A.escapeHtml(line.name) + ' × ' + line.qty + '</span><span>' + A.formatPrice(line.unitPrice * line.qty) + '</span></div>';
    }).join("");

    summaryBox.innerHTML =
      '<h2 class="card-title mb-md" style="font-size:1.4rem">Your order</h2>' +
      '<div class="checkout-lines">' + lines + '</div>' +
      '<hr class="divider mt-md mb-md">' +
      '<div class="summary-row"><span>Subtotal</span><span>' + A.formatPrice(t.subtotal) + '</span></div>' +
      (t.discount ? '<div class="summary-row"><span>Coupon ' + A.escapeHtml(t.coupon) + '</span><span>−' + A.formatPrice(t.discount) + '</span></div>' : '') +
      '<div class="summary-row"><span>Tax (5%)</span><span>' + A.formatPrice(t.tax) + '</span></div>' +
      '<div class="summary-row"><span>Delivery</span><span>' + (t.delivery === 0 ? 'Free' : A.formatPrice(t.delivery)) + '</span></div>' +
      '<div class="summary-row total"><span>Total</span><span>' + A.formatPrice(t.total) + '</span></div>';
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
    var now = new Date();
    var stamp = String(now.getFullYear()) +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0");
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

  /* Builds a validated order without saving it or opening WhatsApp.
     Kept public so whatsapp-order.js (and tests) can reuse the same object. */
  function prepareWhatsappOrder() {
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
      A.toast("Your bag is empty. Add a dish first.", true);
      return null;
    }
    if (firstInvalid || !phoneResult.ok) {
      var first = firstInvalid || document.getElementById(
        phoneResult.errors.name ? "customerName" :
        phoneResult.errors.phone ? "customerPhone" : "customerAddress"
      );
      if (first && first.focus) first.focus();
      A.toast("Please check the highlighted fields.", true);
      return null;
    }

    var t = A.cart.totals();
    var totals = {
      subtotal: t.subtotal,
      discount: t.discount,
      coupon: t.coupon,
      tax: t.tax,
      delivery: t.delivery,
      total: t.total
    };
    var options = { payment: payment, time: value("orderTime") || "ASAP" };

    if (WA && typeof WA.createOrder === "function") {
      return WA.createOrder(A.cart.getCart(), customer, totals, options);
    }

    /* Fallback if whatsapp-order.js did not load: still create a valid local
       order so the customer can check out instead of losing the basket. */
    return {
      id: makeOrderId(),
      placedAt: new Date().toISOString(),
      type: type,
      status: "Confirmed",
      channel: "fallback",
      items: A.cart.getCart(),
      totals: totals,
      customer: customer,
      payment: payment,
      time: options.time,
      eta: type === "Delivery" ? 35 : (type === "Takeaway" ? 20 : 25)
    };
  }

  function submitOrder(e) {
    e.preventDefault();
    var order = prepareWhatsappOrder();
    if (!order) return;

    var WA = window.AureliaWhatsApp;
    if (WA && typeof WA.openCheckoutConfirmation === "function") {
      WA.openCheckoutConfirmation(order);
      return;
    }

    /* Last-resort fallback: save locally and show the success page. */
    var orders = A.store.json("aurelia_orders", []);
    if (!Array.isArray(orders)) orders = [];
    orders.unshift(order);
    A.store.set("aurelia_orders", JSON.stringify(orders));
    A.cart.clear();
    window.location.href = "order-success.html?id=" + encodeURIComponent(order.id);
  }

  function boot() {
    if (!form) return;
    renderSummary();
    syncType();
    syncPayment();

    form.addEventListener("submit", submitOrder);
    document.querySelectorAll('input[name="orderType"]').forEach(function (input) { input.addEventListener("change", syncType); });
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
    renderSummary: renderSummary
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
