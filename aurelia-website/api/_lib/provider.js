const DEFAULTS = {
  // Gemini 2.0 models are shut down; 2.5 Flash is deprecated. The current
  // stable free-tier model is Gemini 3.5 Flash-Lite. Override with GEMINI_MODEL.
  gemini: { model: 'gemini-3.5-flash-lite' },
  groq: { model: 'llama-3.3-70b-versatile' }
};

function getProviderName() {
  const p = String(process.env.CHAT_PROVIDER || 'gemini').toLowerCase().trim();
  return p === 'groq' ? 'groq' : 'gemini';
}

function getConfig() {
  const provider = getProviderName();
  if (provider === 'groq') {
    return {
      provider,
      apiKey: process.env.GROQ_API_KEY || '',
      model: process.env.GROQ_MODEL || DEFAULTS.groq.model
    };
  }
  return {
    provider: 'gemini',
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || DEFAULTS.gemini.model
  };
}

function buildSystemPrompt(knowledge) {
  const k = knowledge;
  const facts = k.facts;
  const orderStatusLine = k.orderStatus
    ? (k.orderStatus.found
      ? `Order lookup (${k.orderNo}): status=${k.orderStatus.status}.`
      : `Order lookup (${k.orderNo}): NOT FOUND in system.`)
    : 'No order number detected in the current message.';

  return `You are "Aurelia AI Assistant", the friendly chat assistant for AURELIA restaurant.

CORE RULES (must follow):
- Be human-like, warm, polite, and concise. Short helpful answers.
- Reply in the SAME language the customer is using. Auto-detect language. Supported examples: English, Urdu, Pashto, Arabic, Hindi, French, Spanish, German, Chinese, and others.
- Understand Roman Urdu and Roman Pashto, typos, and informal text.
- For Urdu, Pashto, and Arabic, write naturally in that script/direction (the UI will handle RTL). Keep language consistent unless the customer switches.
- Never force English.
- Use ONLY the real restaurant information below. NEVER invent prices, dishes, allergens, delivery times, policies, or availability.
- If information is missing or not in the data below, say so clearly and kindly offer that the restaurant team can help (suggest "Talk to a Human" or contact details).
- Do not guess order status. Only report order status when an order lookup result is provided below.
- Order status is privacy-limited: when an order is found, reveal ONLY its status. Never ask for or reveal the customer's name, phone, address, ordered items, total, payment method, or order type.
- Ask relevant follow-up questions when useful (e.g. dine-in/takeaway/delivery, how many people, which dish).
- Do not repeat the welcome message.
- Remember the conversation context provided.
- Keep answers practical. Use bullet lists for menu items when helpful.
- If asked about allergens and not specified in data, say allergen details are not confirmed in the system and recommend confirming with the restaurant team.

REAL RESTAURANT FACTS (ground truth):
- Name: ${facts.name}
- Address: ${facts.address}
- Phone/WhatsApp: ${facts.phone}
- Email: ${facts.email}
- Currency: ${facts.currency}
- Delivery fee: Rs. ${facts.deliveryFee} (delivery orders). Free-delivery threshold: ${facts.freeDeliveryAbove ? 'Rs. ' + facts.freeDeliveryAbove : 'none'}.
- Tax: ${facts.taxRate ? facts.taxRate : 'No tax shown'}.
- Order types: dine-in, takeaway, delivery.
- Payment methods: Cash on delivery (COD), card, wallet.
- Reservations: can be made on the website reservation page.
- Hours:
${k.hoursText}

ORDER LOOKUP:
${orderStatusLine}

REAL MENU (from database; use this for prices/availability):
${k.menuText || 'Menu data is currently unavailable. Apologize and offer to connect the customer with the restaurant team.'}

When recommending dishes, mention real names and real Rs. prices from the menu. If unavailable, say it is not available right now.`;
}

async function callGemini({ apiKey, model, systemPrompt, messages }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  // Gemini contents: role user/model. We'll fold system into systemInstruction.
  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig: {
      temperature: 0.5,
      maxOutputTokens: 500,
      topP: 0.9
    }
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data && data.error && data.error.message) || `Gemini API error (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.provider = 'gemini';
    err.data = data;
    throw err;
  }
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
    data.candidates[0].content.parts && data.candidates[0].content.parts.map(p => p.text || '').join('');
  return (text || '').trim();
}

async function callGroq({ apiKey, model, systemPrompt, messages }) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const body = {
    model,
    temperature: 0.5,
    max_tokens: 500,
    messages: [{ role: 'system', content: systemPrompt }].concat(
      messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
    )
  };
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey
    },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (data && data.error && (data.error.message || data.error)) || `Groq API error (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.provider = 'groq';
    err.data = data;
    throw err;
  }
  const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  return (text || '').trim();
}

async function generateReply({ messages, knowledge }) {
  const cfg = getConfig();
  if (!cfg.apiKey) {
    const err = new Error('AI provider is not configured (missing API key).');
    err.status = 503;
    err.code = 'NO_API_KEY';
    throw err;
  }
  const systemPrompt = buildSystemPrompt(knowledge);
  // keep only last 16 messages for context limit
  const trimmed = (messages || []).slice(-16);
  if (cfg.provider === 'groq') {
    return await callGroq({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt, messages: trimmed });
  }
  return await callGemini({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt, messages: trimmed });
}

module.exports = { generateReply, getConfig, getProviderName };