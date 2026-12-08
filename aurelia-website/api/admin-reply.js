const { select, insert, update, getAuthUser, isAdminUserId } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody } = require('./_lib/validate');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function requireAdmin(req) {
  const auth = String((req.headers && (req.headers.authorization || req.headers.Authorization)) || '');
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return { error: 'Missing admin session.' };
  const user = await getAuthUser(token);
  if (!user || !user.id) return { error: 'Invalid admin session.' };
  const ok = await isAdminUserId(user.id);
  if (!ok) return { error: 'Not authorized.' };
  return { user };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const ip = getClientIp(req);
    const rl = rateLimit('adminreply:' + ip, 60, 60 * 1000);
    if (!rl.ok) return send(res, 429, { error: 'Too many requests.' });

    const admin = await requireAdmin(req);
    if (admin.error) return send(res, 401, { error: admin.error });

    const body = safeJsonBody(req);
    const action = cleanText(body.action || 'reply', 40).toLowerCase();
    const conversationId = cleanText(body.conversationId, 80);
    if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });

    const rows = await select('chat_conversations', 'select=*&id=eq.' + encodeURIComponent(conversationId) + '&limit=1');
    const conv = Array.isArray(rows) && rows[0] ? rows[0] : null;
    if (!conv) return send(res, 404, { error: 'Conversation not found.' });

    const now = new Date().toISOString();

    if (action === 'takeover') {
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
        status: 'human', human_takeover: true, ai_enabled: false, updated_at: now, last_message_at: now
      });
      await insert('chat_messages', [{ conversation_id: conversationId, sender_type: 'system', message_text: 'A restaurant team member joined the chat.', detected_language: conv.detected_language || null, created_at: now }]);
      return send(res, 200, { ok: true, status: 'human', humanTakeover: true, aiEnabled: false });
    }

    if (action === 'return_to_ai') {
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
        status: 'ai', human_takeover: false, ai_enabled: true, updated_at: now, last_message_at: now
      });
      await insert('chat_messages', [{ conversation_id: conversationId, sender_type: 'system', message_text: 'AI assistant is active again.', detected_language: conv.detected_language || null, created_at: now }]);
      return send(res, 200, { ok: true, status: 'ai', humanTakeover: false, aiEnabled: true });
    }

    if (action === 'resolve') {
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
        status: 'resolved', human_takeover: false, updated_at: now
      });
      await insert('chat_messages', [{ conversation_id: conversationId, sender_type: 'system', message_text: 'Conversation marked as resolved.', detected_language: conv.detected_language || null, created_at: now }]);
      return send(res, 200, { ok: true, status: 'resolved' });
    }

    if (action === 'enable_ai') {
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), { ai_enabled: true, human_takeover: false, status: 'ai', updated_at: now });
      return send(res, 200, { ok: true, status: 'ai', aiEnabled: true });
    }
    if (action === 'disable_ai') {
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), { ai_enabled: false, human_takeover: true, status: 'human', updated_at: now });
      return send(res, 200, { ok: true, status: 'human', aiEnabled: false });
    }

    // reply
    const message = cleanText(body.message, 2000);
    if (!message) return send(res, 400, { error: 'Message is required.' });

    // When admin replies, ensure conversation is in human mode and AI paused.
    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
      status: 'human', human_takeover: true, ai_enabled: false, updated_at: now, last_message_at: now
    });
    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'admin',
      message_text: message,
      detected_language: conv.detected_language || null,
      created_at: now
    }]);

    return send(res, 200, { ok: true, status: 'human', humanTakeover: true, aiEnabled: false });
  } catch (err) {
    console.error('[chatbot] /api/admin-reply error', err);
    return send(res, 500, { error: 'Could not send admin reply.' });
  }
};