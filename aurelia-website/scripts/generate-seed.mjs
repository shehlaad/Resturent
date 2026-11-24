#!/usr/bin/env node
/**
 * Generates supabase/seed.sql from the existing local data files.
 * Run after editing js/menu-data.js, js/sources-data.js, or js/gallery-data.js.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = resolve(here, "..");

function loadData(file) {
  const sandbox = { window: {}, console };
  sandbox.window.Aurelia = {};
  vm.runInNewContext(readFileSync(resolve(siteRoot, "js", file), "utf8"), sandbox, {
    filename: file,
  });
  return sandbox.window;
}

const menuWindow = loadData("menu-data.js");
const sourcesWindow = loadData("sources-data.js");
const galleryWindow = loadData("gallery-data.js");

const dishes = menuWindow.AURELIA_MENU || [];
const sources = sourcesWindow.AURELIA_SOURCES || [];
const gallery = galleryWindow.AURELIA_GALLERY || { categories: [], items: [] };

if (!dishes.length || !sources.length || !gallery.items.length) {
  throw new Error("Local data files did not populate menu, sources, and gallery arrays.");
}

const sourceIds = new Set(sources.map((source) => source.id));
const badLinks = dishes.filter((dish) => !sourceIds.has(dish.sourceId));
if (badLinks.length) {
  throw new Error(
    "Dishes with unknown sourceId: " + badLinks.map((dish) => `${dish.id} -> ${dish.sourceId}`).join(", "),
  );
}

const categoryLabels = {};
gallery.categories.forEach((category) => {
  categoryLabels[category.id] = category.title || category.label || category.id;
});

function text(value) {
  if (value === null || value === undefined) return "''";
  return `'${String(value).replace(/'/g, "''")}'`;
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : "0";
}

function bool(value) {
  return value ? "true" : "false";
}

function array(values) {
  const list = Array.isArray(values) ? values : [];
  if (!list.length) return "ARRAY[]::text[]";
  return `ARRAY[${list.map(text).join(", ")}]::text[]`;
}

function json(value) {
  return `${text(JSON.stringify(value || {}))}::jsonb`;
}

function sourceDishes(sourceId) {
  return dishes.filter((dish) => dish.sourceId === sourceId).map((dish) => dish.id);
}

function insertBlock(table, rows) {
  const lines = [`insert into public.${table} (`];
  lines.push(`  ${rows.columns.join(", ")}`);
  lines.push(") values");
  lines.push(
    rows.values
      .map((values) => `  (${values.join(", ")})`)
      .join(",\n"),
  );
  lines.push(`on conflict (slug) do update set`);
  lines.push(
    rows.updates
      .map((column, index) => `  ${column} = excluded.${column}${index === rows.updates.length - 1 ? ";" : ","}`)
      .join("\n"),
  );
  return lines.join("\n");
}

const sourceColumns = [
  "id", "slug", "name", "category", "location", "short_description", "description",
  "supplies", "why_chosen", "image_url", "image_alt", "image_width", "image_height",
];
const sourceUpdates = sourceColumns.filter((column) => column !== "id");

const sourceValues = sources.map((source) => [
  text(source.id),
  text(source.id),
  text(source.name),
  text(source.category),
  text(source.location),
  text(source.shortDescription),
  text(source.description),
  array(source.supply),
  text(source.whyChosen),
  text(source.image),
  text(source.imageAlt),
  number(source.imageWidth || 1200),
  number(source.imageHeight || 900),
]);

const dishColumns = [
  "id", "slug", "name", "description", "price", "category", "image_url", "alt_text",
  "tags", "source_id", "rating", "review_count", "calories", "prep_time_minutes",
  "is_chefs_pick", "ingredients", "nutrition", "gallery_images", "badges",
  "is_veg", "is_spicy", "is_halal",
];
const dishUpdates = dishColumns.filter((column) => column !== "id");

function prepMinutes(prep) {
  const match = String(prep || "").match(/\d+/);
  return match ? Number(match[0]) : 0;
}

const dishValues = dishes.map((dish) => [
  text(dish.id),
  text(dish.id),
  text(dish.name),
  text(dish.description),
  number(dish.price),
  text(dish.category),
  text(dish.image),
  text(dish.alt),
  array(dish.tags),
  text(dish.sourceId),
  number(dish.rating),
  number(dish.reviews),
  number(dish.calories),
  number(prepMinutes(dish.prep)),
  bool(dish.badges.includes("chef")),
  array(dish.ingredients),
  json(dish.nutrition),
  array(dish.gallery),
  array(dish.badges),
  bool(dish.veg),
  bool(dish.spicy),
  bool(dish.halal),
]);

const galleryColumns = [
  "id", "slug", "title", "category", "category_label", "image_url", "alt_text",
  "caption", "ratio", "width", "height", "loading_strategy", "sort_order",
];
const galleryUpdates = galleryColumns.filter((column) => column !== "id");

const galleryValues = gallery.items.map((item, index) => [
  text(item.id),
  text(item.id),
  text(item.title),
  text(item.category),
  text(categoryLabels[item.category] || item.categoryLabel || item.category),
  text(item.image),
  text(item.alt),
  text(item.caption),
  text(item.ratio),
  number(item.width),
  number(item.height),
  text(item.loading || "lazy"),
  number(item.sortOrder === undefined ? index : item.sortOrder),
]);

// Keep source.dishes two-way consistent with each dish's source_id.
const sourceDishMismatches = sources.filter((source) => {
  const expected = sourceDishes(source.id).sort().join("|");
  const actual = [...(source.dishes || [])].sort().join("|");
  return expected !== actual;
});
if (sourceDishMismatches.length) {
  console.warn(
    "Note: source.dishes lists differ from dish.sourceId links for: " +
      sourceDishMismatches.map((source) => source.id).join(", ") +
      ". Seed uses dish.sourceId as the authoritative link.",
  );
}

const seed = `-- Generated by scripts/generate-seed.mjs from the local Aurelia data files.
-- Re-runnable: insert ... on conflict (slug) do update.
-- Image paths intentionally remain local (assets/images/...). See IMAGE_STORAGE.md
-- for the optional move to a public Supabase Storage bucket named "food-images".

${insertBlock("sources", { columns: sourceColumns, values: sourceValues, updates: sourceUpdates })}

${insertBlock("dishes", { columns: dishColumns, values: dishValues, updates: dishUpdates })}

${insertBlock("gallery_items", { columns: galleryColumns, values: galleryValues, updates: galleryUpdates })}
`;

const outputPath = resolve(siteRoot, "supabase", "seed.sql");
writeFileSync(outputPath, seed, "utf8");
console.log(
  `Wrote ${outputPath} (${sources.length} sources, ${dishes.length} dishes, ${gallery.items.length} gallery items)`,
);
