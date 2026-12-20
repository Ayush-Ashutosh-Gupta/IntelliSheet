/**
 * Shared note hierarchy parser, styler and segregator.
 *
 * Reads Markdown headings and semantic markers emitted by IntelliSheet-AI,
 * classifies each heading into a consistent visual style, and splits a note
 * into labelled sections and topics. Used by the app renderer, the HTML export
 * and the history view so all three agree on structure and styling.
 */

export type NoteHeadingLevel = 1 | 2 | 3 | 4;

export type NoteSectionKey =
  | 'topics'
  | 'concepts'
  | 'table'
  | 'facts'
  | 'diagram'
  | 'graph'
  | 'examples'
  | 'pitfalls'
  | 'questions'
  | 'summary'
  | 'other';

export type NoteHeadingStyle =
  | 'title'
  | 'section'
  | 'topics'
  | 'concepts'
  | 'table'
  | 'facts'
  | 'diagram'
  | 'graph'
  | 'examples'
  | 'pitfalls'
  | 'questions'
  | 'summary'
  | 'definition'
  | 'example'
  | 'pitfall'
  | 'question'
  | 'tip'
  | 'topic'
  | 'concept'
  | 'fact'
  | 'subheading';

export type NoteSemanticKind = 'key' | 'warn' | 'example' | 'tip' | 'big' | 'summary';

export interface NoteHeading {
  level: NoteHeadingLevel;
  text: string;
  plainText: string;
  id: string;
  line: number;
  kind: 'title' | 'section' | 'subheading';
  style: NoteHeadingStyle;
  sectionKey?: NoteSectionKey;
}

export interface NoteTopic {
  id: string;
  label: string;
  plainLabel: string;
  level: NoteHeadingLevel;
  style: NoteHeadingStyle;
  line: number;
  source: 'heading' | 'list';
  sectionKey: NoteSectionKey;
}

export interface NoteSection {
  key: NoteSectionKey;
  label: string;
  style: NoteHeadingStyle;
  title: string;
  plainTitle: string;
  id: string;
  level: NoteHeadingLevel;
  startLine: number;
  endLine: number;
  content: string;
  topics: NoteTopic[];
}

export interface NoteSegregation {
  title: string;
  plainTitle: string;
  titleId: string;
  intro: string;
  sections: NoteSection[];
  topics: NoteTopic[];
  labels: string[];
  groups: { style: NoteHeadingStyle; label: string; sectionKeys: NoteSectionKey[] }[];
  stats: {
    sections: number;
    topics: number;
    words: number;
    readingMinutes: number;
  };
}

export const NOTE_SECTION_ORDER: NoteSectionKey[] = [
  'topics',
  'concepts',
  'table',
  'facts',
  'diagram',
  'graph',
  'examples',
  'pitfalls',
  'questions',
  'summary',
];

export const NOTE_SECTION_LABELS: Record<NoteSectionKey, string> = {
  topics: 'Important Topics',
  concepts: 'Key Concepts',
  table: 'Concept Table',
  facts: 'Formula Sheet and Key Facts',
  diagram: 'Concept Diagram',
  graph: 'Data Graph',
  examples: 'Worked Examples',
  pitfalls: 'Common Pitfalls and Mistakes',
  questions: 'Important Questions with Answers',
  summary: 'Quick Revision and Exam Trends',
  other: 'Overview',
};

const SECTION_MATCHERS: { key: NoteSectionKey; pattern: RegExp }[] = [
  { key: 'topics', pattern: /\bimportant topics?\b|\btopics? to (?:revise|study|cover)\b|\bsyllabus topics?\b/i },
  { key: 'table', pattern: /\bconcept table\b|\b(?:quick|revision) table\b|\bsummary table\b|\bcomparison table\b|\btable\b/i },
  { key: 'facts', pattern: /\bformula(?:s)?(?: sheet)?\b|\bkey facts?\b|\bfacts?\b/i },
  { key: 'diagram', pattern: /\bdiagrams?\b|\bmind map\b|\bflow ?chart\b/i },
  { key: 'graph', pattern: /\bgraphs?\b|\bcharts?\b|\bplots?\b/i },
  { key: 'examples', pattern: /\bworked examples?\b|\bexamples?\b/i },
  { key: 'pitfalls', pattern: /\bpitfalls?\b|\bcommon mistakes?\b|\berrors? to avoid\b|\bmistakes?\b/i },
  { key: 'questions', pattern: /\bimportant questions?\b|\bquestions? (?:with answers|and answers)\b|\bexam questions?\b|\bquestions?\b/i },
  { key: 'summary', pattern: /\bquick revision\b|\brevision and exam trends?\b|\bexam trends?\b|\bsummary\b|\brecap\b/i },
  { key: 'concepts', pattern: /\bkey concepts?\b|\bcore concepts?\b|\bconcepts?\b/i },
];

export function stripNoteMarkdown(input: string): string {
  return String(input ?? '')
    .replace(/\[\[(key|warn|example|tip|big|summary):\s*([\s\S]*?)\]\]/gi, '$2')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\$\$?([^$]+?)\$\$?/g, '$1')
    .replace(/(\*\*|__|~~|`|\+\+|\*|_)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function slugify(input: string, fallback = 'section'): string {
  const base = stripNoteMarkdown(input)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || fallback;
}

function uniqueId(base: string, used: Set<string>): string {
  let id = base;
  let n = 2;
  while (used.has(id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  used.add(id);
  return id;
}

/**
 * Skip fenced code, display math and HTML comments so a `#` inside a diagram
 * spec or formula is never mistaken for a Markdown heading.
 */
function isIgnoredHeadingLine(lines: string[], index: number): boolean {
  const line = lines[index];
  if (/^\s*(```|~~~)/.test(line)) return true;
  let inFence = false;
  let fenceChar = '';
  let inMath = false;
  for (let i = 0; i < index; i += 1) {
    const current = lines[i].trim();
    const fence = current.match(/^(```+|~~~+)/);
    if (fence && !inMath) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1].charAt(0);
      } else if (fence[1].charAt(0) === fenceChar) {
        inFence = false;
      }
      continue;
    }
    if (inFence) continue;
    if (current === '$$' || /^\$\$[\s\S]*\$\$/.test(current)) {
      if (current === '$$') inMath = !inMath;
      continue;
    }
    if (current === '<!--') {
      const end = lines.slice(i, index + 1).join('\n').indexOf('-->');
      if (end === -1) return true;
    }
  }
  return inFence || inMath;
}

function sectionKeyFromHeading(text: string): NoteSectionKey {
  const clean = stripNoteMarkdown(text).replace(/^\d+\s*[.)\-:]\s*/, '');
  for (const matcher of SECTION_MATCHERS) {
    if (matcher.pattern.test(clean)) return matcher.key;
  }
  return 'other';
}

function classifySubheading(text: string, level: NoteHeadingLevel, sectionKey?: NoteSectionKey): NoteHeadingStyle {
  const clean = stripNoteMarkdown(text);
  const lead = clean.replace(/^(?:\d+\s*[.)\-:]\s*)/, '');
  if (/^(?:definition|define|meaning|what is|what are)\b/i.test(lead) || /\bdefinition\b/i.test(lead.slice(0, 28))) {
    return 'definition';
  }
  if (/^(?:worked\s+)?example\b/i.test(lead) || /\bexample\s*\d*/i.test(lead.slice(0, 24))) {
    return 'example';
  }
  if (/^(?:common\s+)?(?:pitfall|mistake|error|warning|caution|trap)s?\b/i.test(lead) || /\b(?:pitfall|mistake|warning)s?\b/i.test(lead.slice(0, 28))) {
    return 'pitfall';
  }
  if (/^(?:q\s*\d+|question\s*\d*|important question)\b/i.test(lead)) {
    return 'question';
  }
  if (/^(?:summary|recap|quick revision|revision|key takeaways?|to remember|remember|conclusion)\b/i.test(lead)) {
    return 'summary';
  }
  if (/^(?:exam\s+)?(?:tip|hint|shortcut|trick|strategy|memory hook|note)\b/i.test(lead)) {
    return 'tip';
  }
  if (sectionKey === 'topics') return 'topic';
  if (sectionKey === 'concepts') {
    if (level === 3 && /\b(?:concept|definition)\b/i.test(lead.slice(0, 24))) return 'definition';
    return 'concept';
  }
  if (sectionKey === 'examples') return 'example';
  if (sectionKey === 'pitfalls') return 'pitfall';
  if (sectionKey === 'questions') return 'question';
  if (sectionKey === 'summary') return 'summary';
  if (sectionKey === 'facts') return 'fact';
  return level === 3 ? 'topic' : 'subheading';
}

export function classifyNoteHeading(
  text: string,
  level: number,
  sectionKey?: NoteSectionKey,
): { kind: NoteHeading['kind']; style: NoteHeadingStyle; sectionKey?: NoteSectionKey } {
  const safeLevel = (Math.min(4, Math.max(1, level)) || 1) as NoteHeadingLevel;
  if (safeLevel === 1) return { kind: 'title', style: 'title' };
  if (safeLevel === 2) {
    const key = sectionKey ?? sectionKeyFromHeading(text);
    return { kind: 'section', style: key === 'other' ? 'section' : key, sectionKey: key };
  }
  return { kind: 'subheading', style: classifySubheading(text, safeLevel, sectionKey), sectionKey };
}

interface ParsedHeadingLine {
  level: NoteHeadingLevel;
  text: string;
  line: number;
}

function parseHeadingLines(markdown: string): ParsedHeadingLine[] {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const found: ParsedHeadingLine[] = [];
  lines.forEach((raw, index) => {
    const match = raw.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) return;
    if (isIgnoredHeadingLine(lines, index)) return;
    const level = Math.min(4, match[1].length) as NoteHeadingLevel;
    const text = match[2].trim();
    if (!text) return;
    found.push({ level, text, line: index });
  });
  return found;
}

/** Collect Markdown headings with stable ids and visual style classes. */
export function parseNoteHeadings(markdown: string): NoteHeading[] {
  const used = new Set<string>();
  const headings: NoteHeading[] = [];
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  parseHeadingLines(markdown).forEach((item) => {
    const contextLine = lines
      .slice(0, item.line)
      .reverse()
      .find((value) => /^\s{0,3}##\s+/.test(value));
    const contextKey = item.level > 2 && contextLine ? sectionKeyFromHeading(contextLine.replace(/^\s{0,3}##\s+/, '')) : undefined;
    const classified = classifyNoteHeading(item.text, item.level, item.level > 2 ? contextKey : undefined);
    headings.push({
      level: item.level,
      text: item.text,
      plainText: stripNoteMarkdown(item.text),
      id: uniqueId(slugify(item.text, item.level === 1 ? 'note-title' : 'section'), used),
      line: item.line,
      kind: classified.kind,
      style: classified.style,
      sectionKey: classified.sectionKey,
    });
  });
  return headings;
}

const TOPIC_BULLET_RE = /^\s*[-*+]\s+\*\*([^*]{2,80}?)(?::\*\*|\*\*\s*:?)\s*(.*)$/;

/** Split, label and group a note into sections and topics from its headings. */
export function segregateNotes(markdown: string): NoteSegregation {
  const source = String(markdown ?? '').replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  const headingLines = parseHeadingLines(source);
  const usedIds = new Set<string>();

  let title = '';
  let titleId = '';
  let introStart = 0;
  const h2s = headingLines.filter((h) => h.level === 2);

  const firstH1 = headingLines.find((h) => h.level === 1);
  if (firstH1) {
    title = firstH1.text;
    titleId = uniqueId(slugify(firstH1.text, 'note-title'), usedIds);
  }
  const firstH2Line = h2s.length > 0 ? h2s[0].line : lines.length;
  const introEnd = Math.min(firstH2Line, firstH1 ? firstH1.line : firstH2Line);
  const intro = (firstH1 ? lines.slice(firstH1.line + 1, introEnd) : lines.slice(introStart, introEnd)).join('\n').trim();
  if (!introStart && firstH1) introStart = firstH1.line + 1;

  const sections: NoteSection[] = [];
  h2s.forEach((h2, index) => {
    const nextH2Line = index + 1 < h2s.length ? h2s[index + 1].line : lines.length;
    const beforeNext = headingLines.filter(
      (h) => h.line > h2.line && h.line < nextH2Line && (h.level === 3 || h.level === 4),
    );
    const endLine = nextH2Line;
    const content = lines.slice(h2.line + 1, endLine).join('\n').trim();
    const key = sectionKeyFromHeading(h2.text);
    const label = key === 'other' ? stripNoteMarkdown(h2.text).replace(/^\d+\s*[.)\-:]\s*/, '') || NOTE_SECTION_LABELS.other : NOTE_SECTION_LABELS[key];
    const id = uniqueId(slugify(h2.text, key), usedIds);
    const topics: NoteTopic[] = [];
    beforeNext.forEach((heading) => {
      if (heading.line < h2.line || heading.line >= nextH2Line) return;
      const style = classifySubheading(heading.text, heading.level, key);
      topics.push({
        id: uniqueId(slugify(heading.text, 'topic'), usedIds),
        label: heading.text,
        plainLabel: stripNoteMarkdown(heading.text),
        level: heading.level,
        style,
        line: heading.line,
        source: 'heading',
        sectionKey: key,
      });
    });
    if (key === 'topics') {
      lines.slice(h2.line + 1, nextH2Line).forEach((raw, offset) => {
        const match = raw.match(TOPIC_BULLET_RE);
        if (!match) return;
        const label = match[1].trim();
        const plainLabel = stripNoteMarkdown(label);
        if (plainLabel.length < 2) return;
        topics.push({
          id: uniqueId(slugify(plainLabel, 'topic'), usedIds),
          label,
          plainLabel,
          level: 3,
          style: 'topic',
          line: h2.line + 1 + offset,
          source: 'list',
          sectionKey: key,
        });
      });
    }
    sections.push({
      key,
      label,
      style: key === 'other' ? 'section' : key,
      title: h2.text,
      plainTitle: stripNoteMarkdown(h2.text),
      id,
      level: 2,
      startLine: h2.line,
      endLine: nextH2Line,
      content,
      topics,
    });
  });

  const allTopics = sections.flatMap((section) => section.topics);
  const labels: string[] = [];
  const pushLabel = (value: string) => {
    if (value && !labels.some((item) => item.toLowerCase() === value.toLowerCase())) labels.push(value);
  };
  if (title) pushLabel(stripNoteMarkdown(title));
  sections.forEach((section) => pushLabel(section.label));

  const groupOrder = NOTE_SECTION_ORDER.filter((key) => sections.some((section) => section.key === key));
  if (sections.some((section) => section.key === 'other')) groupOrder.push('other');
  const groups = groupOrder.map((key) => ({
    style: (key === 'other' ? 'section' : key) as NoteHeadingStyle,
    label: key === 'other' ? sections.find((section) => section.key === 'other')!.label : NOTE_SECTION_LABELS[key],
    sectionKeys: sections.filter((section) => section.key === key).map((section) => section.key),
  }));

  const compact = source.replace(/\s+/g, ' ').trim();
  const words = compact ? compact.split(' ').length : 0;
  return {
    title: title || 'Untitled note',
    plainTitle: title ? stripNoteMarkdown(title) : 'Untitled note',
    titleId: titleId || 'note-title',
    intro,
    sections,
    topics: allTopics,
    labels,
    groups,
    stats: {
      sections: sections.length,
      topics: allTopics.length,
      words,
      readingMinutes: Math.max(1, Math.ceil(words / 200)),
    },
  };
}

/** Add a compact section/topic summary to a rendered note body (plain text). */
export function describeSegregation(seg: NoteSegregation): string {
  if (seg.sections.length === 0) return 'No sections found';
  return `${seg.stats.sections} sections / ${seg.stats.topics} topics`;
}
