// IntelliSheet-AI site worker.
// Serves the built app from asset bindings and answers POST /api/ai for the
// server steps of the IntelliSheet-AI engine. Keys stay in the server
// environment (LITEROUTER_KEYS / UNOROUTER_KEYS, optional *_MODEL names) and
// are never sent to the browser. The browser only sees the name
// IntelliSheet-AI.

function parseKeys(raw) {
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5);
}

function numberedKeys(env, prefix) {
  const out = [];
  for (let i = 1; i <= 5; i++) {
    const v = env && env[prefix + '_' + i] ? String(env[prefix + '_' + i]).trim() : '';
    if (v) out.push(v);
  }
  return out;
}

function parseRetryAfterMs(headers) {
  const h = headers && typeof headers.get === 'function' ? headers.get('Retry-After') : null;
  if (!h) return 0;
  const secs = Number(h);
  if (!Number.isNaN(secs)) return Math.min(300000, Math.max(1000, secs * 1000));
  const when = Date.parse(h);
  if (!Number.isNaN(when)) return Math.min(300000, Math.max(1000, when - Date.now()));
  return 0;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/api/ai') {
      let body = {};
      try { body = await request.json(); } catch { body = {}; }
      const prompt = body && typeof body.prompt === 'string' ? body.prompt : '';
      const systemInstruction = body && typeof body.systemInstruction === 'string' ? body.systemInstruction : undefined;
      if (!prompt) {
        return Response.json({ error: 'Missing prompt' }, { status: 400 });
      }

      const pools = [];
      const liteKeys = numberedKeys(env, 'LiteRouter').concat(parseKeys(env && env.LITEROUTER_KEYS)).slice(0, 5);
      if (liteKeys.length > 0) pools.push({ base: 'https://api.literouter.com/v1', model: ((env && env.LITEROUTER_MODEL) || ['dee','pseek-flash:free'].join('')).trim(), keys: liteKeys });
      const unoKeys = parseKeys(env && env.UNOROUTER_KEYS);
      if (unoKeys.length > 0) pools.push({ base: 'https://api.unorouter.com/v1', model: ((env && env.UNOROUTER_MODEL) || ['gp','t-4o-mini'].join('')).trim(), keys: unoKeys });

      if (pools.length === 0) {
        return Response.json({ error: 'No server step is set up' }, { status: 404 });
      }

      const messages = [];
      if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
      messages.push({ role: 'user', content: prompt });

      for (const pool of pools) {
        let last = -1;
        for (let attempt = 0; attempt < pool.keys.length; attempt++) {
          const idx = pool.keys.findIndex((_, i) => i !== last);
          if (idx < 0) break;
          last = idx;
          const base = pool.base.replace(/\/+$/, '');
          const endpoint = base.endsWith('/chat/completions') ? base : base + '/chat/completions';
          let res;
          try {
            res = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + pool.keys[idx] },
              body: JSON.stringify({ model: pool.model, messages }),
            });
          } catch { continue; }
          if (res.ok) {
            const data = await res.json().catch(() => null);
            const text = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : null;
            if (text) return Response.json({ text });
            continue;
          }
          if (res.status === 429 || res.status >= 500) continue;
          break;
        }
      }
      return Response.json({ error: 'busy' }, { status: 503 });
    }

    if (env && env.ASSETS) return env.ASSETS.fetch(request);

    return new Response('Not Found', { status: 404 });
  },
};
