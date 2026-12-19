// Universal syllabus finder.
//
// Works for any board, university, course or exam. It searches the web for
// official syllabus pages for the student's track, reads the real pages,
// and builds the subject and chapter list from them. Every source it used
// is returned so the app can show the links. When no official syllabus is
// found online it writes a general outline instead, clearly marked as such.
//
// All AI work goes through IntelliSheet-AI (see providers.ts). Search and
// page reading use the server's keyless /api/web routes.

import { AI_BUSY_MESSAGE, generateWithProviders } from './providers';
import {
  branchesFor,
  catalogueOfferings,
  SCHOOL_GRADES,
  yearsForProgramme,
  type CatalogueOfferings,
  type CatalogueProgramme,
  type Level,
  type SyllabusSubject,
  type Track,
} from './syllabus';

export interface SyllabusSource {
  title: string;
  url: string;
}

export interface SyllabusBuildResult {
  subjects: SyllabusSubject[];
  sources: SyllabusSource[];
  mode: 'web' | 'outline';
}

interface SearchResult {
  title: string;
  url: string;
}

interface ReadPage {
  url: string;
  title: string;
  text: string;
  links?: SearchResult[];
}

const WEB_SYSTEM = 'You build accurate school and university syllabuses from real web pages. Reply with JSON only.';
const OUTLINE_SYSTEM = 'You write clear general outline syllabuses for students. Reply with JSON only.';
const SYLLABUS_SOFT_ERROR = 'IntelliSheet-AI could not build your syllabus right now. Try again in a moment. Your current syllabus is still saved.';

// --- Small fetch helpers ----------------------------------------------------

async function getJSON(url: string): Promise<any | null> {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function searchWeb(query: string): Promise<SearchResult[]> {
  const data = await getJSON('/api/web/search?q=' + encodeURIComponent(query));
  const raw = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
  const out: SearchResult[] = [];
  for (const item of raw) {
    const url = typeof item?.url === 'string' ? item.url.trim() : '';
    if (!/^https?:\/\//i.test(url)) continue;
    const title = String(item?.title || url).replace(/\s+/g, ' ').trim();
    out.push({ title: title || url, url });
  }
  return out;
}

async function readPage(url: string, fallbackTitle: string): Promise<ReadPage | null> {
  const data = await getJSON('/api/web/read?url=' + encodeURIComponent(url));
  if (!data || typeof data.text !== 'string') return null;
  const text = data.text.replace(/\r/g, '').trim();
  if (text.length < 60) return null;
  const links: SearchResult[] = [];
  if (Array.isArray(data.links)) {
    for (const l of data.links) {
      const lu = typeof l?.url === 'string' ? l.url.trim() : '';
      if (!/^https?:\/\//i.test(lu)) continue;
      links.push({ title: String(l?.title || lu).replace(/\s+/g, ' ').trim().slice(0, 160), url: lu });
      if (links.length >= 80) break;
    }
  }
  return {
    url: typeof data.url === 'string' && /^https?:\/\//i.test(data.url) ? data.url : url,
    title: String(data.title || fallbackTitle || url).replace(/\s+/g, ' ').slice(0, 200),
    text,
    links,
  };
}

// --- Search query + ranking -------------------------------------------------

const STOP_WORDS = new Set([
  'the', 'of', 'and', 'for', 'in', 'at', 'to', 'a', 'an',
  'board', 'university', 'school', 'college', 'institute', 'grade', 'class',
  'semester', 'year', 'course', 'degree', 'programme', 'program', 'studies',
]);

function tokensOf(text: string): string[] {
  return String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

/** Joins text parts and removes repeated words (e.g. "CBSE CBSE"). */
function uniqueWords(parts: string[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    for (const word of String(part || '').split(/\s+/)) {
      const key = word.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(word);
    }
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

/** Search queries, most specific first. */
export function buildSearchQueries(track: Partial<Track>): string[] {
  const institute = (track.institute || '').trim();
  const programme = (track.programme || '').trim();
  const year = (track.year || '').trim();
  const focus = (track.branch || track.specialisation || track.stream || '').trim();
  const country = track.country && track.country !== 'India' ? track.country : '';

  const queries = [
    uniqueWords([institute, programme, focus, year, 'syllabus']),
    uniqueWords([institute, programme, focus, year, 'syllabus curriculum subjects']),
    uniqueWords([institute || programme, programme !== institute ? programme : '', year, 'official syllabus', country]),
  ].filter(Boolean);
  return Array.from(new Set(queries)).slice(0, 3);
}

const BLOCK_HOST = /(youtube\.com|youtu\.be|facebook\.com|instagram\.com|twitter\.com|x\.com|tiktok\.com|pinterest\.|linkedin\.com|reddit\.com|quora\.com|amazon\.|flipkart\.|scribd\.com|coursehero\.com|studocu\.com|slideshare\.net|wikipedia\.org|wikihow\.com|blogspot\.|wordpress\.com|medium\.com)/i;
const OFFICIAL_HOST = /(\.gov|\.gov\.[a-z]{2}|\.go\.[a-z]{2}|\.nic\.in|\.ac\.[a-z]{2}|\.edu(\.[a-z]{2})?|\.res\.in|\.ernet\.in)$/i;
const LOW_QUALITY = /(byjus\.|vedantu\.|toppr\.|shaalaa\.|testbook\.|sarthaks\.|learncbse\.|tutorialspoint\.|javatpoint\.|geeksforgeeks\.|brainly\.|questionpaper|samplepaper|previous.?year|admit.?card|results?\.|admission|coaching|careers360|shiksha\.com|collegedunia|getmyuni)/i;
const SYLLABUS_WORDS = ['syllabus', 'curriculum', 'scheme of study', 'scheme of examination', 'course structure', 'course outline', 'subject list', 'subjects', 'topics'];

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return '';
  }
}

/**
 * Ranks search results for the student's track. Official education domains
 * come first, pages that mention the institute/programme/year and words like
 * "syllabus" come next, and social, video, quiz and paper-mill sites are
 * dropped. Direct PDF links are kept because official syllabus files are
 * read through the page reader. Archive and office files are skipped.
 */
export function rankSyllabusResults(results: SearchResult[], track: Partial<Track>): SearchResult[] {
  const tokens = tokensOf([track.institute, track.programme, track.branch, track.year, track.stream].filter(Boolean).join(' '));
  const scored: { r: SearchResult; score: number }[] = [];
  const seen = new Set<string>();

  for (const item of results) {
    const url = String(item?.url || '').trim();
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    const host = hostOf(url);
    if (!host) continue;
    if (BLOCK_HOST.test(url)) continue;
    if (/\.(docx?|pptx?|xlsx?|zip|rar)(\?|#|$)/i.test(url)) continue;
    seen.add(url);

    const title = String(item.title || '').replace(/\s+/g, ' ').trim();
    const hay = (title + ' ' + url).toLowerCase();
    let score = 0;

    if (OFFICIAL_HOST.test(host)) score += 6;
    if (tokens.length > 0 && tokens.some((t) => hay.includes(t))) score += 3;
    const flatHost = host.replace(/[^a-z0-9]/g, '');
    if (tokens.some((t) => t.length > 3 && flatHost.includes(t.replace(/[^a-z0-9]/g, '')))) score += 2;
    if (SYLLABUS_WORDS.some((k) => hay.includes(k))) score += 3;
    if (/\b(chapters?|units?|topics?|subjects?|semesters?)\b/.test(hay)) score += 1;
    const hostSlug = host.split('.').slice(-2, -1)[0] || '';
    if (LOW_QUALITY.test(url) || LOW_QUALITY.test(title) || LOW_QUALITY.test(hostSlug)) score -= 6;

    if (score > 0) scored.push({ r: { title: title || host, url }, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((s) => s.r);
}

/**
 * Picks syllabus or curriculum links found inside the pages already read
 * (for example a university's "syllabus" index page that links the PDFs).
 */
function pickChildLinks(pages: ReadPage[], track: Partial<Track>): SearchResult[] {
  const tokens = tokensOf(
    [track.branch, track.specialisation, track.stream, track.programme, track.year].filter(Boolean).join(' '),
  ).filter((t) => t.length > 2);
  const read = new Set(pages.map((p) => p.url.split('#')[0].replace(/\/+$/, '').toLowerCase()));
  const scored: { r: SearchResult; score: number }[] = [];
  const seen = new Set<string>();

  for (const page of pages) {
    for (const link of page.links || []) {
      const url = String(link?.url || '').trim();
      const key = url.split('#')[0].replace(/\/+$/, '').toLowerCase();
      if (!/^https?:\/\//i.test(url) || !key || read.has(key) || seen.has(key)) continue;
      const host = hostOf(url);
      if (!host) continue;
      if (BLOCK_HOST.test(url)) continue;
      if (/\.(docx?|pptx?|xlsx?|zip|rar|jpe?g|png|gif|svg|mp4)(\?|#|$)/i.test(url)) continue;
      if (LOW_QUALITY.test(url) || LOW_QUALITY.test(link.title || '')) continue;
      const hay = (link.title + ' ' + url).toLowerCase();
      let score = 0;
      if (SYLLABUS_WORDS.some((k) => hay.includes(k))) score += 3;
      if (/\.pdf(\?|#|$)/i.test(url)) score += 2;
      if (tokens.some((t) => hay.includes(t))) score += 3;
      if (OFFICIAL_HOST.test(host)) score += 2;
      if (score < 3) continue;
      seen.add(key);
      scored.push({ r: { title: String(link.title || url).slice(0, 160), url }, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 3).map((s) => s.r);
}

// --- JSON parsing + normalising --------------------------------------------

function tryParse(raw: string): any | null {
  const cleaned = raw.replace(/,\s*([}\]])/g, '$1');
  try {
    return JSON.parse(cleaned);
  } catch {}
  try {
    const fixed = raw
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/,\s*([}\]])/g, '$1');
    return JSON.parse(fixed);
  } catch {}
  return null;
}

/** Pulls the first balanced JSON object or array out of a reply. */
function firstBalanced(text: string, start: number): string | null {
  const open = text[start];
  const close = open === '{' ? '}' : open === '[' ? ']' : '';
  if (!close) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Parses a JSON reply that may be wrapped in fences or extra text. */
export function parseJSONLoose(input: string): any | null {
  if (!input || typeof input !== 'string') return null;
  const s = input.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  if (!s) return null;

  const direct = tryParse(s);
  if (direct && typeof direct === 'object') return direct;

  const starts = [s.indexOf('{'), s.indexOf('[')].filter((i) => i >= 0).sort((a, b) => a - b);
  for (const start of starts) {
    const tail = s.slice(start);
    const lastOpen = start;
    if (s[lastOpen] === '{') {
      const end = tail.lastIndexOf('}');
      if (end > 0) {
        const parsed = tryParse(tail.slice(0, end + 1));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } else {
      const end = tail.lastIndexOf(']');
      if (end > 0) {
        const parsed = tryParse(tail.slice(0, end + 1));
        if (parsed && typeof parsed === 'object') return parsed;
      }
    }
    const balanced = firstBalanced(s, start);
    if (balanced) {
      const parsed = tryParse(balanced);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  }
  return null;
}

/** Turns an AI reply into clean subjects with chapters. */
export function normalizeSyllabusSubjects(raw: any, prefix: string): SyllabusSubject[] {
  const container = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
      ? raw.subjects || raw.syllabus || raw.data?.subjects || raw.course?.subjects || []
      : [];
  const list = Array.isArray(container) ? container : [];
  const out: SyllabusSubject[] = [];
  const stamp = Date.now();

  for (const item of list) {
    if (!item) continue;
    if (typeof item === 'string') {
      const name = item.replace(/\s+/g, ' ').trim();
      if (name) out.push({ id: `${prefix}-${out.length}-${stamp}`, name: name.slice(0, 90), chapters: [] });
      continue;
    }
    if (typeof item !== 'object') continue;
    const name = String(item.name || item.subject || item.title || item.course || '').replace(/\s+/g, ' ').trim();
    if (!name) continue;

    const chapters: string[] = [];
    const pushChapter = (value: any) => {
      const text = String(value || '').replace(/\s+/g, ' ').trim().slice(0, 140);
      if (text && !chapters.includes(text)) chapters.push(text);
    };
    const addChapter = (value: any) => {
      if (!value) return;
      if (typeof value === 'string' || typeof value === 'number') {
        pushChapter(value);
        return;
      }
      if (typeof value === 'object') {
        const nested = value.chapters || value.topics || value.subtopics || value.units;
        if (Array.isArray(nested) && nested.length > 0) {
          const label = value.name || value.title || value.unit || value.unitName;
          if (label) pushChapter(label);
          nested.forEach(addChapter);
          return;
        }
        pushChapter(value.name || value.title || value.chapter || value.unit || value.topic || value.text);
      }
    };

    const rawChapters = item.chapters || item.units || item.topics || item.modules || item.contents || item.syllabus || [];
    if (Array.isArray(rawChapters)) rawChapters.forEach(addChapter);
    else addChapter(rawChapters);
    if (chapters.length === 0 && Array.isArray(item.subtopics)) item.subtopics.forEach(addChapter);
    if (chapters.length === 0) continue;

    out.push({
      id: `${prefix}-${out.length}-${stamp}`,
      name: name.slice(0, 90),
      chapters: chapters.slice(0, 24),
    });
    if (out.length >= 10) break;
  }
  return out;
}

// --- AI prompts -------------------------------------------------------------

function trackLines(track: Partial<Track>): string {
  const lines: string[] = [];
  if (track.level) lines.push(`Level: ${track.level}`);
  if (track.institute) lines.push(`Institute / board: ${track.institute}`);
  if (track.programme) lines.push(`${track.level === 'school' ? 'Board / programme' : 'Degree / course / exam'}: ${track.programme}`);
  if (track.year) lines.push(`Grade / year / semester: ${track.year}`);
  if (track.stream) lines.push(`Stream: ${track.stream}`);
  if (track.branch) lines.push(`Branch: ${track.branch}`);
  if (track.specialisation) lines.push(`Specialisation: ${track.specialisation}`);
  if (track.country) lines.push(`Country: ${track.country}`);
  return lines.join('\n');
}

function buildWebPrompt(track: Partial<Track>, pages: ReadPage[]): string {
  const sourcesText = pages
    .map((p, i) => `[SOURCE ${i + 1}]\nTitle: ${p.title}\nURL: ${p.url}\n${p.text.slice(0, 4500)}`)
    .join('\n\n');
  return `The web pages below were found online for this student. Use them to build the student's real syllabus.

Student:
${trackLines(track)}

Web pages:
${sourcesText}

Task:
1. Decide if these pages contain the real syllabus, curriculum, scheme of study or subject list for this exact board, university, degree/course/exam, branch/stream and grade/year/semester.
2. Ignore menus, adverts, news, admission notices, fee pages and courses for other programmes or years.
3. If yes: set found to true, list the subjects for this grade/year/semester from the pages (usually 3 to 8), and give each subject 5 to 15 chapters or units in study order using the names from the pages.
4. If the pages are not a real syllabus for this student, or are for a different course, year or board, set found to false and return an empty subjects list.
5. usedSourceIds lists the SOURCE numbers you actually used.

Return ONLY valid JSON in this exact shape, with no markdown and no extra text:
{"found":true,"usedSourceIds":[1],"subjects":[{"name":"Subject name","chapters":["Unit 1","Unit 2"]}]}`;
}

function buildOutlinePrompt(track: Partial<Track>): string {
  return `No official syllabus page was found online for this student. Write a general outline syllabus for this student from standard curriculum knowledge for this board, university, course or exam.

Student:
${trackLines(track)}

Guidelines:
- Give 4 to 7 subjects that fit this exact level, programme, branch/stream and grade/year/semester.
- Give each subject 6 to 12 short chapters or units in a sensible teaching order, typical for this course.
- Use widely followed topics for this board, university or exam. Do not invent college-specific course codes and do not claim this is an official syllabus.

Return ONLY valid JSON in this exact shape, with no markdown and no extra text:
{"subjects":[{"name":"Subject name","chapters":["Chapter 1","Chapter 2"]}]}`;
}

async function askAI(prompt: string, system: string): Promise<string> {
  try {
    const res = await generateWithProviders(prompt, system);
    const text = (res?.text || '').trim();
    if (!text) throw new Error('empty');
    return text;
  } catch (e: any) {
    if (e?.code === 'AI_BUSY' || e?.message === AI_BUSY_MESSAGE) throw new Error(AI_BUSY_MESSAGE);
    if (e?.name === 'TypeError' || e?.message === 'Failed to fetch') throw new Error(AI_BUSY_MESSAGE);
    throw new Error(SYLLABUS_SOFT_ERROR);
  }
}

/** Asks IntelliSheet-AI for JSON and retries once if the reply is not JSON. */
async function askForJSON(prompt: string, system: string): Promise<any | null> {
  const retryNote = '\n\nYour previous reply was not valid JSON. Reply again with ONLY the JSON object, no markdown and no other text. Keep chapter names short.';
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await askAI(attempt === 0 ? prompt : prompt + retryNote, system);
    const parsed = parseJSONLoose(text);
    if (parsed) return parsed;
  }
  return null;
}

function pickSources(data: any, pages: ReadPage[]): SyllabusSource[] {
  const raw = data?.usedSourceIds || data?.usedSources || data?.sourceIds || data?.sources || [];
  const indexes: number[] = [];
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const n = typeof entry === 'number' ? entry : parseInt(String(entry || '').replace(/[^\d]/g, ''), 10);
      if (Number.isFinite(n) && n >= 1 && n <= pages.length) indexes.push(n - 1);
    }
  }
  let picked = Array.from(new Set(indexes)).map((i) => ({ title: pages[i].title || pages[i].url, url: pages[i].url }));
  if (picked.length === 0) picked = pages.map((p) => ({ title: p.title || p.url, url: p.url }));

  const seen = new Set<string>();
  const out: SyllabusSource[] = [];
  for (const src of picked) {
    if (!src.url || seen.has(src.url)) continue;
    seen.add(src.url);
    out.push({ title: String(src.title || src.url).slice(0, 160), url: src.url });
    if (out.length >= 5) break;
  }
  return out;
}

// --- Institute offerings lookup ---------------------------------------------

const INSTITUTE_SYSTEM = 'You read official school, college and university web pages and list the courses, boards and grades they offer. Reply with JSON only.';
const INSTITUTE_WORDS = ['course', 'courses', 'programme', 'programmes', 'programs', 'department', 'departments', 'faculty', 'faculties', 'admission', 'admissions', 'academic', 'academics', 'offered', 'curriculum', 'classes', 'grades', 'streams', 'degree', 'degrees', 'undergraduate', 'postgraduate'];
const FALLBACK_NOTE = 'The official course list could not be reached right now. Showing the built-in IntelliSheet list for this type of institute. You can still type any course, branch or semester by hand.';
const EMPTY_NOTE = 'No official course list was found online for this institute yet. Showing the built-in IntelliSheet list for this type of institute. You can still type any course, branch or semester by hand.';

const OFFERINGS_CACHE_MAX = 24;
const offeringsCache = new Map<string, CatalogueOfferings>();
const offeringsPending = new Map<string, Promise<CatalogueOfferings>>();

function cacheOfferings(key: string, value: CatalogueOfferings) {
  if (!offeringsCache.has(key) && offeringsCache.size >= OFFERINGS_CACHE_MAX) {
    const oldest = offeringsCache.keys().next().value;
    if (oldest !== undefined) offeringsCache.delete(oldest);
  }
  offeringsCache.set(key, value);
}

/** Drops cached institute lists so a later lookup starts fresh. */
export function clearOfferingsCache() {
  offeringsCache.clear();
  offeringsPending.clear();
}

function buildInstituteQueries(institute: string, country: string): string[] {
  const place = country && country !== 'India' ? country : '';
  const queries = [
    `${institute} courses offered`,
    `${institute} departments programmes list`,
    `${institute} admissions courses classes grades ${place}`,
  ];
  return Array.from(new Set(queries.map((q) => q.replace(/\s+/g, ' ').trim()).filter(Boolean))).slice(0, 3);
}

/** Ranks search results for an institute's own course pages. */
function rankInstituteResults(results: SearchResult[], institute: string): SearchResult[] {
  const tokens = tokensOf(institute);
  const scored: { r: SearchResult; score: number }[] = [];
  const seen = new Set<string>();

  for (const item of results) {
    const url = String(item?.url || '').trim();
    if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
    const host = hostOf(url);
    if (!host) continue;
    if (BLOCK_HOST.test(url)) continue;
    if (/\.(docx?|pptx?|xlsx?|zip|rar|jpe?g|png|gif|svg|mp4)(\?|#|$)/i.test(url)) continue;
    seen.add(url);

    const title = String(item.title || '').replace(/\s+/g, ' ').trim();
    const hay = (title + ' ' + url).toLowerCase();
    let score = 0;
    if (OFFICIAL_HOST.test(host)) score += 5;
    const flatHost = host.replace(/[^a-z0-9]/g, '');
    if (tokens.some((t) => t.length > 2 && flatHost.includes(t.replace(/[^a-z0-9]/g, '')))) score += 3;
    if (tokens.some((t) => hay.includes(t))) score += 2;
    if (INSTITUTE_WORDS.some((k) => hay.includes(k))) score += 2;
    if (LOW_QUALITY.test(url) || LOW_QUALITY.test(title)) score -= 6;
    if (score > 0) scored.push({ r: { title: title || host, url }, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 5).map((s) => s.r);
}

/** Course or department links found inside the institute pages already read. */
function pickInstituteLinks(pages: ReadPage[]): SearchResult[] {
  const read = new Set(pages.map((p) => p.url.split('#')[0].replace(/\/+$/, '').toLowerCase()));
  const scored: { r: SearchResult; score: number }[] = [];
  const seen = new Set<string>();

  for (const page of pages) {
    for (const link of page.links || []) {
      const url = String(link?.url || '').trim();
      const key = url.split('#')[0].replace(/\/+$/, '').toLowerCase();
      if (!/^https?:\/\//i.test(url) || !key || read.has(key) || seen.has(key)) continue;
      const host = hostOf(url);
      if (!host || BLOCK_HOST.test(url)) continue;
      if (/\.(docx?|pptx?|xlsx?|zip|rar|jpe?g|png|gif|svg|mp4)(\?|#|$)/i.test(url)) continue;
      if (LOW_QUALITY.test(url) || LOW_QUALITY.test(link.title || '')) continue;
      const hay = (link.title + ' ' + url).toLowerCase();
      let score = 0;
      if (INSTITUTE_WORDS.some((k) => hay.includes(k))) score += 3;
      if (OFFICIAL_HOST.test(host)) score += 1;
      if (score < 3) continue;
      seen.add(key);
      scored.push({ r: { title: String(link.title || url).slice(0, 160), url }, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 2).map((s) => s.r);
}

function buildInstitutePrompt(institute: string, country: string, levelHint: Level | undefined, pages: ReadPage[]): string {
  const sourcesText = pages
    .map((p, i) => `[SOURCE ${i + 1}]\nTitle: ${p.title}\nURL: ${p.url}\n${p.text.slice(0, 4000)}`)
    .join('\n\n');
  return `The web pages below belong to or describe an institute. List every course and grade this institute offers.

Institute: ${institute}
Country: ${country || 'India'}
Level hint: ${levelHint || 'not specified'}

Web pages:
${sourcesText}

Task:
1. Decide if these pages are about this institute. If not, set found to false and return empty lists.
2. If it is a school (grades 1 to 12): set kind to "school", list every board it follows in boards (CBSE, ICSE (CISCE), State Board, IB (International Baccalaureate), IGCSE (Cambridge), NIOS, or the named state board), and list every grade it offers in grades using the format "Grade 6", "Grade 7" up to "Grade 12". Leave programmes empty.
3. If it is a college, polytechnic, institute or university: set kind to "university", leave boards and grades empty, and list every course it offers in programmes. Include diploma, polytechnic, undergraduate and postgraduate courses (for example BTech, BSc, BCom, BA, BCA, BBA, MBBS, BEd, LLB, BPharm, BSc Nursing, MBA, MCA, MSc, MCom, MA, MD, MS, MDS, PhD). Give each programme a short official name, its branches or specialisations in branches (empty list if none), and its semesters or years in years (use "Semester 1" to "Semester 10", "Year 1" to "Year 6", "Internship", "Coursework" or "Dissertation").
4. Only list what this institute offers according to the pages. If a level hint is given, match it. Do not list courses of other institutes.
5. usedSourceIds lists the SOURCE numbers you used.

Return ONLY valid JSON in this exact shape, with no markdown and no extra text:
{"found":true,"usedSourceIds":[1],"kind":"university","boards":[],"grades":[],"programmes":[{"name":"BTech","branches":["CSE","ECE"],"years":["Semester 1","Semester 2"]}]}`;
}

function cleanList(value: any, max: number, maxLength = 80): string[] {
  const list = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,;\n]/) : [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const text = String(item ?? '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= max) break;
  }
  return out;
}

function normalizeBoard(raw: string): string {
  const text = raw.trim();
  if (/^cbse\b|central board of secondary/i.test(text)) return 'CBSE';
  if (/icse|cisce/i.test(text)) return 'ICSE (CISCE)';
  if (/^ib$|\bib\b|international baccalaureate/i.test(text)) return 'IB (International Baccalaureate)';
  if (/igcse|cambridge/i.test(text)) return 'IGCSE (Cambridge)';
  if (/^nios\b|national institute of open/i.test(text)) return 'NIOS';
  if (/^(state|state board)$/i.test(text)) return 'State Board';
  return text;
}

function normalizeGrade(raw: string): string {
  const text = raw.trim();
  const match = text.match(/(\d{1,2})/);
  if (match) {
    const n = parseInt(match[1], 10);
    if (n >= 1 && n <= 12) return `Grade ${n}`;
  }
  return text;
}

/** Turns an AI reply into clean offerings for the chips and datalists. */
export function normalizeOfferings(
  data: any,
  levelHint: Level | undefined,
  pages: ReadPage[] = [],
): CatalogueOfferings | null {
  if (!data || typeof data !== 'object') return null;
  if (data.found === false) return null;

  const kind: Level = levelHint || (data.kind === 'school' ? 'school' : 'university');
  const sources = pickSources(data, pages);

  if (kind === 'school') {
    const boards = cleanList(data.boards || data.board, 12, 60).map(normalizeBoard);
    const rawGrades = cleanList(data.grades || data.classes, 20, 40).map(normalizeGrade);
    const grades = rawGrades.filter((g) => SCHOOL_GRADES.includes(g) || /grade|class|kg|nursery|primary|secondary/i.test(g));
    const uniqueBoards = Array.from(new Set(boards));
    const uniqueGrades = Array.from(new Set(grades));
    if (uniqueBoards.length === 0 && uniqueGrades.length === 0) return null;
    return { kind, boards: uniqueBoards, grades: uniqueGrades, programmes: [], source: 'web', sources };
  }

  const rawList = Array.isArray(data.programmes)
    ? data.programmes
    : Array.isArray(data.courses)
      ? data.courses
      : Array.isArray(data.programs)
        ? data.programs
        : [];
  const programmes: CatalogueProgramme[] = [];
  const seen = new Set<string>();
  for (const item of rawList) {
    const raw = typeof item === 'string' ? { name: item } : item;
    if (!raw || typeof raw !== 'object') continue;
    const name = String(raw.name || raw.programme || raw.course || raw.degree || raw.title || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 70);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    let branches = cleanList(raw.branches || raw.branch || raw.streams || raw.specialisations || raw.majors || raw.departments, 25, 50);
    if (branches.length === 0) {
      const hinted = branchesFor(name);
      // Only borrow the short core branch list when it is small and generic.
      if (hinted.length > 0 && hinted.length <= 12) branches = hinted.slice();
    }
    let years = cleanList(raw.years || raw.semesters || raw.durations || raw.terms, 14, 40);
    if (years.length === 0) years = yearsForProgramme(name);
    programmes.push({ name, branches, years });
    if (programmes.length >= 40) break;
  }

  if (programmes.length === 0) return null;
  return { kind, boards: [], grades: [], programmes, source: 'web', sources };
}

/**
 * Looks up the courses, boards and grades an institute offers from its
 * official web pages. Falls back to the built-in catalogue, with a clear
 * note, when the web or IntelliSheet-AI cannot be reached. Never throws.
 */
export function findInstituteOfferings(
  institute: string,
  country = 'India',
  levelHint?: Level,
  onStage?: (stage: string) => void,
): Promise<CatalogueOfferings> {
  const name = (institute || '').replace(/\s+/g, ' ').trim();
  const cacheKey = `${name.toLowerCase()}|${country || 'India'}|${levelHint || ''}`;
  if (name.length < 3) {
    return Promise.resolve(catalogueOfferings(name, country, levelHint));
  }
  const cached = offeringsCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  // Two fields asking for the same institute share one lookup.
  const pending = offeringsPending.get(cacheKey);
  if (pending) return pending;

  const task = lookupInstituteOfferings(name, country, levelHint, cacheKey, onStage).finally(() => {
    offeringsPending.delete(cacheKey);
  });
  offeringsPending.set(cacheKey, task);
  return task;
}

async function lookupInstituteOfferings(
  name: string,
  country: string,
  levelHint: Level | undefined,
  cacheKey: string,
  onStage?: (stage: string) => void,
): Promise<CatalogueOfferings> {
  const report = (stage: string) => {
    try {
      onStage?.(stage);
    } catch {}
  };

  const fallback = (note: string): CatalogueOfferings => ({
    ...catalogueOfferings(name, country, levelHint),
    note,
    sources: [],
  });

  report(`Searching for ${name} courses and grades…`);
  let candidates: SearchResult[] = [];
  for (const query of buildInstituteQueries(name, country)) {
    const found = await searchWeb(query);
    if (found.length > 0) candidates = rankInstituteResults(candidates.concat(found), name);
    if (candidates.length >= 3) break;
  }
  if (candidates.length === 0) {
    report('Official website not found. Loading the built-in list…');
    return fallback(EMPTY_NOTE);
  }

  const toRead = candidates.slice(0, 4);
  report(toRead.length === 1 ? 'Reading the official website…' : `Reading the top ${toRead.length} official pages…`);
  let pages: ReadPage[] = [];
  const seen = new Set<string>();
  for (const page of await Promise.all(toRead.map((c) => readPage(c.url, c.title)))) {
    if (!page || seen.has(page.url)) continue;
    seen.add(page.url);
    pages.push(page);
  }

  const childLinks = pickInstituteLinks(pages);
  if (childLinks.length > 0) {
    report('Reading the linked course pages…');
    for (const page of await Promise.all(childLinks.map((c) => readPage(c.url, c.title)))) {
      if (!page || seen.has(page.url)) continue;
      seen.add(page.url);
      pages.push(page);
    }
  }

  if (pages.length === 0) {
    report('Official pages could not be opened. Loading the built-in list…');
    return fallback(FALLBACK_NOTE);
  }

  report(`Listing every course and grade offered by ${name}…`);
  try {
    const data = await askForJSON(buildInstitutePrompt(name, country, levelHint, pages), INSTITUTE_SYSTEM);
    const offerings = data ? normalizeOfferings(data, levelHint, pages) : null;
    if (offerings) {
      cacheOfferings(cacheKey, offerings);
      return offerings;
    }
    report('No official course list found. Loading the built-in list…');
    return fallback(EMPTY_NOTE);
  } catch {
    report('Official list could not be read. Loading the built-in list…');
    return fallback(FALLBACK_NOTE);
  }
}

// --- Main entry point -------------------------------------------------------

/**
 * Finds the syllabus online for any track. Searches the web, reads the top
 * official-looking pages and builds subjects from them. Falls back to a
 * clearly marked general outline when no official page has the syllabus.
 * Throws a clear, retry-friendly error only when IntelliSheet-AI cannot reply.
 */
export async function findSyllabusOnline(
  track: Track,
  onStage?: (stage: string) => void,
): Promise<SyllabusBuildResult> {
  const report = (stage: string) => {
    try {
      onStage?.(stage);
    } catch {}
  };

  report('Searching the web for official syllabus pages…');
  let candidates: SearchResult[] = [];
  for (const query of buildSearchQueries(track)) {
    const found = await searchWeb(query);
    if (found.length === 0) continue;
    candidates = rankSyllabusResults(candidates.concat(found), track);
    if (candidates.length >= 3) break;
  }

  let pages: ReadPage[] = [];
  if (candidates.length > 0) {
    const toRead = candidates.slice(0, 4);
    report(toRead.length === 1 ? 'Reading the top web page…' : `Reading the top ${toRead.length} web pages…`);
    const settled = await Promise.all(toRead.map((c) => readPage(c.url, c.title)));
    const seen = new Set<string>();
    for (const page of settled) {
      if (!page || seen.has(page.url)) continue;
      seen.add(page.url);
      pages.push(page);
    }

    // Follow syllabus links inside the pages read (for example an index page
    // that links the official subject PDFs).
    const childLinks = pickChildLinks(pages, track);
    if (childLinks.length > 0) {
      report('Reading the linked syllabus pages…');
      const childPages = await Promise.all(childLinks.map((c) => readPage(c.url, c.title)));
      for (const page of childPages) {
        if (!page || seen.has(page.url)) continue;
        seen.add(page.url);
        pages.push(page);
      }
    }
  }

  if (pages.length > 0) {
    report('Building subjects from the official pages…');
    const data = await askForJSON(buildWebPrompt(track, pages), WEB_SYSTEM);
    const subjects = data ? normalizeSyllabusSubjects(data, 'web') : [];
    const honest = !!data && data.found !== false;
    if (honest && subjects.length > 0) {
      const sources = pickSources(data, pages);
      if (sources.length > 0) {
        return { subjects, sources, mode: 'web' };
      }
    }
  }

  report('No official syllabus found online. Writing a general outline…');
  const outline = await askForJSON(buildOutlinePrompt(track), OUTLINE_SYSTEM);
  const outlineSubjects = outline ? normalizeSyllabusSubjects(outline, 'outline') : [];
  if (outlineSubjects.length === 0) {
    throw new Error(SYLLABUS_SOFT_ERROR);
  }
  return { subjects: outlineSubjects, sources: [], mode: 'outline' };
}
