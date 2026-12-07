// Avigyani Translate — Cloudflare Worker
// Translates Kannada <-> English via Hugging Face Inference API (Helsinki-NLP opus-mt).
// Deploy: Cloudflare dashboard -> Workers & Pages -> Create Worker -> paste this code.
// Then Settings -> Variables -> Add secret: name HF_TOKEN, value = your Hugging Face read token.
// The token never leaves Cloudflare. The public page only ever calls this Worker.

const MODELS = {
  'kn-en': 'Helsinki-NLP/opus-mt-kn-en',
  'en-kn': 'Helsinki-NLP/opus-mt-en-kn',
};

const ALLOWED_ORIGINS = [
  'https://translate.avigyani.com',
  'https://avigyani.github.io',
  'http://localhost:8000',
];

function corsHeaders(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(origin) },
  });
}

async function callHF(model, text, token) {
  const urls = [
    `https://router.huggingface.co/hf-inference/models/${model}`,
    `https://api-inference.huggingface.co/models/${model}`,
  ];
  let lastErr = null;
  for (const url of urls) {
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ inputs: text }),
      });
      const data = await r.json().catch(() => ({}));
      if (r.status === 503 || (data && data.error && /loading/i.test(data.error))) {
        return { loading: true, wait: (data.estimated_time || 8) };
      }
      if (!r.ok) { lastErr = (data && data.error) || `HF error ${r.status}`; continue; }
      const out = Array.isArray(data) ? data[0]?.translation_text : data.translation_text;
      if (out) return { translation: out };
      lastErr = 'Empty translation';
    } catch (e) { lastErr = String(e); }
  }
  return { error: lastErr || 'Translation failed' };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== 'POST') {
      return json({ error: 'POST only' }, 405, origin);
    }
    let body;
    try { body = await request.json(); } catch { return json({ error: 'Invalid JSON' }, 400, origin); }
    const text = (body.text || '').toString().trim();
    const source = body.source === 'en' ? 'en' : 'kn';
    const target = body.target === 'kn' ? 'kn' : 'en';
    if (!text) return json({ error: 'Empty text' }, 400, origin);
    if (text.length > 2000) return json({ error: 'Text too long (max 2000 characters)' }, 400, origin);
    if (source === target) return json({ translation: text }, 200, origin);
    if (!env.HF_TOKEN) return json({ error: 'Server not configured (HF_TOKEN missing)' }, 500, origin);

    const model = MODELS[`${source}-${target}`];
    const first = await callHF(model, text, env.HF_TOKEN);
    if (first.loading) {
      await new Promise((r) => setTimeout(r, Math.min(12000, (first.wait || 8) * 1000)));
      const second = await callHF(model, text, env.HF_TOKEN);
      if (second.loading) return json({ error: 'Model is still loading, please retry' }, 503, origin);
      if (second.error) return json({ error: second.error }, 502, origin);
      return json({ translation: second.translation }, 200, origin);
    }
    if (first.error) return json({ error: first.error }, 502, origin);
    return json({ translation: first.translation }, 200, origin);
  },
};
