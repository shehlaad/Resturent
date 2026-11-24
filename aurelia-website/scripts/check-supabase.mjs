#!/usr/bin/env node
/**
 * Browser-equivalent Supabase diagnostic for the static site.
 *
 * Uses ONLY the public URL and publishable key from js/supabase-config.js —
 * the same values the browser uses. No service_role key, secret key, or
 * database password is read or required.
 *
 * Usage:  node scripts/check-supabase.mjs
 * Exit 0: all three site tables are readable and contain rows.
 * Exit 1: something is missing (the exact API error is printed).
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, "..");
const configPath = join(siteRoot, "js", "supabase-config.js");

function readConfig() {
  const source = readFileSync(configPath, "utf8");
  const url = source.match(/url:\s*["']([^"']+)["']/)?.[1];
  const publishableKey = source.match(/publishableKey:\s*["']([^"']+)["']/)?.[1];
  return { url, publishableKey };
}

function looksLikePlaceholder(value) {
  return !value || /your[_-]?|placeholder|example|xxx|change[_-]?me/i.test(value);
}

const { url, publishableKey } = readConfig();
const problems = [];

console.log("== 1. Configuration ==");
console.log(`Config file: ${configPath}`);
console.log(`URL: ${url || "(missing)"}`);
console.log(
  `Publishable key: ${publishableKey ? publishableKey.slice(0, 22) + "…" : "(missing)"} ` +
    `(length ${publishableKey?.length ?? 0})`,
);

if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
  problems.push("Project URL is missing or not a valid Supabase URL.");
}
if (looksLikePlaceholder(publishableKey) || !publishableKey.startsWith("sb_publishable_")) {
  problems.push("Publishable key is missing or still a placeholder.");
}

if (problems.length) {
  console.error("\nRESULT: configuration is not ready.");
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}
console.log("Config check: OK (real URL and publishable key, no secret).");

const headers = {
  apikey: publishableKey,
  Authorization: `Bearer ${publishableKey}`,
  Accept: "application/json",
  "Cache-Control": "no-cache",
};

async function probe(label, path) {
  try {
    const response = await fetch(`${url}/${path}`, { headers });
    const text = await response.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
    console.log(`\n[${label}] GET /${path}`);
    console.log(`HTTP ${response.status} ${response.statusText}`.trim());
    console.log(typeof parsed === "string" ? parsed.slice(0, 400) : JSON.stringify(parsed, null, 2));
    return { status: response.status, body: parsed };
  } catch (error) {
    console.log(`\n[${label}] NETWORK ERROR: ${error.message}`);
    return { status: 0, body: null };
  }
}

console.log("\n== 2. Publishable key validity ==");
const auth = await probe("auth settings", "auth/v1/settings");
if (auth.status !== 200) {
  problems.push("The publishable key was rejected by Auth (expected HTTP 200).");
}

// Exactly the queries js/supabase-bootstrap.js sends from the browser.
const siteTables = [
  { table: "dishes", order: "name" },
  { table: "sources", order: "name" },
  { table: "gallery_items", order: "sort_order" },
];

// These belong to the separate Express + Prisma backend database, not to the
// static site's Supabase project. Reported for completeness only.
const backendTables = ["categories", "menu_items", "item_options", "site_settings"];

console.log("\n== 3. Static-site tables (these must work) ==");
const results = [];
for (const { table, order } of siteTables) {
  const result = await probe(table, `rest/v1/${table}?select=*&order=${order}.asc&limit=1`);
  const rows = Array.isArray(result.body) ? result.body.length : 0;
  results.push({ table, ...result, rows });
  if (result.status !== 200) problems.push(`${table}: HTTP ${result.status}`);
  else if (rows === 0) problems.push(`${table}: reachable but empty (no rows)`);
}

console.log("\n== 4. Backend-only tables (not queried by the static site) ==");
for (const table of backendTables) {
  await probe(`${table} (backend-only)`, `rest/v1/${table}?select=*&limit=1`);
}

console.log("\n== Summary ==");
console.table(
  results.map(({ table, status, rows }) => ({ table, http: status, sample_rows: rows })),
);

if (!problems.length) {
  console.log("PASS: the site can load live content from Supabase.");
  process.exit(0);
}

console.error("FAIL: the site will fall back to js/*-data.js.");
for (const problem of problems) console.error(`- ${problem}`);
console.error(
  "\nError guide:\n" +
    "  PGRST205 = table missing from PostgREST's schema cache → apply supabase/setup.sql.\n" +
    "  42501    = table exists but anon lacks SELECT → check GRANT SELECT in setup.sql.\n" +
    "  401      = invalid key → regenerate js/supabase-config.js from .env.local.\n" +
    "  200 + [] = table exists but is empty → re-run the seed part of setup.sql.",
);
process.exit(1);
