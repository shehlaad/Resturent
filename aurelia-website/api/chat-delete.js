const { select, del } = require('./_lib/supabase-admin');
const { cleanText, getClientIp, rateLimit, safeJsonBody, isUuid } = require('./_lib/validate');
const { getConversationForToken } = require('./_lib/chat-auth');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function logSafe(event, meta) {
  // Never log message text, names, phone numbers, tokens, or keys.
  const parts = { event };
  if (meta && typeof meta === 'object') {
    if (meta.statusCode != null) parts.statusCode = meta.statusCode;
    if (meta.type) parts.type = String(meta.type);
    if (meta.conversationId && isUuid(meta.conversationId)) parts.conversationId = meta.conversationId;
  }
  console.error('[chatbot]', JSON.stringify(parts));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const ip = getClientIp(req);
    const rl = rateLimit('chatdel:' + ip, 20, 60 * 1000);
    if (!rl.ok) return send(res, 429, { error: 'Too many requests. Please wait a moment and try again.' });

    const body = safeJsonBody(req);
    const conversationId = cleanText(body.conversationId, 80);
    const conversationToken = body.conversationToken;
    const action = cleanText(body.action || 'delete_conversation', 40).toLowerCase();

    const conv = await getConversationForToken(conversationId, conversationToken);
    if (!conv) return send(res, 404, { error: 'Conversation not found.' });

    if (action === 'delete_message') {
      const messageId = cleanText(body.messageId, 80);
      if (!isUuid(messageId)) return send(res, 400, { error: 'Invalid message.' });

      // Only delete a message that belongs to this conversation and was sent by the customer.
      const rows = await select(
        'chat_messages',
        'select=id,sender_type,conversation_id&id=eq.' + encodeURIComponent(messageId) + '&conversation_id=eq.' + encodeURIComponent(conv.id) + '&limit=1'
      );
      const msg = Array.isArray(rows) && rows[0] ? rows[0] : null;
      if (!msg || msg.sender_type !== 'customer') {
        // Generic response to avoid leaking existence/ownership details.
        return send(res, 404, { error: 'Message not found.' });
      }

      await del('chat_messages', 'id=eq.' + encodeURIComponent(messageId) + '&conversation_id=eq.' + encodeURIComponent(conv.id));
      return send(res, 200, { ok: true, deleted: 'message', conversationId: conv.id, messageId: msg.id });
    }

    // Default: hard delete the whole conversation (messages first, then conversation).
    await del('chat_messages', 'conversation_id=eq.' + encodeURIComponent(conv.id));
    await del('chat_conversations', 'id=eq.' + encodeURIComponent(conv.id));

    return send(res, 200, { ok: true, deleted: 'conversation', conversationId: conv.id });
  } catch (err) {
    logSafe('chat_delete_error', { statusCode: 500, type: err && err.name ? err.name : 'Error' });
    return send(res, 500, { error: 'Could not delete chat right now. Please try again.' });
  }
};
