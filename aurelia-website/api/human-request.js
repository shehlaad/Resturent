const { insert, update } = require('./_lib/supabase-admin');
const { cleanText, getClientIp, rateLimit, safeJsonBody, isUuid } = require('./_lib/validate');
const { getConversationForToken } = require('./_lib/chat-auth');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function logSafe(event, meta) {
  const parts = { event };
  if (meta && typeof meta === 'object') {
    if (meta.statusCode != null) parts.statusCode = meta.statusCode;
    if (meta.type) parts.type = String(meta.type);
    if (meta.conversationId && isUuid(meta.conversationId)) parts.conversationId = meta.conversationId;
  }
  console.error('[chatbot]', JSON.stringify(parts));
}

const HUMAN_WAIT_MESSAGES = {
  en: 'A team member will reply shortly.',
  ur: 'ہماری ٹیم کا ایک رکن جلد جواب دے گا۔',
  'ur-latn': 'Hamari team ka aik member jald jawab de ga.',
  ps: 'د ټیم یو غړی به ډیر ژر ځواب ورکړي.',
  ar: 'سيرد أحد أعضاء الفريق عليك قريبًا.',
  hi: 'हमारी टीम का एक सदस्य जल्द ही जवाब देगा।',
  fa: 'یکی از اعضای تیم به‌زودی پاسخ خواهد داد.',
  fr: 'Un membre de notre équipe vous répondra bientôt.',
  es: 'Un miembro del equipo te responderá en breve.',
  tr: 'Ekibimizden biri kısa süre içinde yanıt verecek.',
  de: 'Ein Teammitglied wird Ihnen in Kürze antworten.',
  zh: '我们的团队成员很快会回复您。',
  ru: 'Сотрудник нашей команды скоро вам ответит.'
};

function humanWaitMessage(lang) {
  const l = String(lang || '').toLowerCase().trim();
  if (!l) return HUMAN_WAIT_MESSAGES.en;
  if (HUMAN_WAIT_MESSAGES[l]) return HUMAN_WAIT_MESSAGES[l];
  const base = l.split('-')[0];
  if (base === 'ur' && l.includes('latn')) return HUMAN_WAIT_MESSAGES['ur-latn'];
  return HUMAN_WAIT_MESSAGES[base] || HUMAN_WAIT_MESSAGES.en;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });
  try {
    const ip = getClientIp(req);
    const rl = rateLimit('human:' + ip, 10, 60 * 1000);
    if (!rl.ok) return send(res, 429, { error: 'Please wait a moment before trying again.' });

    const body = safeJsonBody(req);
    const conversationId = cleanText(body.conversationId, 80);
    const conversationToken = body.conversationToken;

    const conv = await getConversationForToken(conversationId, conversationToken);
    if (!conv) return send(res, 404, { error: 'Conversation not found.' });

    const now = new Date().toISOString();
    // Data minimization: do not store name/contact.
    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conv.id), {
      status: 'waiting_human',
      human_takeover: true,
      ai_enabled: false,
      updated_at: now,
      last_message_at: now
    });

    const msg = humanWaitMessage(conv.detected_language);
    await insert('chat_messages', [{
      conversation_id: conv.id,
      sender_type: 'system',
      message_text: msg,
      detected_language: conv.detected_language || null,
      created_at: now
    }]);

    return send(res, 200, { ok: true, conversationId: conv.id, status: 'waiting_human', humanTakeover: true, aiEnabled: false, message: msg });
  } catch (err) {
    logSafe('human_request_error', { statusCode: 500, type: err && err.name ? err.name : 'Error' });
    return send(res, 500, { error: 'Could not request human support right now. Please try again.' });
  }
};
