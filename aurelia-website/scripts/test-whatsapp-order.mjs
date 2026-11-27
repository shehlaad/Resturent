#!/usr/bin/env node
/**
 * Manual integration test for the WhatsApp ordering path.
 *
 * It loads the REAL js/whatsapp-order.js in a tiny DOM shim, opens the same
 * popup the dish/cart buttons use, fills it, clicks "Open WhatsApp", and uses
 * the public anon key to call the REAL create_order RPC. The captured wa.me
 * link and the Supabase reply are printed for inspection.
 *
 * This PLACES A REAL TEST ORDER. No service_role key or database password is
 * used or required.
 *
 * Usage: npm run test:whatsapp-order
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, "..");
const read = (relative) => readFileSync(join(siteRoot, relative), "utf8");

const configSource = read("js/supabase-config.js");
const SUPABASE_URL = configSource.match(/window\.SUPABASE_URL\s*=\s*["']([^"']+)/)?.[1];
const SUPABASE_KEY = configSource.match(/window\.SUPABASE_ANON_KEY\s*=\s*["']([^"']+)/)?.[1];
if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error("js/supabase-config.js is missing its public URL/key.");

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
  Accept: "application/json",
};

async function rpc(name, payload) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const text = await response.text();
  let body = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  if (!response.ok) throw new Error(`${response.status} ${text}`);
  return body;
}

/* ------------------------------ DOM shim -------------------------------- */
const registry = new Map();
const capturedLinks = [];

function makeElement(tag) {
  const classes = new Set();
  const attributes = {};
  const listeners = {};
  const element = {
    tagName: String(tag || "div").toUpperCase(),
    dataset: {},
    style: {},
    hidden: false,
    disabled: false,
    value: "",
    textContent: "",
    children: [],
    listeners,
    classList: {
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name)),
      contains: (name) => classes.has(name),
    },
    setAttribute(name, value) { attributes[name] = String(value); },
    getAttribute(name) { return attributes[name] === undefined ? null : attributes[name]; },
    removeAttribute(name) { delete attributes[name]; },
    addEventListener(type, handler) { (listeners[type] ||= []).push(handler); },
    dispatchEvent() { return true; },
    focus() { doc.activeElement = element; },
    appendChild(child) { element.children.push(child); child.parentNode = element; return child; },
    removeChild(child) { element.children = element.children.filter((item) => item !== child); return child; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    getBoundingClientRect() { return { width: 0, height: 0, left: 0, top: 0 }; },
    click() {
      if (element.tagName === "A" && element.href) capturedLinks.push(element.href);
      (listeners.click || []).forEach((handler) => handler({ target: element, preventDefault() {} }));
    },
    get innerHTML() { return element._innerHTML || ""; },
    set innerHTML(html) {
      element._innerHTML = String(html == null ? "" : html);
      for (const match of element._innerHTML.matchAll(/id="([^"]+)"/g)) {
        let child = registry.get(match[1]);
        if (!child) {
          child = makeElement("div");
          child.id = match[1];
          registry.set(match[1], child);
        }
        /* A real innerHTML assignment creates fresh nodes. Reset their state
           so the next popup does not inherit the previous error message. */
        child.textContent = "";
        if (match[1] === "waFormError") child.hidden = true;
      }
    },
  };
  return element;
}

const checkedType = makeElement("input");
checkedType.value = "Delivery";

const doc = {
  readyState: "loading",
  activeElement: null,
  body: makeElement("body"),
  head: makeElement("head"),
  listeners: {},
  createElement(tag) { return makeElement(tag); },
  createEvent() { return { initCustomEvent() {} }; },
  getElementById(id) { return registry.get(id) || null; },
  querySelector(selector) {
    return selector === 'input[name="waOrderType"]:checked' ? checkedType : null;
  },
  querySelectorAll() { return []; },
  addEventListener(type, handler) { (doc.listeners[type] ||= []).push(handler); },
  dispatchEvent() { return true; },
};

const memoryStore = new Map();
const Aurelia = {
  store: {
    get: (key) => (memoryStore.has(key) ? memoryStore.get(key) : null),
    set: (key, value) => memoryStore.set(key, String(value)),
    remove: (key) => memoryStore.delete(key),
    json(key, fallback) {
      try { return JSON.parse(memoryStore.get(key)); } catch { return fallback; }
    },
  },
  cart: {
    getCart: () => [],
    totals: () => ({}),
    coupon: () => "",
    clear: () => { memoryStore.delete("aurelia_cart"); memoryStore.delete("aurelia_coupon"); },
  },
  hasRealImage: (src) => Boolean(String(src || "")) && !/^(data|blob):/i.test(String(src)),
  imageSrc: (src) => src || "",
  escapeHtml: (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]),
  roundMoney: (value) => Math.round(Number(value) * 100) / 100,
  formatPrice: (value) => `Rs. ${Number(value).toLocaleString("en-US")}`,
  toast: () => {},
};

let lastPayload = null;
let lastResult = null;

const win = {
  Aurelia,
  AURELIA_CONFIG: {},
  location: {
    protocol: "https:",
    origin: "https://example.test",
    pathname: "/index.html",
    search: "",
    href: "",
  },
  setTimeout,
  clearTimeout,
  console,
  CustomEvent: class CustomEvent {},
};
win.AureliaSupabase = {
  isConfigured: () => true,
  whenReady: () => Promise.resolve({
    rpc: async (name, args) => {
      if (name !== "create_order") throw new Error(`Unexpected RPC: ${name}`);
      lastPayload = args.payload;
      /* supabase-js .rpc(name, { payload }) sends the named args object. */
      const data = await rpc(name, args);
      lastResult = data;
      return { data, error: null };
    },
  }),
  withTimeout(promise, label, milliseconds) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} timed out`)), milliseconds);
      promise.then(
        (value) => { clearTimeout(timer); resolve(value); },
        (error) => { clearTimeout(timer); reject(error); },
      );
    });
  },
  friendlyError(error) {
    const raw = error && error.message ? String(error.message) : "";
    try {
      const parsed = JSON.parse(raw.replace(/^\d+\s+/, ""));
      if (parsed && parsed.message) return parsed.message;
    } catch { /* plain network message */ }
    return raw || "Could not save your order.";
  },
};

const sandbox = Object.assign({}, globalThis, { window: win, document: doc, console });
vm.createContext(sandbox);
vm.runInContext(read("js/datetime.js"), sandbox, { filename: "js/datetime.js" });
win.AureliaDateTime = sandbox.AureliaDateTime;
vm.runInContext(read("js/config.js"), sandbox, { filename: "js/config.js" });
vm.runInContext(read("js/whatsapp-order.js"), sandbox, { filename: "js/whatsapp-order.js" });
(doc.listeners.DOMContentLoaded || []).forEach((handler) => handler());

const WA = win.AureliaWhatsApp;
if (!WA) throw new Error("whatsapp-order.js did not expose AureliaWhatsApp.");

/* --------------------------- Real menu item ------------------------------ */
const menuResponse = await fetch(
  `${SUPABASE_URL}/rest/v1/menu_items?select=id,name,price,image_url&is_available=eq.true&limit=1`,
  { headers },
);
if (!menuResponse.ok) throw new Error(`menu_items: ${menuResponse.status} ${await menuResponse.text()}`);
const [dish] = await menuResponse.json();
if (!dish) throw new Error("No available menu item to test with.");

const menuItem = {
  id: dish.id,
  name: dish.name,
  price: Number(dish.price),
  image: dish.image_url || "",
  category: "Mains",
};
win.AURELIA_MENU = [menuItem];
win.AureliaMenu = { items: [menuItem], find: (id) => (id === menuItem.id ? menuItem : null) };

/* ------------------------- Click through the popup ----------------------- */
/* ONLY_FAILURES=1 re-checks the error paths without writing another order. */
const onlyFailures = process.env.ONLY_FAILURES === "1";
let result = null;

const line = {
  key: `wa::${menuItem.id}`,
  id: menuItem.id,
  name: menuItem.name,
  image: menuItem.image,
  unitPrice: menuItem.price,
  size: "Regular",
  addons: [],
  note: "",
  qty: 1,
};

const fill = (id, value) => {
  const field = doc.getElementById(id);
  if (!field) throw new Error(`Missing popup field #${id}`);
  field.value = value;
};
const modalError = () => {
  const box = doc.getElementById("waFormError");
  return box ? box.textContent : "";
};

if (!onlyFailures) {
fill("waCustomerName", "OpenCode Test Order");
fill("waCustomerPhone", "03001234567");
fill("waCustomerAddress", "Test street, Peshawar");
fill("waNotes", "Automated test order - ignore");

doc.getElementById("waConfirm").click();

const deadline = Date.now() + 20000;
while (!capturedLinks.length && Date.now() < deadline) {
  await new Promise((resolve) => setTimeout(resolve, 100));
}
if (!capturedLinks.length) {
  throw new Error(`No WhatsApp link was opened. Popup error: ${modalError() || "(none)"}`);
}

const waUrl = new URL(capturedLinks[capturedLinks.length - 1]);
const message = waUrl.searchParams.get("text") || "";
const saved = Aurelia.store.json("aurelia_whatsapp_orders", [])[0];

result = Array.isArray(lastResult) ? lastResult[0] : lastResult;
if (!result || !result.order_no) throw new Error("create_order did not return an order_no.");
if (waUrl.origin + waUrl.pathname !== "https://wa.me/923329226843") {
  throw new Error(`Unexpected WhatsApp destination: ${waUrl.origin + waUrl.pathname}`);
}
if (!message.includes(result.order_no)) throw new Error("WhatsApp message is missing the real order_no.");
if (!message.includes(String(result.total))) throw new Error("WhatsApp message is missing the real total.");
if (lastPayload.source !== "whatsapp") throw new Error("RPC source was not recorded as whatsapp.");
if (!saved || saved.id !== result.order_no) throw new Error("Saved local order does not use the real order_no.");
if (Number(saved.totals.total) !== Number(result.total)) throw new Error("Message order total differs from RPC total.");

console.log("\n=== WhatsApp popup integration test ===");
console.log("Real order number:", result.order_no);
console.log("Order UUID:", result.id);
console.log("RPC source:", lastPayload.source);
console.log("RPC totals:", JSON.stringify({
  subtotal: result.subtotal,
  delivery_fee: result.delivery_fee,
  discount: result.discount,
  total: result.total,
}));
console.log("RPC items:", JSON.stringify(lastPayload.items));
console.log("Customer:", lastPayload.customer_name, "|", lastPayload.customer_phone, "|", lastPayload.order_type);
console.log("Address:", lastPayload.address || "(none)");
console.log("Notes:", lastPayload.notes || "(none)");
console.log("\nWhatsApp URL:");
console.log(capturedLinks[capturedLinks.length - 1]);
console.log("\nWhatsApp message:\n" + message);
}

/* Failure path: a bad menu id must show an in-popup error, never open WA. */
const linksBeforeFailure = capturedLinks.length;
WA.openDirectOrder({ items: [{ ...line, id: "not-a-real-uuid" }], clearCart: false });
fill("waCustomerName", "OpenCode Test Order");
fill("waCustomerPhone", "03001234567");
fill("waCustomerAddress", "Test street, Peshawar");
doc.getElementById("waConfirm").click();
const failDeadline = Date.now() + 5000;
while (!modalError() && Date.now() < failDeadline) {
  await new Promise((resolve) => setTimeout(resolve, 100));
}
if (capturedLinks.length !== linksBeforeFailure) throw new Error("FAIL: WhatsApp opened for an unsaved order.");
if (!modalError()) throw new Error("FAIL: no error was shown in the popup.");
console.log("\nFailure path (old item id): no new WhatsApp link opened.");
console.log("Popup error:", modalError());

/* Server-side failure: a well-formed but unavailable menu id must also keep
   the popup open, show the error in the modal and never open WhatsApp. */
const linksBeforeRpcFailure = capturedLinks.length;
const missingUuid = "00000000-0000-4000-8000-000000000000";
WA.openDirectOrder({ items: [{ ...line, id: missingUuid }], clearCart: false });
fill("waCustomerName", "OpenCode Test Order");
fill("waCustomerPhone", "03001234567");
fill("waCustomerAddress", "Test street, Peshawar");
doc.getElementById("waConfirm").click();
const rpcFailDeadline = Date.now() + 10000;
while (!modalError() && Date.now() < rpcFailDeadline) {
  await new Promise((resolve) => setTimeout(resolve, 100));
}
if (capturedLinks.length !== linksBeforeRpcFailure) {
  throw new Error("FAIL: WhatsApp opened after a create_order RPC failure.");
}
if (!modalError()) throw new Error("FAIL: no popup error after a create_order RPC failure.");
console.log("\nFailure path (RPC error): no new WhatsApp link opened.");
console.log("Popup error:", modalError());
console.log("\nPASS: failure paths kept WhatsApp closed and showed the error in the popup.");
if (result) {
  console.log("PASS: popup saved through create_order first and used the real order number/totals.");
  console.log(
    "\nAdmin check (run in Supabase SQL editor, or search this number in owners-portal/index.html):\n" +
    `select o.order_no, o.customer_name, o.customer_phone, o.order_type, o.address, o.notes,\n` +
    `       o.source, o.subtotal, o.delivery_fee, o.discount, o.total,\n` +
    `       i.item_name, i.quantity, i.unit_price, i.line_total\n` +
    `from public.orders o join public.order_items i on i.order_id = o.id\n` +
    `where o.order_no = '${result.order_no}';`,
  );
} else {
  console.log("ONLY_FAILURES=1: no new test order was placed.");
}
