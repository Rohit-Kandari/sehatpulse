// Vercel Serverless Function: /api/chat
// Proxies chat requests to OpenRouter using the server-side OPENROUTER_API_KEY.

module.exports = async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: { message: 'Method not allowed. Use POST.' } });
  }

  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({
      error: { message: 'OPENROUTER_API_KEY is not configured in environment variables.' }
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch (err) {
      return res.status(400).json({ error: { message: 'Invalid JSON request body.' } });
    }
  }

  const messages = body && Array.isArray(body.messages) ? body.messages : null;
  if (!messages || messages.length === 0) {
    return res.status(400).json({ error: { message: 'messages array is required.' } });
  }

  const model =
    (process.env.OPENROUTER_MODEL || '').trim() ||
    (body && typeof body.model === 'string' && body.model.trim()) ||
    'openrouter/auto';

  try {
    const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'HTTP-Referer': req.headers.origin || 'https://sehatpulse.vercel.app',
        'X-Title': 'SehatPulse'
      },
      body: JSON.stringify({
        model,
        messages
      })
    });

    const data = await upstream.json().catch(() => ({}));
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(502).json({
      error: { message: 'Failed to reach OpenRouter API.' }
    });
  }
};
