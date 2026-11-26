/* ==========================================================================
   AURELIA — SHARED SUPABASE CLIENT (browser only)

   Only the public URL and anon/publishable key are used here. The Supabase JS
   library is loaded from the CDN; the vendored copy is a fallback for offline
   development. One client is created and shared as window.supabaseClient.
   NEVER put a service_role key, secret key or database password in this file.
   ========================================================================== */

(function () {
  "use strict";

  var CDN_URL = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  var LOCAL_FALLBACK = window.AURELIA_SUPABASE_VENDOR_PATH || "vendor/supabase-js.js";
  var legacy = window.AURELIA_SUPABASE_CONFIG || {};
  var url = window.SUPABASE_URL || legacy.url || "";
  var anonKey = window.SUPABASE_ANON_KEY || legacy.publishableKey || "";

  var client = null;
  var readyPromise = null;

  function isPlaceholder(value) {
    return !value || /your[_-]?|placeholder|example|xxx|change[_-]?me|<[^>]+>/i.test(String(value));
  }

  function isConfigured() {
    return Boolean(url && anonKey && !isPlaceholder(url) && !isPlaceholder(anonKey));
  }

  function missingMessage() {
    return (
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and " +
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in aurelia-website/.env.local, then run " +
      "node scripts/generate-supabase-config.mjs. Only the public anon key belongs in " +
      "js/supabase-config.js."
    );
  }

  function libraryMessage() {
    return (
      "Supabase JS could not be loaded from " + CDN_URL + " or " + LOCAL_FALLBACK +
      ". Serve the site over HTTP (npx serve .) and check your connection."
    );
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-supabase-sdk="' + src + '"]');
      if (existing) {
        if (window.supabase && typeof window.supabase.createClient === "function") resolve();
        else {
          existing.addEventListener("load", resolve, { once: true });
          existing.addEventListener("error", function () { reject(new Error("Failed to load " + src)); }, { once: true });
        }
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.setAttribute("data-supabase-sdk", src);
      script.onload = resolve;
      script.onerror = function () { reject(new Error("Failed to load " + src)); };
      document.head.appendChild(script);
    });
  }

  function libraryAvailable() {
    return Boolean(window.supabase && typeof window.supabase.createClient === "function");
  }

  function ensureLibrary() {
    if (libraryAvailable()) return Promise.resolve();
    if (!readyPromise) {
      readyPromise = loadScript(CDN_URL)
        .catch(function () { return loadScript(LOCAL_FALLBACK); })
        .then(function () {
          if (!libraryAvailable()) throw new Error(libraryMessage());
        });
    }
    return readyPromise;
  }

  function buildClient() {
    if (!isConfigured()) {
      console.error("[AURELIA][Supabase] " + missingMessage());
      throw new Error(missingMessage());
    }
    if (!libraryAvailable()) {
      console.error("[AURELIA][Supabase] " + libraryMessage());
      throw new Error(libraryMessage());
    }
    if (!client) {
      client = window.supabase.createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
        global: { headers: { "X-Client-Info": "aurelia-static-site" } }
      });
    }
    window.supabaseClient = client;
    return client;
  }

  /* Synchronous helper kept for the pre-existing bootstrap script. Callers
     that may run before the CDN finishes should use whenReady() instead. */
  function getClient() {
    return buildClient();
  }

  function whenReady() {
    if (!isConfigured()) return Promise.reject(new Error(missingMessage()));
    return ensureLibrary().then(buildClient);
  }

  function getConfig() {
    return { url: url, anonKey: anonKey, isConfigured: isConfigured() };
  }

  /* Shared guard for writes. A stuck request must never leave a form spinner
     running forever, so every page call goes through this wrapper. */
  function withTimeout(promise, label, milliseconds) {
    var limit = Number(milliseconds) || 12000;
    return new Promise(function (resolve, reject) {
      var timer = window.setTimeout(function () {
        reject(new Error(label + " request timed out. Please try again."));
      }, limit);
      promise.then(
        function (value) { window.clearTimeout(timer); resolve(value); },
        function (error) { window.clearTimeout(timer); reject(error); }
      );
    });
  }

  /* Server validation errors are safe to show. Everything else becomes a
     calm, readable message instead of a raw Postgres/network error. */
  function friendlyError(error) {
    var message = error && error.message ? String(error.message) : String(error || "");
    if (/timed out|timeout/i.test(message)) return "That took too long. Please try again.";
    if (/failed to fetch|network|load failed|offline/i.test(message)) {
      return "We couldn't reach the server. Check your connection and try again.";
    }
    if (/not available|no longer available/i.test(message)) {
      return "One or more dishes are no longer available. Please refresh the menu and try again.";
    }
    if (/coupon/i.test(message)) return message;
    if (/name|phone|address|quantity|order type|payment method|notes/i.test(message)) return message;
    if (/closed right now/i.test(message)) return message;
    if (/duplicate|already exists/i.test(message)) return "That looks like a duplicate request. Please check and try again.";
    return "Something went wrong. Please try again in a moment.";
  }

  /* Page scripts call this instead of guessing whether data replacement has
     finished. If no bootstrap is present, callbacks run immediately. */
  function onDataReady(callback) {
    if (typeof callback !== "function") return;
    var ran = false;
    function run() { if (!ran) { ran = true; callback(); } }
    function hasBootstrap() {
      return Boolean(
        window.AURELIA_SUPABASE_BOOTSTRAP_ACTIVE ||
        document.querySelector("script[data-supabase-tables]")
      );
    }
    function decide() {
      if (window.AURELIA_DATA_READY_SOURCE || !hasBootstrap()) { run(); return; }
      document.addEventListener("aurelia:data-ready", run, { once: true });
      window.setTimeout(run, 12000);
    }
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", decide, { once: true });
    } else {
      decide();
    }
  }

  window.supabaseClient = null;
  window.AureliaSupabase = {
    isConfigured: isConfigured,
    getConfig: getConfig,
    getClient: getClient,
    whenReady: whenReady,
    missingMessage: missingMessage,
    onDataReady: onDataReady,
    withTimeout: withTimeout,
    friendlyError: friendlyError,
    CDN_URL: CDN_URL
  };

  whenReady().catch(function (error) {
    console.error("[AURELIA][Supabase] " + error.message);
  });
})();
