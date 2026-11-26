/* ==========================================================================
   AURELIA — DATABASE API (browser only)

   Every read goes through the one shared client in js/supabase-client.js.
   Each function returns { data, error }. On a real failure it logs a readable
   message, shows the cached-content toast once, and returns local data from
   js/menu-data.js + js/config.js so the site stays usable.
   No secrets are used here; only the public anon key is allowed.
   ========================================================================== */

(function () {
  "use strict";

  var FALLBACK_MESSAGE = "Using locally cached content - live Supabase data is unavailable";
  var SECTION_NAMES = {
    menu_items: "Featured dishes",
    categories: "Menu categories",
    site_settings: "Site settings"
  };
  var fallbackShown = {};

  function logError(label, error) {
    var text = error && error.message ? error.message : String(error);
    var code = error && error.code ? " [" + error.code + "]" : "";
    console.error("[AURELIA][API] " + label + " failed" + code + ": " + text);
  }

  function fallbackMessage(table) {
    var section = SECTION_NAMES[table] || "Content";
    return section + " are using locally cached content — live Supabase data is unavailable.";
  }

  function notifyFallback(table) {
    var key = table || "default";
    if (fallbackShown[key]) return;
    fallbackShown[key] = true;
    var message = fallbackMessage(table);
    if (window.Aurelia && typeof window.Aurelia.toast === "function") {
      window.Aurelia.toast(message, true);
      return;
    }
    var el = document.getElementById("aurelia-api-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "aurelia-api-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      el.style.cssText =
        "position:fixed;right:18px;bottom:18px;z-index:3000;max-width:min(360px,calc(100vw - 36px));" +
        "padding:12px 14px;border:1px solid rgba(214,169,90,.45);border-radius:14px;" +
        "background:#0B0B0C;color:#F6F1E7;font:500 .85rem/1.45 Inter,Arial,sans-serif;" +
        "box-shadow:0 16px 40px rgba(0,0,0,.45);opacity:0;transition:opacity .2s ease;";
      document.body.appendChild(el);
    }
    el.textContent = message;
    if (typeof window.requestAnimationFrame === "function") {
      window.requestAnimationFrame(function () { el.style.opacity = "1"; });
    } else {
      el.style.opacity = "1";
    }
    window.setTimeout(function () { el.style.opacity = "0"; }, 3200);
  }

  function localCategories() {
    var names = window.AURELIA_CATEGORIES || [];
    var labels = window.AURELIA_CATEGORY_LABELS || {};
    return names.filter(function (name) { return name !== "All"; }).map(function (name, index) {
      return {
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        name: labels[name] || name,
        slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        image_url: "",
        sort_order: index,
        is_active: true
      };
    });
  }

  function localMenuItems() {
    var items = window.AURELIA_MENU || [];
    return items.map(function (item) {
      return {
        id: item.id,
        name: item.name,
        slug: String(item.id || "").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description: item.description,
        price: Number(item.price) || 0,
        image_url: item.image || "",
        category_name: item.category || "",
        is_available: true,
        is_veg: Boolean(item.veg),
        is_spicy: Boolean(item.spicy),
        is_halal: Boolean(item.halal),
        is_featured: (item.badges || []).indexOf("chef") !== -1,
        calories: Number(item.calories) || 0,
        prep_time_min: Number(item.prep) || 0
      };
    });
  }

  function localSiteSettings() {
    var cfg = window.AURELIA_CONFIG || {};
    return [
      { key: "restaurant_name", value: cfg.restaurantName || "AURELIA" },
      { key: "whatsapp_number", value: String(cfg.whatsappNumber || window.WHATSAPP_NUMBER || "") },
      { key: "delivery_fee", value: Number(cfg.deliveryFee) || 0 },
      { key: "tax_percent", value: Math.round((Number(cfg.taxRate) || 0) * 1000) / 10 },
      { key: "opening_hours", value: cfg.hours || [] }
    ];
  }

  function readTable(table, orderColumn, localFn) {
    var helper = window.AureliaSupabase;
    if (!helper || typeof helper.whenReady !== "function") {
      logError(table, new Error("js/supabase-client.js is not loaded"));
      notifyFallback(table);
      return Promise.resolve({ data: localFn(), error: new Error("Supabase client unavailable"), source: "local" });
    }
    return helper.whenReady().then(function (client) {
      var query = client.from(table).select("*");
      if (table === "menu_items") query = query.eq("is_available", true);
      if (table === "categories") query = query.eq("is_active", true);
      if (orderColumn) query = query.order(orderColumn, { ascending: true });
      return query;
    }).then(function (result) {
      if (result.error) throw result.error;
      return { data: result.data || [], error: null, source: "supabase" };
    }).catch(function (error) {
      logError(table, error);
      notifyFallback(table);
      return { data: localFn(), error: error, source: "local" };
    });
  }

  function getCategories() { return readTable("categories", "sort_order", localCategories); }
  function getMenuItems() { return readTable("menu_items", "name", localMenuItems); }
  function getSiteSettings() { return readTable("site_settings", null, localSiteSettings); }

  window.AureliaApi = {
    getCategories: getCategories,
    getMenuItems: getMenuItems,
    getSiteSettings: getSiteSettings,
    fallbackMessage: FALLBACK_MESSAGE,
    fallbackMessageFor: fallbackMessage
  };

  window.getCategories = getCategories;
  window.getMenuItems = getMenuItems;
  window.getSiteSettings = getSiteSettings;
})();
