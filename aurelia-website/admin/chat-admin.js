(function () {
  'use strict';

  // Admin Chat Support (additive). Uses existing owners-portal globals: sb, esc, when, fullWhen, agoLabel, toast, etc.
  // No existing code is modified; this file self-mounts into the dashboard.

  var CHAT_VIEW = 'chat';
  var chatState = {
    conversations: [],
    messages: [],
    selectedId: null,
    filter: 'all',
    search: '',
    loading: false,
    loadError: '',
    messagesError: '',
    pollTimer: null,
    realtimeBound: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function getSb() { return window.sb || (typeof sb !== 'undefined' ? sb : null); }
  function getCurrentUser() { return window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null); }

  async function chatApi(action, payload) {
    var client = getSb();
    if (!client) throw new Error('Not signed in.');
    var sessionRes = await client.auth.getSession();
    var session = sessionRes && sessionRes.data && sessionRes.data.session;
    if (!session || !session.access_token) throw new Error('Admin session missing. Please sign in again.');
    var res = await fetch('/api/admin-reply', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify(Object.assign({ action: action }, payload || {}))
    });
    var data = await res.json().catch(function () { return {}; });
    if (!res.ok) throw new Error((data && data.error) || ('Request failed (' + res.status + ')'));
    return data;
  }

  function safeEsc(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; }); }
  function safeWhen(d) { return (typeof when === 'function') ? when(d) : new Date(d).toLocaleString(); }
  function safeFullWhen(d) { return (typeof fullWhen === 'function') ? fullWhen(d) : new Date(d).toLocaleString(); }
  function safeAgo(d) { return (typeof agoLabel === 'function') ? agoLabel(d) : safeEsc(String(d || '')); }
  function safeToast(msg, err) { if (typeof toast === 'function') return toast(msg, err); console[err ? 'error' : 'log'](msg); }

  function statusPill(status) {
    var map = { ai: 'AI', waiting_human: 'Waiting', human: 'Human', resolved: 'Resolved' };
    return '<span class="pill">' + safeEsc(map[status] || status || 'ai') + '</span>';
  }

  function langLabel(lang) {
    if (!lang) return 'Unknown';
    var l = String(lang).toLowerCase();
    var names = { en: 'English', ur: 'Urdu', 'ur-latn': 'Roman Urdu', ps: 'Pashto', 'ps-latn': 'Roman Pashto', ar: 'Arabic', hi: 'Hindi', fr: 'French', es: 'Spanish', de: 'German', zh: 'Chinese', ru: 'Russian' };
    return names[l] || lang;
  }

  function isUnread(conv) {
    // unread if last message is from customer and status waiting_human or human takeover requested
    return conv.status === 'waiting_human' || (conv._lastSender === 'customer' && conv.status !== 'resolved');
  }

  async function loadConversations() {
    var client = getSb();
    if (!client) return;
    chatState.loading = true;
    chatState.loadError = '';
    try {
      // Use admin-protected API (service-role on server) instead of browser-side Supabase select.
      // This avoids RLS/column/select mismatches and matches the working admin-chat inbox.
      var data = await chatApi('list', {});
      chatState.conversations = (data && data.conversations) || [];
      chatState.loadError = '';
      updateBadge();
    } catch (e) {
      chatState.loadError = (e && e.message) || 'Could not load conversations.';
      chatState.conversations = [];
      safeToast('Chat load error: ' + chatState.loadError, true);
      // Do not reset badge to 0 on a load failure.
    } finally {
      chatState.loading = false;
    }
  }

  async function loadMessages(conversationId) {
    var client = getSb();
    if (!client || !conversationId) return;
    chatState.messagesError = '';
    try {
      var data = await chatApi('messages', { conversationId: conversationId, limit: 300 });
      chatState.messages = (data && data.messages) || [];
      if (data && data.conversation) {
        var idx = chatState.conversations.findIndex(function (c) { return c.id === conversationId; });
        if (idx >= 0) chatState.conversations[idx] = Object.assign({}, chatState.conversations[idx], data.conversation);
      }
    } catch (e) {
      chatState.messagesError = (e && e.message) || 'Could not load messages.';
      chatState.messages = [];
      safeToast('Could not load messages: ' + chatState.messagesError, true);
    }
  }

  function updateBadge() {
    var badge = document.getElementById('bChat');
    if (!badge) return;
    var n = chatState.conversations.filter(function (c) { return c.status === 'waiting_human'; }).length;
    badge.textContent = n;
    badge.classList.toggle('hidden', !n);
  }

  function filteredConversations() {
    var list = chatState.conversations.slice();
    if (chatState.filter !== 'all') {
      list = list.filter(function (c) { return c.status === chatState.filter; });
    }
    if (chatState.search) {
      var q = chatState.search.toLowerCase();
      list = list.filter(function (c) {
        return (String(c.customer_name || '') + ' ' + String(c.customer_contact || '') + ' ' + String(c.detected_language || '') + ' ' + String(c.id || '')).toLowerCase().indexOf(q) !== -1;
      });
    }
    list.sort(function (a, b) {
      var aw = a.status === 'waiting_human' ? 0 : 1;
      var bw = b.status === 'waiting_human' ? 0 : 1;
      if (aw !== bw) return aw - bw;
      var at = new Date(a.last_message_at || a.updated_at || a.created_at || 0).getTime();
      var bt = new Date(b.last_message_at || b.updated_at || b.created_at || 0).getTime();
      return bt - at;
    });
    return list;
  }

  function renderChat() {
    var root = document.getElementById('v-chat');
    if (!root) return;
    var convs = filteredConversations();
    var selected = chatState.conversations.find(function (c) { return c.id === chatState.selectedId; }) || null;

    root.innerHTML = '' +
      '<div class="top"><h2>Chat Support</h2>' +
        '<div class="actions">' +
          '<button class="btn sm" id="chatRefresh">Refresh</button>' +
        '</div>' +
      '</div>' +
      '<div class="tools">' +
        '<input id="chatSearch" placeholder="Search name/contact/language" value="' + safeEsc(chatState.search) + '">' +
        '<select id="chatFilter">' +
          ['all','waiting_human','human','ai','resolved'].map(function (s) {
            var labels = {all:'All statuses', waiting_human:'Waiting for human', human:'Human active', ai:'AI active', resolved:'Resolved'};
            return '<option value="' + s + '" ' + (chatState.filter === s ? 'selected' : '') + '>' + labels[s] + '</option>';
          }).join('') +
        '</select>' +
      '</div>' +
      '<div class="grid2" style="grid-template-columns:minmax(260px,0.9fr) minmax(0,1.6fr);gap:16px;align-items:start">' +
        '<div class="box" style="padding:0;overflow:hidden">' +
          '<div style="padding:14px 16px;border-bottom:1px solid var(--line)"><h3 style="margin:0">Conversations</h3></div>' +
          '<div id="chatConvList" style="max-height:68vh;overflow:auto">' + renderConvList(convs) + '</div>' +
        '</div>' +
        '<div class="box" id="chatDetail">' + renderDetail(selected) + '</div>' +
      '</div>';

    bindChatEvents();
  }

  function renderConvList(convs) {
    if (chatState.loadError) {
      return '<div style="padding:16px;color:#f2b8b8;background:rgba(122,30,43,.18);border:1px solid rgba(122,30,43,.45);margin:12px;border-radius:12px;white-space:pre-wrap">' +
        '<b style="display:block;margin-bottom:6px;color:#ffd7d7">Could not load conversations</b>' +
        safeEsc(chatState.loadError) +
      '</div>';
    }
    if (!convs.length) return '<div class="empty">No conversations yet.</div>';
    return convs.map(function (c) {
      var active = c.id === chatState.selectedId;
      var waiting = c.status === 'waiting_human';
      var unread = waiting || (c._lastSender === 'customer' && c.status !== 'resolved');
      var title = (c.customer_name && String(c.customer_name).trim()) ? c.customer_name : 'Guest';
      var lang = langLabel(c.detected_language);
      var whenText = safeWhen(c.last_message_at || c.updated_at || c.created_at);
      var sub = (c.customer_contact ? c.customer_contact + ' · ' : '') + 'Language: ' + lang;
      var marker = waiting ? '<span style="display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:rgba(201,162,77,.18);color:#f0dca8;font-size:10px;font-weight:700;vertical-align:middle">WAITING</span>' : (unread ? '<span style="display:inline-block;margin-left:8px;width:8px;height:8px;border-radius:50%;background:var(--gold);vertical-align:middle" title="New customer message"></span>' : '');
      return '<button data-chat-open="' + safeEsc(c.id) + '" style="display:block;width:100%;text-align:left;padding:14px 16px;border:none;border-bottom:1px solid var(--line);background:' + (active ? 'rgba(201,162,77,.10)' : 'transparent') + ';color:inherit;cursor:pointer">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
          '<div style="min-width:0"><b style="display:block;color:' + (unread ? 'var(--gold)' : 'var(--ivory)') + '">' + safeEsc(title) + marker + '</b>' +
          '<small style="color:var(--muted);display:block;margin-top:4px">' + safeEsc(sub) + '</small>' +
          '<small style="color:var(--muted);display:block;margin-top:4px;opacity:.85">Last: ' + safeEsc(whenText) + '</small></div>' +
          '<div style="text-align:right;flex:0 0 auto">' + statusPill(c.status) + '<div style="margin-top:6px"><small style="color:var(--muted)">' + safeEsc(safeAgo(c.last_message_at || c.updated_at || c.created_at)) + '</small></div></div>' +
        '</div>' +
      '</button>';
    }).join('');
  }

  function renderDetail(conv) {
    if (!conv) return '<div class="empty">Select a conversation to view messages and reply.</div>';
    var msgs = chatState.messages || [];
    var msgHtml = chatState.messagesError
      ? '<div style="padding:12px 14px;border-radius:12px;background:rgba(122,30,43,.18);border:1px solid rgba(122,30,43,.45);color:#f2b8b8;white-space:pre-wrap"><b style="display:block;margin-bottom:4px;color:#ffd7d7">Could not load messages</b>' + safeEsc(chatState.messagesError) + '</div>'
      : (msgs.length ? msgs.map(function (m) {
      var isCustomer = m.sender_type === 'customer';
      var isAdmin = m.sender_type === 'admin';
      var isSystem = m.sender_type === 'system';
      var align = isCustomer ? 'flex-start' : 'flex-end';
      var bg = isCustomer ? '#202023' : (isAdmin ? 'rgba(201,162,77,.16)' : (isSystem ? 'rgba(122,30,43,.25)' : '#1b2a20'));
      var border = isAdmin ? '1px solid rgba(201,162,77,.35)' : '1px solid var(--line)';
      var who = isCustomer ? 'Customer' : (isAdmin ? 'Admin' : (isSystem ? 'System' : 'AI'));
      return '<div style="display:flex;justify-content:' + align + ';margin-bottom:10px">' +
        '<div style="max-width:85%;background:' + bg + ';border:' + border + ';padding:10px 12px;border-radius:14px">' +
          '<div style="font-size:11px;color:var(--muted);margin-bottom:4px">' + safeEsc(who) + ' · ' + safeEsc(safeWhen(m.created_at)) + '</div>' +
          '<div style="white-space:pre-wrap;word-break:break-word">' + safeEsc(m.message_text) + '</div>' +
        '</div>' +
      '</div>';
    }).join('') : '<div class="empty">No messages yet.</div>');

    return '' +
      '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start;margin-bottom:14px">' +
        '<div>' +
          '<h3 style="margin-bottom:4px">' + safeEsc(conv.customer_name || 'Website visitor') + '</h3>' +
          '<div style="color:var(--muted);font-size:13px">' + safeEsc(conv.customer_contact || 'No contact provided') + ' · Language: ' + safeEsc(langLabel(conv.detected_language)) + '</div>' +
          '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">' + statusPill(conv.status) + '<span class="pill">' + (conv.ai_enabled ? 'AI enabled' : 'AI paused') + '</span></div>' +
        '</div>' +
        '<div class="actions">' +
          '<button class="btn sm" data-chat-action="takeover">Take over</button>' +
          '<button class="btn sm" data-chat-action="return_ai">Return to AI</button>' +
          '<button class="btn sm" data-chat-action="resolve">Mark resolved</button>' +
        '</div>' +
      '</div>' +
      '<div id="chatMessages" style="height:48vh;overflow:auto;padding:10px;border:1px solid var(--line);border-radius:14px;background:#101011;margin-bottom:12px">' + msgHtml + '</div>' +
      '<div style="display:flex;gap:10px;align-items:flex-end">' +
        '<textarea id="chatReplyInput" rows="3" placeholder="Type a reply to the customer..." style="flex:1;min-width:0;resize:vertical"></textarea>' +
        '<button class="btn gold" id="chatSendReply">Send</button>' +
      '</div>' +
      '<p class="note" style="margin-top:10px">Sending an admin reply pauses AI for this conversation. Use "Return to AI" when you want the assistant to resume.</p>';
  }

  function bindChatEvents() {
    var search = $('#chatSearch');
    var filter = $('#chatFilter');
    var refresh = $('#chatRefresh');
    if (search) search.oninput = function (e) { chatState.search = e.target.value; var p = e.target.selectionStart; renderChat(); var i = $('#chatSearch'); if (i) { i.focus(); i.setSelectionRange(p,p); } };
    if (filter) filter.onchange = function (e) { chatState.filter = e.target.value; renderChat(); };
    if (refresh) refresh.onclick = async function () { await refreshChat(); safeToast('Chat refreshed'); };

    document.querySelectorAll('[data-chat-open]').forEach(function (btn) {
      btn.onclick = async function () {
        chatState.selectedId = btn.getAttribute('data-chat-open');
        await loadMessages(chatState.selectedId);
        renderChat();
        scrollMessagesBottom();
      };
    });

    document.querySelectorAll('[data-chat-action]').forEach(function (btn) {
      btn.onclick = async function () {
        var action = btn.getAttribute('data-chat-action');
        if (!chatState.selectedId) return;
        await handleAction(action);
      };
    });

    var sendBtn = $('#chatSendReply');
    if (sendBtn) sendBtn.onclick = sendAdminReply;
  }

  function scrollMessagesBottom() {
    var box = $('#chatMessages');
    if (box) box.scrollTop = box.scrollHeight;
  }

  async function handleAction(action) {
    if (!chatState.selectedId) return;
    var map = { takeover: 'takeover', return_ai: 'return_to_ai', resolve: 'resolve' };
    var apiAction = map[action];
    if (!apiAction) return;
    try {
      await chatApi(apiAction, { conversationId: chatState.selectedId });
      await refreshChat(chatState.selectedId);
      safeToast('Updated');
    } catch (e) {
      safeToast((e && e.message) || 'Action failed', true);
    }
  }

  async function sendAdminReply() {
    var input = $('#chatReplyInput');
    if (!input || !chatState.selectedId) return;
    var text = String(input.value || '').trim();
    if (!text) return;
    var btn = $('#chatSendReply');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    try {
      await chatApi('reply', { conversationId: chatState.selectedId, message: text });
      input.value = '';
      await refreshChat(chatState.selectedId);
      scrollMessagesBottom();
    } catch (e) {
      safeToast((e && e.message) || 'Could not send reply.', true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
    }
  }

  function portalOwnsChatView() {
    // Owners portal renders chat as an iframe via rChat() (admin-chat.html).
    // Don't overwrite that view; this script remains additive.
    return typeof window.rChat === 'function';
  }

  async function refreshChat(keepId) {
    if (portalOwnsChatView()) {
      // Portal already manages chat badge + iframe; avoid clobbering its view.
      return;
    }
    var selected = keepId || chatState.selectedId;
    await loadConversations();
    chatState.selectedId = selected;
    if (chatState.selectedId) await loadMessages(chatState.selectedId);
    var active = (typeof view !== 'undefined' ? view : null) === CHAT_VIEW || (window.location.hash === '#chat');
    if (active || document.getElementById('v-chat')) renderChat();
    updateBadge();
  }

  function bindRealtime() {
    if (chatState.realtimeBound) return;
    var client = getSb();
    if (!client || !client.channel) return;
    try {
      var channel = client.channel('chat-admin-' + Math.random().toString(36).slice(2));
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, function () {
        if (typeof view !== 'undefined' && view === CHAT_VIEW) refreshChat(chatState.selectedId);
        else loadConversations().then(updateBadge);
      });
      channel.on('postgres_changes', { event: '*', schema: 'public', table: 'chat_conversations' }, function () {
        if (typeof view !== 'undefined' && view === CHAT_VIEW) refreshChat(chatState.selectedId);
        else loadConversations().then(updateBadge);
      });
      channel.subscribe();
      chatState.realtimeBound = true;
    } catch (e) {
      // polling fallback below
    }
  }

  function startPolling() {
    if (portalOwnsChatView()) return;
    if (chatState.pollTimer) return;
    chatState.pollTimer = setInterval(function () {
      if (typeof view !== 'undefined' && view === CHAT_VIEW) refreshChat(chatState.selectedId);
      else loadConversations().then(updateBadge);
    }, 8000);
  }

  function install() {
    // If the owners portal already provides the chat view (iframe to admin-chat.html),
    // do not override it. This avoids clobbering the working portal chat UI.
    if (portalOwnsChatView()) {
      return;
    }

    // Extend existing dashboard globals without editing them.
    try {
      if (typeof VIEWS !== 'undefined' && Array.isArray(VIEWS) && VIEWS.indexOf(CHAT_VIEW) === -1) {
        VIEWS.push(CHAT_VIEW);
      }
      if (typeof RENDERERS !== 'undefined' && RENDERERS && !RENDERERS[CHAT_VIEW]) {
        RENDERERS[CHAT_VIEW] = function () { renderChat(); };
      }
    } catch (e) { /* ignore */ }

    // Rebind nav so "chat" works even though original go() rejected unknown views.
    var navBtn = document.querySelector('.nav[data-view="chat"]');
    if (navBtn) {
      navBtn.onclick = function () {
        if (typeof go === 'function') {
          // ensure VIEWS contains chat (again) and call go
          try { if (typeof VIEWS !== 'undefined' && VIEWS.indexOf(CHAT_VIEW) === -1) VIEWS.push(CHAT_VIEW); } catch (e) {}
          // original go() will now accept it
          go(CHAT_VIEW);
          // if go() still didn't switch (edge case), do manual switch
          if (typeof view !== 'undefined' && view !== CHAT_VIEW) {
            try {
              window.view = CHAT_VIEW;
              document.querySelectorAll('.nav').forEach(function (b) { b.classList.toggle('active', b.dataset.view === CHAT_VIEW); });
              if (typeof VIEWS !== 'undefined') VIEWS.forEach(function (n) { var el = document.getElementById('v-' + n); if (el) el.classList.toggle('hidden', n !== CHAT_VIEW); });
              renderChat();
            } catch (e2) {}
          }
        }
        refreshChat(chatState.selectedId);
      };
    }

    // When chat section becomes visible via other means, refresh.
    document.addEventListener('click', function (e) {
      var btn = e.target.closest && e.target.closest('.nav[data-view="chat"]');
      if (btn) { setTimeout(function () { refreshChat(chatState.selectedId); }, 0); }
    });

    // Initial load once admin is logged in (sb exists). Retry a bit.
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (getSb()) {
        clearInterval(timer);
        loadConversations().then(updateBadge);
        bindRealtime();
        startPolling();
      }
      if (tries > 40) clearInterval(timer);
    }, 1000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();