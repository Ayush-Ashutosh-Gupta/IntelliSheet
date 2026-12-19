// Server core for the IntelliSheet-AI server step.
//
// The pooled step has up to 5 keys, read from the environment as a
// comma-separated list (or numbered 1 to 5). Keys are used in turn. When a
// key answers 429 or 500, that key cools down for the time the answer asks
// for, or 60 seconds by default. A timeout, network error or empty answer is
// retried once on the same key, then that key cools down briefly and the
// next key is tried. The same key is never used twice in a row. Cooldowns
// live in memory on the server. If no keys are set, this step is skipped.

export interface KeyPool {
  name: string;
  base: string;
  model: string;
  keys: string[];
  cooldownUntil: number[];
  nextIndex: number;
  defaultCooldownMs: number;
  timeoutMs: number;
  deadLineMs: number;
}

export function parseKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5);
}

export function makePool(name: string, base: string, model: string, keys: string[], defaultCooldownMs = 60000): KeyPool {
  return {
    name,
    base: base.replace(/\/+$/, ''),
    model,
    keys,
    cooldownUntil: keys.map(() => 0),
    nextIndex: 0,
    defaultCooldownMs,
    timeoutMs: 40000,
    deadLineMs: 55000,
  };
}

export function poolReady(pool: KeyPool, now = Date.now()): boolean {
  return pool.keys.some((_, i) => (pool.cooldownUntil[i] || 0) <= now);
}

// Pick the next key that is not cooling down and is not the key just used.
export function pickKey(pool: KeyPool, lastKeyIndex: number, now = Date.now()): number {
  const n = pool.keys.length;
  if (n === 0) return -1;
  for (let step = 0; step < n; step++) {
    const i = (pool.nextIndex + step) % n;
    if (i === lastKeyIndex) continue;
    if ((pool.cooldownUntil[i] || 0) > now) continue;
    return i;
  }
  // Every other key is cooling down. With one key only, reuse it when ready.
  if (n === 1 && (pool.cooldownUntil[0] || 0) <= now) return 0;
  return -1;
}

export function coolKey(pool: KeyPool, index: number, ms: number, now = Date.now()) {
  const wait = ms > 0 ? ms : pool.defaultCooldownMs;
  pool.cooldownUntil[index] = now + wait;
}

export function parseRetryAfterMs(headers: { get(name: string): string | null }): number {
  const h = headers.get('Retry-After');
  if (!h) return 0;
  const secs = Number(h);
  if (!Number.isNaN(secs)) return Math.min(300000, Math.max(1000, secs * 1000));
  const when = Date.parse(h);
  if (!Number.isNaN(when)) return Math.min(300000, Math.max(1000, when - Date.now()));
  return 0;
}

export interface StepResult {
  ok: boolean;
  text?: string;
  status: number;
  detail: string;
  triedKeys: number[];
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Try this pool's keys in turn. Stops at the first answer. A 429 or 500
// cools that key down and moves to the next key. A stall, timeout, network
// error or empty answer gets one retry on the same key, then that key cools
// down briefly and the next key is tried. The whole call stays under
// deadLineMs so the browser gets an answer instead of waiting forever.
export async function tryPool(
  pool: KeyPool,
  prompt: string,
  systemInstruction: string | undefined,
  fetchFn: typeof fetch = fetch,
): Promise<StepResult> {
  const triedKeys: number[] = [];
  if (pool.keys.length === 0 || !pool.model) {
    return { ok: false, status: 0, detail: 'no keys', triedKeys };
  }

  const messages: { role: string; content: string }[] = [];
  if (systemInstruction) messages.push({ role: 'system', content: String(systemInstruction) });
  messages.push({ role: 'user', content: prompt });
  const url = pool.base.endsWith('/chat/completions') ? pool.base : `${pool.base}/chat/completions`;
  const deadline = Date.now() + (pool.deadLineMs || 55000);

  let lastKey = -1;
  let lastStatus = 0;
  let lastDetail = 'busy';

  for (let attempt = 0; attempt < pool.keys.length * 2; attempt++) {
    if (Date.now() >= deadline) {
      lastStatus = lastStatus || 0;
      lastDetail = 'timeout';
      break;
    }
    const now = Date.now();
    const idx = pickKey(pool, lastKey, now);
    if (idx < 0) {
      lastStatus = lastStatus || 429;
      lastDetail = lastDetail === 'busy' ? 'all keys cooling down' : lastDetail;
      break;
    }
    lastKey = idx;
    if (!triedKeys.includes(idx)) triedKeys.push(idx);
    pool.nextIndex = (idx + 1) % pool.keys.length;

    // One retry on the same key for stalls, timeouts, network errors and
    // empty answers. Rate limits and server errors move straight to cooldown.
    for (let keyAttempt = 0; keyAttempt < 2; keyAttempt++) {
      if (Date.now() >= deadline) break;
      const remaining = deadline - Date.now();
      const perTry = Math.max(5000, Math.min(pool.timeoutMs, remaining));

      let res: Response;
      try {
        res = await fetchFn(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${pool.keys[idx]}`,
          },
          body: JSON.stringify({ model: pool.model, messages, stream: false }),
          signal: AbortSignal.timeout(perTry),
        });
      } catch (e: any) {
        const isTimeout = e?.name === 'TimeoutError' || e?.name === 'AbortError';
        lastStatus = 0;
        lastDetail = isTimeout ? 'timeout' : 'network error';
        if (keyAttempt === 0) {
          await wait(500);
          continue;
        }
        coolKey(pool, idx, 10000);
        break;
      }

      let text = '';
      try {
        text = await res.text();
      } catch (e: any) {
        const isTimeout = e?.name === 'TimeoutError' || e?.name === 'AbortError';
        lastStatus = 0;
        lastDetail = isTimeout ? 'timeout' : 'network error';
        if (keyAttempt === 0) {
          await wait(500);
          continue;
        }
        coolKey(pool, idx, 10000);
        break;
      }

      let data: any = null;
      try { data = JSON.parse(text); } catch {}

      if (!res.ok) {
        const detail = data?.error?.message || data?.error || text.slice(0, 200) || `HTTP ${res.status}`;
        lastStatus = res.status;
        lastDetail = String(detail);
        if (res.status === 429 || res.status >= 500) {
          coolKey(pool, idx, parseRetryAfterMs(res.headers));
        } else {
          // Bad key or bad request: cool this key and try the next.
          coolKey(pool, idx, pool.defaultCooldownMs);
        }
        break;
      }

      const answer = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
      if (typeof answer !== 'string' || !answer.trim()) {
        lastStatus = 502;
        lastDetail = 'empty answer';
        if (keyAttempt === 0) {
          await wait(400);
          continue;
        }
        coolKey(pool, idx, 10000);
        break;
      }
      pool.cooldownUntil[idx] = 0;
      return { ok: true, text: answer, status: 200, detail: '', triedKeys };
    }
  }

  return { ok: false, status: lastStatus || 429, detail: lastDetail, triedKeys };
}

export const VISION_READ_PROMPT =
  'Read all the text in this image exactly as written. Keep line breaks, question numbers, option letters, numbers, symbols, tables and equations. ' +
  'Do not solve anything and do not add comments. Reply with only the text you can read. ' +
  'If the image has no readable text, reply with only: NO_TEXT';

// Vision model used by the server step for image reading. It can be changed
// with UNOROUTER_VISION_MODEL.
export function visionModelFromEnv(env: Record<string, string | undefined>): string {
  return (env.UNOROUTER_VISION_MODEL || ['qwen2.5-vl-7b-instruct-awq', ':free'].join('')).trim();
}

// Read text from an image through this pool's keys. One pass per key, no
// same-key retry, so a slow vision call stays inside the browser timeout.
export async function tryVisionPool(
  pool: KeyPool,
  imageDataUrl: string,
  model: string,
  instruction: string = VISION_READ_PROMPT,
  fetchFn: typeof fetch = fetch,
): Promise<StepResult> {
  const triedKeys: number[] = [];
  if (pool.keys.length === 0 || !model) {
    return { ok: false, status: 0, detail: 'no keys', triedKeys };
  }
  const url = pool.base.endsWith('/chat/completions') ? pool.base : `${pool.base}/chat/completions`;
  const deadline = Date.now() + 46000;
  let lastKey = -1;
  let lastStatus = 0;
  let lastDetail = 'busy';

  for (let attempt = 0; attempt < pool.keys.length; attempt++) {
    if (Date.now() >= deadline) { lastDetail = 'timeout'; break; }
    const idx = pickKey(pool, lastKey, Date.now());
    if (idx < 0) { lastStatus = lastStatus || 429; break; }
    lastKey = idx;
    triedKeys.push(idx);
    pool.nextIndex = (idx + 1) % pool.keys.length;
    const perTry = Math.max(5000, Math.min(36000, deadline - Date.now()));
    try {
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${pool.keys[idx]}` },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: instruction },
              { type: 'image_url', image_url: { url: imageDataUrl } },
            ],
          }],
        }),
        signal: AbortSignal.timeout(perTry),
      });
      const text = await res.text();
      let data: any = null;
      try { data = JSON.parse(text); } catch {}
      if (!res.ok) {
        lastStatus = res.status;
        lastDetail = String(data?.error?.message || data?.error || text.slice(0, 200) || `HTTP ${res.status}`);
        if (res.status === 429 || res.status >= 500) coolKey(pool, idx, parseRetryAfterMs(res.headers));
        else coolKey(pool, idx, pool.defaultCooldownMs);
        continue;
      }
      const answer = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
      let out = '';
      if (typeof answer === 'string') out = answer;
      else if (Array.isArray(answer)) {
        out = answer.map((p: any) => (typeof p === 'string' ? p : (p?.text || ''))).join('');
      }
      if (!out.trim()) {
        lastStatus = 502;
        lastDetail = 'empty answer';
        coolKey(pool, idx, 60000);
        continue;
      }
      pool.cooldownUntil[idx] = 0;
      return { ok: true, text: out, status: 200, detail: '', triedKeys };
    } catch (e: any) {
      const isTimeout = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      lastStatus = 0;
      lastDetail = isTimeout ? 'timeout' : 'network error';
      coolKey(pool, idx, 60000);
    }
  }
  return { ok: false, status: lastStatus || 429, detail: lastDetail, triedKeys };
}

// Read numbered server keys in order (1 to 5). Blank or missing entries are
// skipped. Order is kept.
export function numberedKeys(env: Record<string, string | undefined>, prefix: string): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const v = (env[`${prefix}_${i}`] || '').trim();
    if (v) out.push(v);
  }
  return out;
}

// Read the server pool from the environment. Empty means that step is off.
// Numbered keys (UnoRouter_1..5), joined UNOROUTER_KEYS and UNOROUTER_KEYS_1..5
// are all accepted, in that order, up to 5 keys.
export function poolsFromEnv(env: Record<string, string | undefined>): KeyPool[] {
  const pools: KeyPool[] = [];
  const unoKeys = [
    ...numberedKeys(env, 'UnoRouter'),
    ...parseKeys(env.UNOROUTER_KEYS),
    ...numberedKeys(env, 'UNOROUTER'),
  ].filter((k, i, arr) => arr.indexOf(k) === i).slice(0, 5);
  if (unoKeys.length > 0) {
    pools.push(makePool(
      'step3',
      'https://api.unorouter.com/v1',
      (env.UNOROUTER_MODEL || ['gp','t-oss-120b:free'].join('')).trim(),
      unoKeys,
      60000,
    ));
  }
  return pools;
}
