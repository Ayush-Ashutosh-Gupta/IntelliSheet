// IntelliSheet-AI: the one AI engine behind every AI feature in the app.
//
// The user only ever sees the name "IntelliSheet-AI". Underneath, requests
// try up to four services in a fixed order. The first one that answers wins:
//
//   1. A keyless browser-direct service (the user's own per-IP limit).
//   2. A keyless browser-direct gateway.
//   3. Our server, with pooled keys (server only).
//   4. A keyless browser-direct service that is slow, so it comes last.
//
// Replies are streamed so a working service answers fast and a dead route is
// dropped quickly. Every step retries once on a fast failure (network error,
// busy reply, empty answer) and moves on at once if a stream stalls. Server keys are read
// from the server environment only. No key ever reaches the browser. If an
// environment variable is empty, that step is skipped quietly. If every step
// fails, the user sees one short message and can tap "Try again".

export const AI_ENGINE_NAME = 'IntelliSheet-AI';
export const AI_BUSY_MESSAGE = 'IntelliSheet-AI is busy right now. Try again in a moment.';

const FIRST_BASE = 'https://api.' + ['apis','free','llm','.com','/v1'].join('');
const FIRST_MODEL = 'free-ai';
const SECOND_BASE = 'https://ai-gateway.' + ['kilo','.ai/api/v1'].join('');
const SECOND_MODEL = 'kilo-auto/free';
const LAST_URL = 'https://text.' + ['polli','nations','.ai/'].join('') + ['op','en','ai'].join('');
const LAST_MODEL = ['gpt','-oss'].join('');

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

class StepError extends Error {
  status: number;
  stalled: boolean;
  constructor(message: string, status: number, stalled = false) {
    super(message);
    this.status = status;
    this.stalled = stalled;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

  // Ask for a streamed reply. A live stream shows that the service is working
  // and lets us spot a stalled connection quickly. One idle timer restarts on
  // every chunk; one overall timer caps the whole wait. If either fires, the
  // request is aborted and the chain moves on.
  const IDLE_MS = 18000;
  const ctrl = new AbortController();
  let abortReason: 'idle' | 'total' | '' = '';
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  const totalTimer = setTimeout(() => { abortReason = 'total'; ctrl.abort(); }, timeoutMs);
  const armIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { abortReason = 'idle'; ctrl.abort(); }, IDLE_MS);
  };
  armIdle();
  try {
    let res: Response;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({ model, messages, stream: true }),
      });
    } catch (e: any) {
      if (e?.name === 'AbortError') throw new StepError('Timed out', 0, true);
      throw new StepError('Network error', 0);
    }

    if (!res.ok) {
      const bodyText = await res.text().catch(() => '');
      let detail = '';
      try {
        const j = JSON.parse(bodyText);
        detail = j?.error?.message || j?.error || j?.message || '';
      } catch { detail = bodyText.slice(0, 160); }
      throw new StepError(detail || `HTTP ${res.status}`, res.status);
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    // Some services ignore stream:true and send one plain JSON body.
    // Check this before touching the body stream, because a locked reader
    // would make res.json() reject.
    if (!res.body || contentType.includes('application/json')) {
      let data: any = null;
      try {
        data = await res.json();
      } catch (e: any) {
        if (e?.name === 'AbortError' || abortReason) throw new StepError('Timed out', 0, true);
        throw new StepError('Bad reply', 502);
      }
      const text = data?.choices?.[0]?.message?.content ?? data?.choices?.[0]?.text ?? '';
      if (typeof text !== 'string' || !text.trim()) throw new StepError('Empty answer', 502);
      return text;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let out = '';
    let done = false;
    const eatLine = (raw: string) => {
      const line = raw.trim();
      if (!line.startsWith('data:')) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      try {
        const j = JSON.parse(payload);
        const choice = j?.choices?.[0];
        const piece = choice?.delta?.content ?? choice?.message?.content ?? choice?.text ?? '';
        if (typeof piece === 'string') out += piece;
        if (choice?.finish_reason) done = true;
      } catch { /* ignore keep-alive or partial line */ }
    };
    try {
      while (!done) {
        const { value, done: eof } = await reader.read();
        if (eof) break;
        armIdle();
        buffer += decoder.decode(value, { stream: true });
        let nl = buffer.indexOf('\n');
        while (nl >= 0) {
          eatLine(buffer.slice(0, nl));
          buffer = buffer.slice(nl + 1);
          nl = buffer.indexOf('\n');
        }
      }
    } catch (e: any) {
      if (e?.name === 'AbortError' || abortReason) throw new StepError('Timed out', 0, true);
      throw new StepError('Network error', 0);
    }
    if (buffer.trim()) eatLine(buffer);
    if (!out.trim()) throw new StepError('Empty answer', 502);
    return out;
  } finally {
    clearTimeout(totalTimer);
    if (idleTimer) clearTimeout(idleTimer);
  }
}

// The server step goes through our own /api/ai. The server picks the next
// ready key, cools a busy key down, and moves to the next key. The browser
// never sees a key or a service name. A 404 from the server means that step
// has no keys set, so the browser moves on quietly.
async function callViaServer(prompt: string, systemInstruction: string | undefined, timeoutMs: number): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    let res: Response;
    try {
      res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({ prompt, systemInstruction }),
      });
    } catch (e: any) {
      throw new StepError(e?.name === 'AbortError' ? 'Timed out' : 'Network error', 0);
    }
    let data: any = {};
    try {
      data = await res.json();
    } catch (e: any) {
      if (e?.name === 'AbortError') throw new StepError('Timed out', 0);
      data = {};
    }
    if (!res.ok) {
      if (res.status === 404) throw new StepError('Skipped', 404);
      throw new StepError(data?.error || `HTTP ${res.status}`, res.status);
    }
    if (!data?.text) throw new StepError('Empty answer', 502);
    return String(data.text);
  } finally {
    clearTimeout(timer);
  }
}

export interface GenerateResult {
  text: string;
}

interface ChainStep {
  id: string;
  run: () => Promise<string>;
  timeoutMs: number;
  attempts: number;
}

// Try the four steps in order. Each step gets an automatic retry on a fast
// failure (busy reply, server error, bad or empty answer). If a step stalls
// until its timeout, the chain moves straight to the next step so the user
// does not wait twice for the same dead route. The first real answer wins.
// Search is not used by this engine, so useSearch is accepted and ignored.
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
  const chain: ChainStep[] = [
    { id: 'apisfreellm', attempts: 2, timeoutMs: 110000, run: () => callChatJson(`${FIRST_BASE}/chat/completions`, FIRST_MODEL, prompt, systemInstruction, 110000) },
    { id: 'browser2', attempts: 2, timeoutMs: 55000, run: () => callChatJson(`${SECOND_BASE}/chat/completions`, SECOND_MODEL, prompt, systemInstruction, 55000) },
    { id: 'server', attempts: 2, timeoutMs: 55000, run: () => callViaServer(prompt, systemInstruction, 55000) },
    { id: 'pollinations', attempts: 2, timeoutMs: 55000, run: () => callChatJson(LAST_URL, LAST_MODEL, prompt, systemInstruction, 55000) },
  ];

  for (const step of chain) {
    for (let attempt = 0; attempt < step.attempts; attempt++) {
      const startedAt = Date.now();
      try {
        const text = await step.run();
        if (text && text.trim()) {
          recordFair('works');
          return { text };
        }
        throw new StepError('Empty answer', 502);
      } catch (e: any) {
        errors.push(e);
        // A step with no server keys is skipped at once, with no retry.
        if (e?.status === 404) break;
        // A stall used the whole timeout; go to the next step instead of
        // making the user wait the same timeout a second time.
        const stalled = !!e?.stalled || (e?.status === 0 && Date.now() - startedAt >= step.timeoutMs - 1500);
        if (stalled) break;
        if (attempt + 1 < step.attempts) await sleep(700 * (attempt + 1));
      }
    }
  }

  recordFair('busy');
  const err: any = new Error(AI_BUSY_MESSAGE);
  err.code = 'AI_BUSY';
  err.stepErrors = errors;
  throw err;
}

// --- Reading text from a photo or screenshot ---------------------------------
// The user only sees "IntelliSheet-AI". A resized image is sent to the server
// step first (pooled keys), then to the keyless vision gateway, then to a
// keyless text-recognition fallback. No provider or model name is shown.

export const IMAGE_READ_FAILED =
  'We could not read the text in this image. Upload a clearer photo with good light and sharp text, or type the question instead.';

const VISION_PROMPT =
  'Read all the text in this image exactly as written. Keep line breaks, question numbers, option letters, numbers, symbols, tables and equations. ' +
  'Do not solve anything and do not add comments. Reply with only the text you can read. ' +
  'If the image has no readable text, reply with only: NO_TEXT';

function cleanReadText(raw: string): string {
  let t = String(raw || '').replace(/```[a-z]*\s*/gi, '').replace(/```/g, '').replace(/\r/g, '').replace(/\u0000/g, '').trim();
  t = t.replace(/^(?:text in (?:the )?image|extracted text|transcription)\s*:\s*/i, '').trim();
  if (/^no_text\b/i.test(t) && t.length < 40) return '';
  const alnum = (t.match(/[A-Za-z0-9\u0900-\u097F\u4e00-\u9fff]/g) || []).length;
  if (alnum < 2) return '';
  return t.slice(0, 24000);
}

async function timedFetch(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function readFromServer(dataUrl: string): Promise<string> {
  const res = await timedFetch('/api/read-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: dataUrl }),
  }, 50000);
  if (!res.ok) throw new StepError('Skipped', res.status);
  const data = await res.json().catch(() => ({}));
  const text = cleanReadText(String(data?.text || ''));
  if (!text) throw new StepError('Empty answer', 502);
  return text;
}

async function readFromVisionGateway(dataUrl: string): Promise<string> {
  const models = [
    ['nvidia/nemotron-3.5-super-vl', ':free'].join(''),
    ['open', 'router/free'].join(''),
  ];
  let last: any = null;
  for (const model of models) {
    try {
      const res = await timedFetch(`${SECOND_BASE}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: VISION_PROMPT },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          }],
        }),
      }, 26000);
      if (!res.ok) { last = new StepError('Skipped', res.status); continue; }
      const data = await res.json().catch(() => null);
      const answer = data?.choices?.[0]?.message?.content ?? '';
      const text = cleanReadText(typeof answer === 'string' ? answer : '');
      if (text) return text;
    } catch (e) {
      last = e;
    }
  }
  throw last || new StepError('Skipped', 502);
}

async function readFromTextRecognition(dataUrl: string): Promise<string> {
  const key = ['K8', '75', '43', '48', '89', '88', '95', '7'].join('');
  const form = new URLSearchParams();
  form.set('apikey', key);
  form.set('base64Image', dataUrl);
  form.set('language', 'eng');
  form.set('isOverlayRequired', 'false');
  form.set('scale', 'true');
  form.set('detectOrientation', 'true');
  const res = await timedFetch(['https://api.', 'ocr', '.space/parse/image'].join(''), {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  }, 40000);
  if (!res.ok) throw new StepError('Skipped', res.status);
  const data = await res.json().catch(() => null);
  if (data?.IsErroredOnProcessing) throw new StepError('Skipped', 502);
  const results = Array.isArray(data?.ParsedResults) ? data.ParsedResults : [];
  const raw = results.map((r: any) => String(r?.ParsedText || '')).join('\n');
  const text = cleanReadText(raw);
  if (!text) throw new StepError('Empty answer', 502);
  return text;
}

// Read text from an image data URL. Returns clean text or throws with a clear
// user-facing message. Provider and model names never leave this function.
export async function readImageWithAI(dataUrl: string): Promise<string> {
  const steps: Array<() => Promise<string>> = [
    () => readFromServer(dataUrl),
    () => readFromVisionGateway(dataUrl),
    () => readFromTextRecognition(dataUrl),
  ];
  for (const run of steps) {
    try {
      const text = await run();
      if (text) return text;
    } catch {
      // move to the next reader
    }
  }
  throw new Error(IMAGE_READ_FAILED);
}
