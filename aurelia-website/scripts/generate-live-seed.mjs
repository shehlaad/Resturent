#!/usr/bin/env node
/**
 * Generates supabase/seed.sql from the public rows currently visible to the
 * browser. It uses only the anon/publishable key in js/supabase-config.js.
 *
 * Run: npm run db:seed:live
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const configPath = resolve(siteRoot, "js", "supabase-config.js");
const outputPath = resolve(siteRoot, "supabase", "seed.sql");

const config = readFileSync(configPath, "utf8");
const url = config.match(/window\.SUPABASE_URL\s*=\s*"([^"]+)"/)?.[1];
const key = config.match(/window\.SUPABASE_ANON_KEY\s*=\s*"([^"]+)"/)?.[1];

if (!url || !key) {
  console.error("Cannot read public Supabase config from js/supabase-config.js.");
  process.exit(1);
}

if (/service_role|sb_secret/i.test(key)) {
  console.error("Refusing to generate a seed from a secret key. Use only the anon/publishable key.");
  process.exit(1);
}

const headers = { apikey: key, Authorization: `Bearer ${key}` };

async function rows(table, order) {
  const response = await fetch(`${url}/rest/v1/${table}?select=*&order=${encodeURIComponent(order)}`, { headers });
  if (!response.ok) throw new Error(`${table}: HTTP ${response.status} ${await response.text()}`);
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error(`${table}: unexpected response`);
  return data;
}

function literal(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "object") return `'${JSON.stringify(value).replace(/'/g, "''")}'::jsonb`;
  return `'${String(value).replace(/'/g, "''")}'`;
}

function insertStatement(table, data, conflictColumn) {
  if (!data.length) return `-- No public ${table} rows were visible when this seed was generated.\n`;
  const columns = Object.keys(data[0]);
  const updates = columns.filter((column) => column !== conflictColumn).map((column) => `${column} = excluded.${column}`);
  const values = data.map((row) => `  (${columns.map((column) => literal(row[column])).join(", ")})`).join(",\n");
  return `insert into public.${table} (${columns.join(", ")})\nvalues\n${values}\non conflict (${conflictColumn}) do update set\n  ${updates.join(",\n  ")};\n\n`;
}

try {
  const [categories, menuItems, settings] = await Promise.all([
    rows("categories", "sort_order,name"),
    rows("menu_items", "category_id,name"),
    rows("site_settings", "key"),
  ]);

  const sql = `-- Generated from live public Supabase data by scripts/generate-live-seed.mjs.
-- Public rows only: active categories, available menu items and public site settings.
-- Re-runnable. New database changes belong in supabase/migrations/, not here.

${insertStatement("categories", categories, "id")}${insertStatement("menu_items", menuItems, "id")}${insertStatement("site_settings", settings, "key")}`;

  writeFileSync(outputPath, sql, "utf8");
  console.log(`Wrote ${relativeText(outputPath)} (${categories.length} categories, ${menuItems.length} menu items, ${settings.length} settings).`);
} catch (error) {
  console.error(`Seed generation failed: ${error.message}`);
  process.exit(1);
}

function relativeText(path) {
  return path.replace(/\\/g, "/").split("/").slice(-2).join("/");
}
