// IntelliSheet-AI site worker.
// Serves the built app from asset bindings and answers:
//   POST /api/ai          for the pooled server step of the IntelliSheet-AI engine
//   POST /api/read-image  reads text from an uploaded photo through the server step
//   GET  /api/web/search  web search used by the universal syllabus finder
//   GET  /api/web/read    reads a real web page as plain text for the syllabus finder
// Keys stay in the server environment (UNOROUTER_KEYS, optional UNOROUTER_MODEL)
// and are never sent to the browser. The browser only sees the name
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// In-memory key state for this worker instance.
const poolState = { cooldownUntil: {}, nextIndex: 0 };

function pickKey(keys, lastKeyIndex) {
  const now = Date.now();
  const n = keys.length;
  if (n === 0) return -1;
  for (let step = 0; step < n; step++) {
    const i = (poolState.nextIndex + step) % n;
    if (i === lastKeyIndex) continue;
    if ((poolState.cooldownUntil[i] || 0) > now) continue;
    return i;
  }
  if (n === 1 && (poolState.cooldownUntil[0] || 0) <= now) return 0;
  return -1;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, Object.assign({}, options, { signal: ctrl.signal }));
  } finally {
    clearTimeout(timer);
  }
}

async function handleAi(request, env) {
  let body = {};
  try { body = await request.json(); } catch { body = {}; }
  const prompt = body && typeof body.prompt === 'string' ? body.prompt : '';
  const systemInstruction = body && typeof body.systemInstruction === 'string' ? body.systemInstruction : undefined;
  if (!prompt) {
    return Response.json({ error: 'Missing prompt' }, { status: 400 });
  }

  const keys = numberedKeys(env, 'UnoRouter')
    .concat(parseKeys(env && env.UNOROUTER_KEYS))
    .concat(numberedKeys(env, 'UNOROUTER'))
    .filter((k, i, arr) => arr.indexOf(k) === i)
    .slice(0, 5);
  if (keys.length === 0) {
    return Response.json({ error: 'No server step is set up' }, { status: 404 });
  }
  const model = ((env && env.UNOROUTER_MODEL) || ['gp', 't-oss-120b:free'].join('')).trim();
  const base = 'https://api.unorouter.com/v1';
  const endpoint = base + '/chat/completions';

  const messages = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const deadLine = Date.now() + 52000;
  let lastKey = -1;
  let status = 0;
  let detail = 'busy';

  for (let attempt = 0; attempt < keys.length * 2; attempt++) {
    if (Date.now() >= deadLine) { detail = 'timeout'; break; }
    const idx = pickKey(keys, lastKey);
    if (idx < 0) { detail = detail === 'busy' ? 'all keys cooling down' : detail; break; }
    lastKey = idx;
    poolState.nextIndex = (idx + 1) % keys.length;

    for (let keyAttempt = 0; keyAttempt < 2; keyAttempt++) {
      const remaining = deadLine - Date.now();
      if (remaining <= 1000) break;
      const perTry = Math.max(5000, Math.min(36000, remaining));
      let res;
      try {
        res = await fetchWithTimeout(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + keys[idx] },
          body: JSON.stringify({ model, messages, stream: false }),
        }, perTry);
      } catch (e) {
        const isTimeout = e && (e.name === 'AbortError' || e.name === 'TimeoutError');
        status = 0;
        detail = isTimeout ? 'timeout' : 'network error';
        if (keyAttempt === 0) { await sleep(500); continue; }
        poolState.cooldownUntil[idx] = Date.now() + 10000;
        break;
      }

      let text = '';
      try {
        text = await res.text();
      } catch (e) {
        status = 0;
        detail = 'network error';
        if (keyAttempt === 0) { await sleep(500); continue; }
        poolState.cooldownUntil[idx] = Date.now() + 10000;
        break;
      }

      let data = null;
      try { data = JSON.parse(text); } catch {}

      if (!res.ok) {
        status = res.status;
        detail = String((data && data.error && (data.error.message || data.error)) || text.slice(0, 200) || ('HTTP ' + res.status));
        if (res.status === 429 || res.status >= 500) {
          poolState.cooldownUntil[idx] = Date.now() + (parseRetryAfterMs(res.headers) || 60000);
        } else {
          poolState.cooldownUntil[idx] = Date.now() + 60000;
        }
        break;
      }

      const answer = data && data.choices && data.choices[0]
        ? ((data.choices[0].message && data.choices[0].message.content) || data.choices[0].text || '')
        : '';
      if (typeof answer !== 'string' || !answer.trim()) {
        status = 502;
        detail = 'empty answer';
        if (keyAttempt === 0) { await sleep(400); continue; }
        poolState.cooldownUntil[idx] = Date.now() + 10000;
        break;
      }
      poolState.cooldownUntil[idx] = 0;
      return Response.json({ text: answer });
    }
  }
  return Response.json({ error: 'busy', detail }, { status: 503 });
}

function decodeHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => { try { return String.fromCharCode(Number(n)); } catch { return ''; } })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => { try { return String.fromCharCode(parseInt(n, 16)); } catch { return ''; } });
}

function stripTags(s) {
  return decodeHtml(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function decodeBingUrl(href) {
  let u = String(href || '');
  try {
    if (u.startsWith('//')) u = 'https:' + u;
    if (/bing\.com\/ck\/a/i.test(u)) {
      const m = u.match(/[?&]u=a1([^&]+)/i);
      if (m) {
        let b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        u = atob(b);
      }
    }
  } catch {}
  return u;
}

function parseBingResults(html) {
  const out = [];
  const seen = new Set();
  const h2Re = /<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/gi;
  let m;
  while ((m = h2Re.exec(html)) && out.length < 12) {
    const url = decodeBingUrl(decodeHtml(m[1]));
    if (!/^https?:\/\//i.test(url)) continue;
    if (/bing\.com|microsoft\.com\/.*bing|go\.microsoft\.com/i.test(url)) continue;
    if (seen.has(url)) continue;
    const title = stripTags(m[2]);
    if (!title) continue;
    seen.add(url);
    out.push({ title, url });
  }
  return out;
}

function parseSeznamResults(html) {
  const out = [];
  const seen = new Set();
  const re = /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*data-l-id[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && out.length < 16) {
    const url = decodeHtml(m[1]);
    if (!/^https?:\/\//i.test(url)) continue;
    if (/seznam\.cz|szn\.cz/i.test(url)) continue;
    const clean = url.split('#')[0].replace(/\/+$/, '');
    if (seen.has(clean)) continue;
    const title = stripTags(m[2]);
    if (!title) continue;
    seen.add(clean);
    out.push({ title, url });
  }
  return out;
}

const WEB_SEARCH_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function searchSeznam(q) {
  const res = await fetchWithTimeout('https://search.seznam.cz/?q=' + encodeURIComponent(q.slice(0, 220)), { headers: WEB_SEARCH_HEADERS }, 10000);
  if (!res.ok) return [];
  return parseSeznamResults(await res.text());
}

async function searchBing(q) {
  const res = await fetchWithTimeout('https://www.bing.com/search?q=' + encodeURIComponent(q.slice(0, 220)) + '&setlang=en&count=12', { headers: WEB_SEARCH_HEADERS }, 10000);
  if (!res.ok) return [];
  return parseBingResults(await res.text());
}

async function searchWikipedia(q) {
  const res = await fetchWithTimeout('https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=' + encodeURIComponent(q.slice(0, 200)), {
    headers: { 'User-Agent': 'IntelliSheet/1.0 (syllabus finder)' },
  }, 7000);
  if (!res.ok) return [];
  const data = await res.json();
  const hits = (data && data.query && data.query.search) || [];
  return hits.map((h) => ({
    title: String(h.title || ''),
    url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(h.title || '').replace(/ /g, '_')),
  }));
}

function webSearchTokens(q) {
  const seen = new Set();
  const out = [];
  for (const t of String(q || '').toLowerCase().split(/[^a-z0-9]+/)) {
    if (t.length > 2 && !seen.has(t)) { seen.add(t); out.push(t); }
  }
  return out;
}

function webResultScore(r, tokens) {
  const hay = (r.title + ' ' + r.url).toLowerCase();
  let score = 0;
  for (const t of tokens) if (hay.includes(t)) score++;
  return score;
}

async function handleReadImage(request, env) {
  let body = {};
  try { body = await request.json(); } catch { body = {}; }
  const image = body && typeof body.image === 'string' ? body.image : '';
  if (!/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(image) || image.length < 80) {
    return Response.json({ error: 'Missing image' }, { status: 400 });
  }
  const keys = numberedKeys(env, 'UnoRouter')
    .concat(parseKeys(env && env.UNOROUTER_KEYS))
    .concat(numberedKeys(env, 'UNOROUTER'))
    .filter((k, i, arr) => arr.indexOf(k) === i)
    .slice(0, 5);
  if (keys.length === 0) {
    return Response.json({ error: 'No server step is set up' }, { status: 404 });
  }
  const model = ((env && env.UNOROUTER_VISION_MODEL) || ['qwen2.5-vl-7b-instruct-awq', ':free'].join('')).trim();
  const endpoint = 'https://api.unorouter.com/v1/chat/completions';
  const instruction = 'Read all the text in this image exactly as written. Keep line breaks, question numbers, option letters, numbers, symbols, tables and equations. Do not solve anything and do not add comments. Reply with only the text you can read. If the image has no readable text, reply with only: NO_TEXT';
  const deadLine = Date.now() + 44000;
  let lastKey = -1;

  for (let attempt = 0; attempt < keys.length; attempt++) {
    if (Date.now() >= deadLine) break;
    const idx = pickKey(keys, lastKey);
    if (idx < 0) break;
    lastKey = idx;
    poolState.nextIndex = (idx + 1) % keys.length;
    const perTry = Math.max(5000, Math.min(34000, deadLine - Date.now()));
    let res;
    try {
      res = await fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + keys[idx] },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: instruction },
              { type: 'image_url', image_url: { url: image } },
            ],
          }],
        }),
      }, perTry);
    } catch (e) {
      poolState.cooldownUntil[idx] = Date.now() + 60000;
      continue;
    }
    let text = '';
    try { text = await res.text(); } catch { poolState.cooldownUntil[idx] = Date.now() + 60000; continue; }
    let data = null;
    try { data = JSON.parse(text); } catch {}
    if (!res.ok) {
      poolState.cooldownUntil[idx] = Date.now() + (res.status === 429 || res.status >= 500 ? (parseRetryAfterMs(res.headers) || 60000) : 60000);
      continue;
    }
    const answer = data && data.choices && data.choices[0]
      ? ((data.choices[0].message && data.choices[0].message.content) || data.choices[0].text || '')
      : '';
    let out = '';
    if (typeof answer === 'string') out = answer;
    else if (Array.isArray(answer)) out = answer.map((p) => (typeof p === 'string' ? p : (p && p.text) || '')).join('');
    if (!out.trim()) {
      poolState.cooldownUntil[idx] = Date.now() + 60000;
      continue;
    }
    poolState.cooldownUntil[idx] = 0;
    return Response.json({ text: out });
  }
  return Response.json({ error: 'busy' }, { status: 503 });
}

async function handleWebSearch(request) {
  const q = new URL(request.url).searchParams.get('q') || '';
  if (!q.trim()) return Response.json({ results: [] });
  const query = q.trim();
  const tokens = webSearchTokens(query);
  const settled = await Promise.allSettled([searchSeznam(query), searchBing(query), searchWikipedia(query)]);
  const all = [];
  let wikiFallback = [];
  settled.forEach((s, i) => {
    if (s.status !== 'fulfilled') return;
    if (i === 2) wikiFallback = s.value || [];
    for (const r of s.value || []) all.push(r);
  });

  const seen = new Set();
  const unique = [];
  for (const r of all) {
    const key = r.url.split('#')[0].replace(/\/+$/, '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }

  const scored = unique
    .map((r, i) => ({ r, score: webResultScore(r, tokens), i }))
    .filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  const out = scored.slice(0, 12).map((x) => x.r);
  return Response.json({ results: out.length ? out : wikiFallback.slice(0, 5) });
}

function isPrivateHost(host) {
  const h = host.toLowerCase();
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (/^127\./.test(h) || /^10\./.test(h) || /^169\.254\./.test(h) || /^0\./.test(h)) return true;
  if (/^192\.168\./.test(h)) return true;
  const m = h.match(/^172\.(\d+)\./);
  if (m) {
    const n = Number(m[1]);
    if (n >= 16 && n <= 31) return true;
  }
  if (h === '[::1]' || h === '::1') return true;
  return false;
}

function htmlToText(html) {
  return decodeHtml(
    String(html || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
      .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/(p|div|section|article|h[1-6]|li|tr|table|ul|ol|br)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function extractPageLinks(html, base) {
  const out = [];
  const seen = new Set();
  const re = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) && out.length < 80) {
    const href = decodeHtml(m[1]).trim();
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;
    let url = '';
    try { url = new URL(href, base).href; } catch { continue; }
    if (!/^https?:\/\//i.test(url)) continue;
    url = url.split('#')[0];
    if (seen.has(url)) continue;
    const title = stripTags(m[2]).slice(0, 160);
    seen.add(url);
    out.push({ title: title || url, url });
  }
  return out;
}

function isPdfUrl(u, ctype) {
  return /\.pdf(\?|#|$)/i.test(u.pathname + u.search) || /application\/pdf/i.test(ctype || '');
}

async function readViaJina(target) {
  let res;
  try {
    res = await fetchWithTimeout('https://r.jina.ai/' + target.href, { headers: { Accept: 'text/plain' } }, 25000);
  } catch {
    return { error: 'Could not read page', status: 502 };
  }
  if (!res.ok) return { error: 'Page replied ' + res.status, status: 502 };
  let raw = '';
  try { raw = await res.text(); } catch { return { error: 'Could not read page', status: 502 }; }
  let title = '';
  const titleMatch = raw.match(/^Title:\s*(.+)$/m);
  if (titleMatch) title = titleMatch[1].trim();
  const marker = raw.indexOf('Markdown Content:');
  let text = marker >= 0 ? raw.slice(marker + 'Markdown Content:'.length) : raw.replace(/^(Title|URL Source|Published Time|Number of Pages):.*$/gm, '');
  text = text.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 16000);
  if (text.length < 60) return { error: 'Page has no readable text', status: 422 };
  if (!title) title = decodeURIComponent(target.pathname.split('/').filter(Boolean).pop() || target.hostname);
  return { url: target.href, title: title.slice(0, 200), text };
}

async function handleWebRead(request) {
  const raw = new URL(request.url).searchParams.get('url') || '';
  let target;
  try { target = new URL(raw); } catch { return Response.json({ error: 'Bad URL' }, { status: 400 }); }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') {
    return Response.json({ error: 'Bad URL' }, { status: 400 });
  }
  if (isPrivateHost(target.hostname)) return Response.json({ error: 'Blocked host' }, { status: 400 });

  if (isPdfUrl(target)) {
    const pdf = await readViaJina(target);
    return pdf.error ? Response.json({ error: pdf.error }, { status: pdf.status }) : Response.json(pdf);
  }

  let res;
  try {
    res = await fetchWithTimeout(target.href, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,text/plain;q=0.9',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
    }, 14000);
  } catch {
    return Response.json({ error: 'Could not read page' }, { status: 502 });
  }
  if (!res.ok) return Response.json({ error: 'Page replied ' + res.status }, { status: 502 });

  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (/application\/pdf/i.test(ctype)) {
    const pdf = await readViaJina(target);
    return pdf.error ? Response.json({ error: pdf.error }, { status: pdf.status }) : Response.json(pdf);
  }
  if (ctype && !/html|text\/plain|xml/.test(ctype)) {
    return Response.json({ error: 'Not a readable page' }, { status: 415 });
  }

  let html = '';
  try { html = await res.text(); } catch { return Response.json({ error: 'Could not read page' }, { status: 502 }); }
  html = html.slice(0, 3000000);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 200) : target.hostname;
  const text = htmlToText(html).slice(0, 16000);
  if (text.length < 60) return Response.json({ error: 'Page has no readable text' }, { status: 422 });

  const finalUrl = res.url || target.href;
  const links = extractPageLinks(html, finalUrl);
  return Response.json({ url: finalUrl, title, text, links });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/api/ai') {
      return handleAi(request, env);
    }
    if (request.method === 'POST' && url.pathname === '/api/read-image') {
      return handleReadImage(request, env);
    }
    if (request.method === 'GET' && url.pathname === '/api/web/search') {
      return handleWebSearch(request);
    }
    if (request.method === 'GET' && url.pathname === '/api/web/read') {
      return handleWebRead(request);
    }

    if (env && env.ASSETS) return env.ASSETS.fetch(request);

    return new Response('Not Found', { status: 404 });
  },
};
