function cleanText(value, maxLen) {
  let s = String(value == null ? '' : value).trim();
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  // strip control chars except newlines/tabs
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return s;
}

function isUuid(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(value || ''));
}

function clampInt(n, min, max, fallback) {
  const v = Number(n);
  if (!Number.isFinite(v)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(v)));
}

function getClientIp(req) {
  const h = req.headers || {};
  const xf = (h['x-forwarded-for'] || h['x-real-ip'] || '').toString();
  return xf.split(',')[0].trim().slice(0, 80) || 'unknown';
}

// Best-effort in-memory rate limit (per serverless instance). Good enough for basic spam protection.
const buckets = new Map();
function rateLimit(key, limit, windowMs) {
  const now = Date.now();
  const b = buckets.get(key) || { count: 0, reset: now + windowMs };
  if (now > b.reset) { b.count = 0; b.reset = now + windowMs; }
  b.count += 1;
  buckets.set(key, b);
  // occasional cleanup
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) { if (now > v.reset) buckets.delete(k); }
  }
  return { ok: b.count <= limit, remaining: Math.max(0, limit - b.count), reset: b.reset };
}

function safeJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'object') return req.body;
  try { return JSON.parse(req.body); } catch (e) { return {}; }
}

module.exports = { cleanText, isUuid, clampInt, getClientIp, rateLimit, safeJsonBody };