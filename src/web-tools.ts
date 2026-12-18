// Server-side web tools for the universal syllabus finder.
// Shared by the Express dev/prod server. Used only on the server, never
// bundled into the browser app. Searches the web and reads real pages as
// plain text. No API key is needed.

export interface SearchResult {
  title: string;
  url: string;
}

function decodeHtml(s: string): string {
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

function stripTags(s: string): string {
  return decodeHtml(String(s || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function decodeBingUrl(href: string): string {
  let u = String(href || '');
  try {
    if (u.startsWith('//')) u = 'https:' + u;
    if (/bing\.com\/ck\/a/i.test(u)) {
      const m = u.match(/[?&]u=a1([^&]+)/i);
      if (m) {
        let b = m[1].replace(/-/g, '+').replace(/_/g, '/');
        while (b.length % 4) b += '=';
        u = Buffer.from(b, 'base64').toString('utf8');
      }
    }
  } catch {}
  return u;
}

function parseBingResults(html: string): SearchResult[] {
  const out: SearchResult[] = [];
  const seen = new Set<string>();
  const h2Re = /<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>/gi;
  let m: RegExpExecArray | null;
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

function parseSeznamResults(html: string): SearchResult[] {
  const out: SearchResult[] = [];
  const seen = new Set<string>();
  const re = /<a[^>]*href="(https?:\/\/[^"]+)"[^>]*data-l-id[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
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

async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

const SEARCH_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml',
  'Accept-Language': 'en-US,en;q=0.9',
};

async function searchSeznam(q: string): Promise<SearchResult[]> {
  const res = await fetchWithTimeout(
    'https://search.seznam.cz/?q=' + encodeURIComponent(q.slice(0, 220)),
    { headers: SEARCH_HEADERS },
    10000,
  );
  if (!res.ok) return [];
  return parseSeznamResults(await res.text());
}

async function searchBing(q: string): Promise<SearchResult[]> {
  const res = await fetchWithTimeout(
    'https://www.bing.com/search?q=' + encodeURIComponent(q.slice(0, 220)) + '&setlang=en&count=12',
    { headers: SEARCH_HEADERS },
    10000,
  );
  if (!res.ok) return [];
  return parseBingResults(await res.text());
}

async function searchWikipedia(q: string): Promise<SearchResult[]> {
  const res = await fetchWithTimeout(
    'https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=5&srsearch=' + encodeURIComponent(q.slice(0, 200)),
    { headers: { 'User-Agent': 'IntelliSheet/1.0 (syllabus finder)' } },
    7000,
  );
  if (!res.ok) return [];
  const data: any = await res.json();
  const hits = data?.query?.search || [];
  return hits.map((h: any) => ({
    title: String(h.title || ''),
    url: 'https://en.wikipedia.org/wiki/' + encodeURIComponent(String(h.title || '').replace(/ /g, '_')),
  }));
}

function searchTokens(q: string): string[] {
  return Array.from(
    new Set(
      String(q || '')
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length > 2),
    ),
  );
}

function resultScore(r: SearchResult, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const hay = (r.title + ' ' + r.url).toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (hay.includes(t)) score += 1;
  }
  return score;
}

// Runs several keyless search engines in parallel, merges the results,
// drops off-topic hits and removes duplicates.
export async function webSearch(q: string): Promise<SearchResult[]> {
  if (!q || !q.trim()) return [];
  const query = q.trim();
  const tokens = searchTokens(query);
  const settled = await Promise.allSettled([
    searchSeznam(query),
    searchBing(query),
    searchWikipedia(query),
  ]);

  const all: SearchResult[] = [];
  let wikiFallback: SearchResult[] = [];
  settled.forEach((s, i) => {
    if (s.status !== 'fulfilled') return;
    const list = s.value || [];
    if (i === 2) wikiFallback = list;
    for (const r of list) all.push(r);
  });

  const seen = new Set<string>();
  const unique: SearchResult[] = [];
  for (const r of all) {
    const key = r.url.split('#')[0].replace(/\/+$/, '').toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(r);
  }

  const scored = unique
    .map((r, i) => ({ r, score: resultScore(r, tokens), i }))
    .filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  const out = scored.slice(0, 12).map((x) => x.r);
  if (out.length > 0) return out;
  return wikiFallback.slice(0, 5);
}

function isPrivateHost(host: string): boolean {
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

function htmlToText(html: string): string {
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
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function extractLinks(html: string, base: string): SearchResult[] {
  const out: SearchResult[] = [];
  const seen = new Set<string>();
  const re = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) && out.length < 80) {
    const href = decodeHtml(m[1]).trim();
    if (!href || /^(javascript:|mailto:|tel:|#)/i.test(href)) continue;
    let url = '';
    try {
      url = new URL(href, base).href;
    } catch {
      continue;
    }
    if (!/^https?:\/\//i.test(url)) continue;
    url = url.split('#')[0];
    if (seen.has(url)) continue;
    const title = stripTags(m[2]).slice(0, 160);
    seen.add(url);
    out.push({ title: title || url, url });
  }
  return out;
}

export interface ReadPageResult {
  url: string;
  title: string;
  text: string;
  links?: SearchResult[];
}

function isPdfUrl(u: URL, ctype = ''): boolean {
  return /\.pdf(\?|#|$)/i.test(u.pathname + u.search) || /application\/pdf/i.test(ctype);
}

async function readViaJina(target: URL): Promise<ReadPageResult | { error: string; status: number }> {
  let res: Response;
  try {
    res = await fetchWithTimeout('https://r.jina.ai/' + target.href, { headers: { Accept: 'text/plain' } }, 25000);
  } catch {
    return { error: 'Could not read page', status: 502 };
  }
  if (!res.ok) return { error: 'Page replied ' + res.status, status: 502 };
  let raw = '';
  try {
    raw = await res.text();
  } catch {
    return { error: 'Could not read page', status: 502 };
  }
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

export async function readWebPage(rawUrl: string): Promise<ReadPageResult | { error: string; status: number }> {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return { error: 'Bad URL', status: 400 };
  }
  if (target.protocol !== 'http:' && target.protocol !== 'https:') return { error: 'Bad URL', status: 400 };
  if (isPrivateHost(target.hostname)) return { error: 'Blocked host', status: 400 };

  // PDF files (official syllabus PDFs are common) are converted to text.
  if (isPdfUrl(target)) return readViaJina(target);

  let res: Response;
  try {
    res = await fetchWithTimeout(
      target.href,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        redirect: 'follow',
      },
      14000,
    );
  } catch {
    return { error: 'Could not read page', status: 502 };
  }
  if (!res.ok) return { error: 'Page replied ' + res.status, status: 502 };

  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (/application\/pdf/i.test(ctype)) return readViaJina(target);
  if (ctype && !/html|text\/plain|xml/.test(ctype)) return { error: 'Not a readable page', status: 415 };

  let html = '';
  try {
    html = await res.text();
  } catch {
    return { error: 'Could not read page', status: 502 };
  }
  html = html.slice(0, 3000000);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 200) : target.hostname;
  const text = htmlToText(html).slice(0, 16000);
  if (text.length < 60) return { error: 'Page has no readable text', status: 422 };

  const finalUrl = res.url || target.href;
  const links = extractLinks(html, finalUrl);
  return { url: finalUrl, title, text, links };
}
