/* ==========================================================================
   AURELIA — ADMIN SUPABASE STATUS BADGE

   Uses the same public testSupabaseConnection() as connection-test.html.
   Shows green "Supabase connected" when every check passes, otherwise red
   "Supabase offline". No secrets are used here.

   Elements with [data-supabase-badge] are updated. Defaults to
   #supabase-status-badge when no such element exists.
   ========================================================================== */

(function () {
  "use strict";

  var CONNECTED = "Supabase connected";
  var OFFLINE = "Supabase offline";
  var CHECKING = "Checking Supabase…";

  function targets() {
    var marked = document.querySelectorAll("[data-supabase-badge]");
    if (marked.length) return Array.prototype.slice.call(marked);
    var fallback = document.getElementById("supabase-status-badge");
    return fallback ? [fallback] : [];
  }

  function paint(state, text, title) {
    targets().forEach(function (el) {
      el.classList.remove("is-connected", "is-offline", "is-checking");
      el.classList.add("is-" + state);
      el.textContent = text;
      el.setAttribute("title", title || text);
      el.setAttribute("aria-label", title || text);
      if (state === "connected") {
        el.setAttribute("aria-live", "polite");
      } else {
        el.setAttribute("aria-live", "assertive");
      }
    });
  }

  function refresh() {
    paint("checking", CHECKING);
    if (typeof window.testSupabaseConnection !== "function") {
      paint("offline", OFFLINE, "Supabase offline — js/connection-test.js did not load. Check the script tags in this page.");
      return Promise.resolve(false);
    }
    return window.testSupabaseConnection().then(function (results) {
      var failed = results.filter(function (item) { return item.status !== "ok"; });
      if (!failed.length) {
        paint("connected", CONNECTED, "Supabase connected — all configuration, table and Auth checks passed.");
        return true;
      }
      var reasons = failed.map(function (item) {
        return item.label + ": " + item.detail + " What to do: " + item.fix;
      }).join(" | ");
      paint("offline", OFFLINE, "Supabase offline — " + reasons);
      console.warn("[AURELIA][Admin badge] " + reasons);
      return false;
    }).catch(function (error) {
      paint("offline", OFFLINE, "Supabase offline — " + error.message);
      return false;
    });
  }

  function init() {
    var els = targets();
    els.forEach(function (el) {
      if (el.getAttribute("role") !== "button") el.setAttribute("role", "button");
      el.setAttribute("tabindex", "0");
      el.style.cursor = "pointer";
      el.addEventListener("click", refresh);
      el.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          refresh();
        }
      });
    });
    if (els.length) refresh();
  }

  window.AureliaStatusBadge = { refresh: refresh, connectedText: CONNECTED, offlineText: OFFLINE };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
