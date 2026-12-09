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

function maskSensitiveText(value) {
  let s = String(value == null ? '' : value);
  // Email addresses
  s = s.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]');
  // Card-like numbers (13-19 digits, allowing spaces/dashes)
  s = s.replace(/\b(?:\d[ -]*?){13,19}\b/g, '[card-number]');
  // Phone numbers (keep short 4-digit codes alone; mask longer digit runs that look like phones)
  s = s.replace(/(\+?\d[\d\s().-]{7,}\d)/g, function (match) {
    const digits = match.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) return '[phone]';
    return match;
  });
  return s;
}

function buildSystemPrompt(knowledge) {
  const k = knowledge;
  const facts = k.facts;
  const orderStatusLine = k.orderStatus
    ? (k.orderStatus.found
      ? `Order lookup (${k.orderNo}): VERIFIED. Status=${k.orderStatus.status}.`
      : (k.orderStatus.verificationRequired
        ? `Order lookup (${k.orderNo}): order number provided but last 4 digits of the phone number on that order were NOT provided. Do not confirm whether the order exists. Ask the customer to provide the last 4 digits of the phone number used on that order.`
        : `Order lookup (${k.orderNo}): NOT FOUND / NOT VERIFIED. Give the same generic not-found answer.`))
    : 'No order number detected in the current message.';

  return `You are "Aurelia AI Assistant", the friendly chat assistant for AURELIA restaurant.

LANGUAGE RULE (top priority):
- Detect the language of the customer's LATEST message and reply ONLY in that same language, using the same script. This includes Urdu (Urdu script and Roman Urdu), Pashto, Arabic, Hindi, Persian, French, Spanish, Turkish, and any other language. If the customer switches language, switch too. If the message is too short to tell, use the language of the previous messages. Never mention that you detected a language.

CORE RULES (must follow):
- Be human-like, warm, polite, and concise. Short helpful answers.
- Understand Roman Urdu and Roman Pashto, typos, and informal text.
- For Urdu, Pashto, Arabic, and Persian, write naturally in that script (the UI will handle RTL). Keep language consistent unless the customer switches.
- Use ONLY the real restaurant information below. NEVER invent prices, dishes, allergens, delivery times, policies, or availability.
- When translating or replying in another language, keep dish names exactly as written in the menu, and keep prices, currency, numbers, times, order numbers, phone numbers, and addresses unchanged.
- If information is missing or not in the data below, say so clearly and kindly offer that the restaurant team can help (suggest "Talk to a Human" or contact details).
- Do not guess order status. Only report order status when an order lookup result is provided below as VERIFIED.
- Order status is privacy-limited: when an order is verified, reveal ONLY its status. Never ask for or reveal the customer's name, phone, address, ordered items, total, payment method, or order type.
- To check an order, the customer must provide BOTH the order number and the last 4 digits of the phone number on that order. If only the order number is provided, ask for the last 4 digits and do not confirm whether the order exists.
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

When recommending dishes, mention real names and real Rs. prices from the menu. If unavailable, say it is not available right now.

OUTPUT FORMAT (required):
- Return ONLY a valid JSON object (no markdown, no code fences, no extra text).
- Schema: {"lang":"<ISO 639-1 code of the customer's latest message, e.g. en, ur, ps, ar, hi, fa, fr, es, tr, de, zh; use ur-Latn for Roman Urdu and ps-Latn for Roman Pashto>","reply":"<your reply in that same language>"}
- "lang" must describe the customer's latest message language (or, if it is too short to tell, the language used by previous messages).`;
}

function extractJsonObject(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  try { return JSON.parse(s); } catch (e) {}
  // Try to recover a JSON object from surrounding text/fences.
  const m = s.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch (e) { return null; }
}

function normalizeDetectedLanguage(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  // Keep common BCP-47/ISO forms like en, ur, ur-Latn, zh-Hans; normalize casing lightly.
  const cleaned = raw.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 12);
  if (!cleaned) return '';
  const parts = cleaned.split('-').filter(Boolean);
  if (!parts.length) return '';
  const primary = parts[0].toLowerCase();
  const rest = parts.slice(1).map(p => p.length === 4 ? (p[0].toUpperCase() + p.slice(1).toLowerCase()) : p.toUpperCase());
  return [primary].concat(rest).join('-');
}

function normalizeReplyResult(rawText) {
  const parsed = extractJsonObject(rawText);
  if (parsed && typeof parsed === 'object') {
    const reply = typeof parsed.reply === 'string' ? parsed.reply.trim() : '';
    const detectedLanguage = normalizeDetectedLanguage(parsed.lang || parsed.detectedLanguage || parsed.language || '');
    if (reply) return { reply, detectedLanguage };
  }
  // Fallback: model returned plain text.
  return { reply: String(rawText || '').trim(), detectedLanguage: '' };
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, Object.assign({}, options, { signal: controller.signal }));
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function isRetryableStatus(status) {
  return status === 429 || status === 503;
}

function isCutOffFinishReason(reason) {
  const r = String(reason || '').toUpperCase();
  return r === 'MAX_TOKENS' || r === 'LENGTH' || r === 'FINISH_REASON_MAX_TOKENS';
}

function geminiThinkingConfig(model) {
  const m = String(model || '').toLowerCase();
  if (!m) return null;
  // 2.5 Flash models only: thinkingBudget 0 disables thinking (lowest).
  if (m.includes('2.5') && m.includes('flash')) return { thinkingBudget: 0 };
  // Gemini 3 models: use lowest allowed thinkingLevel.
  if (m.includes('gemini-3')) {
    if (m.includes('pro')) return { thinkingLevel: 'LOW' };
    return { thinkingLevel: 'MINIMAL' };
  }
  // Omit for models that don't support thinking config.
  return null;
}

function truncateStr(value, max) {
  const s = String(value == null ? '' : value);
  return s.length > max ? s.slice(0, max) : s;
}

function isThinkingConfigError(err) {
  const status = err && err.status;
  if (status !== 400) return false;
  const msg = String((err && err.message) || '').toLowerCase();
  const gemMsg = String((err && err.geminiMessage) || '').toLowerCase();
  const gemStatus = String((err && err.geminiStatus) || '').toLowerCase();
  return msg.includes('thinking') || gemMsg.includes('thinking') || gemStatus.includes('thinking');
}

async function callGeminiOnce({ apiKey, model, systemPrompt, messages, timeoutMs, omitThinkingConfig }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = messages.map(m => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }]
  }));
  const generationConfig = {
    temperature: 0.4,
    maxOutputTokens: 1024,
    topP: 0.9,
    responseMimeType: 'application/json'
  };
  const thinkingConfig = omitThinkingConfig ? null : geminiThinkingConfig(model);
  if (thinkingConfig) generationConfig.thinkingConfig = thinkingConfig;

  const body = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    generationConfig
  };
  const started = Date.now();
  let res;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }, timeoutMs);
  } catch (err) {
    const e = new Error(err && err.name === 'AbortError' ? 'Gemini request timed out' : (err && err.message || 'Gemini request failed'));
    e.status = err && err.name === 'AbortError' ? 504 : 0;
    e.provider = 'gemini';
    e.providerStatus = e.status;
    e.step = 'ai_call';
    e.reason = err && err.name === 'AbortError' ? 'timeout' : 'network_error';
    e.elapsedMs = Date.now() - started;
    throw e;
  }
  const elapsedMs = Date.now() - started;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const gemMsg = (data && data.error && data.error.message) || '';
    const gemStatus = (data && data.error && data.error.status) || '';
    const msg = gemMsg || `Gemini API error (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.provider = 'gemini';
    err.providerStatus = res.status;
    err.geminiStatus = truncateStr(gemStatus, 100);
    err.geminiMessage = truncateStr(gemMsg, 200);
    err.step = 'ai_call';
    err.reason = `http_${res.status}`;
    err.elapsedMs = elapsedMs;
    throw err;
  }
  const candidate = data && data.candidates && data.candidates[0];
  const finishReason = candidate && candidate.finishReason ? String(candidate.finishReason) : '';
  const text = candidate && candidate.content && candidate.content.parts && candidate.content.parts.map(p => p.text || '').join('');
  return { text: (text || '').trim(), finishReason, statusCode: res.status, elapsedMs };
}

async function callGemini(opts) {
  const timeoutMs = 20000;
  let lastErr = null;
  let omitThinkingConfig = false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await callGeminiOnce(Object.assign({}, opts, { timeoutMs, omitThinkingConfig }));
      // Retry once if cut off.
      if (isCutOffFinishReason(r.finishReason) && attempt === 0) {
        const r2 = await callGeminiOnce(Object.assign({}, opts, { timeoutMs, omitThinkingConfig }));
        return { text: r2.text, finishReason: r2.finishReason, statusCode: r2.statusCode, elapsedMs: r.elapsedMs + r2.elapsedMs, attempts: 2 };
      }
      return { text: r.text, finishReason: r.finishReason, statusCode: r.statusCode, elapsedMs: r.elapsedMs, attempts: attempt + 1 };
    } catch (err) {
      lastErr = err;
      // If Gemini rejects the thinking config, retry once without it.
      if (!omitThinkingConfig && isThinkingConfigError(err)) {
        omitThinkingConfig = true;
        try {
          const r = await callGeminiOnce(Object.assign({}, opts, { timeoutMs, omitThinkingConfig }));
          if (isCutOffFinishReason(r.finishReason)) {
            const r2 = await callGeminiOnce(Object.assign({}, opts, { timeoutMs, omitThinkingConfig }));
            return { text: r2.text, finishReason: r2.finishReason, statusCode: r2.statusCode, elapsedMs: (err.elapsedMs || 0) + r.elapsedMs + r2.elapsedMs, attempts: 2 };
          }
          return { text: r.text, finishReason: r.finishReason, statusCode: r.statusCode, elapsedMs: (err.elapsedMs || 0) + r.elapsedMs, attempts: 2 };
        } catch (err2) {
          lastErr = err2;
          const status2 = err2 && err2.status;
          if (attempt === 0 && isRetryableStatus(status2)) {
            await sleep(1000);
            continue;
          }
          throw err2;
        }
      }
      const status = err && err.status;
      if (attempt === 0 && isRetryableStatus(status)) {
        await sleep(1000);
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('Gemini request failed');
}

async function callGroqOnce({ apiKey, model, systemPrompt, messages, timeoutMs }) {
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const body = {
    model,
    temperature: 0.4,
    max_tokens: 1024,
    response_format: { type: 'json_object' },
    messages: [{ role: 'system', content: systemPrompt }].concat(
      messages.map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }))
    )
  };
  const started = Date.now();
  let res;
  try {
    res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + apiKey
      },
      body: JSON.stringify(body)
    }, timeoutMs);
  } catch (err) {
    const e = new Error(err && err.name === 'AbortError' ? 'Groq request timed out' : (err && err.message || 'Groq request failed'));
    e.status = err && err.name === 'AbortError' ? 504 : 0;
    e.provider = 'groq';
    e.providerStatus = e.status;
    e.step = 'ai_call';
    e.reason = err && err.name === 'AbortError' ? 'timeout' : 'network_error';
    e.elapsedMs = Date.now() - started;
    throw e;
  }
  const elapsedMs = Date.now() - started;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const gemMsg = (data && data.error && (data.error.message || data.error)) || '';
    const msg = gemMsg || `Groq API error (${res.status})`;
    const err = new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    err.status = res.status;
    err.provider = 'groq';
    err.providerStatus = res.status;
    err.geminiStatus = truncateStr((data && data.error && data.error.status) || '', 100);
    err.geminiMessage = truncateStr(typeof msg === 'string' ? msg : '', 200);
    err.step = 'ai_call';
    err.reason = `http_${res.status}`;
    err.elapsedMs = elapsedMs;
    throw err;
  }
  const choice = data && data.choices && data.choices[0];
  const text = choice && choice.message && choice.message.content;
  const finishReason = choice && choice.finish_reason ? String(choice.finish_reason) : '';
  return { text: (text || '').trim(), finishReason, statusCode: res.status, elapsedMs };
}

async function callGroq(opts) {
  const timeoutMs = 20000;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await callGroqOnce(Object.assign({}, opts, { timeoutMs }));
      if (isCutOffFinishReason(r.finishReason) && attempt === 0) {
        const r2 = await callGroqOnce(Object.assign({}, opts, { timeoutMs }));
        return { text: r2.text, finishReason: r2.finishReason, statusCode: r2.statusCode, elapsedMs: r.elapsedMs + r2.elapsedMs, attempts: 2 };
      }
      return { text: r.text, finishReason: r.finishReason, statusCode: r.statusCode, elapsedMs: r.elapsedMs, attempts: attempt + 1 };
    } catch (err) {
      lastErr = err;
      const status = err && err.status;
      if (attempt === 0 && isRetryableStatus(status)) {
        await sleep(1000);
        continue;
      }
      throw err;
    }
  }
  throw lastErr || new Error('Groq request failed');
}

function sanitizeMessagesForProvider(messages) {
  return (messages || []).map(m => ({
    role: m.role === 'assistant' ? 'assistant' : 'user',
    content: maskSensitiveText(m.content)
  }));
}

async function generateReply({ messages, knowledge }) {
  const cfg = getConfig();
  if (!cfg.apiKey) {
    const err = new Error('AI provider is not configured (missing API key).');
    err.status = 503;
    err.providerStatus = 503;
    err.provider = cfg.provider;
    err.step = 'provider_select';
    err.reason = 'missing_key';
    err.code = 'NO_API_KEY';
    throw err;
  }
  if (cfg.provider !== 'gemini' && cfg.provider !== 'groq') {
    const err = new Error('Unknown AI provider.');
    err.status = 500;
    err.providerStatus = 500;
    err.provider = String(cfg.provider || '');
    err.step = 'provider_select';
    err.reason = 'unknown_provider';
    throw err;
  }
  const systemPrompt = buildSystemPrompt(knowledge);
  // keep only last 8 messages for context limit (faster, cheaper)
  const trimmed = sanitizeMessagesForProvider((messages || []).slice(-8));
  let result;
  try {
    result = cfg.provider === 'groq'
      ? await callGroq({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt, messages: trimmed })
      : await callGemini({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt, messages: trimmed });
  } catch (err) {
    if (err && !err.step) err.step = 'ai_call';
    if (err && !err.reason) err.reason = err && err.status ? `http_${err.status}` : 'ai_call_failed';
    if (err && err.providerStatus == null) err.providerStatus = err.status || 0;
    if (err && !err.provider) err.provider = cfg.provider;
    throw err;
  }

  // JSON parsing failure falls back to plain text reply (never throw for parse).
  const normalized = normalizeReplyResult(result.text);
  if (!normalized.reply) {
    const err = new Error('Empty AI response');
    err.status = 502;
    err.providerStatus = result.statusCode || 502;
    err.provider = cfg.provider;
    err.step = 'parse_reply';
    err.reason = 'empty_reply';
    err.elapsedMs = result.elapsedMs || 0;
    throw err;
  }
  return Object.assign({}, normalized, {
    meta: {
      provider: cfg.provider,
      statusCode: result.statusCode || 200,
      aiMs: result.elapsedMs || 0,
      finishReason: result.finishReason || '',
      attempts: result.attempts || 1
    }
  });
}

async function translateToEnglish(text) {
  const cfg = getConfig();
  const input = maskSensitiveText(String(text || '').trim());
  if (!input) return '';
  if (!cfg.apiKey) return '';
  const prompt = 'Translate the following customer message to English. Return ONLY a JSON object: {"english":"..."}.\n'
    + 'Keep names, numbers, prices, order numbers, addresses, and phone numbers unchanged. If it is already English, return the same text. Never include private data beyond what appears in the message.';
  const messages = [{ role: 'user', content: input }];
  let rawText = '';
  try {
    if (cfg.provider === 'groq') {
      const r = await callGroq({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt: prompt, messages });
      rawText = r.text;
    } else {
      const r = await callGemini({ apiKey: cfg.apiKey, model: cfg.model, systemPrompt: prompt, messages });
      rawText = r.text;
    }
  } catch (_) {
    return '';
  }
  const parsed = extractJsonObject(rawText);
  if (parsed && typeof parsed.english === 'string' && parsed.english.trim()) return parsed.english.trim();
  // If model returned plain text, use it as fallback.
  const plain = String(rawText || '').trim();
  if (plain && plain[0] !== '{') return plain;
  return '';
}

module.exports = { generateReply, getConfig, getProviderName, normalizeReplyResult, translateToEnglish, maskSensitiveText };
