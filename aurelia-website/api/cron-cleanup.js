const { select, del } = require('./_lib/supabase-admin');
const { isUuid } = require('./_lib/validate');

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
    if (meta.deletedConversations != null) parts.deletedConversations = meta.deletedConversations;
  }
  console.error('[chatbot]', JSON.stringify(parts));
}

function getProvidedSecret(req) {
  const headers = (req && req.headers) || {};
  const auth = String(headers.authorization || headers.Authorization || '');
  if (auth.startsWith('Bearer ')) return auth.slice(7).trim();
  const xCron = String(headers['x-cron-secret'] || '');
  if (xCron) return xCron.trim();
  // Vercel cron may also send the secret as a query param in some setups; accept only if present.
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    return String(url.searchParams.get('cron_secret') || '').trim();
  } catch (_) {
    return '';
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return send(res, 405, { error: 'Method not allowed' });
  }

  try {
    const expected = String(process.env.CRON_SECRET || '').trim();
    const provided = getProvidedSecret(req);
    if (!expected || !provided || provided !== expected) {
      return send(res, 401, { error: 'Unauthorized' });
    }

    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const rows = await select(
      'chat_conversations',
      'select=id&last_message_at=lt.' + encodeURIComponent(cutoff) + '&order=last_message_at.asc&limit=200'
    );
    const ids = (Array.isArray(rows) ? rows : [])
      .map(r => r && r.id)
      .filter(id => isUuid(id));

    let deletedConversations = 0;
    for (const id of ids) {
      // Hard delete messages first, then the conversation.
      await del('chat_messages', 'conversation_id=eq.' + encodeURIComponent(id));
      await del('chat_conversations', 'id=eq.' + encodeURIComponent(id));
      deletedConversations += 1;
    }

    logSafe('chat_cleanup_ok', { statusCode: 200, deletedConversations });
    return send(res, 200, { ok: true, deletedConversations, cutoff });
  } catch (err) {
    logSafe('chat_cleanup_error', { statusCode: 500, type: err && err.name ? err.name : 'Error' });
    return send(res, 500, { error: 'Cleanup failed.' });
  }
};
