// Server-only Supabase helper (service role). NEVER import this in frontend code.
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

function ensureConfig() {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    const err = new Error('Server misconfiguration: missing Supabase service credentials.');
    err.status = 500;
    throw err;
  }
}

function headers(extra) {
  return Object.assign({
    'apikey': SERVICE_KEY,
    'Authorization': 'Bearer ' + SERVICE_KEY,
    'Content-Type': 'application/json'
  }, extra || {});
}

async function sbFetch(path, options) {
  ensureConfig();
  const url = SUPABASE_URL.replace(/\/$/, '') + path;
  const res = await fetch(url, options);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_description || data.error)) || ('Supabase error ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

async function select(table, query) {
  return sbFetch('/rest/v1/' + encodeURIComponent(table) + '?' + query, { method: 'GET', headers: headers() });
}

async function insert(table, rows, opts) {
  const prefer = (opts && opts.prefer) || 'return=representation';
  return sbFetch('/rest/v1/' + encodeURIComponent(table), {
    method: 'POST',
    headers: headers({ 'Prefer': prefer }),
    body: JSON.stringify(rows)
  });
}

async function update(table, query, patch) {
  return sbFetch('/rest/v1/' + encodeURIComponent(table) + '?' + query, {
    method: 'PATCH',
    headers: headers({ 'Prefer': 'return=representation' }),
    body: JSON.stringify(patch)
  });
}

async function del(table, query) {
  return sbFetch('/rest/v1/' + encodeURIComponent(table) + '?' + query, {
    method: 'DELETE',
    headers: headers({ 'Prefer': 'return=representation' })
  });
}

async function rpc(name, body) {
  return sbFetch('/rest/v1/rpc/' + encodeURIComponent(name), {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify(body || {})
  });
}

async function getAuthUser(token) {
  // Verifies a user's JWT using the project's auth endpoint.
  ensureConfig();
  const url = SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user';
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'apikey': SERVICE_KEY,
      'Authorization': 'Bearer ' + token
    }
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data || !data.id) return null;
  return data;
}

async function isAdminUserId(userId) {
  if (!userId) return false;
  // Check profiles.role = 'admin' (matches existing admin gate)
  const rows = await select('profiles', 'select=id,role,is_active&id=eq.' + encodeURIComponent(userId) + '&limit=1');
  const p = Array.isArray(rows) ? rows[0] : null;
  return Boolean(p && p.role === 'admin' && p.is_active !== false);
}

module.exports = { sbFetch, select, insert, update, del, rpc, getAuthUser, isAdminUserId, SUPABASE_URL };