/* ==========================================================================
   AURELIA — SHARED JAVASCRIPT ENGINE
   No dependencies. Safe on file:// URLs. Every initialiser checks for the
   markup it needs, so this single file is loaded by every page.
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* localStorage can be blocked on file:// in some browsers — fail softly. */
  var store = {
    get: function (key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } },
    set: function (key, value) { try { window.localStorage.setItem(key, value); } catch (e) { /* ignored */ } },
    remove: function (key) { try { window.localStorage.removeItem(key); } catch (e) { /* ignored */ } },
    json: function (key, fallback) {
      var raw = store.get(key);
      if (!raw) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    }
  };

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function roundMoney(value) {
    var number = Number(value);
    if (!isFinite(number)) number = 0;
    return Math.round((number + Number.EPSILON) * 100) / 100;
  }

  function moneySettings() {
    var config = window.AURELIA_CONFIG || {};
    var symbol = String(config.CURRENCY || config.currencySymbol || "Rs.").trim() || "Rs.";
    var locale = String(config.locale || "en-PK").trim() || "en-PK";
    return { symbol: symbol, locale: locale };
  }

  function formatPrice(value) {
    var amount = roundMoney(value);
    var settings = moneySettings();
    var hasFraction = Math.abs(amount - Math.round(amount)) > 0.000001;
    var number = new Intl.NumberFormat(settings.locale, {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: 2
    }).format(amount);
    return settings.symbol + " " + number;
  }

  /* Dish alt text: a curated alt on the menu item wins, so accessibility
     copy stays exact across cards, quick view, details and bag thumbnails. */
  function dishAlt(item, suffix) {
    if (!item) return "";
    if (item.alt) return item.alt;
    return String(item.name || "") + (suffix || "");
  }

  /* Dark, on-brand image used when a remote dish photo fails to load. */
  function fallbackImageDataUrl(name) {
    var label = escapeHtml(String(name || "AURELIA").slice(0, 48));
    var svg = '' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600">' +
        '<defs>' +
          '<radialGradient id="g" cx="50%" cy="42%" r="62%">' +
            '<stop offset="0%" stop-color="#1B1712"/>' +
            '<stop offset="100%" stop-color="#0B0B0C"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect width="800" height="600" fill="url(#g)"/>' +
        '<circle cx="400" cy="245" r="76" fill="none" stroke="#C9A24D" stroke-width="2"/>' +
        '<text x="400" y="276" text-anchor="middle" font-family="Georgia,serif" font-size="92" fill="#C9A24D">A</text>' +
        '<line x1="320" y1="356" x2="480" y2="356" stroke="#C9A24D" stroke-width="1" opacity=".7"/>' +
        '<text x="400" y="410" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" fill="#F6F1E7">' + label + '</text>' +
      '</svg>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  /* A real photo is an https URL from Supabase Storage (or a site asset).
     Data URLs are placeholders, never order photos — WhatsApp must not get
     them, so this predicate is shared by the UI, the cart and the message. */
  function hasRealImage(src) {
    var value = String(src == null ? "" : src).trim();
    if (!value || value === "about:blank") return false;
    return !/^(data|blob):/i.test(value);
  }

  /* Dish images are deliberately NOT replaced with the placeholder in the
     data model. The raw image_url stays available for orders and WhatsApp;
     only the rendered <img> falls back when it is empty or fails to load. */
  function imageSrc(itemOrSrc, name) {
    var src = typeof itemOrSrc === "string" ? itemOrSrc : (itemOrSrc && itemOrSrc.image);
    var label = typeof itemOrSrc === "string"
      ? name
      : ((itemOrSrc && (itemOrSrc.alt || itemOrSrc.name)) || name);
    return hasRealImage(src) ? String(src).trim() : fallbackImageDataUrl(label || "AURELIA");
  }

  function bindImageFallbacks(root) {
    var scope = root || document;
    var selector = "img[data-fallback-name]";
    var images = [];
    if (scope.matches && scope.matches(selector)) images.push(scope);
    if (scope.querySelectorAll) images = images.concat(Array.prototype.slice.call(scope.querySelectorAll(selector)));
    images.forEach(function (img) {
      if (img.getAttribute("data-fallback-bound") === "true") return;
      img.setAttribute("data-fallback-bound", "true");

      function markLoaded() {
        img.setAttribute("data-image-loaded", "true");
        var frame = img.closest ? img.closest(".media, .dish-media, .detail-gallery-main, .thumb, .gallery-media") : null;
        if (frame) frame.classList.add("is-image-loaded");
      }
      function showFallback() {
        if (img.getAttribute("data-fallback-shown") === "true") return;
        img.setAttribute("data-fallback-shown", "true");
        var name = img.getAttribute("data-fallback-name") || img.alt || "AURELIA";
        img.alt = name;
        img.removeAttribute("srcset");
        img.src = fallbackImageDataUrl(name);
        markLoaded();
      }

      img.addEventListener("load", markLoaded);
      img.addEventListener("error", showFallback);
      if (img.complete) {
        if (img.naturalWidth === 0) showFallback();
        else markLoaded();
      }
    });
  }

  /* Shared quantity stepper logic. Every stepper uses the same markup from
     ui-components.js, so keyboard, screen reader and clamping behave the
     same on menu cards, item details, quick view, the bag and checkout. */
  function clampQty(value) {
    var number = parseInt(String(value == null ? "" : value).trim(), 10);
    if (!isFinite(number) || isNaN(number)) return 1;
    return Math.max(1, Math.min(20, number));
  }

  function setStepperValue(input, value, announce) {
    if (!input) return;
    var next = clampQty(value);
    var changed = String(input.value) !== String(next);
    input.value = String(next);
    var pill = input.closest(".qty-stepper");
    var live = pill ? pill.querySelector("[data-qty-announce]") : null;
    if (live && announce !== false) {
      var dish = input.getAttribute("data-qty-name") || "";
      live.textContent = "Quantity " + next + (dish ? " for " + dish : "") + ".";
    }
    if (!changed) return;
    var detail = { value: next, immediate: announce !== false };
    if (typeof CustomEvent === "function") {
      input.dispatchEvent(new CustomEvent("aurelia:qty-change", { bubbles: true, detail: detail }));
    } else {
      var event = document.createEvent("Event");
      event.initEvent("aurelia:qty-change", true, true);
      event.detail = detail;
      input.dispatchEvent(event);
    }
  }

  function bindQuantitySteppers(root) {
    var scope = root || document;
    scope.addEventListener("click", function (event) {
      var button = event.target.closest ? event.target.closest("[data-qty-step]") : null;
      if (!button) return;
      var pill = button.closest(".qty-stepper");
      var input = pill ? pill.querySelector('input[name="qty"]') : null;
      if (!input) return;
      event.preventDefault();
      setStepperValue(input, clampQty(input.value) + Number(button.getAttribute("data-qty-step")));
      input.focus();
    });
    scope.addEventListener("input", function (event) {
      if (!event.target || event.target.name !== "qty" || !event.target.closest(".qty-stepper")) return;
      var field = event.target;
      /* Do not rewrite while the customer is midway through typing "12". */
      var raw = String(field.value).trim();
      if (raw === "" || !/^\d+$/.test(raw)) return;
      setStepperValue(field, raw, false);
    });
    scope.addEventListener("change", function (event) {
      if (!event.target || event.target.name !== "qty" || !event.target.closest(".qty-stepper")) return;
      setStepperValue(event.target, event.target.value);
    });
    scope.addEventListener("blur", function (event) {
      if (!event.target || event.target.name !== "qty" || !event.target.closest(".qty-stepper")) return;
      setStepperValue(event.target, event.target.value);
    }, true);
  }

  var toastTimer;
  function toast(message, isError) {
    var el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-error", Boolean(isError));
    el.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.classList.remove("is-visible"); }, 2800);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var temp = document.createElement("textarea");
      temp.value = text;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      temp.select();
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(temp);
        ok ? resolve() : reject(new Error("Copy failed"));
      } catch (e) {
        document.body.removeChild(temp);
        reject(e);
      }
    });
  }

  /* Public API used by cart.js, menu.js, checkout.js and admin.js */
  window.Aurelia = {
    store: store,
    toast: toast,
    escapeHtml: escapeHtml,
    formatPrice: formatPrice,
    formatCurrency: formatPrice,
    dishAlt: dishAlt,
    roundMoney: roundMoney,
    isPakistaniPhone: isPakistaniPhone,
    normalizePakistaniPhone: normalizePakistaniPhone,
    fallbackImageDataUrl: fallbackImageDataUrl,
    hasRealImage: hasRealImage,
    imageSrc: imageSrc,
    clampQty: clampQty,
    setStepperValue: setStepperValue,
    bindQuantitySteppers: bindQuantitySteppers,
    bindImageFallbacks: bindImageFallbacks,
    copyText: copyText,
    reduceMotion: reduceMotion,
    validateField: function (field) { return validateField(field); },
    setFieldError: function (field, message) { return setFieldError(field, message); }
  };

  /* ---------------------------------------------------------------------
     1. Loader
     --------------------------------------------------------------------- */
  function initLoader() {
    var loader = document.getElementById("loader");
    if (!loader) return;
    function hide() { loader.classList.add("is-hidden"); }
    if (document.readyState === "complete") hide();
    else window.addEventListener("load", hide);
    window.setTimeout(hide, 1800);
  }

  /* ---------------------------------------------------------------------
     2. Theme toggle
     --------------------------------------------------------------------- */
  function initTheme() {
    var button = document.getElementById("themeToggle");
    var root = document.documentElement;
    var saved = store.get("aurelia-theme");
    if (saved === "light" || saved === "dark") root.setAttribute("data-theme", saved);

    function sync() {
      if (!button) return;
      var light = root.getAttribute("data-theme") === "light";
      button.setAttribute("aria-pressed", String(light));
      button.setAttribute("aria-label", light ? "Switch to dark theme" : "Switch to light theme");
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", light ? "#F6F1E7" : "#0B0B0C");
    }

    sync();
    if (!button) return;
    button.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
      root.setAttribute("data-theme", next);
      store.set("aurelia-theme", next);
      sync();
    });
  }

  /* ---------------------------------------------------------------------
     3. Sticky header state
     --------------------------------------------------------------------- */
  function initHeader() {
    var header = document.getElementById("siteHeader");
    if (!header) return;
    function update() { header.classList.toggle("is-scrolled", window.scrollY > 24); }
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  /* ---------------------------------------------------------------------
     4. Mobile navigation
     --------------------------------------------------------------------- */
  function initMobileNav() {
    var toggle = document.getElementById("navToggle");
    var nav = document.getElementById("primary-navigation");
    if (!toggle || !nav) return;

    function close() {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open navigation menu");
    }
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      nav.classList.toggle("is-open", !open);
      toggle.setAttribute("aria-expanded", String(!open));
      toggle.setAttribute("aria-label", open ? "Open navigation menu" : "Close navigation menu");
    });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    document.addEventListener("click", function (e) {
      if (!nav.contains(e.target) && !toggle.contains(e.target)) close();
    });
    window.addEventListener("resize", function () { if (window.innerWidth >= 1024) close(); });
  }

  /* ---------------------------------------------------------------------
     5. Active navigation highlighting
     --------------------------------------------------------------------- */
  function initActiveNav() {
    var current = window.location.pathname.split("/").pop() || "index.html";
    /* Pages without their own nav entry inherit the section they belong to. */
    var sectionFor = {
      "blog.html": "about.html",
      "blog-post.html": "about.html",
      "careers.html": "about.html",
      "community.html": "about.html",
      "cart.html": "menu.html",
      "checkout.html": "menu.html",
      "item-details.html": "menu.html",
      "my-orders.html": "menu.html",
      "offers.html": "menu.html",
      "order-success.html": "menu.html",
      "order-tracking.html": "menu.html",
      "faq.html": "contact.html",
      "privacy-policy.html": "about.html",
      "terms.html": "about.html",
      "404.html": "index.html"
    };
    var activeTarget = sectionFor[current] || current;
    var links = document.querySelectorAll(".primary-nav a, .admin-nav a");
    links.forEach(function (link) {
      var href = link.getAttribute("href") || "";
      var target = href.split("/").pop();
      if (!target || target.indexOf("http") === 0) return;
      if (target === activeTarget) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
    });
  }

  /* ---------------------------------------------------------------------
     5a. Customer feedback links (additive, shared by every public page)
     --------------------------------------------------------------------- */
  function initFeedbackLinks() {
    var path = window.location.pathname || "";
    var onHome = /(^|\/)index\.html?$/i.test(path) || path === "" || path.endsWith("/");
    var href = onHome ? "#customer-feedback" : "index.html#customer-feedback";

    function addItem(list) {
      if (!list || list.tagName !== "UL") return;
      if (list.querySelector('a[href$="#customer-feedback"]')) return;
      var item = document.createElement("li");
      var link = document.createElement("a");
      link.href = href;
      link.textContent = "Feedback";
      item.appendChild(link);
      list.appendChild(item);
    }

    var navList = document.querySelector("#primary-navigation ul");
    addItem(navList);

    document.querySelectorAll(".site-footer .footer-col h3").forEach(function (heading) {
      if (heading.textContent.trim() === "Explore") addItem(heading.nextElementSibling);
    });
  }

  /* ---------------------------------------------------------------------
     6. Scroll reveal
     --------------------------------------------------------------------- */
  function initReveal() {
    var items = document.querySelectorAll(".reveal, .reveal-left, .reveal-right, .reveal-zoom, .stagger");
    if (!items.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-visible"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------------------------------------------------------------------
     8. Animated counters
     --------------------------------------------------------------------- */
  function initCounters() {
    var counters = document.querySelectorAll("[data-count]");
    if (!counters.length) return;
    function finish(el) { el.textContent = el.getAttribute("data-count") + (el.getAttribute("data-suffix") || ""); }
    if (reduceMotion || !("IntersectionObserver" in window)) { counters.forEach(finish); return; }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var target = parseFloat(el.getAttribute("data-count")) || 0;
        var suffix = el.getAttribute("data-suffix") || "";
        el.classList.add("counting");
        var start = performance.now();
        var duration = 1400;
        function frame(now) {
          var p = Math.min((now - start) / duration, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if (p < 1) window.requestAnimationFrame(frame);
        }
        window.requestAnimationFrame(frame);
        observer.unobserve(el);
      });
    }, { threshold: 0.5 });
    counters.forEach(function (el) { observer.observe(el); });
  }

  /* ---------------------------------------------------------------------
     9. Generic slider/carousel
     --------------------------------------------------------------------- */
  function initSliders() {
    document.querySelectorAll("[data-slider]").forEach(function (slider) {
      var track = slider.querySelector(".slider-track");
      var slides = track ? Array.prototype.slice.call(track.querySelectorAll(".slide")) : [];
      if (!slides.length) return;

      /* Arrows are not always children of the slider — on the home page they
         sit in the section heading. Scope the lookup to the nearest section. */
      var scope = slider.closest("section") || slider;
      var prev = slider.querySelector("[data-slider-prev]") || scope.querySelector("[data-slider-prev]");
      var next = slider.querySelector("[data-slider-next]") || scope.querySelector("[data-slider-next]");
      var dotsBox = slider.querySelector("[data-slider-dots]");
      var status = slider.querySelector("[data-slider-status]");
      var viewport = slider.querySelector(".slider-viewport") || slider;
      var interval = parseInt(slider.getAttribute("data-slider") || "6000", 10);

      /* Nothing to scroll: hide the arrows and never start autoplay. */
      if (slides.length < 2) {
        if (prev) prev.hidden = true;
        if (next) next.hidden = true;
        if (dotsBox) dotsBox.hidden = true;
        return;
      }

      var index = 0;
      var timer = null;

      if (dotsBox) {
        slides.forEach(function (_, i) {
          var dot = document.createElement("button");
          dot.type = "button";
          dot.className = "slider-dot" + (i === 0 ? " is-active" : "");
          dot.setAttribute("role", "tab");
          dot.setAttribute("aria-label", "Show slide " + (i + 1));
          dot.setAttribute("aria-selected", String(i === 0));
          dot.addEventListener("click", function () { stop(); goTo(i); play(); });
          dotsBox.appendChild(dot);
        });
      }
      var dots = dotsBox ? Array.prototype.slice.call(dotsBox.children) : [];

      /* Wrap in both directions: first → last and last → first. */
      function goTo(nextIndex) {
        index = (nextIndex + slides.length) % slides.length;
        if (track) track.style.transform = "translateX(-" + index * 100 + "%)";
        slides.forEach(function (slide, i) { slide.setAttribute("aria-hidden", String(i !== index)); });
        dots.forEach(function (dot, i) {
          dot.classList.toggle("is-active", i === index);
          dot.setAttribute("aria-selected", String(i === index));
        });
        if (status) status.textContent = "Slide " + (index + 1) + " of " + slides.length;
      }
      function play() { if (!reduceMotion && interval > 0 && !timer) timer = window.setInterval(function () { goTo(index + 1); }, interval); }
      function stop() { if (timer) { window.clearInterval(timer); timer = null; } }

      function onKey(event) {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        stop();
        goTo(index + (event.key === "ArrowRight" ? 1 : -1));
        play();
      }

      if (prev) prev.addEventListener("click", function () { stop(); goTo(index - 1); play(); });
      if (next) next.addEventListener("click", function () { stop(); goTo(index + 1); play(); });

      /* Pause on hover or focus anywhere in the section, including arrows
         that live outside the slider element. */
      scope.addEventListener("mouseenter", stop);
      scope.addEventListener("mouseleave", play);
      scope.addEventListener("focusin", stop);
      scope.addEventListener("focusout", function (event) {
        if (!scope.contains(event.relatedTarget)) play();
      });

      /* Keyboard support when the carousel or one of its controls is focused. */
      if (!slider.hasAttribute("tabindex")) slider.setAttribute("tabindex", "0");
      slider.setAttribute("role", "group");
      slider.addEventListener("keydown", onKey);
      scope.addEventListener("keydown", function (event) {
        if (event.target !== slider) onKey(event);
      });

      /* Touch swipe on mobile. */
      var touchStart = null;
      viewport.addEventListener("touchstart", function (event) {
        var touch = event.changedTouches[0];
        touchStart = { x: touch.clientX, y: touch.clientY };
      }, { passive: true });
      viewport.addEventListener("touchend", function (event) {
        if (!touchStart) return;
        var touch = event.changedTouches[0];
        var deltaX = touch.clientX - touchStart.x;
        var deltaY = touch.clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(deltaX) > 40 && Math.abs(deltaX) > Math.abs(deltaY)) {
          stop();
          goTo(index + (deltaX < 0 ? 1 : -1));
          play();
        }
      }, { passive: true });

      goTo(0);
      play();
    });
  }

  /* ---------------------------------------------------------------------
     10. Accordion
     --------------------------------------------------------------------- */
  function initAccordions() {
    document.querySelectorAll("[data-accordion-trigger]").forEach(function (trigger) {
      var panel = document.getElementById(trigger.getAttribute("data-accordion-trigger"));
      if (!panel) return;
      trigger.addEventListener("click", function () {
        var open = trigger.getAttribute("aria-expanded") === "true";
        trigger.setAttribute("aria-expanded", String(!open));
        panel.hidden = open;
      });
    });
  }

  /* ---------------------------------------------------------------------
     11. Tabs
     --------------------------------------------------------------------- */
  function initTabs() {
    document.querySelectorAll("[data-tabs]").forEach(function (group) {
      var buttons = Array.prototype.slice.call(group.querySelectorAll("[data-tab]"));
      var panels = Array.prototype.slice.call(group.querySelectorAll("[data-tab-panel]"));
      buttons.forEach(function (button) {
        button.addEventListener("click", function () {
          var name = button.getAttribute("data-tab");
          buttons.forEach(function (b) {
            var active = b === button;
            b.setAttribute("aria-selected", String(active));
            b.classList.toggle("is-active", active);
            b.tabIndex = active ? 0 : -1;
          });
          panels.forEach(function (panel) { panel.hidden = panel.getAttribute("data-tab-panel") !== name; });
        });
      });
    });
  }

  /* ---------------------------------------------------------------------
     12. Modals
     --------------------------------------------------------------------- */
  function initModals() {
    var lastFocused = null;
    document.querySelectorAll("[data-modal-open]").forEach(function (opener) {
      opener.addEventListener("click", function () {
        var modal = document.getElementById(opener.getAttribute("data-modal-open"));
        if (!modal) return;
        lastFocused = document.activeElement;
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");
        var first = modal.querySelector("button, a, input");
        if (first) first.focus();
      });
    });
    document.querySelectorAll("[data-modal-close]").forEach(function (closer) {
      closer.addEventListener("click", function () {
        var modal = closer.closest(".modal");
        if (!modal) return;
        closeModal(modal);
      });
    });
    function closeModal(modal) {
      modal.classList.remove("is-open");
      modal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("modal-open");
      if (lastFocused) lastFocused.focus();
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var open = document.querySelector(".modal.is-open");
      if (open) closeModal(open);
    });
    document.addEventListener("click", function (e) {
      if (e.target.classList && e.target.classList.contains("modal-backdrop")) closeModal(e.target.closest(".modal"));
    });
    window.Aurelia.closeModal = closeModal;
  }

  /* ---------------------------------------------------------------------
     13. Back to top
     --------------------------------------------------------------------- */
  function initBackToTop() {
    var button = document.getElementById("backToTop");
    if (!button) return;
    function update() { button.classList.toggle("is-visible", window.scrollY > 500); }
    update();
    window.addEventListener("scroll", update, { passive: true });
    button.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------------------------------------------------------------------
     14. Custom cursor and 3D tilt
     --------------------------------------------------------------------- */
  function initCursor() {
    var cursor = document.getElementById("cursor");
    if (!cursor || !finePointer || reduceMotion) return;
    document.addEventListener("pointermove", function (e) {
      cursor.style.left = e.clientX + "px";
      cursor.style.top = e.clientY + "px";
      cursor.classList.add("is-visible");
    });
    document.addEventListener("pointerover", function (e) {
      if (e.target.closest("a, button, [data-cursor], .card")) cursor.classList.add("is-active");
    });
    document.addEventListener("pointerout", function (e) {
      if (e.target.closest("a, button, [data-cursor], .card")) cursor.classList.remove("is-active");
    });
    document.addEventListener("mouseleave", function () { cursor.classList.remove("is-visible"); });
  }

  function initTilt() {
    if (reduceMotion || !finePointer) return;
    document.querySelectorAll("[data-tilt]").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var rect = card.getBoundingClientRect();
        var x = (e.clientX - rect.left) / rect.width;
        var y = (e.clientY - rect.top) / rect.height;
        card.style.setProperty("--ry", ((x - .5) * 9).toFixed(2) + "deg");
        card.style.setProperty("--rx", ((.5 - y) * 9).toFixed(2) + "deg");
      });
      card.addEventListener("pointerleave", function () {
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--rx", "0deg");
      });
    });
  }

  /* ---------------------------------------------------------------------
     15. Form validation
     --------------------------------------------------------------------- */
  function setFieldError(field, message) {
    var error = field.parentNode.querySelector(".field-error");
    if (!error) {
      error = document.createElement("span");
      error.className = "field-error";
      field.parentNode.appendChild(error);
    }
    error.textContent = message || "";
    field.classList.toggle("is-invalid", Boolean(message));
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
  }

  /* Pakistani numbers are accepted as 03XX XXXXXXX, +92 3XX XXXXXXX or
     0092 3XX XXXXXXX, with or without spaces/dashes. */
  function isPakistaniPhone(value) {
    return Boolean(normalizePakistaniPhone(value));
  }

  /* Canonical storage/API format for Pakistani numbers: 923XXXXXXXXX.
     Accepts 03XXXXXXXXX, +923XXXXXXXXX and 00923XXXXXXXXX. */
  function normalizePakistaniPhone(value) {
    var digits = String(value == null ? "" : value).replace(/\D/g, "");
    if (digits.length === 14 && digits.slice(0, 4) === "0092") digits = "0" + digits.slice(4);
    if (digits.length === 12 && digits.slice(0, 2) === "92") digits = "0" + digits.slice(2);
    if (digits.length === 11 && digits.charAt(0) === "0") digits = "92" + digits.slice(1);
    return /^923\d{9}$/.test(digits) ? digits : "";
  }

  function validateField(field) {
    var rules = (field.getAttribute("data-rules") || "").split("|").filter(Boolean);
    var value = (field.value || "").trim();
    var label = field.getAttribute("data-label") || "This field";

    for (var i = 0; i < rules.length; i += 1) {
      var rule = rules[i];
      if (rule === "required" && !value) return label + " is required.";
      if (rule === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter a valid email address.";
      if (rule === "phone" && value && !isPakistaniPhone(value)) return "Enter a valid Pakistani number like 03XX XXXXXXX.";
      if (rule.indexOf("minlen:") === 0 && value.length < parseInt(rule.split(":")[1], 10)) return label + " is too short.";
      if (rule.indexOf("min:") === 0 && Number(value) < Number(rule.split(":")[1])) return label + " is too small.";
      if (rule.indexOf("max:") === 0 && Number(value) > Number(rule.split(":")[1])) return label + " is too large.";
      if (rule === "number" && value && isNaN(Number(value))) return label + " must be a number.";
      if (rule.indexOf("match:") === 0) {
        var other = document.getElementById(rule.split(":")[1]);
        if (other && other.value !== value) return "The two values do not match.";
      }
    }
    return "";
  }

  function initForms() {
    document.querySelectorAll("form[data-validate]").forEach(function (form) {
      var fields = Array.prototype.slice.call(form.querySelectorAll("[data-rules]"));
      fields.forEach(function (field) {
        field.addEventListener("blur", function () { setFieldError(field, validateField(field)); });
        field.addEventListener("input", function () {
          if (field.classList.contains("is-invalid")) setFieldError(field, validateField(field));
        });
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var firstInvalid = null;
        fields.forEach(function (field) {
          var message = validateField(field);
          setFieldError(field, message);
          if (message && !firstInvalid) firstInvalid = field;
        });
        if (firstInvalid) { firstInvalid.focus(); toast("Please check the highlighted fields.", true); return; }
        var message = form.getAttribute("data-success-message") || "Saved successfully.";
        toast(message);
        if (form.hasAttribute("data-reset-on-success")) form.reset();
      });
    });
  }

  /* ---------------------------------------------------------------------
     16. Newsletter, copy buttons, lightbox
     --------------------------------------------------------------------- */
  function initNewsletter() {
    document.querySelectorAll("form[data-newsletter]").forEach(function (form) {
      var input = form.querySelector('input[type="email"]');
      var button = form.querySelector('button[type="submit"]');
      if (!input) return;

      var COOLDOWN_MS = 60 * 1000;
      var STORAGE_KEY = "aurelia_newsletter_sent_at";
      var cooldownTimer = null;

      function remainingMs() {
        var sentAt = Number(store.get(STORAGE_KEY)) || 0;
        return Math.max(0, sentAt + COOLDOWN_MS - Date.now());
      }

      function refreshButton() {
        if (!button) return;
        var left = remainingMs();
        button.disabled = left > 0;
        button.textContent = left > 0 ? "Wait " + Math.ceil(left / 1000) + "s" : "Join the list";
        if (left > 0 && !cooldownTimer) cooldownTimer = window.setInterval(refreshButton, 1000);
        if (!left && cooldownTimer) {
          window.clearInterval(cooldownTimer);
          cooldownTimer = null;
        }
      }

      function friendlyError(error) {
        var code = error && error.code ? String(error.code) : "";
        var raw = error && error.message ? String(error.message) : "";
        if (code === "23505" || /duplicate|unique|already exists/i.test(raw)) {
          return "You're already on the list — thanks for joining.";
        }
        if (/not configured/i.test(raw)) {
          return "The newsletter service is not configured yet. Please try again later.";
        }
        if (/permission denied|row-level security|policy/i.test(raw)) {
          return "We couldn't save your email right now. Please try again later.";
        }
        if (/relation|does not exist|no such table/i.test(raw)) {
          return "Newsletter storage is not ready yet. Please try again later.";
        }
        var api = window.AureliaSupabase;
        if (api && typeof api.friendlyError === "function") return api.friendlyError(error);
        return "We couldn't save your email. Please try again.";
      }

      async function saveSubscriber(email) {
        var api = window.AureliaSupabase;
        if (!api || typeof api.whenReady !== "function") {
          throw new Error("The newsletter service is not available yet. Please refresh and try again.");
        }
        var client = await api.whenReady();
        var request = client.from("newsletter_subscribers").insert({ email: email });
        if (typeof api.withTimeout === "function") request = api.withTimeout(request, "Newsletter", 12000);
        var result = await request;
        if (result.error) throw result.error;
        return result;
      }

      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var left = remainingMs();
        if (left > 0) {
          toast("Thanks — please wait " + Math.ceil(left / 1000) + " seconds before trying again.", true);
          refreshButton();
          return;
        }

        var email = input.value.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
          toast("Enter a valid email address.", true);
          input.focus();
          return;
        }

        if (button) {
          button.disabled = true;
          button.textContent = "Joining…";
        }
        try {
          await saveSubscriber(email);
          store.set(STORAGE_KEY, String(Date.now()));
          input.value = "";
          toast("You are on the list. Thank you.");
        } catch (error) {
          toast(friendlyError(error), true);
        } finally {
          refreshButton();
        }
      });

      refreshButton();
    });
  }

  function initCopyButtons() {
    document.querySelectorAll("[data-copy]").forEach(function (button) {
      button.addEventListener("click", function () {
        var code = button.getAttribute("data-copy");
        copyText(code).then(function () {
          toast(code + " copied to clipboard.");
          var original = button.textContent;
          button.textContent = "Copied";
          window.setTimeout(function () { button.textContent = original; }, 1800);
        }).catch(function () { toast("Could not copy. Please select the code manually.", true); });
      });
    });
  }

  function initLightbox() {
    var groups = {};
    document.querySelectorAll("[data-lightbox]").forEach(function (item) {
      var name = item.getAttribute("data-lightbox");
      (groups[name] = groups[name] || []).push(item);
    });

    Object.keys(groups).forEach(function (name) {
      var items = groups[name];
      items.forEach(function (item, index) {
        item.addEventListener("click", function () { open(index); });
      });
      function open(index) {
        var modal = document.getElementById("lightboxModal");
        if (!modal) return;
        var image = modal.querySelector("[data-lightbox-image]");
        var caption = modal.querySelector("[data-lightbox-caption]");
        var source = items[index].querySelector("img");
        if (image && source) { image.src = source.src; image.alt = source.alt || ""; }
        if (caption) caption.textContent = items[index].getAttribute("data-caption") || "";
        modal.classList.add("is-open");
        modal.setAttribute("aria-hidden", "false");
        document.body.classList.add("modal-open");
        modal.dataset.index = String(index);
        modal.dataset.group = name;
      }
    });

    var modal = document.getElementById("lightboxModal");
    if (!modal) return;
    function step(delta) {
      var group = groups[modal.dataset.group] || [];
      if (!group.length) return;
      var next = (parseInt(modal.dataset.index, 10) + delta + group.length) % group.length;
      var image = modal.querySelector("[data-lightbox-image]");
      var source = group[next].querySelector("img");
      if (image && source) { image.src = source.src; image.alt = source.alt || ""; }
      modal.dataset.index = String(next);
    }
    var prev = modal.querySelector("[data-lightbox-prev]");
    var next = modal.querySelector("[data-lightbox-next]");
    if (prev) prev.addEventListener("click", function () { step(-1); });
    if (next) next.addEventListener("click", function () { step(1); });
    document.addEventListener("keydown", function (e) {
      if (!modal.classList.contains("is-open")) return;
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "ArrowRight") step(1);
    });
  }

  /* WhatsApp ordering is one small module used by every page. Loading it
     here keeps all HTML pages in sync and guarantees js/config.js,
     window.Aurelia and the page controllers are already available. */
  function loadWhatsappOrdering() {
    if (document.getElementById("aurelia-whatsapp-module")) return;
    var script = document.createElement("script");
    script.id = "aurelia-whatsapp-module";
    script.src = "js/whatsapp-order.js";
    script.defer = true;
    document.head.appendChild(script);
  }

  /* ---------------------------------------------------------------------
     17. Boot
     --------------------------------------------------------------------- */
  function boot() {
    bindImageFallbacks(document);
    bindQuantitySteppers(document);
    initLoader();
    initTheme();
    initHeader();
    initMobileNav();
    initFeedbackLinks();
    initActiveNav();
    initReveal();
    initCounters();
    initSliders();
    initAccordions();
    initTabs();
    initModals();
    initBackToTop();
    initCursor();
    initTilt();
    initForms();
    initNewsletter();
    initCopyButtons();
    initLightbox();

    var year = document.getElementById("year");
    if (year) year.textContent = String(window.AureliaDateTime.karachiYear());
    loadWhatsappOrdering();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
