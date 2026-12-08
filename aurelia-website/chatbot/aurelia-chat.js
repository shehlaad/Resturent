(function () {
  'use strict';

  if (window.__AURELIA_CHAT_LOADED__) return;
  window.__AURELIA_CHAT_LOADED__ = true;

  var STORAGE_KEY = 'aurelia_chat_conversation_id';
  var OPEN_KEY = 'aurelia_chat_open';
  var POLL_MS = 3000;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function nowTime() {
    try { return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return ''; }
  }
  function getConversationId() { try { return localStorage.getItem(STORAGE_KEY) || ''; } catch (e) { return ''; } }
  function setConversationId(id) { try { if (id) localStorage.setItem(STORAGE_KEY, id); } catch (e) {} }
  function getOpen() { try { return localStorage.getItem(OPEN_KEY) === '1'; } catch (e) { return false; } }
  function setOpen(v) { try { localStorage.setItem(OPEN_KEY, v ? '1' : '0'); } catch (e) {} }

  function detectDir(text) {
    // RTL scripts: Arabic, Urdu, Pashto, Persian, Hebrew
    return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(String(text || '')) ? 'rtl' : 'ltr';
  }
  function langToDir(lang) {
    var l = String(lang || '').toLowerCase();
    if (l === 'ar' || l === 'ur' || l === 'ps' || l === 'fa' || l === 'he' ||
        l.indexOf('ar-') === 0 || l.indexOf('ur-') === 0 || l.indexOf('ps-') === 0 || l.indexOf('fa-') === 0 || l.indexOf('he-') === 0) return 'rtl';
    return 'ltr';
  }

  function uiStrings(lang) {
    var l = String(lang || '').toLowerCase();
    var base = (l.indexOf('ur-latn') === 0) ? 'ur-latn' : (l.split('-')[0] || 'en');
    var map = {
      en: {
        welcome: 'Welcome to Aurelia. I can help with menu items, prices, hours, location, delivery, reservations, and order status. How can I help you today?',
        askFirst: 'Please send a message first so we can connect this chat, then tap "Talk to a Human".',
        humanRequested: 'A team member will reply shortly.',
        humanReqFailed: 'Could not request human support. Please try again.',
        genericErr: 'Something went wrong. Please try again.',
        replyFallback: 'Sorry, I could not respond right now.',
        talkHuman: 'Talk to a Human',
        humanBtnDone: 'Human support requested',
        noteAi: 'AI can make mistakes. For confirmed details, the team can help.',
        noteHuman: 'A restaurant team member will reply here. AI is paused for this conversation.',
        team: 'Team',
        online: 'Online',
        teamSupport: 'Team support'
      },
      ur: {
        welcome: 'Aurelia میں خوش آمدید۔ میں مینو، قیمتوں، اوقات، مقام، ڈیلیوری، ریزرویشن اور آرڈر اسٹیٹس میں مدد کر سکتا/سکتی ہوں۔ میں آپ کی کیسے مدد کر سکتا/سکتی ہوں؟',
        askFirst: 'براہِ کرم پہلے پیغام بھیجیں تاکہ چیٹ جڑ جائے، پھر "Talk to a Human" پر ٹیپ کریں۔',
        humanRequested: 'ہماری ٹیم کا ایک رکن جلد جواب دے گا۔',
        humanReqFailed: 'انسانی مدد کی درخواست نہیں ہو سکی۔ براہِ کرم دوبارہ کوشش کریں۔',
        genericErr: 'کچھ غلط ہو گیا۔ براہِ کرم دوبارہ کوشش کریں۔',
        replyFallback: 'معذرت، میں ابھی جواب نہیں دے سکا۔',
        talkHuman: 'انسانی مدد',
        humanBtnDone: 'انسانی مدد کی درخواست ہو گئی',
        noteAi: 'AI سے غلطی ہو سکتی ہے۔ یقینی معلومات کے لیے ٹیم مدد کر سکتی ہے۔',
        noteHuman: 'ریسٹورنٹ ٹیم کا رکن یہی جواب دے گا۔ اس گفتگو کے لیے AI رک گیا ہے۔',
        team: 'ٹیم',
        online: 'آن لائن',
        teamSupport: 'ٹیم سپورٹ'
      },
      'ur-latn': {
        welcome: 'Aurelia mein khush aamdeed. Main menu, prices, hours, location, delivery, reservation aur order status mein madad kar sakta/sakti hoon. Main aap ki kaise madad karun?',
        askFirst: 'Barah-e-karam pehle message bhejein taa ke chat connect ho jaye, phir "Talk to a Human" par tap karein.',
        humanRequested: 'Hamari team ka aik member jald jawab de ga.',
        humanReqFailed: 'Insani madad ki darkhwast nahi ho saki. Barah-e-karam dobara koshish karein.',
        genericErr: 'Kuch ghalat ho gaya. Barah-e-karam dobara koshish karein.',
        replyFallback: 'Maazrat, main abhi jawab nahi de saka.',
        talkHuman: 'Insani madad',
        humanBtnDone: 'Insani madad ki darkhwast ho gayi',
        noteAi: 'AI se ghalti ho sakti hai. Yaqeeni maloomat ke liye team madad kar sakti hai.',
        noteHuman: 'Restaurant team ka member yahin jawab de ga. Is chat ke liye AI ruk gaya hai.',
        team: 'Team',
        online: 'Online',
        teamSupport: 'Team support'
      },
      ar: {
        welcome: 'مرحبًا بك في Aurelia. يمكنني المساعدة في القائمة والأسعار وساعات العمل والموقع والتوصيل والحجز وحالة الطلب. كيف أساعدك اليوم؟',
        askFirst: 'يرجى إرسال رسالة أولاً حتى نتمكن من ربط هذه المحادثة، ثم اضغط على "Talk to a Human".',
        humanRequested: 'سيرد أحد أعضاء الفريق عليك قريبًا.',
        humanReqFailed: 'تعذر طلب دعم بشري. يرجى المحاولة مرة أخرى.',
        genericErr: 'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
        replyFallback: 'عذرًا، لم أستطع الرد الآن.',
        talkHuman: 'التحدث مع موظف',
        humanBtnDone: 'تم طلب دعم بشري',
        noteAi: 'قد يخطئ الذكاء الاصطناعي. للحصول على تفاصيل مؤكدة، يمكن للفريق المساعدة.',
        noteHuman: 'سيرد أحد أعضاء فريق المطعم هنا. تم إيقاف الذكاء الاصطناعي لهذه المحادثة.',
        team: 'الفريق',
        online: 'متصل',
        teamSupport: 'دعم الفريق'
      },
      ps: {
        welcome: 'Aurelia ته ښه راغلاست. زه د مینو، قیمتونو، ساعتونو، ځای، ډلیوري، ریزرویشن او د آرډر حالت په اړه مرسته کولی شم. څنګه مرسته وکړم؟',
        askFirst: 'مهرباني وکړئ لومړی یو پیغام ولیږئ چې چیټ وصل شي، بیا "Talk to a Human" ته ټپ وکړئ.',
        humanRequested: 'د ټیم یو غړی به ډیر ژر ځواب ورکړي.',
        humanReqFailed: 'د انساني مرستې غوښتنه ونه شوه. مهرباني وکړئ بیا هڅه وکړئ.',
        genericErr: 'یو څه غلط شول. مهرباني وکړئ بیا هڅه وکړئ.',
        replyFallback: 'بخښنه، اوس ځواب نشم ورکولی.',
        talkHuman: 'د انسان سره خبرې',
        humanBtnDone: 'د انساني مرستې غوښتنه وشوه',
        noteAi: 'AI کې تېروتنه کېدای شي. د یقینې معلوماتو لپاره ټیم مرسته کولی شي.',
        noteHuman: 'د رستورانت ټیم غړی به دلته ځواب ورکړي. AI د دې خبرې لپاره ودرول شو.',
        team: 'ټیم',
        online: 'آنلاین',
        teamSupport: 'د ټیم ملاتړ'
      },
      fa: {
        welcome: 'به Aurelia خوش آمدید. می‌توانم درباره منو، قیمت‌ها، ساعت کاری، آدرس، ارسال، رزرو و وضعیت سفارش کمک کنم. چطور می‌توانم کمک کنم؟',
        askFirst: 'لطفاً ابتدا یک پیام بفرستید تا این گفتگو متصل شود، سپس روی "Talk to a Human" بزنید.',
        humanRequested: 'یکی از اعضای تیم به‌زودی پاسخ خواهد داد.',
        humanReqFailed: 'درخواست پشتیبانی انسانی انجام نشد. لطفاً دوباره تلاش کنید.',
        genericErr: 'مشکلی پیش آمد. لطفاً دوباره تلاش کنید.',
        replyFallback: 'متأسفم، الان نتوانستم پاسخ بدهم.',
        talkHuman: 'گفتگو با انسان',
        humanBtnDone: 'درخواست پشتیبانی انسانی ثبت شد',
        noteAi: 'هوش مصنوعی ممکن است اشتباه کند. برای اطلاعات قطعی، تیم می‌تواند کمک کند.',
        noteHuman: 'یکی از اعضای تیم رستوران اینجا پاسخ می‌دهد. هوش مصنوعی برای این گفتگو متوقف شده است.',
        team: 'تیم',
        online: 'آنلاین',
        teamSupport: 'پشتیبانی تیم'
      },
      hi: {
        welcome: 'Aurelia में आपका स्वागत है। मैं मेनू, कीमतों, समय, स्थान, डिलीवरी, रिज़र्वेशन और ऑर्डर स्थिति में मदद कर सकता/सकती हूँ। मैं आपकी कैसे मदद करूँ?',
        askFirst: 'कृपया पहले एक संदेश भेजें ताकि चैट जुड़ सके, फिर "Talk to a Human" पर टैप करें।',
        humanRequested: 'हमारी टीम का एक सदस्य जल्द ही जवाब देगा।',
        humanReqFailed: 'मानव सहायता का अनुरोध नहीं हो सका। कृपया फिर कोशिश करें।',
        genericErr: 'कुछ गलत हो गया। कृपया फिर कोशिश करें।',
        replyFallback: 'माफ़ करें, मैं अभी जवाब नहीं दे सका।',
        talkHuman: 'इंसान से बात करें',
        humanBtnDone: 'मानव सहायता का अनुरोध किया गया',
        noteAi: 'AI से गलती हो सकती है। पक्की जानकारी के लिए टीम मदद कर सकती है।',
        noteHuman: 'रेस्टोरेंट टीम का सदस्य यहाँ जवाब देगा। इस बातचीत के लिए AI रुका हुआ है।',
        team: 'टीम',
        online: 'ऑनलाइन',
        teamSupport: 'टीम सहायता'
      }
    };
    return map[base] || map.en;
  }

  function loadCss() {
    if (document.querySelector('link[data-aur-chat-css]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = '/chatbot/aurelia-chat.css';
    link.setAttribute('data-aur-chat-css', '1');
    document.head.appendChild(link);
  }

  function escapeText(s) { return String(s == null ? '' : s); }

  function scrollToBottom(body) {
    requestAnimationFrame(function () { body.scrollTop = body.scrollHeight; });
  }

  function build() {
    loadCss();

    var root = el('div', 'aur-chat-root');
    root.id = 'aurChatRoot';
    root.setAttribute('dir', 'ltr');

    var launcher = el('button', 'aur-chat-launcher');
    launcher.type = 'button';
    launcher.setAttribute('aria-label', 'Open chat');
    launcher.setAttribute('aria-expanded', 'false');
    launcher.innerHTML = '<span class="aur-chat-launcher-icon" aria-hidden="true">💬</span><span class="aur-chat-launcher-close" aria-hidden="true">×</span>';

    var panel = el('div', 'aur-chat-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Aurelia AI Assistant');
    panel.setAttribute('aria-hidden', 'true');

    // Header
    var header = el('div', 'aur-chat-header');
    var brand = el('div', 'aur-chat-brand');
    var avatar = el('div', 'aur-chat-avatar');
    avatar.textContent = 'A';
    var titleWrap = el('div', 'aur-chat-title-wrap');
    var title = el('h3', 'aur-chat-title');
    title.textContent = 'Aurelia AI Assistant';
    var status = el('div', 'aur-chat-status');
    var dot = el('span', 'aur-chat-status-dot');
    var statusText = el('span', '');
    statusText.textContent = 'Online';
    status.appendChild(dot);
    status.appendChild(statusText);
    titleWrap.appendChild(title);
    titleWrap.appendChild(status);
    brand.appendChild(avatar);
    brand.appendChild(titleWrap);

    var headerActions = el('div', 'aur-chat-header-actions');
    var minBtn = el('button', 'aur-chat-icon-btn');
    minBtn.type = 'button';
    minBtn.setAttribute('aria-label', 'Minimize chat');
    minBtn.title = 'Minimize';
    minBtn.textContent = '–';
    var closeBtn = el('button', 'aur-chat-icon-btn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close chat');
    closeBtn.title = 'Close';
    closeBtn.textContent = '×';
    headerActions.appendChild(minBtn);
    headerActions.appendChild(closeBtn);
    header.appendChild(brand);
    header.appendChild(headerActions);

    // Body
    var body = el('div', 'aur-chat-body');
    body.id = 'aurChatBody';

    // Typing
    var typing = el('div', 'aur-chat-typing');
    typing.innerHTML = '<div class="aur-chat-typing-bubble" aria-label="Assistant is typing"><span class="aur-chat-typing-dot"></span><span class="aur-chat-typing-dot"></span><span class="aur-chat-typing-dot"></span></div>';

    // Footer
    var footer = el('div', 'aur-chat-footer');
    var actionsRow = el('div', 'aur-chat-actions-row');
    var humanBtn = el('button', 'aur-chat-action-btn');
    humanBtn.type = 'button';
    humanBtn.textContent = 'Talk to a Human';
    actionsRow.appendChild(humanBtn);

    var inputRow = el('div', 'aur-chat-input-row');
    var input = el('textarea', 'aur-chat-input');
    input.rows = 1;
    input.placeholder = 'Type your message...';
    input.setAttribute('aria-label', 'Message');
    var sendBtn = el('button', 'aur-chat-send');
    sendBtn.type = 'button';
    sendBtn.setAttribute('aria-label', 'Send message');
    sendBtn.textContent = '➤';
    inputRow.appendChild(input);
    inputRow.appendChild(sendBtn);

    var note = el('div', 'aur-chat-note');
    note.textContent = 'AI can make mistakes. For confirmed details, the team can help.';

    footer.appendChild(actionsRow);
    footer.appendChild(inputRow);
    footer.appendChild(note);

    panel.appendChild(header);
    panel.appendChild(body);
    panel.appendChild(typing);
    panel.appendChild(footer);
    root.appendChild(panel);
    root.appendChild(launcher);
    document.body.appendChild(root);

    return {
      root: root, launcher: launcher, panel: panel, body: body, input: input, sendBtn: sendBtn,
      humanBtn: humanBtn, minBtn: minBtn, closeBtn: closeBtn, typing: typing, statusText: statusText, note: note
    };
  }

  function addMessage(ui, opts) {
    var row = el('div', 'aur-chat-msg ' + (opts.kind === 'user' ? 'is-user' : opts.kind === 'admin' ? 'is-admin' : opts.kind === 'system' ? 'is-system' : 'is-bot'));
    var bubble = el('div', 'aur-chat-bubble');
    var msgDir = opts.dir || (detectDir(opts.text) === 'rtl' ? 'rtl' : 'ltr');
    row.setAttribute('dir', msgDir);
    bubble.setAttribute('dir', msgDir);
    if (opts.senderLabel) {
      var sender = el('div', 'aur-chat-sender');
      sender.textContent = opts.senderLabel;
      bubble.appendChild(sender);
    }
    var text = el('div', 'aur-chat-text');
    text.textContent = escapeText(opts.text);
    bubble.appendChild(text);
    var meta = el('div', 'aur-chat-meta');
    meta.textContent = opts.time || nowTime();
    bubble.appendChild(meta);
    row.appendChild(bubble);
    ui.body.appendChild(row);
    scrollToBottom(ui.body);
    return row;
  }

  function setTyping(ui, on) { ui.typing.classList.toggle('is-visible', !!on); if (on) scrollToBottom(ui.body); }

  function setPanelOpen(ui, open) {
    ui.root.classList.toggle('is-open', open);
    ui.root.classList.toggle('is-minimized', false);
    ui.panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    ui.launcher.setAttribute('aria-expanded', open ? 'true' : 'false');
    ui.launcher.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    setOpen(open);
    if (open) setTimeout(function () { ui.input.focus(); }, 100);
  }

  function setDirection(ui, dir) {
    ui.root.setAttribute('dir', dir === 'rtl' ? 'rtl' : 'ltr');
  }

  async function api(path, payload) {
    var res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      var err = new Error(data && data.error ? data.error : 'Request failed');
      err.data = data;
      throw err;
    }
    return data;
  }

  function normalizeServerMessages(messages) {
    return (messages || []).map(function (m) {
      return {
        id: m.id,
        sender_type: m.sender_type,
        message_text: m.message_text,
        created_at: m.created_at,
        detected_language: m.detected_language
      };
    });
  }

  function renderMessages(ui, messages, lang) {
    ui.body.innerHTML = '';
    var strings = uiStrings(lang);
    (messages || []).forEach(function (m) {
      var kind = m.sender_type === 'customer' ? 'user' : (m.sender_type === 'admin' ? 'admin' : (m.sender_type === 'system' ? 'system' : 'bot'));
      var label = m.sender_type === 'admin' ? strings.team : (m.sender_type === 'ai' ? '' : '');
      var dir = langToDir(m.detected_language) === 'rtl' || detectDir(m.message_text) === 'rtl' ? 'rtl' : 'ltr';
      addMessage(ui, {
        kind: kind,
        text: m.message_text,
        senderLabel: label,
        time: m.created_at ? formatTime(m.created_at) : nowTime(),
        dir: dir
      });
    });
  }

  function formatTime(iso) {
    try { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
    catch (e) { return nowTime(); }
  }

  function init() {
    var ui = build();
    var conversationId = getConversationId();
    var busy = false;
    var humanMode = false;
    var pollTimer = null;
    var lastRenderedCount = 0;
    var lastServerIds = {};
    var welcomed = false;
    var currentLang = '';

    function strings() { return uiStrings(currentLang); }

    function showWelcomeIfNeeded() {
      if (welcomed || ui.body.children.length > 0) return;
      addMessage(ui, { kind: 'bot', text: strings().welcome, time: nowTime(), dir: langToDir(currentLang) === 'rtl' ? 'rtl' : 'ltr' });
      welcomed = true;
      lastRenderedCount = ui.body.children.length;
    }

    function applyUiLanguage() {
      var s = strings();
      ui.humanBtn.textContent = humanMode ? s.humanBtnDone : s.talkHuman;
      ui.statusText.textContent = humanMode ? s.teamSupport : s.online;
      ui.note.textContent = humanMode ? s.noteHuman : s.noteAi;
    }

    function setHumanMode(on) {
      humanMode = !!on;
      ui.humanBtn.disabled = humanMode;
      applyUiLanguage();
      syncPolling();
    }

    function syncPolling() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      // Poll for new messages every 3 seconds while the widget is open.
      if (conversationId && ui.root.classList.contains('is-open')) {
        pollTimer = setInterval(fetchHistory, POLL_MS);
      }
    }

    async function fetchHistory() {
      if (!conversationId) return;
      try {
        var data = await api('/api/chat', { action: 'history', conversationId: conversationId });
        if (data && data.conversationId) {
          conversationId = data.conversationId;
          setConversationId(conversationId);
        }
        if (data && data.detectedLanguage) {
          currentLang = data.detectedLanguage;
          setDirection(ui, langToDir(data.detectedLanguage));
          applyUiLanguage();
        }
        if (data && (data.humanTakeover || data.status === 'human' || data.status === 'waiting_human')) {
          setHumanMode(true);
        } else if (data && data.status === 'ai') {
          setHumanMode(false);
        }
        var messages = normalizeServerMessages(data.messages || []);
        // avoid re-render loops: render when count changes or last id differs
        var lastId = messages.length ? messages[messages.length - 1].id : '';
        if (messages.length !== lastRenderedCount || (lastId && !lastServerIds[lastId])) {
          ui.body.innerHTML = '';
          lastServerIds = {};
          messages.forEach(function (m) { lastServerIds[m.id] = true; });
          renderMessages(ui, messages, currentLang);
          lastRenderedCount = messages.length;
          welcomed = messages.length > 0;
        }
      } catch (e) {
        // silent; don't break widget
      }
    }

    async function sendMessage() {
      var text = String(ui.input.value || '').trim();
      if (!text || busy) return;

      // Direction hint from user's own text
      if (detectDir(text) === 'rtl') {
        setDirection(ui, 'rtl');
      }

      addMessage(ui, { kind: 'user', text: text, time: nowTime(), dir: detectDir(text) === 'rtl' ? 'rtl' : 'ltr' });
      ui.input.value = '';
      ui.input.style.height = 'auto';
      busy = true;
      ui.sendBtn.disabled = true;
      setTyping(ui, true);

      try {
        var data = await api('/api/chat', {
          action: 'message',
          conversationId: conversationId || undefined,
          message: text,
          page: window.location.pathname
        });
        if (data.conversationId) {
          conversationId = data.conversationId;
          setConversationId(conversationId);
        }
        if (data.detectedLanguage) currentLang = data.detectedLanguage;
        if (data.dir) setDirection(ui, data.dir);
        else if (data.detectedLanguage) setDirection(ui, langToDir(data.detectedLanguage));
        applyUiLanguage();
        if (data.humanTakeover || data.status === 'waiting_human' || data.status === 'human') {
          setHumanMode(true);
        } else {
          setHumanMode(false);
        }
        var reply = data.reply || strings().replyFallback;
        var kind = data.fallback ? 'system' : 'bot';
        addMessage(ui, { kind: kind, text: reply, time: nowTime(), dir: langToDir(data.detectedLanguage || currentLang) === 'rtl' || detectDir(reply) === 'rtl' ? 'rtl' : 'ltr' });
        lastRenderedCount = ui.body.children.length;
      } catch (err) {
        addMessage(ui, { kind: 'system', text: (err && err.message) ? err.message : strings().genericErr, time: nowTime(), dir: langToDir(currentLang) === 'rtl' ? 'rtl' : 'ltr' });
      } finally {
        busy = false;
        ui.sendBtn.disabled = false;
        setTyping(ui, false);
        syncPolling();
      }
    }

    async function requestHuman() {
      if (!conversationId) {
        addMessage(ui, { kind: 'system', text: strings().askFirst, time: nowTime(), dir: langToDir(currentLang) === 'rtl' ? 'rtl' : 'ltr' });
        return;
      }
      ui.humanBtn.disabled = true;
      try {
        var data = await api('/api/human-request', { conversationId: conversationId });
        setHumanMode(true);
        var msg = (data && data.message) ? data.message : strings().humanRequested;
        addMessage(ui, { kind: 'system', text: msg, time: nowTime(), dir: langToDir(currentLang) === 'rtl' || detectDir(msg) === 'rtl' ? 'rtl' : 'ltr' });
        lastRenderedCount = ui.body.children.length;
      } catch (err) {
        ui.humanBtn.disabled = false;
        addMessage(ui, { kind: 'system', text: (err && err.message) ? err.message : strings().humanReqFailed, time: nowTime(), dir: langToDir(currentLang) === 'rtl' ? 'rtl' : 'ltr' });
      }
    }

    // Events
    ui.launcher.addEventListener('click', function () {
      var open = !ui.root.classList.contains('is-open') || ui.root.classList.contains('is-minimized');
      if (ui.root.classList.contains('is-open') && !ui.root.classList.contains('is-minimized')) {
        setPanelOpen(ui, false);
      } else {
        setPanelOpen(ui, true);
        showWelcomeIfNeeded();
        if (conversationId) fetchHistory();
      }
      syncPolling();
    });
    ui.minBtn.addEventListener('click', function () {
      ui.root.classList.add('is-minimized');
      ui.root.classList.remove('is-open');
      ui.panel.setAttribute('aria-hidden', 'true');
      ui.launcher.setAttribute('aria-expanded', 'false');
      setOpen(false);
      syncPolling();
    });
    ui.closeBtn.addEventListener('click', function () {
      setPanelOpen(ui, false);
      syncPolling();
    });
    ui.sendBtn.addEventListener('click', sendMessage);
    ui.humanBtn.addEventListener('click', requestHuman);
    ui.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
    ui.input.addEventListener('input', function () {
      ui.input.style.height = 'auto';
      ui.input.style.height = Math.min(ui.input.scrollHeight, 120) + 'px';
      if (detectDir(ui.input.value) === 'rtl') setDirection(ui, 'rtl');
    });

    // Initial state
    showWelcomeIfNeeded();
    if (conversationId) {
      fetchHistory().then(syncPolling);
    }
    // restore open state (optional, nice UX) - keep closed by default to be non-intrusive
    if (getOpen()) {
      // keep it closed on load to avoid being intrusive; user can open.
      setOpen(false);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();