const { select, insert, update } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody } = require('./_lib/validate');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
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
    const name = cleanText(body.customerName, 80) || null;
    const contact = cleanText(body.customerContact, 120) || null;
    if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });

    const rows = await select('chat_conversations', 'select=*&id=eq.' + encodeURIComponent(conversationId) + '&limit=1');
    const conv = Array.isArray(rows) && rows[0] ? rows[0] : null;
    if (!conv) return send(res, 404, { error: 'Conversation not found.' });

    const now = new Date().toISOString();
    const patch = {
      status: 'waiting_human',
      human_takeover: true,
      ai_enabled: false,
      updated_at: now,
      last_message_at: now
    };
    if (name && !conv.customer_name) patch.customer_name = name;
    if (contact && !conv.customer_contact) patch.customer_contact = contact;

    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), patch);

    const msg = humanWaitMessage(conv.detected_language);
    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'system',
      message_text: msg,
      detected_language: conv.detected_language || null,
      created_at: now
    }]);

    return send(res, 200, { ok: true, conversationId, status: 'waiting_human', humanTakeover: true, aiEnabled: false, message: msg });
  } catch (err) {
    console.error('[chatbot] /api/human-request error', err);
    return send(res, 500, { error: 'Could not request human support right now. Please try again.' });
  }
};