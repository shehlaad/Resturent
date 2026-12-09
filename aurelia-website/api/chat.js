const { select, insert, update } = require('./_lib/supabase-admin');
const { cleanText, isUuid, getClientIp, rateLimit, safeJsonBody, clampInt } = require('./_lib/validate');
const { buildKnowledge } = require('./_lib/knowledge');
const { generateReply } = require('./_lib/provider');
const { generateToken, hashToken, getConversationForToken } = require('./_lib/chat-auth');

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

function detectLanguage(text) {
  const s = String(text || '').trim();
  if (!s) return '';
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(s)) {
    if (/[\u067E\u0686\u0698\u06AF\u06A9\u06CC\u06BA\u06BE\u06D2]/.test(s) || /\b(ہے|ہیں|کیا|ہوں|نہیں|آپ|میرے|کر|کے|کی|کا)\b/.test(s)) return 'ur';
    if (/\b(ښه|زه|تاسو|دلته|نه|دی|په|چې|مهرباني)\b/.test(s) || /[\u069A\u0696\u067C\u0681\u06CD]/.test(s)) return 'ps';
    if (/\b(است|نیست|سلام|من|شما|این|برای|با)\b/.test(s) || /[\u06AF\u067E\u0686\u0698]/.test(s)) return 'fa';
    return 'ar';
  }
  if (/[\u0900-\u097F]/.test(s)) return 'hi';
  if (/[\u4E00-\u9FFF]/.test(s)) return 'zh';
  if (/[\u0400-\u04FF]/.test(s)) return 'ru';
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
  if (/^[\p{L}\p{N}\p{P}\p{Zs}]+$/u.test(s) && /[a-zA-Z]/.test(s)) {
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
    invalidConversation: 'Conversation not found.',
    conversationNotFound: 'Conversation not found.',
    tooManyRequests: 'Too many requests. Please wait a moment and try again.',
    tooManyMessages: 'You are sending messages too quickly. Please wait a moment.',
    serviceUnavailable: 'The chat service is temporarily unavailable. Please try again, or tap "Talk to a Human".',
    waitingHuman: 'A team member has been notified. Please wait here — replies from the restaurant team will appear in this chat.',
    humanHandling: 'A restaurant team member is handling this conversation. Your message has been received.',
    fallbackIntro: "I'm having trouble reaching the AI assistant right now, so I'm sharing helpful info from the restaurant's saved details (not an AI answer).",
    orderStatus: (orderNo, status) => `Order ${orderNo}: status is "${status}".`,
    orderNotFound: (orderNo) => `I couldn't confirm order ${orderNo}. Please check the order number and the last 4 digits of the phone number used on that order.`,
    orderNeedVerify: (orderNo) => `To check order ${orderNo}, please also share the last 4 digits of the phone number used on that order. For privacy, I can't confirm an order without that.`,
    askHelp: 'If you need help from a person, tap "Talk to a Human".',
    askTopics: 'You can ask about menu/prices, opening hours, location, delivery, payment, reservations, or an order status (order number + last 4 phone digits).'
  },
  ur: {
    msgRequired: 'پیغام درکار ہے۔',
    invalidConversation: 'گفتگو نہیں ملی۔',
    conversationNotFound: 'گفتگو نہیں ملی۔',
    tooManyRequests: 'درخواستیں بہت زیادہ ہیں۔ براہِ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔',
    tooManyMessages: 'آپ بہت تیزی سے پیغامات بھیج رہے ہیں۔ براہِ کرم تھوڑی دیر انتظار کریں۔',
    serviceUnavailable: 'چیٹ سروس فی الوقت دستیاب نہیں ہے۔ براہِ کرم دوبارہ کوشش کریں، یا "Talk to a Human" پر ٹیپ کریں۔',
    waitingHuman: 'ٹیم کے ایک رکن کو مطلع کر دیا گیا ہے۔ براہِ کرم یہیں انتظار کریں — ریسٹورنٹ ٹیم کے جوابات اسی چیٹ میں ظاہر ہوں گے۔',
    humanHandling: 'ریسٹورنٹ ٹیم کا ایک رکن اس گفتگو کو سنبھال رہا ہے۔ آپ کا پیغام موصول ہو گیا ہے۔',
    fallbackIntro: 'مجھے ابھی AI اسسٹنٹ سے رابطہ کرنے میں مسئلہ ہو رہا ہے، اس لیے میں ریسٹورنٹ کی محفوظ شدہ معلومات شیئر کر رہا/رہی ہوں (یہ AI جواب نہیں ہے)۔',
    orderStatus: (orderNo, status) => `آرڈر ${orderNo}: اسٹیٹس "${status}" ہے۔`,
    orderNotFound: (orderNo) => `میں آرڈر ${orderNo} کی تصدیق نہیں کر سکا۔ براہِ کرم آرڈر نمبر اور اس آرڈر پر استعمال ہونے والے فون نمبر کے آخری 4 ہندسے چیک کریں۔`,
    orderNeedVerify: (orderNo) => `آرڈر ${orderNo} چیک کرنے کے لیے براہِ کرم اس آرڈر پر استعمال ہونے والے فون نمبر کے آخری 4 ہندسے بھی بتائیں۔ رازداری کے لیے میں اس کے بغیر تصدیق نہیں کر سکتا/سکتی۔`,
    askHelp: 'اگر آپ کو کسی شخص کی مدد چاہیے تو "Talk to a Human" پر ٹیپ کریں۔',
    askTopics: 'آپ مینو/قیمتوں، اوقاتِ کار، مقام، ڈیلیوری، ادائیگی، ریزرویشن، یا آرڈر اسٹیٹس (آرڈر نمبر + فون کے آخری 4 ہندسے) کے بارے میں پوچھ سکتے ہیں۔'
  },
  'ur-Latn': {
    msgRequired: 'Message zaroori hai.',
    invalidConversation: 'Conversation nahi mili.',
    conversationNotFound: 'Conversation nahi mili.',
    tooManyRequests: 'Requests bohat zyada hain. Barah-e-karam thori dair baad dobara koshish karein.',
    tooManyMessages: 'Aap bohat tezi se messages bhej rahe hain. Barah-e-karam thora intezar karein.',
    serviceUnavailable: 'Chat service filhal dastiyab nahi hai. Barah-e-karam dobara koshish karein, ya "Talk to a Human" par tap karein.',
    waitingHuman: 'Team member ko muttala kar diya gaya hai. Barah-e-karam yahin intezar karein — restaurant team ke jawab isi chat mein ayenge.',
    humanHandling: 'Restaurant team ka member is conversation ko handle kar raha hai. Aap ka message mil gaya hai.',
    fallbackIntro: 'Mujhe abhi AI assistant se rabta karne mein masla ho raha hai, is liye main restaurant ki saved details share kar raha/rahi hoon (ye AI jawab nahi hai).',
    orderStatus: (orderNo, status) => `Order ${orderNo}: status "${status}" hai.`,
    orderNotFound: (orderNo) => `Main order ${orderNo} confirm nahi kar saka. Barah-e-karam order number aur us order par istemal hone wale phone number ke aakhri 4 digits check karein.`,
    orderNeedVerify: (orderNo) => `Order ${orderNo} check karne ke liye us order par istemal hone wale phone number ke aakhri 4 digits bhi dein. Privacy ke liye main is ke baghair confirm nahi kar sakta/sakti.`,
    askHelp: 'Agar aap ko kisi insan ki madad chahiye to "Talk to a Human" par tap karein.',
    askTopics: 'Aap menu/prices, opening hours, location, delivery, payment, reservation, ya order status (order number + phone ke aakhri 4 digits) ke baare mein pooch sakte hain.'
  },
  ar: {
    msgRequired: 'الرسالة مطلوبة.',
    invalidConversation: 'لم يتم العثور على المحادثة.',
    conversationNotFound: 'لم يتم العثور على المحادثة.',
    tooManyRequests: 'طلبات كثيرة جدًا. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.',
    tooManyMessages: 'أنت ترسل الرسائل بسرعة كبيرة. يرجى الانتظار قليلاً.',
    serviceUnavailable: 'خدمة الدردشة غير متاحة مؤقتًا. يرجى المحاولة مرة أخرى، أو الضغط على "Talk to a Human".',
    waitingHuman: 'تم إبلاغ أحد أعضاء الفريق. يرجى الانتظار هنا — ستظهر ردود فريق المطعم في هذه المحادثة.',
    humanHandling: 'أحد أعضاء فريق المطعم يتولى هذه المحادثة. تم استلام رسالتك.',
    fallbackIntro: 'أواجه مشكلة في الوصول إلى مساعد الذكاء الاصطناعي الآن، لذلك سأشاركك معلومات مفيدة من بيانات المطعم المحفوظة (ليست إجابة من الذكاء الاصطناعي).',
    orderStatus: (orderNo, status) => `الطلب ${orderNo}: الحالة هي "${status}".`,
    orderNotFound: (orderNo) => `لم أتمكن من تأكيد الطلب ${orderNo}. يرجى التحقق من رقم الطلب وآخر 4 أرقام من رقم الهاتف المستخدم في ذلك الطلب.`,
    orderNeedVerify: (orderNo) => `للتحقق من الطلب ${orderNo}، يرجى إرسال آخر 4 أرقام من رقم الهاتف المستخدم في ذلك الطلب. لحماية الخصوصية لا يمكنني التأكيد بدون ذلك.`,
    askHelp: 'إذا كنت بحاجة إلى مساعدة من شخص، اضغط على "Talk to a Human".',
    askTopics: 'يمكنك السؤال عن القائمة/الأسعار، ساعات العمل، الموقع، التوصيل، الدفع، الحجز، أو حالة الطلب (رقم الطلب + آخر 4 أرقام من الهاتف).'
  },
  ps: {
    msgRequired: 'پیغام اړین دی.',
    invalidConversation: 'خبرې اترې ونه موندل شوې.',
    conversationNotFound: 'خبرې اترې ونه موندل شوې.',
    tooManyRequests: 'ډېرې غوښتنې شوې دي. مهرباني وکړئ لږ څه انتظار وکړئ او بیا هڅه وکړئ.',
    tooManyMessages: 'تاسو ډیر چټک پیغامونه لیږئ. مهرباني وکړئ لږ څه انتظار وکړئ.',
    serviceUnavailable: 'د چیټ خدمت اوس مهال شتون نلري. مهرباني وکړئ بیا هڅه وکړئ، یا "Talk to a Human" ته ټپ وکړئ.',
    waitingHuman: 'د ټیم یو غړي ته خبر ورکړل شوی دی. مهرباني وکړئ دلته انتظار وکړئ — د رستورانت ټیم ځوابونه به په همدې چیټ کې راشي.',
    humanHandling: 'د رستورانت ټیم یو غړی دا خبرې اترې اداره کوي. ستاسو پیغام ترلاسه شو.',
    fallbackIntro: 'اوس مهال د AI مرستیال سره اړیکه ستونزه لري، نو زه د رستورانت خوندي شوي معلومات شریکوم (دا د AI ځواب نه دی).',
    orderStatus: (orderNo, status) => `آرڈر ${orderNo}: حالت "${status}" دی.`,
    orderNotFound: (orderNo) => `ما آرڈر ${orderNo} تایید نه شو کړای. مهرباني وکړئ د آرډر شمیره او د دې آرډر لپاره کارول شوي تلیفون شمیرې وروستي 4 شمېرې وګورئ.`,
    orderNeedVerify: (orderNo) => `د ${orderNo} آرډر د چک لپاره مهرباني وکړئ د هغې تلیفون شمیرې وروستي 4 شمېرې هم راکړئ چې په آرډر کې کارول شوې. د محرمیت لپاره پرته له دې تایید نشم کولی.`,
    askHelp: 'که تاسو د انسان مرسته غواړئ، "Talk to a Human" ته ټپ وکړئ.',
    askTopics: 'تاسو د مینو/قیمتونو، د پرانیستلو ساعتونو، موقعیت، ډلیوري، تادیې، ریزرویشن، یا د آرډر حالت (آرډر شمیره + د تلیفون وروستي 4 شمېرې) په اړه پوښتنه کولی شئ.'
  },
  hi: {
    msgRequired: 'संदेश आवश्यक है।',
    invalidConversation: 'बातचीत नहीं मिली।',
    conversationNotFound: 'बातचीत नहीं मिली।',
    tooManyRequests: 'बहुत अधिक अनुरोध। कृपया थोड़ी देर बाद फिर कोशिश करें।',
    tooManyMessages: 'आप बहुत जल्दी संदेश भेज रहे हैं। कृपया थोड़ा इंतज़ार करें।',
    serviceUnavailable: 'चैट सेवा अभी उपलब्ध नहीं है। कृपया फिर कोशिश करें, या "Talk to a Human" पर टैप करें।',
    waitingHuman: 'टीम के एक सदस्य को सूचित कर दिया गया है। कृपया यहीं प्रतीक्षा करें — रेस्टोरेंट टीम के जवाब इसी चैट में आएंगे।',
    humanHandling: 'रेस्टोरेंट टीम का एक सदस्य इस बातचीत को संभाल रहा है। आपका संदेश मिल गया है।',
    fallbackIntro: 'मुझे अभी AI सहायक तक पहुँचने में समस्या हो रही है, इसलिए मैं रेस्टोरेंट की saved जानकारी साझा कर रहा/रही हूँ (यह AI उत्तर नहीं है)।',
    orderStatus: (orderNo, status) => `ऑर्डर ${orderNo}: स्थिति "${status}" है।`,
    orderNotFound: (orderNo) => `मैं ऑर्डर ${orderNo} की पुष्टि नहीं कर सका/सकी। कृपया ऑर्डर नंबर और उस ऑर्डर पर दिए गए फ़ोन नंबर के आखिरी 4 अंक जाँचें।`,
    orderNeedVerify: (orderNo) => `ऑर्डर ${orderNo} जाँचने के लिए कृपया उस ऑर्डर पर दिए गए फ़ोन नंबर के आखिरी 4 अंक भी बताएं। गोपनीयता के लिए मैं इसके बिना पुष्टि नहीं कर सकता/सकती।`,
    askHelp: 'अगर आपको किसी व्यक्ति से मदद चाहिए, तो "Talk to a Human" पर टैप करें।',
    askTopics: 'आप मेनू/कीमतों, खुलने के समय, स्थान, डिलीवरी, भुगतान, रिज़र्वेशन, या ऑर्डर स्थिति (ऑर्डर नंबर + फ़ोन के आखिरी 4 अंक) के बारे में पूछ सकते हैं।'
  },
  fa: {
    msgRequired: 'پیام لازم است.',
    invalidConversation: 'گفتگو پیدا نشد.',
    conversationNotFound: 'گفتگو پیدا نشد.',
    tooManyRequests: 'درخواست‌ها زیاد است. لطفاً کمی بعد دوباره تلاش کنید.',
    tooManyMessages: 'شما خیلی سریع پیام می‌فرستید. لطفاً کمی صبر کنید.',
    serviceUnavailable: 'سرویس گفتگو موقتاً در دسترس نیست. لطفاً دوباره تلاش کنید یا روی "Talk to a Human" بزنید.',
    waitingHuman: 'به یکی از اعضای تیم اطلاع داده شد. لطفاً همین‌جا منتظر بمانید — پاسخ تیم رستوران در همین گفتگو نمایش داده می‌شود.',
    humanHandling: 'یکی از اعضای تیم رستوران این گفتگو را پاسخ می‌دهد. پیام شما دریافت شد.',
    fallbackIntro: 'در حال حاضر در اتصال به دستیار هوش مصنوعی مشکل دارم، بنابراین اطلاعات مفید را از داده‌های ذخیره‌شده رستوران می‌گویم (این پاسخ هوش مصنوعی نیست).',
    orderStatus: (orderNo, status) => `سفارش ${orderNo}: وضعیت "${status}" است.`,
    orderNotFound: (orderNo) => `نتوانستم سفارش ${orderNo} را تأیید کنم. لطفاً شماره سفارش و ۴ رقم آخر شماره تلفنی که برای آن سفارش ثبت شده را بررسی کنید.`,
    orderNeedVerify: (orderNo) => `برای بررسی سفارش ${orderNo}، لطفاً ۴ رقم آخر شماره تلفنی که برای آن سفارش ثبت شده را هم بفرستید. به دلایل حریم خصوصی بدون آن نمی‌توانم تأیید کنم.`,
    askHelp: 'اگر به کمک یک شخص نیاز دارید، روی "Talk to a Human" بزنید.',
    askTopics: 'می‌توانید درباره منو/قیمت‌ها، ساعت کاری، آدرس، ارسال، پرداخت، رزرو یا وضعیت سفارش (شماره سفارش + ۴ رقم آخر تلفن) بپرسید.'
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
  return 'en';
}

function pickMessages(lang) {
  const base = langBase(lang);
  return MESSAGES[base] || MESSAGES.en;
}

async function getMessages(conversationId, limit) {
  const lim = clampInt(limit, 1, 60, 30);
  const rows = await select(
    'chat_messages',
    'select=id,sender_type,message_text,detected_language,created_at&conversation_id=eq.' + encodeURIComponent(conversationId) + '&order=created_at.asc&limit=' + lim
  );
  return Array.isArray(rows) ? rows : [];
}

async function createConversation({ language }) {
  const now = new Date().toISOString();
  const conversationToken = generateToken();
  const rows = await insert('chat_conversations', [{
    detected_language: language || null,
    customer_name: null,
    customer_contact: null,
    status: 'ai',
    human_takeover: false,
    ai_enabled: true,
    last_message_at: now,
    created_at: now,
    updated_at: now,
    access_token_hash: hashToken(conversationToken)
  }]);
  const conv = Array.isArray(rows) ? rows[0] : rows;
  return { conv, conversationToken };
}

function faqFallback(knowledge, userMessage, lang) {
  const f = knowledge.facts;
  const msg = String(userMessage || '').toLowerCase();
  const m = pickMessages(lang);
  const lines = [];
  lines.push(m.fallbackIntro);
  if (knowledge.orderStatus && knowledge.orderStatus.found) {
    lines.push(`\n${m.orderStatus(knowledge.orderNo, knowledge.orderStatus.status)}`);
  } else if (knowledge.orderNo && knowledge.orderVerificationRequired) {
    lines.push(`\n${m.orderNeedVerify(knowledge.orderNo)}`);
  } else if (knowledge.orderNo && knowledge.orderStatus && !knowledge.orderStatus.found) {
    lines.push(`\n${m.orderNotFound(knowledge.orderNo)}`);
  } else if (/\b(hour|open|close|time|timing|کھل|وقت|بند|ساعت|오픈|کھلا|ساعات|متى)\b/i.test(msg)) {
    lines.push('\n' + knowledge.hoursText);
  } else if (/\b(where|address|location|map|located|کہاں|پتہ|مقام|ادرس|عنوان|كاں|فین)\b/i.test(msg)) {
    lines.push(`\n${f.address}\n${f.phone}`);
  } else if (/\b(deliver|pickup|takeaway|dine|order type|ڈیلیوری|گھر|لے آ|ڈیلیور|توصيل|ارسال)\b/i.test(msg)) {
    lines.push(`\nDine-in / Takeaway / Delivery\nDelivery fee: Rs. ${f.deliveryFee}.`);
  } else if (/\b(pay|payment|cod|cash|card|ادائیگی|نقد|رقم|الدفع|پیمنٹ)\b/i.test(msg)) {
    lines.push('\nCash on delivery (COD), card, wallet.');
  } else if (/\b(reserv|book|table|ریزرو|بک|حجز|ډک)\b/i.test(msg)) {
    lines.push('\n' + f.reservation);
  } else if (/\b(menu|price|dish|food|eat|recommend|popular|مینو|قیمت|کھانا|کیا|لائح|طعام|سعر|خواړه|مینیو)\b/i.test(msg)) {
    const avail = (knowledge.menu || []).filter(item => item.available).slice(0, 8);
    if (avail.length) {
      lines.push('');
      avail.forEach(item => lines.push(`- ${item.name} — Rs. ${item.price}`));
    }
  } else {
    lines.push(`\n${m.askTopics}`);
    lines.push(`${f.phone} | ${f.email}`);
  }
  lines.push(`\n${m.askHelp}`);
  return lines.join('\n');
}

function truncateLog(value, max) {
  const s = String(value == null ? '' : value);
  return s.length > max ? s.slice(0, max) : s;
}

function logTimings(event, meta) {
  // Never log message text, names, phone numbers, tokens, or keys.
  const parts = { event };
  if (meta && typeof meta === 'object') {
    if (meta.statusCode != null) parts.statusCode = meta.statusCode;
    if (meta.provider) parts.provider = truncateLog(meta.provider, 40);
    if (meta.model) parts.model = truncateLog(meta.model, 80);
    if (meta.attempts != null) parts.attempts = meta.attempts;
    if (meta.dbMs != null) parts.dbMs = meta.dbMs;
    if (meta.aiMs != null) parts.aiMs = meta.aiMs;
    if (meta.totalMs != null) parts.totalMs = meta.totalMs;
    if (meta.fallback === true) parts.fallback = true;
    if (meta.type) parts.type = String(meta.type);
  }
  console.log('[chatbot]', JSON.stringify(parts));
}

function logErrorSafe(meta) {
  // Never log message text, names, phone numbers, tokens, or keys.
  const parts = { event: 'chat_error' };
  if (meta && typeof meta === 'object') {
    if (meta.statusCode != null) parts.statusCode = meta.statusCode;
    if (meta.step) parts.step = truncateLog(meta.step, 40);
    if (meta.reason) parts.reason = truncateLog(meta.reason, 100);
    if (meta.providerStatus != null) parts.providerStatus = meta.providerStatus;
    if (meta.geminiStatus) parts.geminiStatus = truncateLog(meta.geminiStatus, 100);
    if (meta.geminiMessage) parts.geminiMessage = truncateLog(meta.geminiMessage, 200);
    if (meta.dbMs != null) parts.dbMs = meta.dbMs;
    if (meta.aiMs != null) parts.aiMs = meta.aiMs;
    if (meta.totalMs != null) parts.totalMs = meta.totalMs;
    if (meta.type) parts.type = String(meta.type);
  }
  console.error('[chatbot]', JSON.stringify(parts));
}

module.exports = async function handler(req, res) {
  const totalStart = Date.now();
  let dbMs = 0;
  let aiMs = 0;
  let statusCode = 200;

  if (req.method !== 'POST') {
    return send(res, 405, { error: 'Method not allowed' });
  }

  try {
    const ip = getClientIp(req);
    const rl = rateLimit('chat:' + ip, 30, 60 * 1000);
    if (!rl.ok) {
      statusCode = 429;
      logTimings('chat_ok', { statusCode, dbMs, aiMs, totalMs: Date.now() - totalStart, fallback: true });
      return send(res, 429, { error: MESSAGES.en.tooManyRequests, limitReached: true });
    }

    const body = safeJsonBody(req);
    const action = cleanText(body.action || 'message', 40).toLowerCase();

    if (action === 'history' || action === 'status') {
      const conversationId = cleanText(body.conversationId, 80);
      const conversationToken = body.conversationToken;
      if (!isUuid(conversationId)) return send(res, 404, { error: MESSAGES.en.conversationNotFound });
      const dbStart = Date.now();
      const conv = await getConversationForToken(conversationId, conversationToken);
      if (!conv) { dbMs += Date.now() - dbStart; return send(res, 404, { error: MESSAGES.en.conversationNotFound }); }
      const messages = action === 'history' ? await getMessages(conversationId, 60) : await getMessages(conversationId, 40);
      dbMs += Date.now() - dbStart;
      logTimings('chat_ok', { statusCode: 200, dbMs, aiMs, totalMs: Date.now() - totalStart });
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

    const message = cleanText(body.message, 1200);
    const preliminaryLang = detectLanguage(message);
    const requestedLang = normalizeLangCode(body.language);
    if (!message) return send(res, 400, { error: pickMessages(requestedLang || preliminaryLang).msgRequired });

    const msgRl = rateLimit('chatmsg:' + ip, 12, 60 * 1000);
    if (!msgRl.ok) {
      statusCode = 429;
      logTimings('chat_ok', { statusCode, dbMs, aiMs, totalMs: Date.now() - totalStart, fallback: true });
      return send(res, 429, { error: pickMessages(requestedLang || preliminaryLang).tooManyMessages, limitReached: true });
    }

    let conversationId = cleanText(body.conversationId, 80);
    const conversationToken = body.conversationToken;

    let conv = null;
    let newConversationToken = '';
    const dbStart1 = Date.now();
    if (conversationId && isUuid(conversationId)) {
      conv = await getConversationForToken(conversationId, conversationToken);
      dbMs += Date.now() - dbStart1;
      if (!conv) return send(res, 404, { error: pickMessages(requestedLang || preliminaryLang).conversationNotFound });
    } else {
      dbMs += Date.now() - dbStart1;
    }

    const effectiveLang = normalizeLangCode(preliminaryLang || (conv && conv.detected_language) || requestedLang || '');

    if (!conv) {
      const dbStartCreate = Date.now();
      const created = await createConversation({ language: effectiveLang || null });
      dbMs += Date.now() - dbStartCreate;
      conv = created.conv;
      conversationId = conv.id;
      newConversationToken = created.conversationToken;
    } else {
      conversationId = conv.id;
      const patch = { last_message_at: new Date().toISOString(), updated_at: new Date().toISOString() };
      if (!conv.detected_language && effectiveLang) patch.detected_language = effectiveLang;
      // fire-and-forget style update (tracked) but don't block the critical path unnecessarily
      const dbStartPatch = Date.now();
      await update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), patch).catch(() => null);
      dbMs += Date.now() - dbStartPatch;
      conv = Object.assign({}, conv, patch);
    }

    const customerLang = effectiveLang || normalizeLangCode(conv.detected_language) || '';

    // Human takeover path: save message and return notice (no AI call).
    if (conv.human_takeover || conv.status === 'human' || conv.status === 'waiting_human' || conv.ai_enabled === false) {
      const msgPack = pickMessages(customerLang || conv.detected_language);
      const notice = (conv.status === 'waiting_human') ? msgPack.waitingHuman : msgPack.humanHandling;
      const dbStartHuman = Date.now();
      await Promise.all([
        insert('chat_messages', [{
          conversation_id: conversationId,
          sender_type: 'customer',
          message_text: message,
          detected_language: customerLang || null,
          created_at: new Date().toISOString()
        }]).catch(() => null),
        insert('chat_messages', [{
          conversation_id: conversationId,
          sender_type: 'system',
          message_text: notice,
          detected_language: customerLang || conv.detected_language || null,
          created_at: new Date().toISOString()
        }]).catch(() => null)
      ]);
      dbMs += Date.now() - dbStartHuman;
      logTimings('chat_ok', { statusCode: 200, dbMs, aiMs, totalMs: Date.now() - totalStart });
      return send(res, 200, {
        conversationId,
        conversationToken: newConversationToken || undefined,
        reply: notice,
        detectedLanguage: customerLang || conv.detected_language || null,
        dir: langDir(customerLang || conv.detected_language),
        status: conv.status,
        humanTakeover: true,
        aiEnabled: conv.ai_enabled !== false,
        fallback: false
      });
    }

    // AI path: run DB reads in parallel (knowledge + history). Save customer message in parallel with AI call.
    let knowledge;
    let history;
    const dbStartReads = Date.now();
    try {
      [knowledge, history] = await Promise.all([
        buildKnowledge(message),
        getMessages(conversationId, 20)
      ]);
    } catch (err) {
      if (err && !err.step) err.step = 'knowledge';
      if (err && !err.reason) err.reason = 'db_read_failed';
      throw err;
    }
    dbMs += Date.now() - dbStartReads;

    // Build AI context from previous messages + current message (do not wait for customer-message insert).
    const prior = (history || [])
      .filter(m => m.sender_type === 'customer' || m.sender_type === 'ai')
      .map(m => ({ role: m.sender_type === 'ai' ? 'assistant' : 'user', content: m.message_text }));
    // Ensure the current message is the last user message.
    const last = prior[prior.length - 1];
    if (!(last && last.role === 'user' && last.content === message)) {
      prior.push({ role: 'user', content: message });
    }
    const aiMessages = prior.slice(-8);

    // Save customer message in parallel with the AI call.
    const dbStartSaveCustomer = Date.now();
    const saveCustomerPromise = insert('chat_messages', [{
      conversation_id: conversationId,
      sender_type: 'customer',
      message_text: message,
      detected_language: customerLang || null,
      created_at: new Date().toISOString()
    }]).catch(() => null);

    let replyText = '';
    let fallback = false;
    let limitReached = false;
    let modelDetectedLanguage = '';
    let aiFailure = null;
    let aiMeta = null;

    try {
      const aiResult = await generateReply({ messages: aiMessages, knowledge });
      aiMeta = (aiResult && aiResult.meta) || null;
      aiMs = (aiMeta && aiMeta.aiMs) || 0;
      statusCode = (aiMeta && aiMeta.statusCode) || 200;
      replyText = aiResult && typeof aiResult.reply === 'string' ? aiResult.reply.trim() : '';
      modelDetectedLanguage = normalizeLangCode(aiResult && aiResult.detectedLanguage);
      if (!replyText) {
        const e = new Error('Empty AI response');
        e.step = 'parse_reply';
        e.reason = 'empty_reply';
        e.status = 502;
        e.providerStatus = 502;
        throw e;
      }
    } catch (err) {
      fallback = true;
      statusCode = (err && err.status) || 500;
      aiMs = (err && err.elapsedMs) || aiMs;
      const msg = String(err && err.message || '').toLowerCase();
      limitReached = (err && (err.status === 429 || err.status === 503)) || /quota|rate|limit|too many/.test(msg);
      // Short friendly fallback in the customer's language, offering Talk to a Human.
      const msgPack = pickMessages(customerLang || conv.detected_language);
      replyText = msgPack.serviceUnavailable;
      aiFailure = {
        statusCode,
        step: (err && err.step) || 'ai_call',
        reason: (err && err.reason) || ((err && err.status) ? `http_${err.status}` : 'ai_failed'),
        providerStatus: (err && (err.providerStatus != null ? err.providerStatus : err.status)) || 0,
        geminiStatus: err && err.geminiStatus ? String(err.geminiStatus) : '',
        geminiMessage: err && err.geminiMessage ? String(err.geminiMessage) : '',
        type: err && err.name ? String(err.name) : 'Error'
      };
    }

    // Ensure customer message save finished before we save AI reply / update conversation.
    await saveCustomerPromise;
    dbMs += Date.now() - dbStartSaveCustomer;

    const finalLang = normalizeLangCode(modelDetectedLanguage || customerLang || conv.detected_language || '');
    const nowIso = new Date().toISOString();

    const dbStartSaveAi = Date.now();
    await Promise.all([
      insert('chat_messages', [{
        conversation_id: conversationId,
        sender_type: fallback ? 'system' : 'ai',
        message_text: replyText,
        detected_language: finalLang || null,
        created_at: nowIso
      }]).catch(() => null),
      update('chat_conversations', 'id=eq.' + encodeURIComponent(conversationId), {
        last_message_at: nowIso,
        updated_at: nowIso,
        detected_language: finalLang || null
      }).catch(() => null)
    ]);
    dbMs += Date.now() - dbStartSaveAi;

    if (aiFailure) {
      // AI step failed and service-unavailable fallback was sent.
      logErrorSafe({
        statusCode: aiFailure.statusCode,
        step: aiFailure.step,
        reason: aiFailure.reason,
        providerStatus: aiFailure.providerStatus,
        geminiStatus: aiFailure.geminiStatus,
        geminiMessage: aiFailure.geminiMessage,
        dbMs,
        aiMs,
        totalMs: Date.now() - totalStart,
        type: aiFailure.type
      });
    } else {
      const retryOrFallbackUsed = !!(aiMeta && (aiMeta.usedFallback || (aiMeta.attempts && aiMeta.attempts > 1)));
      const okMeta = { statusCode: statusCode || 200, dbMs, aiMs, totalMs: Date.now() - totalStart, fallback: fallback || undefined };
      if (retryOrFallbackUsed) {
        okMeta.provider = aiMeta.provider;
        okMeta.model = aiMeta.model;
        okMeta.attempts = aiMeta.attempts;
      }
      logTimings('chat_ok', okMeta);
    }

    return send(res, 200, {
      conversationId,
      conversationToken: newConversationToken || undefined,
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
    statusCode = (err && err.status) || 500;
    logErrorSafe({
      statusCode,
      step: (err && err.step) || 'handler',
      reason: (err && err.reason) || ((err && err.status) ? `http_${err.status}` : 'unhandled_error'),
      providerStatus: (err && (err.providerStatus != null ? err.providerStatus : err.status)) || 0,
      geminiStatus: err && err.geminiStatus ? String(err.geminiStatus) : '',
      geminiMessage: err && err.geminiMessage ? String(err.geminiMessage) : '',
      dbMs,
      aiMs,
      totalMs: Date.now() - totalStart,
      type: err && err.name ? err.name : 'Error'
    });
    let errLang = '';
    try {
      const body = safeJsonBody(req);
      errLang = detectLanguage(cleanText(body && body.message, 1200)) || normalizeLangCode(body && body.language) || '';
    } catch (_) {}
    return send(res, 500, { error: pickMessages(errLang).serviceUnavailable });
  }
};
