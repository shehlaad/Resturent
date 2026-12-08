const { select, insert, update } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody, clampInt } = require('./_lib/validate');
const { buildKnowledge } = require('./_lib/knowledge');
const { generateReply } = require('./_lib/provider');

function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function detectLanguage(text) {
  const s = String(text || '');
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(s)) {
    // Arabic script: distinguish a bit by common chars/words (best-effort)
    if (/[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06BA\u06BE\u06D2]/.test(s) || /\b(ہے|ہیں|کیا|ہوں|نہیں|آپ|میرے|ہے۔)\b/.test(s)) return 'ur';
    if (/\b(ښه|زه|تاسو|دلته|نه|دی|په|چې)\b/.test(s) || /[\u069A\u0696\u067C\u0681\u06CD]/.test(s)) return 'ps';
    return 'ar';
  }
  if (/[\u0900-\u097F]/.test(s)) return 'hi'; // Devanagari (Hindi/Marathi etc)
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
  // Latin-script heuristics for Roman Urdu/Pashto hints
  const lower = s.toLowerCase();
  const romanUrdu = ['kya', 'hai', 'nahi', 'nahin', 'aap', 'mujhe', 'mera', 'tum', 'kaise', 'kitna', 'khana', 'chahiye', 'haan', 'theek', 'bhai', 'krdo', 'kardo', 'acha', 'bohat'];
  const romanPashto = ['sta', 'sanga', 'kha', 'yam', 'ta', 'da', 'pe', 'raghlay', 'zmunga', 'pakher', 'manana'];
  let urScore = 0; let psScore = 0;
  romanUrdu.forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(lower)) urScore++; });
  romanPashto.forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(lower)) psScore++; });
  if (urScore >= 2 && urScore >= psScore) return 'ur-Latn';
  if (psScore >= 2 && psScore > urScore) return 'ps-Latn';
  if (/[àâçéèêëîïôûùüÿœæ]/i.test(s)) return 'fr';
  if (/[äöüß]/i.test(s)) return 'de';
  if (/[áéíóúñ¿¡]/i.test(s)) return 'es';
  return 'en';
}

function langDir(lang) {
  const l = String(lang || '').toLowerCase();
  if (l === 'ar' || l === 'ur' || l === 'ps' || l.startsWith('ar-') || l.startsWith('ur-') || l.startsWith('ps-')) return 'rtl';
  return 'ltr';
}

async function getConversation(id) {
  if (!isUuid(id)) return null;
  const rows = await select('chat_conversations', 'select=*&id=eq.' + encodeURIComponent(id) + '&limit=1');
  return Array.isArray(rows) && rows[0] ? rows[0] : null;
}

async function getMessages(conversationId, limit) {
  const lim = clampInt(limit, 1, 60, 30);
  const rows = await select(
    'chat_messages',
    'select=id,sender_type,message_text,detected_language,created_at&conversation_id=eq.' + encodeURIComponent(conversationId) + '&order=created_at.asc&limit=' + lim
  );
  return Array.isArray(rows) ? rows : [];
}

async function createConversation({ language, name, contact }) {
  const now = new Date().toISOString();
  const rows = await insert('chat_conversations', [{
    detected_language: language || null,
    customer_name: name || null,
    customer_contact: contact || null,
    status: 'ai',
    human_takeover: false,
    ai_enabled: true,
    last_message_at: now,
    created_at: now,
    updated_at: now
  }]);
  return Array.isArray(rows) ? rows[0] : rows;
}

function faqFallback(knowledge, userMessage) {
  // Honest, non-AI fallback from real DB/config.
  const f = knowledge.facts;
  const msg = String(userMessage || '').toLowerCase();
  const lines = [];
  lines.push('I\'m having trouble reaching the AI assistant right now, so I\'m sharing helpful info from the restaurant\'s saved details (not an AI answer).');
  if (knowledge.orderStatus && knowledge.orderStatus.found) {
    // Privacy: only the status is shown, never personal order details.
    lines.push(`\nOrder ${knowledge.orderNo}: status is "${knowledge.orderStatus.status}".`);
  } else if (knowledge.orderNo && knowledge.orderStatus && !knowledge.orderStatus.found) {
    lines.push(`\nI couldn't find order ${knowledge.orderNo}. Please double-check the order number.`);
  } else if (/\b(hour|open|close|time|timing)\b/.test(msg)) {
    lines.push('\nOpening hours:\n' + knowledge.hoursText);
  } else if (/\b(where|address|location|map|located)\b/.test(msg)) {
    lines.push(`\nAddress: ${f.address}\nPhone/WhatsApp: ${f.phone}`);
  } else if (/\b(deliver|pickup|takeaway|dine|order type)\b/.test(msg)) {
    lines.push(`\nOrder types: dine-in, takeaway, delivery.\nDelivery fee: Rs. ${f.deliveryFee}.`);
  } else if (/\b(pay|payment|cod|cash|card)\b/.test(msg)) {
    lines.push('\nPayment methods: Cash on delivery (COD), card, wallet.');
  } else if (/\b(reserv|book|table)\b/.test(msg)) {
    lines.push('\nReservations: You can book a table from the website reservation page.');
  } else if (/\b(menu|price|dish|food|eat|recommend|popular)\b/.test(msg)) {
    const avail = (knowledge.menu || []).filter(m => m.available).slice(0, 8);
    if (avail.length) {
      lines.push('\nPopular/available items (from menu):');
      avail.forEach(m => lines.push(`- ${m.name} — Rs. ${m.price}`));
    } else {
      lines.push('\nMenu details are currently unavailable. Please check the Menu page or contact the restaurant team.');
    }
  } else {
    lines.push(`\nYou can ask about menu/prices, opening hours, location, delivery, payment, reservations, or an order number (e.g. AUR-YYYYMMDD-0001).`);
    lines.push(`Contact: ${f.phone} | ${f.email}`);
  }
  lines.push('\nIf you need help from a person, tap "Talk to a Human".');
  return lines.join('\n');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return send(res, 405, { error: 'Method not allowed' });
  }

  try {
    const ip = getClientIp(req);
    const rl = rateLimit('chat:' + ip, 30, 60 * 1000); // 30 req/min per IP
    if (!rl.ok) {
      return send(res, 429, { error: 'Too many requests. Please wait a moment and try again.', limitReached: true });
    }

    const body = safeJsonBody(req);
    const action = cleanText(body.action || 'message', 40).toLowerCase();

    if (action === 'history' || action === 'status') {
      const conversationId = cleanText(body.conversationId, 80);
      if (!isUuid(conversationId)) return send(res, 400, { error: 'Invalid conversation id.' });
      const conv = await getConversation(conversationId);
      if (!conv) return send(res, 404, { error: 'Conversation not found.' });
      const messages = action === 'history' ? await getMessages(conversationId, 60) : await getMessages(conversationId, 40);
      return send(res, 200, {
        conversationId: conv.id,
        status: conv.status,
        humanTakeover: conv.human_takeover,
        aiEnabled: conv.ai_enabled,
        detectedLanguage: conv.detected_language,
        dir: langDir(conv.detected_language),
        messages
      });
    }

    // action === message
    const message = cleanText(body.message, 1200);
    if (!message) return send(res, 400, { error: 'Message is required.' });

    const msgRl = rateLimit('chatmsg:' + ip, 12, 60 * 1000); // 12 messages/min
    if (!msgRl.ok) {
      return send(res, 429, { error: 'You are sending messages too quickly. Please wait a moment.', limitReached: true });
    }

    let conversationId = cleanText(body.conversationId, 80);
    const customerName = cleanText(body.customerName, 80) || null;
    const customerContact = cleanText(body.customerContact, 120) || null;
    const detectedLanguage = detectLanguage(message);

    let conv = null;
    if (conversationId && isUuid(conversationId)) {
      conv = await getConversation(conversationId);
    }
    if (!conv) {
      conv = await createConversation({ language: detectedLanguage, name: customerName, contact: customerContact });
      conversationId = conv.id;
    } else {
      conversationId = conv.id;
      // update language/name/contact if newly provided
      const patch = { last_message_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      if (!conv.detected_language && detectedLanguage) patch.detected_language = detectedLanguage;
      if (customerName && !conv.customer_name) patch.customer_name = customerName;
      if (customerContact && !conv.customer_contact) patch.customer_contact = customerContact;
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), patch).catch(() => null);
      conv = Object.assign({}, conv, patch);
    }

    // Store customer message
    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'customer',
      message_text: message,
      detected_language: detectedLanguage,
      created_at: new Date().toISOString()
    }]);

    // If human takeover / AI disabled, do not call AI.
    if (conv.human_takeover || conv.status === 'human' || conv.status === 'waiting_human' || conv.ai_enabled === false) {
      const notice = (conv.status === 'waiting_human')
        ? 'A team member has been notified. Please wait here — replies from the restaurant team will appear in this chat.'
        : 'A restaurant team member is handling this conversation. Your message has been received.';
      await insert('chat_messages', [{
        conversation_id: conversationId,
        sender_type: 'system',
        message_text: notice,
        detected_language: conv.detected_language || detectedLanguage,
        created_at: new Date().toISOString()
      }]).catch(() => null);
      return send(res, 200, {
        conversationId,
        reply: notice,
        detectedLanguage: conv.detected_language || detectedLanguage,
        dir: langDir(conv.detected_language || detectedLanguage),
        status: conv.status,
        humanTakeover: true,
        aiEnabled: conv.ai_enabled !== false,
        fallback: false
      });
    }

    // Build knowledge (real DB/config) and generate AI reply.
    const knowledge = await buildKnowledge(message);
    const history = await getMessages(conversationId, 20);
    const aiMessages = history
      .filter(m => m.sender_type === 'customer' || m.sender_type === 'ai')
      .map(m => ({ role: m.sender_type === 'ai' ? 'assistant' : 'user', content: m.message_text }));

    let replyText = '';
    let fallback = false;
    let limitReached = false;
    try {
      replyText = await generateReply({ messages: aiMessages, knowledge });
      if (!replyText) throw new Error('Empty AI response');
    } catch (err) {
      // Honest fallback when AI is down/limited/misconfigured.
      fallback = true;
      const msg = String(err && err.message || '').toLowerCase();
      limitReached = (err && (err.status === 429 || err.status === 503)) || /quota|rate|limit|too many/.test(msg);
      replyText = faqFallback(knowledge, message);
    }

    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: fallback ? 'system' : 'ai',
      message_text: replyText,
      detected_language: conv.detected_language || detectedLanguage,
      created_at: new Date().toISOString()
    }]);

    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
      last_message_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      detected_language: conv.detected_language || detectedLanguage
    }).catch(() => null);

    return send(res, 200, {
      conversationId,
      reply: replyText,
      detectedLanguage: conv.detected_language || detectedLanguage,
      dir: langDir(conv.detected_language || detectedLanguage),
      status: 'ai',
      humanTakeover: false,
      aiEnabled: true,
      fallback,
      limitReached
    });
  } catch (err) {
    console.error('[chatbot] /api/chat error', err);
    return send(res, 500, { error: 'The chat service is temporarily unavailable. Please try again, or tap "Talk to a Human".' });
  }
};