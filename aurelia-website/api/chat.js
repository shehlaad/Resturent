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
  const s = String(text || '').trim();
  if (!s) return '';
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(s)) {
    // Arabic script: distinguish by common chars/words (best-effort)
    if (/[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06BA\u06BE\u06D2]/.test(s) || /\b(ہے|ہیں|کیا|ہوں|نہیں|آپ|میرے|کر|کے|کی|کا)\b/.test(s)) return 'ur';
    if (/\b(ښه|زه|تاسو|دلته|نه|دی|په|چې|مهرباني)\b/.test(s) || /[\u069A\u0696\u067C\u0681\u06CD]/.test(s)) return 'ps';
    if (/\b(است|نیست|سلام|من|شما|این|برای|با)\b/.test(s) || /[\u06AF\u067E\u0686\u0698]/.test(s)) return 'fa';
    return 'ar';
  }
  if (/[\u0900-\u097F]/.test(s)) return 'hi'; // Devanagari (Hindi/Marathi etc)
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
  // Latin-script heuristics for Roman Urdu/Pashto hints
  const lower = s.toLowerCase();
  const romanUrdu = ['kya', 'hai', 'nahi', 'nahin', 'aap', 'mujhe', 'mera', 'tum', 'kaise', 'kitna', 'khana', 'chahiye', 'haan', 'theek', 'bhai', 'krdo', 'kardo', 'acha', 'bohat', 'mein', 'hum'];
  const romanPashto = ['sta', 'sanga', 'kha', 'yam', 'ta', 'da', 'pe', 'raghlay', 'zmunga', 'pakher', 'manana', 'pohe', 'kawi'];
  let urScore = 0; let psScore = 0;
  romanUrdu.forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(lower)) urScore++; });
  romanPashto.forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(lower)) psScore++; });
  if (urScore >= 2 && urScore >= psScore) return 'ur-Latn';
  if (psScore >= 2 && psScore > urScore) return 'ps-Latn';
  if (/[àâçéèêëîïôûùüÿœæ]/i.test(s)) return 'fr';
  if (/[äöüß]/i.test(s)) return 'de';
  if (/[áéíóúñ¿¡]/i.test(s)) return 'es';
  if (/[ğışçöüİĞŞÇÖÜ]/.test(s)) return 'tr';
  // For plain Latin text that is too short/ambiguous to identify, return '' so
  // previous conversation language can be used (never force English).
  if (/^[\p{L}\p{N}\p{P}\p{Zs}]+$/u.test(s) && /[a-zA-Z]/.test(s)) {
    // Heuristic: common English words suggest English, but only when reasonably clear.
    const englishHints = ['the', 'and', 'you', 'your', 'please', 'menu', 'price', 'order', 'delivery', 'hours', 'where', 'what', 'when', 'hello', 'hi', 'thanks', 'thank'];
    let enScore = 0;
    englishHints.forEach(w => { if (new RegExp('\\b' + w + '\\b', 'i').test(lower)) enScore++; });
    if (enScore >= 1) return 'en';
  }
  return '';
}

function normalizeLangCode(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const cleaned = raw.replace(/[^a-zA-Z0-9-]/g, '').slice(0, 12);
  if (!cleaned) return '';
  const parts = cleaned.split('-').filter(Boolean);
  if (!parts.length) return '';
  const primary = parts[0].toLowerCase();
  const rest = parts.slice(1).map(p => p.length === 4 ? (p[0].toUpperCase() + p.slice(1).toLowerCase()) : p.toUpperCase());
  return [primary].concat(rest).join('-');
}

function langDir(lang) {
  const l = String(lang || '').toLowerCase();
  if (l === 'ar' || l === 'ur' || l === 'ps' || l === 'fa' || l === 'he' ||
      l.startsWith('ar-') || l.startsWith('ur-') || l.startsWith('ps-') || l.startsWith('fa-') || l.startsWith('he-')) return 'rtl';
  return 'ltr';
}

const MESSAGES = {
  en: {
    msgRequired: 'Message is required.',
    invalidConversation: 'Invalid conversation id.',
    conversationNotFound: 'Conversation not found.',
    tooManyRequests: 'Too many requests. Please wait a moment and try again.',
    tooManyMessages: 'You are sending messages too quickly. Please wait a moment.',
    serviceUnavailable: 'The chat service is temporarily unavailable. Please try again, or tap "Talk to a Human".',
    waitingHuman: 'A team member has been notified. Please wait here — replies from the restaurant team will appear in this chat.',
    humanHandling: 'A restaurant team member is handling this conversation. Your message has been received.',
    fallbackIntro: "I'm having trouble reaching the AI assistant right now, so I'm sharing helpful info from the restaurant's saved details (not an AI answer).",
    orderStatus: (orderNo, status) => `Order ${orderNo}: status is "${status}".`,
    orderNotFound: (orderNo) => `I couldn't find order ${orderNo}. Please double-check the order number.`,
    askHelp: 'If you need help from a person, tap "Talk to a Human".',
    askTopics: 'You can ask about menu/prices, opening hours, location, delivery, payment, reservations, or an order number (e.g. AUR-YYYYMMDD-0001).'
  },
  ur: {
    msgRequired: 'پیغام درکار ہے۔',
    invalidConversation: 'گفتگو کی شناخت درست نہیں ہے۔',
    conversationNotFound: 'گفتگو نہیں ملی۔',
    tooManyRequests: 'درخواستیں بہت زیادہ ہیں۔ براہِ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    tooManyMessages: 'آپ بہت تیزی سے پیغامات بھیج رہے ہیں۔ براہِ کرم تھوڑی دیر انتظار کریں۔',
    serviceUnavailable: 'چیٹ سروس فی الوقت دستیاب نہیں ہے۔ براہِ کرم دوبارہ کوشش کریں، یا "Talk to a Human" پر ٹیپ کریں۔',
    waitingHuman: 'ٹیم کے ایک رکن کو مطلع کر دیا گیا ہے۔ براہِ کرم یہیں انتظار کریں — ریسٹورنٹ ٹیم کے جوابات اسی چیٹ میں ظاہر ہوں گے۔',
    humanHandling: 'ریسٹورنٹ ٹیم کا ایک رکن اس گفتگو کو سنبھال رہا ہے۔ آپ کا پیغام موصول ہو گیا ہے۔',
    fallbackIntro: 'مجھے ابھی AI اسسٹنٹ سے رابطہ کرنے میں مسئلہ ہو رہا ہے، اس لیے میں ریسٹورنٹ کی محفوظ شدہ معلومات شیئر کر رہا/رہی ہوں (یہ AI جواب نہیں ہے)۔',
    orderStatus: (orderNo, status) => `آرڈر ${orderNo}: اسٹیٹس "${status}" ہے۔`,
    orderNotFound: (orderNo) => `مجھے آرڈر ${orderNo} نہیں ملا۔ براہِ کرم آرڈر نمبر دوبارہ چیک کریں۔`,
    askHelp: 'اگر آپ کو کسی شخص کی مدد چاہیے تو "Talk to a Human" پر ٹیپ کریں۔',
    askTopics: 'آپ مینو/قیمتوں، اوقاتِ کار، مقام، ڈیلیوری، ادائیگی، ریزرویشن، یا آرڈر نمبر (مثلاً AUR-YYYYMMDD-0001) کے بارے میں پوچھ سکتے ہیں۔'
  },
  'ur-Latn': {
    msgRequired: 'Message zaroori hai.',
    invalidConversation: 'Conversation ID durust nahi hai.',
    conversationNotFound: 'Conversation nahi mili.',
    tooManyRequests: 'Requests bohat zyada hain. Barah-e-karam thori dair baad dobara koshish karein.',
    tooManyMessages: 'Aap bohat tezi se messages bhej rahe hain. Barah-e-karam thora intezar karein.',
    serviceUnavailable: 'Chat service filhal dastiyab nahi hai. Barah-e-karam dobara koshish karein, ya "Talk to a Human" par tap karein.',
    waitingHuman: 'Team member ko muttala kar diya gaya hai. Barah-e-karam yahin intezar karein — restaurant team ke jawab isi chat mein ayenge.',
    humanHandling: 'Restaurant team ka member is conversation ko handle kar raha hai. Aap ka message mil gaya hai.',
    fallbackIntro: 'Mujhe abhi AI assistant se rabta karne mein masla ho raha hai, is liye main restaurant ki saved details share kar raha/rahi hoon (ye AI jawab nahi hai).',
    orderStatus: (orderNo, status) => `Order ${orderNo}: status "${status}" hai.`,
    orderNotFound: (orderNo) => `Mujhe order ${orderNo} nahi mila. Barah-e-karam order number dobara check karein.`,
    askHelp: 'Agar aap ko kisi insan ki madad chahiye to "Talk to a Human" par tap karein.',
    askTopics: 'Aap menu/prices, opening hours, location, delivery, payment, reservation, ya order number (masalan AUR-YYYYMMDD-0001) ke baare mein pooch sakte hain.'
  },
  ar: {
    msgRequired: 'الرسالة مطلوبة.',
    invalidConversation: 'معرّف المحادثة غير صالح.',
    conversationNotFound: 'لم يتم العثور على المحادثة.',
    tooManyRequests: 'طلبات كثيرة جدًا. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
    tooManyMessages: 'أنت ترسل الرسائل بسرعة كبيرة. يرجى الانتظار قليلاً.',
    serviceUnavailable: 'خدمة الدردشة غير متاحة مؤقتًا. يرجى المحاولة مرة أخرى، أو الضغط على "Talk to a Human".',
    waitingHuman: 'تم إبلاغ أحد أعضاء الفريق. يرجى الانتظار هنا — ستظهر ردود فريق المطعم في هذه المحادثة.',
    humanHandling: 'أحد أعضاء فريق المطعم يتولى هذه المحادثة. تم استلام رسالتك.',
    fallbackIntro: 'أواجه مشكلة في الوصول إلى مساعد الذكاء الاصطناعي الآن، لذلك سأشاركك معلومات مفيدة من بيانات المطعم المحفوظة (ليست إجابة من الذكاء الاصطناعي).',
    orderStatus: (orderNo, status) => `الطلب ${orderNo}: الحالة هي "${status}".`,
    orderNotFound: (orderNo) => `لم أتمكن من العثور على الطلب ${orderNo}. يرجى التحقق من رقم الطلب.`,
    askHelp: 'إذا كنت بحاجة إلى مساعدة من شخص، اضغط على "Talk to a Human".',
    askTopics: 'يمكنك السؤال عن القائمة/الأسعار، ساعات العمل، الموقع، التوصيل، الدفع، الحجز، أو رقم الطلب (مثل AUR-YYYYMMDD-0001).'
  },
  ps: {
    msgRequired: 'پیغام اړین دی.',
    invalidConversation: 'د خبرو اترو پېژند سم نه دی.',
    conversationNotFound: 'خبرې اترې ونه موندل شوې.',
    tooManyRequests: 'ډېرې غوښتنې شوې دي. مهرباني وکړئ لږ څه انتظار وکړئ او بیا هڅه وکړئ.',
    tooManyMessages: 'تاسو ډیر چټک پیغامونه لیږئ. مهرباني وکړئ لږ څه انتظار وکړئ.',
    serviceUnavailable: 'د چیټ خدمت اوس مهال شتون نلري. مهرباني وکړئ بیا هڅه وکړئ، یا "Talk to a Human" ته ټپ وکړئ.',
    waitingHuman: 'د ټیم یو غړي ته خبر ورکړل شوی دی. مهرباني وکړئ دلته انتظار وکړئ — د رستورانت ټیم ځوابونه به په همدې چیټ کې راشي.',
    humanHandling: 'د رستورانت ټیم یو غړی دا خبرې اترې اداره کوي. ستاسو پیغام ترلاسه شو.',
    fallbackIntro: 'اوس مهال د AI مرستیال سره اړیکه ستونزه لري، نو زه د رستورانت خوندي شوي معلومات شریکوم (دا د AI ځواب نه دی).',
    orderStatus: (orderNo, status) => `آرڈر ${orderNo}: حالت "${status}" دی.`,
    orderNotFound: (orderNo) => `ما آرڈر ${orderNo} ونه موند. مهرباني وکړئ د آرڈر شمیره بیا وګورئ.`,
    askHelp: 'که تاسو د انسان مرسته غواړئ، "Talk to a Human" ته ټپ وکړئ.',
    askTopics: 'تاسو د مینو/قیمتونو، د پرانیستلو ساعتونو، موقعیت، ډلیوري، تادیې، ریزرویشن، یا د آرډر شمیرې (لکه AUR-YYYYMMDD-0001) په اړه پوښتنه کولی شئ.'
  },
  hi: {
    msgRequired: 'संदेश आवश्यक है।',
    invalidConversation: 'बातचीत आईडी मान्य नहीं है।',
    conversationNotFound: 'बातचीत नहीं मिली।',
    tooManyRequests: 'बहुत अधिक अनुरोध। कृपया थोड़ी देर बाद फिर कोशिश करें।',
    tooManyMessages: 'आप बहुत जल्दी संदेश भेज रहे हैं। कृपया थोड़ा इंतज़ार करें।',
    serviceUnavailable: 'चैट सेवा अभी उपलब्ध नहीं है। कृपया फिर कोशिश करें, या "Talk to a Human" पर टैप करें।',
    waitingHuman: 'टीम के एक सदस्य को सूचित कर दिया गया है। कृपया यहीं प्रतीक्षा करें — रेस्टोरेंट टीम के जवाब इसी चैट में आएंगे।',
    humanHandling: 'रेस्टोरेंट टीम का एक सदस्य इस बातचीत को संभाल रहा है। आपका संदेश मिल गया है।',
    fallbackIntro: 'मुझे अभी AI सहायक तक पहुँचने में समस्या हो रही है, इसलिए मैं रेस्टोरेंट की saved जानकारी साझा कर रहा/रही हूँ (यह AI उत्तर नहीं है)।',
    orderStatus: (orderNo, status) => `ऑर्डर ${orderNo}: स्थिति "${status}" है।`,
    orderNotFound: (orderNo) => `मुझे ऑर्डर ${orderNo} नहीं मिला। कृपया ऑर्डर नंबर दोबारा जांचें।`,
    askHelp: 'अगर आपको किसी व्यक्ति से मदद चाहिए, तो "Talk to a Human" पर टैप करें।',
    askTopics: 'आप मेनू/कीमतों, खुलने के समय, स्थान, डिलीवरी, भुगतान, रिज़र्वेशन, या ऑर्डर नंबर (जैसे AUR-YYYYMMDD-0001) के बारे में पूछ सकते हैं।'
  },
  fa: {
    msgRequired: 'پیام لازم است.',
    invalidConversation: 'شناسه گفتگو معتبر نیست.',
    conversationNotFound: 'گفتگو پیدا نشد.',
    tooManyRequests: 'درخواست‌ها زیاد است. لطفاً کمی بعد دوباره تلاش کنید.',
    tooManyMessages: 'شما خیلی سریع پیام می‌فرستید. لطفاً کمی صبر کنید.',
    serviceUnavailable: 'سرویس گفتگو موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید یا روی "Talk to a Human" بزنید.',
    waitingHuman: 'به یکی از اعضای تیم اطلاع داده شد. لطفاً همین‌جا منتظر بمانید — پاسخ تیم رستوران در همین گفتگو نمایش داده می‌شود.',
    humanHandling: 'یکی از اعضای تیم رستوران این گفتگو را پاسخ می‌دهد. پیام شما دریافت شد.',
    fallbackIntro: 'در حال حاضر در اتصال به دستیار هوش مصنوعی مشکل دارم، بنابراین اطلاعات مفید را از داده‌های ذخیره‌شده رستوران می‌گویم (این پاسخ هوش مصنوعی نیست).',
    orderStatus: (orderNo, status) => `سفارش ${orderNo}: وضعیت "${status}" است.`,
    orderNotFound: (orderNo) => `سفارش ${orderNo} پیدا نشد. لطفاً شماره سفارش را دوباره بررسی کنید.`,
    askHelp: 'اگر به کمک یک شخص نیاز دارید، روی "Talk to a Human" بزنید.',
    askTopics: 'می‌توانید درباره منو/قیمت‌ها، ساعت کاری، آدرس، ارسال، پرداخت، رزرو یا شماره سفارش (مثلاً AUR-YYYYMMDD-0001) بپرسید.'
  }
};

function langBase(lang) {
  const l = normalizeLangCode(lang).toLowerCase();
  if (!l) return 'en';
  if (l === 'ur-latn' || l === 'ps-latn') return l === 'ur-latn' ? 'ur-Latn' : 'en';
  if (l.startsWith('ur')) return 'ur';
  if (l.startsWith('ps')) return 'ps';
  if (l.startsWith('ar')) return 'ar';
  if (l.startsWith('fa')) return 'fa';
  if (l.startsWith('hi')) return 'hi';
  if (l.startsWith('en')) return 'en';
  // Latin-script unknowns fall back to English for fixed UI/API strings.
  return 'en';
}

function pickMessages(lang) {
  const base = langBase(lang);
  return MESSAGES[base] || MESSAGES.en;
}

function isUnknownLang(lang) {
  return !normalizeLangCode(lang);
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

function faqFallback(knowledge, userMessage, lang) {
  // Honest, non-AI fallback from real DB/config.
  const f = knowledge.facts;
  const msg = String(userMessage || '').toLowerCase();
  const m = pickMessages(lang);
  const lines = [];
  lines.push(m.fallbackIntro);
  if (knowledge.orderStatus && knowledge.orderStatus.found) {
    // Privacy: only the status is shown, never personal order details.
    lines.push(`\n${m.orderStatus(knowledge.orderNo, knowledge.orderStatus.status)}`);
  } else if (knowledge.orderNo && knowledge.orderStatus && !knowledge.orderStatus.found) {
    lines.push(`\n${m.orderNotFound(knowledge.orderNo)}`);
  } else if (/\b(hour|open|close|time|timing|وقت|کھلا|بند|ساعت|وخت|کله|خلاص|ساعات|متى)\b/i.test(msg)) {
    lines.push('\n' + knowledge.hoursText);
  } else if (/\b(where|address|location|map|located|کہاں|پتہ|مقام|چیرته|ادرس|عنوان|كاں|فين)\b/i.test(msg)) {
    lines.push(`\n${f.address}\n${f.phone}`);
  } else if (/\b(deliver|pickup|takeaway|dine|order type|ڈیلیوری|ٹیک|پک اپ|ڈیلیور|توصيل|استلام)\b/i.test(msg)) {
    lines.push(`\nDine-in / Takeaway / Delivery\nDelivery fee: Rs. ${f.deliveryFee}.`);
  } else if (/\b(pay|payment|cod|cash|card|ادائیگی|نقد|پیمنٹ|الدفع|تادیه)\b/i.test(msg)) {
    lines.push('\nCash on delivery (COD), card, wallet.');
  } else if (/\b(reserv|book|table|ریزرو|بک|حجز|ډوډۍ)\b/i.test(msg)) {
    lines.push('\n' + f.reservation);
  } else if (/\b(menu|price|dish|food|eat|recommend|popular|مینو|قیمت|کھانا|پکوان|قائمة|طعام|سعر|خواړه|مېنو)\b/i.test(msg)) {
    const avail = (knowledge.menu || []).filter(item => item.available).slice(0, 8);
    if (avail.length) {
      lines.push('');
      avail.forEach(item => lines.push(`- ${item.name} — Rs. ${item.price}`));
    } else {
      lines.push('');
    }
  } else {
    lines.push(`\n${m.askTopics}`);
    lines.push(`${f.phone} | ${f.email}`);
  }
  lines.push(`\n${m.askHelp}`);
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
      return send(res, 429, { error: MESSAGES.en.tooManyRequests, limitReached: true });
    }

    const body = safeJsonBody(req);
    const action = cleanText(body.action || 'message', 40).toLowerCase();

    if (action === 'history' || action === 'status') {
      const conversationId = cleanText(body.conversationId, 80);
      if (!isUuid(conversationId)) return send(res, 400, { error: MESSAGES.en.invalidConversation });
      const conv = await getConversation(conversationId);
      if (!conv) return send(res, 404, { error: MESSAGES.en.conversationNotFound });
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
    const preliminaryLang = detectLanguage(message);
    const requestedLang = normalizeLangCode(body.language);
    if (!message) return send(res, 400, { error: pickMessages(requestedLang || preliminaryLang).msgRequired });

    const msgRl = rateLimit('chatmsg:' + ip, 12, 60 * 1000); // 12 messages/min
    if (!msgRl.ok) {
      return send(res, 429, { error: pickMessages(requestedLang || preliminaryLang).tooManyMessages, limitReached: true });
    }

    let conversationId = cleanText(body.conversationId, 80);
    const customerName = cleanText(body.customerName, 80) || null;
    const customerContact = cleanText(body.customerContact, 120) || null;

    let conv = null;
    if (conversationId && isUuid(conversationId)) {
      conv = await getConversation(conversationId);
    }

    // Resolve effective language: latest message hint -> previous conversation -> request hint.
    const effectiveLang = normalizeLangCode(preliminaryLang || (conv && conv.detected_language) || requestedLang || '');

    if (!conv) {
      conv = await createConversation({ language: effectiveLang || null, name: customerName, contact: customerContact });
      conversationId = conv.id;
    } else {
      conversationId = conv.id;
      // update language/name/contact if newly provided
      const patch = { last_message_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      if (!conv.detected_language && effectiveLang) patch.detected_language = effectiveLang;
      if (customerName && !conv.customer_name) patch.customer_name = customerName;
      if (customerContact && !conv.customer_contact) patch.customer_contact = customerContact;
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), patch).catch(() => null);
      conv = Object.assign({}, conv, patch);
    }

    // Store customer message (use best-known language for this turn).
    const customerLang = effectiveLang || normalizeLangCode(conv.detected_language) || '';
    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'customer',
      message_text: message,
      detected_language: customerLang || null,
      created_at: new Date().toISOString()
    }]);

    // If human takeover / AI disabled, do not call AI.
    if (conv.human_takeover || conv.status === 'human' || conv.status === 'waiting_human' || conv.ai_enabled === false) {
      const msgPack = pickMessages(customerLang || conv.detected_language);
      const notice = (conv.status === 'waiting_human') ? msgPack.waitingHuman : msgPack.humanHandling;
      await insert('chat_messages', [{
        conversation_id: conversationId,
        sender_type: 'system',
        message_text: notice,
        detected_language: customerLang || conv.detected_language || null,
        created_at: new Date().toISOString()
      }]).catch(() => null);
      return send(res, 200, {
        conversationId,
        reply: notice,
        detectedLanguage: customerLang || conv.detected_language || null,
        dir: langDir(customerLang || conv.detected_language),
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
    let modelDetectedLanguage = '';
    try {
      const aiResult = await generateReply({ messages: aiMessages, knowledge });
      replyText = aiResult && typeof aiResult.reply === 'string' ? aiResult.reply.trim() : '';
      modelDetectedLanguage = normalizeLangCode(aiResult && aiResult.detectedLanguage);
      if (!replyText) throw new Error('Empty AI response');
    } catch (err) {
      // Honest fallback when AI is down/limited/misconfigured.
      fallback = true;
      const msg = String(err && err.message || '').toLowerCase();
      limitReached = (err && (err.status === 429 || err.status === 503)) || /quota|rate|limit|too many/.test(msg);
      replyText = faqFallback(knowledge, message, customerLang || conv.detected_language);
    }

    const finalLang = normalizeLangCode(modelDetectedLanguage || customerLang || conv.detected_language || '');

    await insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: fallback ? 'system' : 'ai',
      message_text: replyText,
      detected_language: finalLang || null,
      created_at: new Date().toISOString()
    }]);

    await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
      last_message_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      detected_language: finalLang || null
    }).catch(() => null);

    return send(res, 200, {
      conversationId,
      reply: replyText,
      detectedLanguage: finalLang || null,
      dir: langDir(finalLang),
      status: 'ai',
      humanTakeover: false,
      aiEnabled: true,
      fallback,
      limitReached
    });
  } catch (err) {
    console.error('[chatbot] /api/chat error', err);
    // Best-effort language for the error response.
    let errLang = '';
    try {
      const body = safeJsonBody(req);
      errLang = detectLanguage(cleanText(body && body.message, 1200)) || normalizeLangCode(body && body.language) || '';
      const cid = cleanText(body && body.conversationId, 80);
      if (!errLang && isUuid(cid)) {
        const conv = await getConversation(cid);
        errLang = (conv && conv.detected_language) || '';
      }
    } catch (_) {}
    return send(res, 500, { error: pickMessages(errLang).serviceUnavailable });
  }
};
