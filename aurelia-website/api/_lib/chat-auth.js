const crypto = require('crypto');
const { select } = require('./supabase-admin');
const { isUuid, cleanText } = require('./validate');

function generateToken() {
  // 32 bytes of randomness, base64url-encoded (no padding).
  return crypto.randomBytes(32).toString('base64url');
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || ''), 'utf8').digest('hex');
}

function safeEqualHex(a, b) {
  const aa = Buffer.from(String(a || ''), 'hex');
  const bb = Buffer.from(String(b || ''), 'hex');
  if (aa.length !== bb.length || aa.length === 0) return false;
  return crypto.timingSafeEqual(aa, bb);
}

function normalizeToken(value) {
  const token = cleanText(value, 256);
  // base64url token from 32 bytes is typically 43 chars; allow a reasonable range.
  if (!token || token.length < 32 || token.length > 256) return '';
  if (!/^[A-Za-z0-9_-]+$/.test(token)) return '';
  return token;
}

async function getConversationForToken(conversationId, rawToken) {
  if (!isUuid(conversationId)) return null;
  const token = normalizeToken(rawToken);
  if (!token) return null;
  const rows = await select(
    'chat_conversations',
    'select=*&id=eq.' + encodeURIComponent(conversationId) + '&limit=1'
  );
  const conv = Array.isArray(rows) && rows[0] ? rows[0] : null;
  if (!conv || !conv.access_token_hash) return null;
  const ok = safeEqualHex(hashToken(token), String(conv.access_token_hash));
  if (!ok) return null;
  return conv;
}

module.exports = { generateToken, hashToken, normalizeToken, getConversationForToken };