const { select } = require('./supabase-admin');

const RESTAURANT_FACTS = {
  name: 'AURELIA',
  address: 'old haji camp',
  phone: '+92 332 9226843',
  whatsapp: '+92 332 9226843',
  email: 'shehlaahmadxai18@gmail.com',
  currency: 'Rs.',
  deliveryFee: 150,
  freeDeliveryAbove: 0,
  taxRate: 0,
  hours: [
    { day: 'Monday', open: '12:30', close: '22:30' },
    { day: 'Tuesday', open: '12:30', close: '22:30' },
    { day: 'Wednesday', open: '12:30', close: '22:30' },
    { day: 'Thursday', open: '12:30', close: '22:30' },
    { day: 'Friday', open: '12:30', close: '23:00' },
    { day: 'Saturday', open: '12:00', close: '23:00' },
    { day: 'Sunday', open: '12:00', close: '22:00' }
  ],
  orderTypes: ['dine_in', 'takeaway', 'delivery'],
  paymentMethods: ['Cash on delivery (COD)', 'card', 'wallet'],
  reservation: 'Reservations can be made on the website reservation page.',
  notes: 'No tax shown; delivery fee applies for delivery orders (Rs. 150 by default).'
};

const CACHE_TTL_MS = 5 * 60 * 1000;
let _settingsCache = { at: 0, value: null };
let _menuCache = { at: 0, value: null };

function formatHours() {
  return RESTAURANT_FACTS.hours.map(h => `${h.day}: ${h.open} - ${h.close}`).join('\n');
}

async function getSiteSettings() {
  const now = Date.now();
  if (_settingsCache.value && (now - _settingsCache.at) < CACHE_TTL_MS) return _settingsCache.value;
  try {
    const rows = await select('site_settings', 'select=key,value');
    const map = {};
    (rows || []).forEach(r => { map[r.key] = r.value; });
    _settingsCache = { at: now, value: map };
    return map;
  } catch (e) {
    return _settingsCache.value || {};
  }
}

async function getMenu() {
  const now = Date.now();
  if (_menuCache.value && (now - _menuCache.at) < CACHE_TTL_MS) return _menuCache.value;
  try {
    // Real menu data from DB.
    const [categories, items] = await Promise.all([
      select('categories', 'select=id,name,slug,sort_order,is_active&is_active=eq.true&order=sort_order.asc,name.asc').catch(() => []),
      select('menu_items', 'select=id,name,description,price,image_url,is_available,is_veg,is_spicy,is_halal,is_featured,calories,prep_time_min,category_id&order=name.asc').catch(() => [])
    ]);
    const catById = {};
    (categories || []).forEach(c => { catById[c.id] = c.name; });
    const menu = (items || []).map(i => ({
      name: i.name,
      category: catById[i.category_id] || 'Menu',
      price: Number(i.price),
      available: i.is_available === true,
      description: i.description || '',
      veg: i.is_veg === true,
      spicy: i.is_spicy === true,
      halal: i.is_halal === true,
      featured: i.is_featured === true,
      calories: i.calories,
      prep_time_min: i.prep_time_min
    }));
    _menuCache = { at: now, value: menu };
    return menu;
  } catch (e) {
    return _menuCache.value || [];
  }
}

function extractOrderNo(text) {
  const m = String(text || '').match(/\b(AUR-\d{8}-\d{4})\b/i);
  return m ? m[1].toUpperCase() : null;
}

function extractPhoneLast4(text) {
  const s = String(text || '');
  // Prefer explicit "last 4 digits" phrasing, else accept a standalone 4-digit token.
  const labeled = s.match(/(?:last\s*4\s*(?:digits)?|last\s*four\s*(?:digits)?|last\s*digits?)\D{0,12}(\d{4})\b/i);
  if (labeled) return labeled[1];
  const standalone = s.match(/(?<!\d)(\d{4})(?!\d)/);
  return standalone ? standalone[1] : '';
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/\D/g, '');
}

async function getOrderStatus(orderNo, phoneLast4) {
  if (!orderNo) return null;
  if (!phoneLast4) return { found: false, verificationRequired: true };
  try {
    // Privacy: only fetch status + customer_phone for verification.
    // Never expose name, phone, address, items, totals, or timestamps.
    const rows = await select(
      'orders',
      'select=status,customer_phone&order_no=eq.' + encodeURIComponent(orderNo) + '&limit=1'
    );
    const o = Array.isArray(rows) ? rows[0] : null;
    if (!o) return { found: false };
    const phoneDigits = normalizePhoneDigits(o.customer_phone);
    if (!phoneDigits || phoneDigits.length < 4 || phoneDigits.slice(-4) !== String(phoneLast4)) {
      // Same generic answer as not found (no existence leak).
      return { found: false };
    }
    return { found: true, status: o.status };
  } catch (e) {
    return { found: false, error: true };
  }
}

async function buildKnowledge(userMessage) {
  const orderNo = extractOrderNo(userMessage);
  const phoneLast4 = extractPhoneLast4(userMessage);
  // Run independent reads in parallel.
  const [settings, menu, orderStatus] = await Promise.all([
    getSiteSettings(),
    getMenu(),
    orderNo ? getOrderStatus(orderNo, phoneLast4) : Promise.resolve(null)
  ]);

  const deliveryFee = settings.delivery_fee != null ? Number(settings.delivery_fee) : RESTAURANT_FACTS.deliveryFee;

  const menuLines = menu.map(m => {
    const flags = [m.veg ? 'veg' : '', m.spicy ? 'spicy' : '', m.halal ? 'halal' : '', m.featured ? 'featured' : ''].filter(Boolean).join(', ');
    const avail = m.available ? 'available' : 'NOT available';
    return `- ${m.name} (${m.category}) — Rs. ${m.price} — ${avail}${flags ? ' [' + flags + ']' : ''}${m.description ? ' — ' + m.description : ''}`;
  });

  return {
    facts: { ...RESTAURANT_FACTS, deliveryFee },
    menu,
    menuText: menuLines.join('\n'),
    hoursText: formatHours(),
    orderStatus,
    orderNo,
    orderVerificationRequired: Boolean(orderNo && !phoneLast4)
  };
}

module.exports = { buildKnowledge, RESTAURANT_FACTS, extractOrderNo, extractPhoneLast4 };
