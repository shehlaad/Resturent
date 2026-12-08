const { select, insert, update } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody } = require('./_lib/validate');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const ip = getClientIp(req);
    const rl = rateLimit('human:' + ip, 10, 60 * 1000);
    if (!rl.ok) return send(res, 429, { error: 'Please wait a moment before trying again.' });

    const body = safeJsonBody(req);
    const conversationId = cleanText(body.conversationId, 80);
    const name = cleanText(body.customerName, 80) || null;
    const contact = cleanText(body.customerContact, 120) || null;
    if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });

    const rows = await select('chat_conversations', 'select=*&id=eq.' + encodeURIComponent(conversationId) + '&limit=1');
    const conv = Array.isArray(rows) && rows[0] ? rows[0] : null;
    if (!conv) return send(res, 404, { error: 'Conversation not found.' });

    const patch = {
      status: 'waiting_human',
      human_takeover: true,
      updated_at: new Date().toISOString(),
      last_message_at: new Date().toISOString()
    };
    if (name && !conv.customer_name) patch.customer_name = name;
    if (contact && !conv.customer_contact) patch.customer_contact = contact;

    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), patch);

    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'system',
      message_text: 'Customer requested to talk to a human. AI is paused for this conversation until an admin returns it to AI mode.',
      detected_language: conv.detected_language || null,
      created_at: new Date().toISOString()
    }]);

    return send(res, 200, { ok: true, conversationId, status: 'waiting_human', humanTakeover: true });
  } catch (err) {
    console.error('[chatbot] /api/human-request error', err);
    return send(res, 500, { error: 'Could not request human support right now. Please try again.' });
  }
};