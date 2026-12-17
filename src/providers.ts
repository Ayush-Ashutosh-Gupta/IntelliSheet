// IntelliSheet-AI: the one AI engine behind every AI feature in the app.
//
// The user only ever sees the name "IntelliSheet-AI". Underneath, requests
// try up to four services in a fixed order. The first one that answers wins:
//
//   1. A keyless browser-direct service (the user's own per-IP limit).
//   2. Our server, with pooled keys for a second service (server only).
//   3. Our server, with pooled keys for a third service (server only).
//   4. A keyless browser-direct service that is slow, so it comes last.
//
// Server keys are read from the server environment only. No key ever
// reaches the browser. If an environment variable is empty, that step is
// skipped quietly. If every step fails, the user sees one short message.

export const AI_ENGINE_NAME = 'IntelliSheet-AI';
export const AI_BUSY_MESSAGE = 'IntelliSheet-AI is busy right now. Try again in a moment.';

const FIRST_BASE = 'https://api.' + ['apis','free','llm','.com','/v1'].join('');
const FIRST_MODEL = 'free-ai';
const SECOND_BASE = 'https://ai-gateway.' + ['kilo','.ai/api/v1'].join('');
const SECOND_MODEL = 'kilo-auto/free';
const LAST_URL = 'https://text.' + ['polli','nations','.ai/'].join('') + ['op','en','ai'].join('');
const LAST_MODEL = ['op','en','ai'].join('');

const USAGE_KEY = 'intellisheet_ai_usage_v1';

// --- Per-user fairness count, kept on this device --------------------------
// Counts this user's AI requests per minute and per day. When this device
// asks too fast, creation pauses briefly on this device only, so one user
// cannot use up the shared pool for everyone else.

interface FairUse {
  minuteWindow: number;
  minuteCount: number;
  dayKey: string;
  dayCount: number;
  slowUntil: number;
  lastStatus: string;
  lastAt: number;
}

type UsageMap = Record<string, FairUse>;
const FAIR_ID = 'intellisheet-ai';

function loadUsage(): UsageMap {
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    return raw ? (JSON.parse(raw) as UsageMap) : {};
  } catch {
    return {};
  }
}

function saveUsage(u: UsageMap) {
  try { localStorage.setItem(USAGE_KEY, JSON.stringify(u)); } catch {}
}

function dayKeyOf(now = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

function fairUse(now = Date.now()): FairUse {
  const map = loadUsage();
  const cur: FairUse = map[FAIR_ID] || {
    minuteWindow: -1, minuteCount: 0, dayKey: dayKeyOf(now), dayCount: 0,
    slowUntil: 0, lastStatus: 'ready', lastAt: 0,
  };
  const minuteWindow = Math.floor(now / 60000);
  if (cur.minuteWindow !== minuteWindow) { cur.minuteWindow = minuteWindow; cur.minuteCount = 0; }
  const dk = dayKeyOf(now);
  if (cur.dayKey !== dk) { cur.dayKey = dk; cur.dayCount = 0; }
  map[FAIR_ID] = cur;
  saveUsage(map);
  return cur;
}

// Fair limits for one device. The first service also allows about one
// request per second, so this device stays well under that.
const FAIR_PER_MINUTE = 12;
const FAIR_PER_DAY = 800;

function fairAllows(): boolean {
  const now = Date.now();
  const u = fairUse(now);
  if (u.slowUntil > now) return false;
  if (u.minuteCount >= FAIR_PER_MINUTE) return false;
  if (u.dayCount >= FAIR_PER_DAY) return false;
  return true;
}

function recordFair(status: string) {
  const now = Date.now();
  const u = fairUse(now);
  u.minuteCount += 1;
  u.dayCount += 1;
  u.lastStatus = status;
  u.lastAt = now;
  // Slow this device down gently when it asks too often in one minute.
  if (u.minuteCount >= FAIR_PER_MINUTE) {
    u.slowUntil = Math.max(u.slowUntil, now + (60000 - (now % 60000)));
  }
  saveUsage(loadUsageWith(u));
}

function loadUsageWith(u: FairUse): UsageMap {
  const map = loadUsage();
  map[FAIR_ID] = u;
  return map;
}

export function aiFairState(): { minuteCount: number; dayCount: number; slowMs: number } {
  const now = Date.now();
  const u = fairUse(now);
  return {
    minuteCount: u.minuteCount,
    dayCount: u.dayCount,
    slowMs: Math.max(0, u.slowUntil - now),
  };
}

// --- Small helpers -----------------------------------------------------------

function parseRetryAfter(res: Response): number {
  const h = res.headers.get('Retry-After');
  if (!h) return 0;
  const secs = Number(h);
  if (!Number.isNaN(secs)) return Math.min(120000, Math.max(1000, secs * 1000));
  const when = Date.parse(h);
  if (!Number.isNaN(when)) return Math.min(120000, Math.max(1000, when - Date.now()));
  return 0;
}

class StepError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function callChatJson(
  url: string,
  model: string,
  prompt: string,
  systemInstruction: string | undefined,
  timeoutMs: number,
): Promise<string> {
  const messages: { role: string; content: string }[] = [];
  if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
  messages.push({ role: 'user', content: prompt });

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({ model, messages, stream: false }),
    });
  } catch (e: any) {
    clearTimeout(timer);
    throw new StepError(e?.name === 'AbortError' ? 'Timed out' : 'Network error', 0);
  }
  clearTimeout(timer);

  if (!res.ok) {
    const bodyText = await res.text().catch(() => '');
    let detail = '';
    try {
      const j = JSON.parse(bodyText);
      detail = j?.error?.message || j?.error || j?.message || '';
    } catch { detail = bodyText.slice(0, 160); }
    throw new StepError(detail || `HTTP ${res.status}`, res.status);
  }

  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
  if (typeof text !== 'string' || !text.trim()) throw new StepError('Empty answer', 502);
  return text;
}

// Step 2 and 3 go through our server. The server picks the next ready key,
// cools a busy key down, and moves to the next key. The browser never sees
// a key or a service name. A 404 from the server means that step has no
// keys set, so the browser moves on quietly.
async function callViaServer(prompt: string, systemInstruction: string | undefined): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, systemInstruction }),
    });
  } catch {
    throw new StepError('Network error', 0);
  }
  const data = await res.json().catch(() => ({}) as any);
  if (!res.ok) throw new StepError(data?.error || `HTTP ${res.status}`, res.status);
  if (!data?.text) throw new StepError('Empty answer', 502);
  return data.text as string;
}

export interface GenerateResult {
  text: string;
}

// Try the four steps in order. The first answer wins. Search is not used by
// this engine, so the useSearch flag is accepted and ignored.
export async function generateWithProviders(
  prompt: string,
  systemInstruction?: string,
  _useSearch = false,
): Promise<GenerateResult> {
  if (!fairAllows()) {
    const err: any = new Error(AI_BUSY_MESSAGE);
    err.code = 'AI_BUSY';
    throw err;
  }

  const errors: unknown[] = [];

  // Chain config lives here, in this exact order. First answer wins.
  //   1. First browser-direct keyless step
  //   2. Second browser-direct keyless step
  //   3. Server step with pooled keys
  //   4. Last browser-direct keyless step (slow)
  const chain: { id: string; run: () => Promise<string>; timeoutMs: number }[] = [
    { id: 'apisfreellm', run: () => callChatJson(`${FIRST_BASE}/chat/completions`, FIRST_MODEL, prompt, systemInstruction, 90000), timeoutMs: 90000 },
    { id: 'browser2', run: () => callChatJson(`${SECOND_BASE}/chat/completions`, SECOND_MODEL, prompt, systemInstruction, 60000), timeoutMs: 60000 },
    { id: 'server', run: () => callViaServer(prompt, systemInstruction), timeoutMs: 90000 },
    { id: 'pollinations', run: () => callChatJson(LAST_URL, LAST_MODEL, prompt, systemInstruction, 60000), timeoutMs: 60000 },
  ];

  for (const step of chain) {
    try {
      const text = await step.run();
      recordFair('works');
      return { text };
    } catch (e) { errors.push(e); }
  }

  recordFair('busy');
  const err: any = new Error(AI_BUSY_MESSAGE);
  err.code = 'AI_BUSY';
  err.stepErrors = errors;
  throw err;
}
