/* ==========================================================================
   AURELIA — SUPABASE BOOTSTRAP

   Loaded after the local *-data.js files and before page controllers. It
   fetches public Supabase rows, replaces the in-memory arrays in place, then
   loads the controller named in data-controller. If Supabase is unavailable,
   the local data files remain in place and a console warning is logged.
   ========================================================================== */

(function () {
  "use strict";

  var script = document.currentScript;
  if (!script) return;

  window.AURELIA_SUPABASE_BOOTSTRAP_ACTIVE = true;

  /* Page attributes still use the friendly names the original site used.
     The live database stores menu rows in menu_items and has no sources table,
     so supplier copy stays in js/sources-data.js / js/ingredients.js. */
  var TABLE_ALIASES = {
    dishes: "menu_items",
    sources: null,
    gallery: "gallery_items"
  };
  var tables = list(script.getAttribute("data-supabase-tables")).map(function (table) {
    return Object.prototype.hasOwnProperty.call(TABLE_ALIASES, table) ? TABLE_ALIASES[table] : table;
  }).filter(Boolean);
  var controllers = list(script.getAttribute("data-controller"));
  var REQUEST_TIMEOUT_MS = 8000;
  var started = false;
  var menuLoadedFromSupabase = false;
  var SECTION_NAMES = {
    menu_items: "Featured dishes",
    categories: "Categories",
    gallery_items: "Gallery",
    sources: "Sources"
  };

  function sectionName(table) {
    return SECTION_NAMES[table] || String(table);
  }

  function list(value) {
    return String(value || "")
      .split(",")
      .map(function (item) { return item.trim(); })
      .filter(Boolean);
  }

  function asText(value, fallback) {
    return value === null || value === undefined || value === "" ? (fallback || "") : String(value);
  }

  function asNumber(value, fallback) {
    var number = Number(value);
    return isFinite(number) ? number : (fallback || 0);
  }

  function asArray(value) {
    if (Array.isArray(value)) return value;
    if (typeof value === "string" && value.trim()) {
      try {
        var parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : value.split("|").filter(Boolean);
      } catch (error) {
        return value.split("|").map(function (part) { return part.trim(); }).filter(Boolean);
      }
    }
    return [];
  }

  function asObject(value) {
    if (value && typeof value === "object") return value;
    if (typeof value === "string" && value.trim()) {
      try { return JSON.parse(value); } catch (error) { return {}; }
    }
    return {};
  }

  function replaceArray(array, rows) {
    if (!array || !Array.isArray(array)) return;
    array.length = 0;
    rows.forEach(function (row) { array.push(row); });
  }

  function deriveBadges(tags) {
    var map = {
      "Most loved": "popular",
      "Chef's Pick": "chef",
      "New": "new",
      Vegetarian: "veg",
      Vegan: "veg",
      Spicy: "spicy",
      Halal: "halal",
      "Gluten-free": "gluten-free"
    };
    return tags.map(function (tag) { return map[tag]; }).filter(Boolean);
  }

  function mapDish(row, categoryNames) {
    var name = asText(row.name, "Untitled dish");
    var tags = asArray(row.tags);
    if (!tags.length) {
      if (row.is_veg === true) tags.push("Vegetarian");
      if (row.is_spicy === true) tags.push("Spicy");
      if (row.is_halal === true) tags.push("Halal");
      if (row.is_featured === true) tags.push("Chef's Pick");
    }
    var gallery = asArray(row.gallery_images);
    var nutrition = asObject(row.nutrition);
    var badges = asArray(row.badges);
    if (!badges.length) badges = deriveBadges(tags);

    /* Keep the raw public image_url from menu_items. An empty value is NOT
       replaced with a placeholder here: orders and WhatsApp must receive the
       real URL only, and the UI renders a clean fallback when it is missing. */
    var image = asText(row.image_url);

    var category = asText(row.category, categoryNames[row.category_id] || "Mains");
    var minutes = asNumber(row.prep_time_minutes, asNumber(row.prep_time_min));

    return {
      id: asText(row.id),
      name: name,
      category: category,
      description: asText(row.description, "Fresh from our kitchen."),
      price: asNumber(row.price),
      image: image,
      imageUrl: image,
      alt: asText(row.alt_text, name + " — AURELIA dish"),
      tags: tags,
      sourceId: asText(row.source_id),
      rating: asNumber(row.rating),
      reviews: asNumber(row.review_count),
      calories: asNumber(row.calories),
      prep: minutes > 0 ? minutes + " min" : "Made to order",
      ingredients: asArray(row.ingredients),
      nutrition: {
        protein: asText(nutrition.protein, "—"),
        carbs: asText(nutrition.carbs, "—"),
        fat: asText(nutrition.fat, "—"),
        sodium: asText(nutrition.sodium, "—")
      },
      gallery: gallery.length ? gallery : [image],
      badges: badges,
      featured: row.is_featured === true,
      spicy: row.is_spicy === true || tags.indexOf("Spicy") !== -1,
      veg: row.is_veg === true || tags.indexOf("Vegetarian") !== -1 || tags.indexOf("Vegan") !== -1,
      halal: row.is_halal === true || tags.indexOf("Halal") !== -1
    };
  }

  function mapSource(row, dishRows) {
    var menu = dishRows || (window.AURELIA_MENU || []);
    var dishes = menu.filter(function (dish) {
      return dish.sourceId === row.id || dish.source_id === row.id;
    }).map(function (dish) { return dish.id; });
    return {
      id: asText(row.id),
      slug: asText(row.slug, asText(row.id)),
      name: asText(row.name, "Supplier"),
      category: asText(row.category, "Farms"),
      location: asText(row.location),
      shortDescription: asText(row.short_description),
      description: asText(row.description),
      supply: asArray(row.supplies),
      whyChosen: asText(row.why_chosen),
      image: asText(row.image_url),
      imageAlt: asText(row.image_alt, asText(row.name, "Supplier")),
      imageWidth: asNumber(row.image_width, 1200),
      imageHeight: asNumber(row.image_height, 900),
      dishes: dishes
    };
  }

  function legacySource(source) {
    return {
      id: source.id,
      name: source.name,
      image: source.image,
      heroImage: source.image,
      alt: source.imageAlt,
      heroAlt: source.imageAlt,
      supplier: source.name,
      distance: source.location,
      summary: source.shortDescription,
      story: source.description,
      season: "Seasonal / year-round",
      method: source.supply.join(", "),
      certification: "Verified supplier",
      dishes: source.dishes,
      menuLink: "menu.html#menu",
      category: source.category,
      location: source.location,
      supply: source.supply,
      whyChosen: source.whyChosen
    };
  }

  function mapGallery(row) {
    var categories = (window.AURELIA_GALLERY && window.AURELIA_GALLERY.categories) || [];
    var labels = {};
    categories.forEach(function (category) { labels[category.id] = category.title || category.label; });
    var category = asText(row.category, "dishes");
    var fallbacks = window.AURELIA_GALLERY_FALLBACKS || {};
    return {
      id: asText(row.id),
      title: asText(row.title, "Photograph"),
      category: category,
      image: asText(row.image_url, fallbacks[category] || fallbacks.default || "assets/images/page-gallery.webp"),
      alt: asText(row.alt_text, asText(row.title, "Restaurant photograph")),
      ratio: (window.AURELIA_GALLERY && window.AURELIA_GALLERY.cardRatio) || "4 / 5",
      width: asNumber(row.width, 1200),
      height: asNumber(row.height, 900),
      loading: asText(row.loading_strategy, "lazy"),
      caption: asText(row.caption),
      categoryLabel: asText(row.category_label, labels[category] || category),
      sortOrder: asNumber(row.sort_order)
    };
  }

  function setBusy(busy) {
    var targets = ["signatureGrid", "menuGrid", "sourcesGrid", "sourcePreviewGrid", "galleryGrid"];
    targets.forEach(function (id) {
      var target = document.getElementById(id);
      if (!target) return;
      if (busy) {
        target.setAttribute("aria-busy", "true");
        if (!target.innerHTML.trim()) {
          target.innerHTML =
            '<div class="supabase-loading" role="status">Loading content…</div>';
        }
      } else {
        target.removeAttribute("aria-busy");
      }
    });
  }

  function showNotice(message) {
    var existing = document.querySelector(".supabase-data-notice");
    if (existing) existing.parentNode.removeChild(existing);
    var notice = document.createElement("div");
    notice.className = "supabase-data-notice";
    notice.setAttribute("role", "status");
    var text = document.createElement("span");
    text.textContent = message;
    var close = document.createElement("button");
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss message");
    close.textContent = "×";
    close.addEventListener("click", function () {
      if (notice.parentNode) notice.parentNode.removeChild(notice);
    });
    notice.appendChild(text);
    notice.appendChild(close);
    document.body.appendChild(notice);
  }

  function withTimeout(promise, label) {
    return new Promise(function (resolve, reject) {
      var timer = window.setTimeout(function () {
        reject(new Error(label + " request timed out after " + REQUEST_TIMEOUT_MS + "ms"));
      }, REQUEST_TIMEOUT_MS);
      promise.then(
        function (value) { window.clearTimeout(timer); resolve(value); },
        function (error) { window.clearTimeout(timer); reject(error); }
      );
    });
  }

  function fetchTable(client, table) {
    var query = client.from(table).select("*");
    if (table === "menu_items") {
      /* Only dishes marked available in the admin dashboard reach the site.
         The live menu_items table has no sort_order column, so never order by
         it here or PostgREST returns 400 and the site falls back to stale data. */
      query = query.eq("is_available", true).order("name", { ascending: true });
    } else if (table === "categories") {
      query = query.eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true });
    } else if (table === "gallery_items") {
      query = query.order("sort_order", { ascending: true });
    } else {
      query = query.order("name", { ascending: true });
    }
    return withTimeout(query, table).then(function (result) {
      if (result.error) throw result.error;
      return result.data || [];
    });
  }

  function hydrate(rowsByTable) {
    var dishRows = rowsByTable.menu_items;
    var categoryRows = rowsByTable.categories;
    var sourceRows = rowsByTable.sources;
    var galleryRows = rowsByTable.gallery_items;

    if (dishRows) {
      if (!dishRows.length) throw new Error("Supabase returned no available menu items.");
      var categoryNames = {};
      (categoryRows || []).forEach(function (row) {
        categoryNames[row.id] = asText(row.name, "Mains");
      });
      var dishes = dishRows.map(function (row) { return mapDish(row, categoryNames); });
      menuLoadedFromSupabase = true;
      replaceArray(window.AURELIA_MENU, dishes);
      if (window.AureliaMenu) replaceArray(window.AureliaMenu.items, dishes);
      if (window.Aurelia) replaceArray(window.Aurelia.menuItems, dishes);
    }

    if (categoryRows) {
      var names = categoryRows.map(function (row) { return asText(row.name); }).filter(Boolean);
      var allCategories = ["All"].concat(names);
      replaceArray(window.AURELIA_CATEGORIES, allCategories);
      if (window.AureliaMenu) {
        replaceArray(window.AureliaMenu.categories, allCategories);
        var labels = window.AureliaMenu.categoryLabels || {};
        Object.keys(labels).forEach(function (key) { delete labels[key]; });
        allCategories.forEach(function (name) { labels[name] = name === "All" ? "All dishes" : name; });
      }
      if (window.Aurelia) replaceArray(window.Aurelia.menuCategories, allCategories);
    }

    if (sourceRows) {
      var sources = sourceRows.map(function (row) { return mapSource(row, dishRows); });
      var legacy = sources.map(legacySource);
      replaceArray(window.AURELIA_SOURCES, sources);
      replaceArray(window.AURELIA_INGREDIENTS, legacy);
      if (window.AureliaSources) replaceArray(window.AureliaSources.items, sources);
    }

    if (galleryRows && window.AURELIA_GALLERY) {
      replaceArray(window.AURELIA_GALLERY.items, galleryRows.map(mapGallery));
    }
  }

  function dispatchReady(source) {
    var detail = { source: source };
    window.AURELIA_DATA_READY_SOURCE = source;
    if (typeof CustomEvent === "function") {
      document.dispatchEvent(new CustomEvent("aurelia:data-ready", { detail: detail }));
      return;
    }
    var event = document.createEvent("CustomEvent");
    event.initCustomEvent("aurelia:data-ready", false, false, detail);
    document.dispatchEvent(event);
  }

  function loadControllers(source) {
    var index = 0;
    function next() {
      if (index >= controllers.length) {
        dispatchReady(source);
        return;
      }
      var path = controllers[index];
      index += 1;
      var element = document.createElement("script");
      element.src = path;
      element.onload = next;
      element.onerror = function () {
        console.error("[Aurelia][Supabase] Could not load controller " + path + ".");
        next();
      };
      document.head.appendChild(element);
    }
    next();
  }

  function finish(source, message) {
    setBusy(false);
    if (source === "supabase" && menuLoadedFromSupabase) {
      console.log("Menu loaded from Supabase");
    }
    if (message) showNotice(message);
    loadControllers(source);
  }

  function fallback(reason, error, subject) {
    var detail = error ? " " + (error.message || String(error)) : "";
    console.warn("[Aurelia][Supabase] " + reason + detail, error || "");
    console.log("Menu loaded from local fallback");
    console.warn("[Aurelia][Supabase] Using local js/*-data.js content as fallback.");
    var label = subject || sectionName("menu_items");
    finish("local", label + " are using locally cached content — live Supabase data is unavailable.");
  }

  function start() {
    if (started) return;
    started = true;
    setBusy(true);

    var helper = window.AureliaSupabase;
    if (!helper || !helper.isConfigured()) {
      fallback((helper && helper.missingMessage()) || "Supabase config is missing.");
      return;
    }

    var client;
    try {
      client = helper.getClient();
    } catch (error) {
      fallback("Could not create the Supabase client.", error);
      return;
    }

    /* Resolve every table independently. A broken optional table (for example
       categories) must not throw away a perfectly good live menu — that was
       the cause of the homepage showing cached dishes even though menu_items
       had loaded successfully. */
    var jobs = tables.map(function (table) {
      return fetchTable(client, table).then(function (rows) {
        return { table: table, rows: rows, ok: true };
      }).catch(function (error) {
        console.warn("[Aurelia][Supabase] " + sectionName(table) + " request failed. " +
          (error && error.message ? error.message : String(error)), error);
        return { table: table, error: error, ok: false };
      });
    });

    Promise.all(jobs).then(function (results) {
      var rowsByTable = {};
      var failed = [];
      results.forEach(function (result) {
        if (!result.ok || (result.table === "menu_items" && !result.rows.length)) {
          failed.push(result.table);
          return;
        }
        rowsByTable[result.table] = result.rows;
      });

      try {
        hydrate(rowsByTable);
      } catch (error) {
        console.warn("[Aurelia][Supabase] Supabase rows could not be applied. " +
          (error && error.message ? error.message : String(error)), error);
        if (failed.indexOf("menu_items") === -1) failed.push("menu_items");
      }

      if (!failed.length) { finish("supabase"); return; }

      var subject = failed.map(sectionName).join(" and ");
      if (menuLoadedFromSupabase) {
        /* Live dishes are safe; only a secondary section is cached. */
        finish("supabase", "Live menu loaded. " + subject + " using locally cached content.");
      } else {
        fallback("Supabase request failed for " + subject + ".", null, subject);
      }
    });
  }

  function boot() {
    var helper = window.AureliaSupabase;
    if (helper && typeof helper.whenReady === "function") {
      helper.whenReady().then(start, function (error) {
        console.warn("[Aurelia][Supabase] " + error.message);
        start();
      });
      return;
    }
    start();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
