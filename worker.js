// Avigyani Translate — Cloudflare Worker
// Translates Kannada <-> English via Cloudflare Workers AI (free tier, no token).
//   en -> kn: @cf/ai4bharat/indictrans2-en-indic-1B (target_language kan_Knda)
//   kn -> en: @cf/meta/m2m100-1.2b (ISO codes kn/en)
// SETUP (once, in the Cloudflare dashboard):
//   Worker -> Settings -> Bindings -> Add binding -> Workers AI, variable name: AI
//   Then paste this code in Edit code and Deploy.
// The public page only ever calls this Worker.

const ALLOWED_ORIGINS = [
  'https://avigyani.com',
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

async function callAI(env, text, source, target) {
  if (!env.AI) {
    return { error: 'AI binding missing — add a Workers AI binding named AI in Worker Settings' };
  }
  try {
    if (source === 'en' && target === 'kn') {
      const res = await env.AI.run('@cf/ai4bharat/indictrans2-en-indic-1B', {
        text,
        target_language: 'kan_Knda',
      });
      const out = res && res.translations && res.translations[0];
      if (out) return { translation: out };
      return { error: 'Empty translation' };
    }
    const res = await env.AI.run('@cf/meta/m2m100-1.2b', {
      text,
      source_lang: 'kn',
      target_lang: 'en',
    });
    const out = res && res.translated_text;
    if (out) return { translation: out };
    return { error: 'Empty translation' };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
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

    const result = await callAI(env, text, source, target);
    if (result.error) return json({ error: result.error }, 502, origin);
    return json({ translation: result.translation }, 200, origin);
  },
};
