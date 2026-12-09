const { select, insert, update, rpc, getAuthUser, isAdminUserId } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody, clampInt } = require('./_lib/validate');
const { translateToEnglish } = require('./_lib/provider');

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
    if (meta.action) parts.action = String(meta.action);
    if (meta.conversationId && isUuid(meta.conversationId)) parts.conversationId = meta.conversationId;
  }
  console.error('[chatbot]', JSON.stringify(parts));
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

function mapConversation(row) {
  // Never expose access_token_hash or any token.
  return {
    id: row.id,
    customer_name: row.customer_name || null,
    customer_contact: row.customer_contact || null,
    detected_language: row.detected_language || null,
    status: row.status,
    human_takeover: row.human_takeover === true,
    ai_enabled: row.ai_enabled !== false,
    last_message_at: row.last_message_at || null,
    created_at: row.created_at || null,
    updated_at: row.updated_at || null
  };
}

async function logAdminReply(conversationId, adminUserId) {
  // Best-effort only. No message text, no names/phones/tokens.
  try {
    await rpc('write_admin_activity', {
      p_action: 'chat_admin_reply',
      p_target_type: 'chat_conversation',
      p_target_id: String(conversationId),
      p_old_value: null,
      p_new_value: { status: 'human' },
      p_details: { source: 'admin_chat_inbox', actor_user_id: adminUserId || null }
    });
  } catch (_) {
    // Skip if RPC/table/columns unavailable.
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const ip = getClientIp(req);
    const rl = rateLimit('adminreply:' + ip, 120, 60 * 1000);
    if (!rl.ok) return send(res, 429, { error: 'Too many requests.' });

    const admin = await requireAdmin(req);
    if (admin.error) return send(res, 401, { error: admin.error });

    const body = safeJsonBody(req);
    const action = cleanText(body.action || 'reply', 40).toLowerCase();

    if (action === 'list') {
      const status = cleanText(body.status || '', 40).toLowerCase();
      let q = 'select=id,customer_name,customer_contact,detected_language,status,human_takeover,ai_enabled,last_message_at,created_at,updated_at&order=last_message_at.desc&limit=200';
      if (status && ['ai', 'waiting_human', 'human', 'resolved'].includes(status)) {
        q = 'select=id,customer_name,customer_contact,detected_language,status,human_takeover,ai_enabled,last_message_at,created_at,updated_at&status=eq.' + encodeURIComponent(status) + '&order=last_message_at.desc&limit=200';
      }
      const rows = await select('chat_conversations', q);
      const list = Array.isArray(rows) ? rows.map(mapConversation) : [];
      const rank = { waiting_human: 0, human: 1, ai: 2, resolved: 3 };
      list.sort((a, b) => {
        const ra = rank[a.status] != null ? rank[a.status] : 9;
        const rb = rank[b.status] != null ? rank[b.status] : 9;
        if (ra !== rb) return ra - rb;
        return String(b.last_message_at || b.created_at || '').localeCompare(String(a.last_message_at || a.created_at || ''));
      });
      return send(res, 200, { ok: true, conversations: list });
    }

    if (action === 'messages') {
      const conversationId = cleanText(body.conversationId, 80);
      if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });
      const convRows = await select('chat_conversations', 'select=id,customer_name,customer_contact,detected_language,status,human_takeover,ai_enabled,last_message_at,created_at,updated_at&id=eq.' + encodeURIComponent(conversationId) + '&limit=1');
      const conv = Array.isArray(convRows) && convRows[0] ? convRows[0] : null;
      if (!conv) return send(res, 404, { error: 'Conversation not found.' });
      const limit = clampInt(body.limit, 1, 300, 200);
      const rows = await select(
        'chat_messages',
        'select=id,conversation_id,sender_type,message_text,detected_language,created_at&conversation_id=eq.' + encodeURIComponent(conversationId) + '&order=created_at.asc&limit=' + limit
      );
      return send(res, 200, { ok: true, conversation: mapConversation(conv), messages: Array.isArray(rows) ? rows : [] });
    }

    if (action === 'translate') {
      const text = cleanText(body.text, 4000);
      if (!text) return send(res, 400, { error: 'Text is required.' });
      const english = await translateToEnglish(text);
      return send(res, 200, { ok: true, english: english || '' });
    }

    if (action === 'waiting_count') {
      const rows = await select('chat_conversations', 'select=id&status=eq.waiting_human&limit=500');
      const count = Array.isArray(rows) ? rows.length : 0;
      return send(res, 200, { ok: true, count });
    }

    const conversationId = cleanText(body.conversationId, 80);
    if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });

    const rows = await select('chat_conversations', 'select=id,customer_name,customer_contact,detected_language,status,human_takeover,ai_enabled,last_message_at,created_at,updated_at&id=eq.' + encodeURIComponent(conversationId) + '&limit=1');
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

    // Best-effort admin activity log for each admin reply (IDs/status only).
    await logAdminReply(conversationId, admin.user && admin.user.id);

    return send(res, 200, { ok: true, status: 'human', humanTakeover: true, aiEnabled: false });
  } catch (err) {
    logSafe('admin_reply_error', { statusCode: 500, type: err && err.name ? err.name : 'Error' });
    return send(res, 500, { error: 'Could not complete admin chat action.' });
  }
};
