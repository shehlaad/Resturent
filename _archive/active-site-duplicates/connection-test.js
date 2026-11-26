/* ==========================================================================
   AURELIA — SUPABASE CONNECTION TEST
   Checks configuration, server, REST tables and Auth without any secret key.
   Public API: window.testSupabaseConnection() -> Promise<results[]>
   Each result: { id, label, status, kind, detail, fix, count }
   ========================================================================== */

(function () {
  "use strict";

  var FALLBACK_URL = "https://mpmcyzlsyzbgpopoegoe.supabase.co";

  function config() {
    var legacy = window.AURELIA_SUPABASE_CONFIG || {};
    return {
      url: window.SUPABASE_URL || legacy.url || "",
      anonKey: window.SUPABASE_ANON_KEY || legacy.publishableKey || ""
    };
  }

  function placeholder(value) {
    return !value || /your[_-]?|placeholder|example|xxx|change[_-]?me|<[^>]+>/i.test(String(value));
  }

  function result(id, label, ok, kind, detail, fix, count) {
    return {
      id: id,
      label: label,
      status: ok ? "ok" : "fail",
      kind: kind,
      detail: detail,
      fix: fix,
      count: typeof count === "number" ? count : null
    };
  }

  function fixFor(kind, table) {
    var fixes = {
      config: "Open js/supabase-config.js lines 4-5 and paste the real project URL and public anon key from Supabase Dashboard > Project Settings > API. Never use the service_role key here.",
      key: "The anon key was rejected. Copy the anon/publishable key again into js/supabase-config.js, then hard-refresh the page.",
      "table-missing": "The table " + table + " does not exist yet. Run supabase/migrations/0001_connection_tables.sql in the Supabase SQL Editor, then reload this page.",
      rls: "Row Level Security is blocking reads on " + table + ". Run supabase/public-read-policies.sql in the Supabase SQL Editor to grant public SELECT.",
      network: "Supabase could not be reached. Check your internet connection. If this page was opened with file:///, run `npx serve .` and open http://localhost:3000/connection-test.html instead.",
      project: "The project may be paused. Open the Supabase dashboard and click Restore project, then run the test again.",
      auth: "The Auth service did not answer. Restore the project in the Supabase dashboard and check that Auth is enabled.",
      unknown: "Open the browser console for the exact error, then check configuration, migration status and RLS policies."
    };
    return fixes[kind] || fixes.unknown;
  }

  function classify(status, payload) {
    var code = payload && payload.code ? String(payload.code) : "";
    var message = payload && payload.message ? String(payload.message) : "";
    if (status === 401 && /invalid api key/i.test(message)) return "key";
    if (code === "PGRST205" || /schema cache/i.test(message)) return "table-missing";
    if (status === 42501 || code === "42501" || /permission denied|row-level security/i.test(message)) return "rls";
    if (status >= 500) return "project";
    return "unknown";
  }

  function request(url, headers) {
    if (typeof fetch !== "function") return Promise.reject(new Error("fetch is unavailable in this browser"));
    return fetch(url, { headers: headers, cache: "no-store" }).then(function (response) {
      return response.text().then(function (text) {
        var payload = null;
        try { payload = JSON.parse(text); } catch (e) { payload = { message: text.slice(0, 200) }; }
        return { status: response.status, payload: payload, contentRange: response.headers.get("content-range") || "" };
      });
    });
  }

  function rowCount(response, fallbackRows) {
    var match = /\/(\d+|\*)$/.exec(response.contentRange || "");
    if (match && match[1] !== "*") return Number(match[1]);
    return Array.isArray(fallbackRows) ? fallbackRows.length : 0;
  }

  function testTable(cfg, table) {
    var headers = {
      apikey: cfg.anonKey,
      Authorization: "Bearer " + cfg.anonKey,
      Accept: "application/json",
      Prefer: "count=exact"
    };
    return request(cfg.url + "/rest/v1/" + table + "?select=*&limit=1", headers).then(function (response) {
      if (response.status >= 200 && response.status < 300) {
        return result(table, "Table " + table + " readable", true, "ok",
          "HTTP " + response.status + " — read allowed", fixFor("ok", table), rowCount(response, response.payload));
      }
      var kind = classify(response.status, response.payload);
      return result(table, "Table " + table + " readable", false, kind,
        "HTTP " + response.status + " — " + ((response.payload && response.payload.message) || "request failed"),
        fixFor(kind, table));
    }).catch(function (error) {
      return result(table, "Table " + table + " readable", false, "network",
        "Network error: " + error.message, fixFor("network", table));
    });
  }

  function testSupabaseConnection() {
    var cfg = config();
    var results = [];
    var urlValid = Boolean(cfg.url) && !placeholder(cfg.url) && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url);
    var keyValid = Boolean(cfg.anonKey) && !placeholder(cfg.anonKey) && /^(sb_publishable_|eyJ)/.test(cfg.anonKey);

    results.push(result("url", "Supabase URL set", urlValid, urlValid ? "ok" : "config",
      urlValid ? cfg.url : (cfg.url || "Missing — js/supabase-config.js has no URL"), fixFor("config")));
    results.push(result("key", "Anon key set", keyValid, keyValid ? "ok" : "config",
      keyValid ? cfg.anonKey.slice(0, 22) + "… (public anon key)" : (cfg.anonKey ? "Value looks like a placeholder" : "Missing — js/supabase-config.js has no key"),
      fixFor("config")));

    if (!urlValid || !keyValid) {
      ["server", "categories", "menu_items", "site_settings", "auth"].forEach(function (id) {
        var label = id === "server" ? "Server reachable" : id === "auth" ? "Auth service reachable" : "Table " + id + " readable";
        results.push(result(id, label, false, "config", "Skipped — configuration is invalid", fixFor("config")));
      });
      return Promise.resolve(finish(results));
    }

    var headers = { apikey: cfg.anonKey, Authorization: "Bearer " + cfg.anonKey, Accept: "application/json" };

    var server = request(cfg.url + "/auth/v1/settings", headers).then(function (response) {
      if (response.status >= 200 && response.status < 300) {
        return result("server", "Server reachable", true, "ok", "HTTP 200 — project answered", fixFor("ok"));
      }
      var kind = classify(response.status, response.payload);
      return result("server", "Server reachable", false, kind,
        "HTTP " + response.status + " — " + ((response.payload && response.payload.message) || "no response"), fixFor(kind));
    }).catch(function (error) {
      return result("server", "Server reachable", false, "network", "Network error: " + error.message, fixFor("network"));
    });

    var auth = request(cfg.url + "/auth/v1/user", {}).then(function (response) {
      if (response.status === 401) {
        return result("auth", "Auth service reachable", true, "ok",
          "HTTP 401 — Auth answered (no session, as expected)", fixFor("ok"));
      }
      if (response.status >= 200 && response.status < 300) {
        return result("auth", "Auth service reachable", true, "ok", "HTTP 200 — Auth answered", fixFor("ok"));
      }
      var kind = response.status >= 500 ? "auth" : classify(response.status, response.payload);
      return result("auth", "Auth service reachable", false, kind,
        "HTTP " + response.status + " — " + ((response.payload && response.payload.message) || "no response"), fixFor(kind));
    }).catch(function (error) {
      return result("auth", "Auth service reachable", false, "network", "Network error: " + error.message, fixFor("network"));
    });

    return Promise.all([
      server,
      testTable(cfg, "categories"),
      testTable(cfg, "menu_items"),
      testTable(cfg, "site_settings"),
      auth
    ]).then(function (all) { return finish(results.concat(all)); });
  }

  function finish(results) {
    console.groupCollapsed("%c AURELIA Supabase connection test ", "background:#0B0B0C;color:#C9A24D;padding:4px 8px;border-radius:4px;");
    console.table(results.map(function (item) {
      return { Check: item.label, Result: item.status.toUpperCase(), Detail: item.detail, Rows: item.count };
    }));
    results.forEach(function (item) {
      if (item.status === "fail") console.warn("[AURELIA][Connection] " + item.label + ": " + item.detail + " → " + item.fix);
    });
    console.groupEnd();
    return results;
  }

  window.testSupabaseConnection = testSupabaseConnection;
  window.AURELIA_FALLBACK_URL = FALLBACK_URL;
})();
