// Server core for IntelliSheet-AI steps 2 and 3.
//
// Each step has up to 5 keys, read from the environment as a comma-separated
// list. Keys are used in turn. When a key answers 429 or 500, that key cools
// down for the time the answer asks for, or 60 seconds by default. The same
// key is never used twice in a row. Cooldowns live in memory on the server.
// If an environment variable is empty, that step is skipped quietly.

export interface KeyPool {
  name: string;
  base: string;
  model: string;
  keys: string[];
  cooldownUntil: number[];
  nextIndex: number;
  defaultCooldownMs: number;
  timeoutMs: number;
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
    timeoutMs: 90000,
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

// Try this pool's keys in turn. Stops at the first answer. A 429 or 500
// cools that key down and moves to the next key. Other errors also move to
// the next key, once each. Never tries the same key twice in a row.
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

  let lastKey = -1;
  let lastStatus = 0;
  let lastDetail = 'busy';

  for (let attempt = 0; attempt < pool.keys.length; attempt++) {
    const now = Date.now();
    const idx = pickKey(pool, lastKey, now);
    if (idx < 0) {
      lastStatus = 429;
      lastDetail = 'all keys cooling down';
      break;
    }
    lastKey = idx;
    triedKeys.push(idx);
    pool.nextIndex = (idx + 1) % pool.keys.length;

    let res: Response;
    try {
      res = await fetchFn(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pool.keys[idx]}`,
        },
        body: JSON.stringify({ model: pool.model, messages, stream: false }),
        signal: AbortSignal.timeout(pool.timeoutMs),
      });
    } catch (e: any) {
      coolKey(pool, idx, 0);
      lastStatus = 0;
      lastDetail = e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'network error';
      continue;
    }

    const text = await res.text().catch(() => '');
    let data: any = null;
    try { data = JSON.parse(text); } catch {}

    if (!res.ok) {
      const detail = data?.error?.message || data?.error || text.slice(0, 200) || `HTTP ${res.status}`;
      lastStatus = res.status;
      lastDetail = String(detail);
      if (res.status === 429 || res.status >= 500) {
        coolKey(pool, idx, parseRetryAfterMs(res.headers));
      } else {
        // Bad key or bad request: cool this key briefly and try the next.
        coolKey(pool, idx, pool.defaultCooldownMs);
      }
      continue;
    }

    const answer = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
    if (typeof answer !== 'string' || !answer.trim()) {
      coolKey(pool, idx, pool.defaultCooldownMs);
      lastStatus = 502;
      lastDetail = 'empty answer';
      continue;
    }
    pool.cooldownUntil[idx] = 0;
    return { ok: true, text: answer, status: 200, detail: '', triedKeys };
  }

  return { ok: false, status: lastStatus || 429, detail: lastDetail, triedKeys };
}

// Read numbered server keys in order (1 to 5) plus the joined list key.
// Blank or missing entries are skipped. Order is kept.
export function numberedKeys(env: Record<string, string | undefined>, prefix: string): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 5; i++) {
    const v = (env[`${prefix}_${i}`] || '').trim();
    if (v) out.push(v);
  }
  return out;
}

// Read both server pools from the environment. Empty means that step is off.
export function poolsFromEnv(env: Record<string, string | undefined>): KeyPool[] {
  const pools: KeyPool[] = [];
  const liteKeys = [...numberedKeys(env, 'LiteRouter'), ...parseKeys(env.LITEROUTER_KEYS)].slice(0, 5);
  if (liteKeys.length > 0) {
    pools.push(makePool(
      'step2',
      'https://api.literouter.com/v1',
      (env.LITEROUTER_MODEL || ['dee','pseek-flash:free'].join('')).trim(),
      liteKeys,
      60000,
    ));
  }
  const unoKeys = parseKeys(env.UNOROUTER_KEYS);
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
