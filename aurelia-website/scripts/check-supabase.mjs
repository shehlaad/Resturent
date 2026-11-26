#!/usr/bin/env node
/**
 * Browser-equivalent Supabase diagnostic for the static site.
 *
 * Uses ONLY the public URL and publishable key from js/supabase-config.js —
 * the same values the browser uses. No service_role key, secret key, or
 * database password is read or required.
 *
 * Usage:  node scripts/check-supabase.mjs
 * Exit 0: the public tables the website reads are reachable and populated.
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
  const url =
    source.match(/window\.SUPABASE_URL\s*=\s*["']([^"']+)["']/)?.[1] ||
    source.match(/url:\s*["']([^"']+)["']/)?.[1];
  const publishableKey =
    source.match(/window\.SUPABASE_ANON_KEY\s*=\s*["']([^"']+)["']/)?.[1] ||
    source.match(/publishableKey:\s*["']([^"']+)["']/)?.[1];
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

// Exactly the reads js/supabase-bootstrap.js sends from the browser.
const siteTables = [
  { table: "categories", path: "rest/v1/categories?select=*&order=name.asc&limit=1", filter: "is_active=eq.true" },
  { table: "menu_items", path: "rest/v1/menu_items?select=*&order=name.asc&limit=1", filter: "is_available=eq.true" },
  { table: "site_settings", path: "rest/v1/site_settings?select=*&order=key.asc&limit=1", filter: "" },
];

console.log("\n== 3. Public tables used by the website ==");
const results = [];
for (const { table, path, filter } of siteTables) {
  const query = filter ? path + "&" + filter : path;
  const result = await probe(table, query);
  const rows = Array.isArray(result.body) ? result.body.length : 0;
  results.push({ table, ...result, rows });
  if (result.status !== 200) problems.push(`${table}: HTTP ${result.status}`);
  else if (rows === 0) problems.push(`${table}: reachable but has no available rows`);
}

console.log("\n== 4. Protected table (anon MUST be denied) ==");
const orders = await probe("orders (anon)", "rest/v1/orders?select=id&limit=1");
if (orders.status === 200 && Array.isArray(orders.body) && orders.body.length > 0) {
  problems.push("orders: anonymous visitors can read real order rows — check RLS immediately.");
}

console.log("\n== Summary ==");
console.table(
  results.map(({ table, status, rows }) => ({ table, http: status, sample_rows: rows })),
);

if (!problems.length) {
  console.log("PASS: the site can load live content from Supabase and orders are protected.");
  process.exit(0);
}

console.error("FAIL: the site will fall back to js/*-data.js.");
for (const problem of problems) console.error(`- ${problem}`);
console.error(
  "\nError guide:\n" +
    "  PGRST205 = table missing from PostgREST's schema cache → apply the migration.\n" +
    "  42501    = RLS/client privilege problem → check supabase/migrations/.\n" +
    "  401      = invalid key → regenerate js/supabase-config.js from .env.local.\n" +
    "  200 + [] = table reachable but empty → re-run the seed (npm run db:seed:live).",
);
process.exit(1);
