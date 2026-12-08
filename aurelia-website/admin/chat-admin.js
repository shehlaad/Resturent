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
    pollTimer: null,
    realtimeBound: false
  };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function getSb() { return window.sb || (typeof sb !== 'undefined' ? sb : null); }
  function getCurrentUser() { return window.currentUser || (typeof currentUser !== 'undefined' ? currentUser : null); }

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
    var q = client.from('chat_conversations').select('*').order('last_message_at', { ascending: false }).limit(200);
    var res = await q;
    if (res.error) { safeToast('Chat load error: ' + res.error.message, true); return; }
    chatState.conversations = res.data || [];

    // get last message sender for unread hint (lightweight)
    var ids = chatState.conversations.slice(0, 50).map(function (c) { return c.id; });
    if (ids.length) {
      var mRes = await client.from('chat_messages')
        .select('conversation_id,sender_type,created_at')
        .in('conversation_id', ids)
        .order('created_at', { ascending: false })
        .limit(400);
      if (!mRes.error && mRes.data) {
        var lastByConv = {};
        mRes.data.forEach(function (m) {
          if (!lastByConv[m.conversation_id]) lastByConv[m.conversation_id] = m.sender_type;
        });
        chatState.conversations.forEach(function (c) { c._lastSender = lastByConv[c.id] || null; });
      }
    }
    updateBadge();
  }

  async function loadMessages(conversationId) {
    var client = getSb();
    if (!client || !conversationId) return;
    var res = await client.from('chat_messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(300);
    if (res.error) { safeToast('Could not load messages: ' + res.error.message, true); return; }
    chatState.messages = res.data || [];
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
    if (!convs.length) return '<div class="empty">No conversations yet.</div>';
    return convs.map(function (c) {
      var active = c.id === chatState.selectedId;
      var unread = c.status === 'waiting_human';
      var title = c.customer_name || 'Website visitor';
      var sub = (c.customer_contact ? c.customer_contact + ' · ' : '') + langLabel(c.detected_language);
      return '<button data-chat-open="' + safeEsc(c.id) + '" style="display:block;width:100%;text-align:left;padding:14px 16px;border:none;border-bottom:1px solid var(--line);background:' + (active ? 'rgba(201,162,77,.10)' : 'transparent') + ';color:inherit;cursor:pointer">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start">' +
          '<div style="min-width:0"><b style="display:block;color:' + (unread ? 'var(--gold)' : 'var(--ivory)') + '">' + safeEsc(title) + '</b>' +
          '<small style="color:var(--muted);display:block;margin-top:3px">' + safeEsc(sub) + '</small></div>' +
          '<div style="text-align:right;flex:0 0 auto">' + statusPill(c.status) + '<div style="margin-top:6px"><small style="color:var(--muted)">' + safeAgo(c.last_message_at || c.created_at) + '</small></div></div>' +
        '</div>' +
      '</button>';
    }).join('');
  }

  function renderDetail(conv) {
    if (!conv) return '<div class="empty">Select a conversation to view messages and reply.</div>';
    var msgs = chatState.messages || [];
    var msgHtml = msgs.length ? msgs.map(function (m) {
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
    }).join('') : '<div class="empty">No messages yet.</div>';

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
    var client = getSb();
    if (!client || !chatState.selectedId) return;
    var now = new Date().toISOString();
    var patch = { updated_at: now };
    var sysMsg = null;
    if (action === 'takeover') {
      patch.status = 'human'; patch.human_takeover = true; patch.ai_enabled = false; patch.last_message_at = now;
      sysMsg = 'A restaurant team member joined the chat.';
    } else if (action === 'return_ai') {
      patch.status = 'ai'; patch.human_takeover = false; patch.ai_enabled = true; patch.last_message_at = now;
      sysMsg = 'AI assistant is active again.';
    } else if (action === 'resolve') {
      patch.status = 'resolved'; patch.human_takeover = false;
      sysMsg = 'Conversation marked as resolved.';
    } else { return; }

    var up = await client.from('chat_conversations').update(patch).eq('id', chatState.selectedId);
    if (up.error) { safeToast(up.error.message, true); return; }
    if (sysMsg) {
      await client.from('chat_messages').insert({ conversation_id: chatState.selectedId, sender_type: 'system', message_text: sysMsg, created_at: now });
    }
    await refreshChat(chatState.selectedId);
    safeToast('Updated');
  }

  async function sendAdminReply() {
    var client = getSb();
    var input = $('#chatReplyInput');
    if (!client || !input || !chatState.selectedId) return;
    var text = String(input.value || '').trim();
    if (!text) return;
    var btn = $('#chatSendReply');
    if (btn) { btn.disabled = true; btn.textContent = 'Sending...'; }
    var now = new Date().toISOString();
    try {
      // Pause AI and mark human when admin replies
      var up = await client.from('chat_conversations').update({
        status: 'human', human_takeover: true, ai_enabled: false, updated_at: now, last_message_at: now
      }).eq('id', chatState.selectedId);
      if (up.error) throw up.error;
      var ins = await client.from('chat_messages').insert({
        conversation_id: chatState.selectedId,
        sender_type: 'admin',
        message_text: text,
        created_at: now
      });
      if (ins.error) throw ins.error;
      input.value = '';
      await refreshChat(chatState.selectedId);
      scrollMessagesBottom();
    } catch (e) {
      safeToast((e && e.message) || 'Could not send reply.', true);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Send'; }
    }
  }

  async function refreshChat(keepId) {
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
    if (chatState.pollTimer) return;
    chatState.pollTimer = setInterval(function () {
      if (typeof view !== 'undefined' && view === CHAT_VIEW) refreshChat(chatState.selectedId);
      else loadConversations().then(updateBadge);
    }, 8000);
  }

  function install() {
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