/* ==========================================================================
   AURELIA — ORDER TRACKING CONTROLLER
   Requires main.js. Reads an order from localStorage and animates its progress.
   ========================================================================== */

(function () {
  "use strict";

  var A = window.Aurelia;
  var DT = window.AureliaDateTime;
  if (!A) { console.error("Aurelia tracking.js requires main.js."); return; }
  if (!DT) { console.error("Aurelia tracking.js requires datetime.js."); return; }

  var STEPS = ["Confirmed", "Preparing", "Ready", "On the way", "Delivered"];
  var order = null;
  var manualStep = -1;
  var timer = null;

  function loadOrder() {
    var id = new URLSearchParams(window.location.search).get("id") || "";
    var orders = A.store.json("aurelia_orders", []);
    if (!Array.isArray(orders) || !orders.length) return null;
    if (id) {
      for (var i = 0; i < orders.length; i += 1) { if (orders[i].id === id) return orders[i]; }
    }
    return orders[0];
  }

  function currentStep() {
    if (manualStep >= 0) return manualStep;
    if (!order) return 0;
    var etaMs = (order.eta || 30) * 60 * 1000;
    var elapsed = Date.now() - new Date(order.placedAt).getTime();
    if (elapsed < 0) elapsed = 0;
    var fraction = Math.min(elapsed / etaMs, 1);
    return Math.min(4, Math.floor(fraction * 5));
  }

  function renderSteps() {
    var box = document.getElementById("trackingSteps");
    if (!box) return;
    var step = currentStep();
    box.innerHTML = STEPS.map(function (label, index) {
      var cls = index < step ? " is-done" : (index === step ? " is-current" : "");
      return '<div class="step-node' + cls + '"><span class="step-dot">' + (index < step ? '✓' : index + 1) + '</span><strong style="font-size:.84rem">' + label + '</strong><small>' +
        (index < step ? 'Complete' : index === step ? 'Happening now' : 'Coming up') + '</small></div>';
    }).join("");

    var label = document.getElementById("trackingStatus");
    if (label) label.textContent = STEPS[step];
    var bar = document.getElementById("trackingBar");
    if (bar) bar.style.width = (step / (STEPS.length - 1) * 100) + "%";
  }

  function renderTimer() {
    var el = document.getElementById("trackingTimer");
    if (!el || !order) return;
    var etaMs = (order.eta || 30) * 60 * 1000;
    var elapsed = Math.max(0, Date.now() - new Date(order.placedAt).getTime());
    var remaining = Math.max(0, etaMs - elapsed);
    var minutes = Math.floor(remaining / 60000);
    var seconds = Math.floor((remaining % 60000) / 1000);
    if (currentStep() >= 4) {
      el.textContent = "Delivered";
    } else {
      el.textContent = String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0") + " remaining";
    }
  }

  function renderDetails() {
    if (!order) {
      var empty = document.getElementById("trackingEmpty");
      if (empty) empty.hidden = false;
      return;
    }
    document.getElementById("trackOrderId").textContent = order.id;
    document.getElementById("trackType").textContent = order.type;
    document.getElementById("trackTotal").textContent = A.formatPrice(order.totals.total);
    document.getElementById("trackPlaced").textContent = DT.formatDateTime(order.placedAt);
    var items = document.getElementById("trackItems");
    if (items) {
      items.innerHTML = order.items.map(function (line) {
        return '<li><img class="dish-photo" src="' + A.escapeHtml(A.imageSrc(line.image, line.name)) + '" alt="' + A.escapeHtml(line.name) +
          '" width="48" height="48" loading="lazy" style="width:48px;height:48px;object-fit:cover;border-radius:10px;flex:none" data-fallback-name="' + A.escapeHtml(line.name) + '">' +
          '<span>' + A.clampQty(line.qty) + ' × ' + A.escapeHtml(line.name) + '</span><strong>' + A.formatPrice(line.unitPrice * line.qty) + '</strong></li>';
      }).join("");
      A.bindImageFallbacks(items);
    }
    var rider = document.getElementById("riderName");
    if (rider) rider.textContent = order.type === "Delivery" ? "Kabir S." : "Counter team";
    var riderPhone = document.getElementById("riderPhone");
    if (riderPhone) riderPhone.textContent = order.type === "Delivery" ? "+91 98765 21045" : "Extension 4";
  }

  function boot() {
    order = loadOrder();
    renderDetails();
    renderSteps();
    renderTimer();
    timer = window.setInterval(function () { renderTimer(); renderSteps(); }, 1000);

    var advance = document.getElementById("simulateAdvance");
    if (advance) advance.addEventListener("click", function () {
      manualStep = Math.min(4, currentStep() + 1);
      renderSteps();
      renderTimer();
      A.toast("Demo: moved to " + STEPS[manualStep] + ".");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
