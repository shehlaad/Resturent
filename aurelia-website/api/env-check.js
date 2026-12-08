function send(res, status, body) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function isNonEmpty(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return send(res, 405, { error: 'Method not allowed' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseUrlLooksValid =
    typeof supabaseUrl === 'string' &&
    supabaseUrl.trim().toLowerCase().startsWith('https://') &&
    supabaseUrl.toLowerCase().includes('.supabase.co');

  return send(res, 200, {
    CHAT_PROVIDER: isNonEmpty(process.env.CHAT_PROVIDER),
    GEMINI_API_KEY: isNonEmpty(process.env.GEMINI_API_KEY),
    GEMINI_MODEL: isNonEmpty(process.env.GEMINI_MODEL),
    SUPABASE_URL: isNonEmpty(process.env.SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_URL: isNonEmpty(process.env.NEXT_PUBLIC_SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: isNonEmpty(process.env.SUPABASE_SERVICE_ROLE_KEY),
    supabaseUrlLooksValid,
  });
};
