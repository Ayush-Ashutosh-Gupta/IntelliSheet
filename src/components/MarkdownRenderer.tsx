import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Marked } from 'marked';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { Check, Copy, Download, FileText } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useTheme } from '../theme';
import { pullVisualBlocks, renderNoteBlock } from '../note-blocks';
import {
  classifyNoteHeading,
  parseNoteHeadings,
  stripNoteMarkdown,
  type NoteSectionKey,
} from '../note-segregator';

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const CREDIT = 'AAG Studios - AAG AI Maniac Builder';

const escapeHTML = (value: string) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const renderInlineEmphasis = (value: string): string =>
  escapeHTML(value)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');

const NOTE_SEMANTIC_RE = /\[\[(key|warn|example|tip|big|summary):\s*([\s\S]*?)\]\]|\+\+([\s\S]+?)\+\+/gi;

const noteMarked = new Marked({ gfm: true, breaks: false });
noteMarked.use({
  extensions: [
    {
      name: 'noteInline',
      level: 'inline',
      start(src: string) {
        const match = src.match(/\[\[(?:key|warn|example|tip|big|summary):|\+\+/i);
        return match ? match.index : undefined;
      },
      tokenizer(src: string) {
        const match = src.match(/^\[\[(key|warn|example|tip|big|summary):\s*([\s\S]*?)\]\]/i) || src.match(/^\+\+([\s\S]+?)\+\+/);
        if (!match) return undefined;
        if (match.length > 2 && match[1] && match[2] !== undefined) {
          return { type: 'noteInline', raw: match[0], kind: match[1].toLowerCase(), text: match[2] };
        }
        return { type: 'noteInline', raw: match[0], kind: 'underline', text: match[1] };
      },
      renderer(token) {
        const data = token as unknown as { kind?: string; text?: string };
        const kind = data.kind || 'key';
        const text = data.text || '';
        if (kind === 'underline') {
          return `<u class="note-underline">${renderInlineEmphasis(text)}</u>`;
        }
        if (kind === 'big') {
          return `<span class="note-sem note-big note-lead">${renderInlineEmphasis(text)}</span>`;
        }
        return `<span class="note-sem note-${kind}">${renderInlineEmphasis(text)}</span>`;
      },
    },
  ],
});

interface AstNode {
  type?: string;
  depth?: number;
  value?: string;
  children?: AstNode[];
  data?: Record<string, unknown>;
}

function noteSlug(value: string, fallback: string): string {
  const base = stripNoteMarkdown(value)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || fallback;
}

function plainAstText(node: AstNode): string {
  if (typeof node.value === 'string') return node.value;
  return (node.children || []).map(plainAstText).join('');
}

export function remarkNoteEnhance() {
  return (tree: AstNode) => {
    const usedIds = new Set<string>();
    let currentSection: NoteSectionKey | undefined;

    const makeId = (text: string, fallback: string) => {
      const base = noteSlug(text, fallback);
      let id = base;
      let n = 2;
      while (usedIds.has(id)) {
        id = `${base}-${n}`;
        n += 1;
      }
      usedIds.add(id);
      return id;
    };

    const splitInline = (text: string): AstNode[] => {
      const out: AstNode[] = [];
      let last = 0;
      const re = new RegExp(NOTE_SEMANTIC_RE.source, 'gi');
      let match: RegExpExecArray | null;
      while ((match = re.exec(text)) !== null) {
        if (match.index > last) out.push({ type: 'text', value: text.slice(last, match.index) });
        if (match[3] !== undefined) {
          out.push({
            type: 'underline',
            data: { hName: 'u', hProperties: { className: 'note-underline' } },
            children: [{ type: 'text', value: match[3] }],
          });
        } else {
          const kind = (match[1] || 'key').toLowerCase();
          out.push({
            type: 'span',
            data: {
              hName: 'span',
              hProperties: { className: kind === 'big' ? 'note-sem note-big note-lead' : `note-sem note-${kind}` },
            },
            children: [{ type: 'text', value: match[2] || '' }],
          });
        }
        last = re.lastIndex;
      }
      if (last < text.length) out.push({ type: 'text', value: text.slice(last) });
      return out.length > 0 ? out : [{ type: 'text', value: text }];
    };

    const transformChildren = (node: AstNode): AstNode[] => {
      if (!node.children) return [];
      const next: AstNode[] = [];
      node.children.forEach((child) => {
        if (child.type === 'text' && typeof child.value === 'string') {
          next.push(...splitInline(child.value));
          return;
        }
        if (child.type === 'heading') {
          next.push(enhanceHeading(child));
          return;
        }
        if (!child.children || ['code', 'inlineCode', 'math', 'inlineMath'].includes(String(child.type))) {
          next.push(child);
          return;
        }
        next.push({ ...child, children: transformChildren(child) });
      });
      return next;
    };

    const enhanceHeading = (node: AstNode): AstNode => {
      const level = Math.min(4, Math.max(1, node.depth || 1));
      const inner = node.children ? transformChildren({ ...node, children: node.children }) : [];
      const text = inner.map(plainAstText).join('').trim();
      const info = classifyNoteHeading(text, level, level > 2 ? currentSection : undefined);
      if (level === 2) currentSection = info.sectionKey;
      const fallback = level === 1 ? 'note-title' : level === 2 ? 'section' : 'subheading';
      const classes = [
        'note-h',
        `note-h${level}`,
        info.kind === 'title' ? 'note-title' : info.kind === 'section' ? 'note-section' : 'note-sub',
        `note-style-${info.style}`,
      ];
      if (level === 2 && info.sectionKey) classes.push(`note-sec-${info.sectionKey}`);
      const existing = (node.data || {}) as { hProperties?: Record<string, unknown> };
      return {
        ...node,
        children: inner,
        data: {
          ...(node.data || {}),
          hProperties: {
            ...(existing.hProperties || {}),
            id: makeId(text, fallback),
            className: classes.join(' '),
          },
        },
      };
    };

    if (tree.children) {
      const processed: AstNode[] = [];
      tree.children.forEach((child) => {
        if (child.type === 'heading') processed.push(enhanceHeading(child));
        else if (child.children && !['code', 'math'].includes(String(child.type))) {
          processed.push({ ...child, children: transformChildren(child) });
        } else processed.push(child);
      });
      tree.children = processed;
    }
  };
}

export const downloadAsHTML = (title: string, markdownContent: string) => {
  // Convert graph and diagram fences into HTML figures first.
  const visual = pullVisualBlocks(markdownContent);

  // Extract display math $$ ... $$ and \[ ... \]
  const displayMaths: string[] = [];
  let placeholderMd = visual.markdown.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    displayMaths.push(math);
    return `@@MATH_DISPLAY_${displayMaths.length - 1}@@`;
  });
  placeholderMd = placeholderMd.replace(/\\\[([\s\S]+?)\\\]/g, (_, math) => {
    displayMaths.push(math);
    return `@@MATH_DISPLAY_${displayMaths.length - 1}@@`;
  });

  // Extract inline math $ ... $ and \( ... \)
  const inlineMaths: string[] = [];
  placeholderMd = placeholderMd.replace(/\$([^$\n]+?)\$/g, (_, math) => {
    inlineMaths.push(math);
    return `@@MATH_INLINE_${inlineMaths.length - 1}@@`;
  });
  placeholderMd = placeholderMd.replace(/\\\(([\s\S]+?)\\\)/g, (_, math) => {
    inlineMaths.push(math);
    return `@@MATH_INLINE_${inlineMaths.length - 1}@@`;
  });

  let parsedBody = '';
  try {
    parsedBody = noteMarked.parse(placeholderMd) as string;
  } catch (e) {
    parsedBody = escapeHTML(placeholderMd).replace(/\n/g, '<br/>');
  }

  // Give every heading the same hierarchy classes and anchor ids as the app.
  const exportedHeadings = parseNoteHeadings(markdownContent);
  let exportSection: NoteSectionKey | undefined;
  let headingIndex = 0;
  parsedBody = parsedBody.replace(/<h([1-4])>([\s\S]*?)<\/h\1>/g, (_full, rawLevel: string, innerHtml: string) => {
    const level = Math.min(4, Math.max(1, Number(rawLevel) || 1));
    const text = innerHtml.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
    const parsed = exportedHeadings[headingIndex];
    headingIndex += 1;
    const info = parsed && parsed.level === level
      ? { kind: parsed.kind, style: parsed.style, sectionKey: parsed.sectionKey ?? classifyNoteHeading(text, level, level > 2 ? exportSection : undefined).sectionKey }
      : classifyNoteHeading(text, level, level > 2 ? exportSection : undefined);
    if (level === 2) exportSection = info.sectionKey;
    const classes = [
      'note-h',
      `note-h${level}`,
      info.kind === 'title' ? 'note-title' : info.kind === 'section' ? 'note-section' : 'note-sub',
      `note-style-${info.style}`,
      level === 2 && info.sectionKey ? `note-sec-${info.sectionKey}` : '',
    ].filter(Boolean).join(' ');
    const id = parsed && parsed.level === level ? parsed.id : noteSlug(text, level === 1 ? 'note-title' : 'section');
    return `<h${level} id="${escapeHTML(id)}" class="${classes}">${innerHtml}</h${level}>`;
  });

  // Restore & pre-render display math with KaTeX
  displayMaths.forEach((math, idx) => {
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode: true, throwOnError: false });
      const placeholder = `@@MATH_DISPLAY_${idx}@@`;
      const pRegex = new RegExp(`<p>\\s*${placeholder}\\s*<\\/p>`, 'g');
      if (pRegex.test(parsedBody)) {
        parsedBody = parsedBody.replace(pRegex, `<div class="math-display-wrapper">${rendered}</div>`);
      } else {
        parsedBody = parsedBody.split(placeholder).join(rendered);
      }
    } catch (err) {
      parsedBody = parsedBody.split(`@@MATH_DISPLAY_${idx}@@`).join(`$$${math}$$`);
    }
  });

  // Restore & pre-render inline math with KaTeX
  inlineMaths.forEach((math, idx) => {
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode: false, throwOnError: false });
      parsedBody = parsedBody.split(`@@MATH_INLINE_${idx}@@`).join(rendered);
    } catch (err) {
      parsedBody = parsedBody.split(`@@MATH_INLINE_${idx}@@`).join(`$${math}$`);
    }
  });

  // Restore the rendered graph and diagram figures.
  visual.html.forEach((figure, idx) => {
    const placeholder = `@@NOTE_VISUAL_${idx}@@`;
    const pRegex = new RegExp(`<p>\\s*${placeholder}\\s*<\\/p>`, 'g');
    if (pRegex.test(parsedBody)) {
      parsedBody = parsedBody.replace(pRegex, figure);
    } else {
      parsedBody = parsedBody.split(placeholder).join(figure);
    }
  });

  // Wrap every table so wide tables scroll on small screens.
  parsedBody = parsedBody
    .replace(/<table>/g, '<div class="table-scroll"><table>')
    .replace(/<\/table>/g, '</table></div>');

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(title)} - IntelliSheet</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <style>
    *, *::before, *::after { box-sizing: border-box; }

    body {
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background-color: #f1f5f9;
      color: #0f172a;
      line-height: 1.7;
      margin: 0;
      padding: 40px 20px;
    }

    .container {
      max-width: 920px;
      margin: 0 auto;
      background: #ffffff;
      padding: 48px 56px;
      border-radius: 24px;
      box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.02);
      border: 1px solid #cbd5e1;
    }

    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 20px;
      margin-bottom: 36px;
    }

    .header-title {
      font-size: 24px;
      font-weight: 900;
      letter-spacing: -0.02em;
      color: #0f172a;
      margin: 0;
    }

    .header-badge {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      background: #e0f2fe;
      color: #0369a1;
      padding: 6px 14px;
      border-radius: 9999px;
      border: 1px solid #bae6fd;
    }

    h1 { font-size: 28px; font-weight: 800; color: #0f172a; margin-top: 32px; border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; }
    h2 { font-size: 22px; font-weight: 700; color: #0369a1; margin-top: 28px; border-bottom: 1px solid #f1f5f9; padding-bottom: 6px; }
    h3 { font-size: 18px; font-weight: 600; color: #334155; margin-top: 24px; }
    h4 { font-size: 16px; font-weight: 600; color: #475569; margin-top: 20px; }
    p { margin-bottom: 16px; font-size: 15px; color: #334155; overflow-wrap: anywhere; }
    ul, ol { padding-left: 24px; margin-bottom: 20px; color: #334155; }
    li { margin-bottom: 8px; font-size: 15px; }

    code {
      font-family: 'JetBrains Mono', monospace;
      background: #f1f5f9;
      color: #0284c7;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 13.5px;
      border: 1px solid #e2e8f0;
    }

    pre {
      background: #0f172a;
      color: #f8fafc;
      padding: 20px 24px;
      border-radius: 14px;
      overflow-x: auto;
      font-family: 'JetBrains Mono', monospace;
      font-size: 14px;
      line-height: 1.6;
      margin: 20px 0;
      border: 1px solid #1e293b;
    }

    pre code { background: transparent; color: inherit; padding: 0; border: none; }

    blockquote {
      border-left: 4px solid #0284c7;
      background: #f0f9ff;
      padding: 14px 20px;
      margin: 24px 0;
      border-radius: 0 12px 12px 0;
      font-style: italic;
      color: #0369a1;
    }

    .table-scroll { width: 100%; overflow-x: auto; margin: 24px 0; border: 1px solid #cbd5e1; border-radius: 12px; }

    table { width: 100%; border-collapse: collapse; margin: 0; font-size: 14px; }

    th, td { border: 1px solid #cbd5e1; padding: 10px 14px; text-align: left; vertical-align: top; }
    th:first-child, td:first-child { border-left: none; }
    th:last-child, td:last-child { border-right: none; }
    tr:first-child th { border-top: none; }
    tr:last-child td { border-bottom: none; }

    th { background-color: #f8fafc; font-weight: 700; color: #0f172a; }

    tr:nth-child(even) { background-color: #f8fafc; }

    .note-visual { margin: 24px 0; padding: 16px; border: 1px solid #cbd5e1; border-radius: 14px; background: #f8fafc; break-inside: avoid; }
    .note-visual figcaption { font-size: 13px; font-weight: 700; color: #0e7490; margin-bottom: 10px; }
    .note-visual-scroll { width: 100%; overflow-x: auto; }
    .note-visual svg { display: block; width: 100%; min-width: 520px; height: auto; font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .nb-grid { stroke: #cbd5e1; stroke-width: 1; }
    .nb-axis { stroke: #64748b; stroke-width: 1.5; }
    .nb-axis-label { fill: #475569; font-size: 12px; }
    .nb-unit { fill: #334155; font-size: 11.5px; font-weight: 600; }
    .nb-value { fill: #0f172a; font-size: 13px; font-weight: 700; }
    .nb-cat-label { fill: #334155; font-size: 12.5px; }
    .nb-pie-label { fill: #ffffff; font-size: 13px; font-weight: 700; stroke: rgba(15, 23, 42, 0.55); stroke-width: 2px; paint-order: stroke; }
    .nb-legend-label { fill: #334155; font-size: 12.5px; }
    .nb-legend-value { fill: #0f172a; font-size: 12.5px; font-weight: 600; }
    .nb-line { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
    .nb-dot { stroke: #ffffff; stroke-width: 2; }
    .nb-c1 { fill: #0891b2; } .nb-line.nb-c1 { stroke: #0891b2; }
    .nb-c2 { fill: #7c3aed; } .nb-line.nb-c2 { stroke: #7c3aed; }
    .nb-c3 { fill: #d97706; } .nb-line.nb-c3 { stroke: #d97706; }
    .nb-c4 { fill: #059669; } .nb-line.nb-c4 { stroke: #059669; }
    .nb-c5 { fill: #e11d48; } .nb-line.nb-c5 { stroke: #e11d48; }
    .nb-c6 { fill: #2563eb; } .nb-line.nb-c6 { stroke: #2563eb; }
    .nb-edge { fill: none; stroke: #64748b; stroke-width: 1.8; }
    .nb-arrow-head { fill: #64748b; }
    .nb-node { fill: #ffffff; stroke: #0891b2; stroke-width: 1.5; }
    .nb-node-root .nb-node { fill: #e0f2fe; stroke: #0369a1; stroke-width: 2; }
    .nb-node-label { fill: #0f172a; font-size: 13px; font-weight: 600; }

    hr { border: 0; height: 1px; background: #e2e8f0; margin: 32px 0; }

    .footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid #e2e8f0;
      text-align: center;
      font-size: 12px;
      color: #94a3b8;
      line-height: 1.9;
    }

    .math-display-wrapper {
      margin: 20px 0;
      overflow-x: auto;
      overflow-y: hidden;
      padding: 14px;
      background: #f8fafc;
      border-radius: 12px;
      border: 1px solid #e2e8f0;
      text-align: center;
    }

    .katex-display { margin: 0 !important; }

    :root {
      color-scheme: light dark;
      --note-body: #334155;
      --note-strong: #0f172a;
      --note-muted: #64748b;
      --note-h1: #0f172a;
      --note-h2: #0369a1;
      --note-h3: #1e293b;
      --note-h4: #334155;
      --note-key: #0369a1;
      --note-key-bg: rgba(2, 132, 199, 0.10);
      --note-warn: #9a3412;
      --note-warn-bg: rgba(234, 88, 12, 0.12);
      --note-example: #6d28d9;
      --note-example-bg: rgba(124, 58, 237, 0.10);
      --note-tip: #047857;
      --note-tip-bg: rgba(5, 150, 105, 0.12);
      --note-summary: #0f766e;
      --note-summary-bg: rgba(13, 148, 136, 0.10);
      --note-big: #0f172a;
      --note-question: #1d4ed8;
      --note-topic: #0e7490;
      --note-border: #cbd5e1;
      --note-surface: #f8fafc;
    }

    .content { display: block; }
    .content p, .content li, .content td { color: var(--note-body); }
    .content strong { color: var(--note-strong); font-weight: 700; }
    .content em { font-style: italic; }
    .content .note-h { line-height: 1.3; letter-spacing: -0.015em; scroll-margin-top: 20px; }
    .content .note-h1, .content h1.note-h1 {
      font-size: 30px; font-weight: 800; color: var(--note-h1);
      margin: 30px 0 14px; padding-bottom: 10px; border-bottom: 2px solid var(--note-border);
    }
    .content .note-h2, .content h2.note-h2 {
      font-size: 22px; font-weight: 750; color: var(--note-h2);
      margin: 30px 0 12px; padding: 0 0 8px 12px;
      border-bottom: 1px solid var(--note-border); border-left: 4px solid var(--note-h2);
      border-radius: 2px;
    }
    .content .note-h3, .content h3.note-h3 {
      font-size: 17.5px; font-weight: 700; color: var(--note-h3); margin: 22px 0 9px;
    }
    .content .note-h4, .content h4.note-h4 {
      font-size: 15.5px; font-weight: 650; color: var(--note-h4); margin: 18px 0 7px;
      text-transform: none;
    }
    .content .note-sub { padding-left: 10px; border-left: 3px solid var(--note-border); border-radius: 2px; }
    .content .note-style-definition { border-left-color: var(--note-key); }
    .content .note-style-example { border-left-color: var(--note-example); }
    .content .note-style-pitfall { border-left-color: var(--note-warn); }
    .content .note-style-question { border-left-color: var(--note-question); }
    .content .note-style-summary { border-left-color: var(--note-summary); }
    .content .note-style-tip { border-left-color: var(--note-tip); }
    .content .note-style-topic { border-left-color: var(--note-topic); }
    .content .note-style-definition, .content .note-style-concept {
      color: var(--note-key); background: var(--note-key-bg); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-example {
      color: var(--note-example); background: var(--note-example-bg); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-pitfall {
      color: var(--note-warn); background: var(--note-warn-bg); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-question {
      color: var(--note-question); background: rgba(37, 99, 235, 0.09); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-summary {
      color: var(--note-summary); background: var(--note-summary-bg); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-tip {
      color: var(--note-tip); background: var(--note-tip-bg); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-topic {
      color: var(--note-topic); background: rgba(8, 145, 178, 0.10); border-radius: 0 8px 8px 0; padding: 4px 10px;
    }
    .content .note-style-fact { color: var(--note-key); }
    .content .note-sem {
      padding: 0.04em 0.32em; border-radius: 0.38em; font-weight: 600;
      -webkit-box-decoration-break: clone; box-decoration-break: clone;
    }
    .content .note-key { color: var(--note-key); background: var(--note-key-bg); }
    .content .note-warn { color: var(--note-warn); background: var(--note-warn-bg); }
    .content .note-example { color: var(--note-example); background: var(--note-example-bg); }
    .content .note-tip { color: var(--note-tip); background: var(--note-tip-bg); }
    .content .note-summary { color: var(--note-summary); background: var(--note-summary-bg); }
    .content .note-big {
      color: var(--note-big); background: transparent; font-size: 1.12em; font-weight: 700; line-height: 1.55;
      padding: 0;
    }
    .content .note-big { display: inline; }
    .content .note-lead { color: var(--note-big); }
    .content .note-underline {
      text-decoration-line: underline; text-decoration-style: solid; text-decoration-thickness: 2px;
      text-underline-offset: 3px; text-decoration-color: var(--note-key); font-weight: 550;
    }

    @media (prefers-color-scheme: dark) {
      body { background-color: #09090b; color: #d4d4d8; }
      .container { background: #111114; border-color: rgba(255, 255, 255, 0.10); box-shadow: 0 10px 30px -5px rgba(0, 0, 0, 0.45); }
      .header { border-bottom-color: #22d3ee; }
      .header-title { color: #f4f4f5; }
      .header-badge { background: rgba(6, 182, 212, 0.16); color: #67e8f9; border-color: rgba(103, 232, 249, 0.35); }
      p, ul, ol, li, td { color: #d4d4d8; }
      h1, h2, h3, h4 { color: #f4f4f5; }
      code { background: #1c1c22; color: #67e8f9; border-color: rgba(255, 255, 255, 0.10); }
      pre { background: #09090b; border-color: rgba(255, 255, 255, 0.10); }
      blockquote { background: rgba(6, 182, 212, 0.10); border-left-color: #22d3ee; color: #a5f3fc; }
      .table-scroll, table, th, td { border-color: rgba(255, 255, 255, 0.12); }
      th { background-color: rgba(255, 255, 255, 0.05); color: #f4f4f5; }
      tr:nth-child(even) { background-color: rgba(255, 255, 255, 0.03); }
      .note-visual, .math-display-wrapper { background: #16161b; border-color: rgba(255, 255, 255, 0.10); }
      .note-visual figcaption { color: #67e8f9; }
      hr { background: rgba(255, 255, 255, 0.10); }
      .footer { border-top-color: rgba(255, 255, 255, 0.10); color: #a1a1aa; }
      :root {
        --note-body: #d4d4d8;
        --note-strong: #f4f4f5;
        --note-muted: #a1a1aa;
        --note-h1: #f4f4f5;
        --note-h2: #67e8f9;
        --note-h3: #e4e4e7;
        --note-h4: #d4d4d8;
        --note-key: #7dd3fc;
        --note-key-bg: rgba(56, 189, 248, 0.15);
        --note-warn: #fcd34d;
        --note-warn-bg: rgba(245, 158, 11, 0.16);
        --note-example: #c4b5fd;
        --note-example-bg: rgba(139, 92, 246, 0.18);
        --note-tip: #6ee7b7;
        --note-tip-bg: rgba(16, 185, 129, 0.16);
        --note-summary: #5eead4;
        --note-summary-bg: rgba(20, 184, 166, 0.16);
        --note-big: #f4f4f5;
        --note-question: #93c5fd;
        --note-topic: #67e8f9;
        --note-border: rgba(255, 255, 255, 0.14);
        --note-surface: #16161b;
      }
      .content .note-style-question { background: rgba(96, 165, 250, 0.14); }
      .content .note-style-topic { background: rgba(34, 211, 238, 0.14); }
    }

    @media (max-width: 640px) {
      body { padding: 16px 10px; }
      .container { padding: 24px 16px; border-radius: 16px; }
      .header { flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
      .header-title { font-size: 20px; }
      h1, .content .note-h1 { font-size: 24px; }
      h2, .content .note-h2 { font-size: 19px; }
      .content .note-h3 { font-size: 16px; }
      p, li { font-size: 14.5px; }
      .note-visual { padding: 10px; }
      .note-visual svg { min-width: 520px; }
    }

    @media print {
      body { background: white; padding: 0; }
      .container { border: none; box-shadow: none; padding: 0; max-width: 100%; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1 class="header-title" style="margin:0; border:none; padding:0;">${escapeHTML(title)}</h1>
      <span class="header-badge">IntelliSheet</span>
    </div>

    <div class="content">
      ${parsedBody}
    </div>

    <div class="footer">
      Generated with IntelliSheet &bull; AI Study Companion<br />
      ${CREDIT}
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeFilename = title.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'intellisheet_notes';
  link.download = `${safeFilename}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const reactNodeText = (node: React.ReactNode): string => {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(reactNodeText).join('');
  if (React.isValidElement(node)) return reactNodeText((node.props as { children?: React.ReactNode }).children);
  return '';
};

const markdownComponents = {
  pre({ children }: { children?: React.ReactNode }) {
    const child = Array.isArray(children) ? children[0] : children;
    if (React.isValidElement(child)) {
      const childProps = child.props as { className?: string; children?: React.ReactNode };
      const match = String(childProps.className || '').match(/language-(graph|diagram)\b/i);
      if (match) {
        const result = renderNoteBlock(match[1], reactNodeText(childProps.children));
        if (!result || result.error || !result.html) return null;
        return <div className="note-visual-wrap" dangerouslySetInnerHTML={{ __html: result.html }} />;
      }
    }
    return <pre>{children}</pre>;
  },
  table({ children }: { children?: React.ReactNode }) {
    return (
      <div className="note-table-wrap">
        <table>{children}</table>
      </div>
    );
  },
};

const MarkdownRenderer = ({ content, title }: { content: string; title?: string }) => {
  const { theme } = useTheme();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    downloadAsHTML(title || 'IntelliSheet_Notes', content);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className={cn(
        'flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border transition-all no-print',
        theme === 'dark' ? 'bg-zinc-950/80 border-white/10' : 'bg-slate-100/90 border-slate-300/80 shadow-sm'
      )}>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
          <span className={cn('text-xs font-mono font-bold tracking-wider uppercase', theme === 'dark' ? 'text-cyan-400' : 'text-cyan-800')}>
            {title || 'Study Material'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer',
              copied
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-500'
                : (theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50')
            )}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className={cn(
              'flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer shadow-sm',
              theme === 'dark'
                ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/30'
                : 'bg-cyan-600 border-cyan-600 text-white hover:bg-cyan-700'
            )}
            title="Download formatted HTML file"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download HTML</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className={cn(
              'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer',
              theme === 'dark' ? 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10 hover:text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            )}
            title="Print or Save as PDF"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      <div
        className={cn(
          'note-doc prose max-w-none break-words transition-colors duration-300',
          theme === 'dark'
            ? 'prose-invert prose-p:text-zinc-300 prose-headings:text-cyan-400 prose-a:text-cyan-400 prose-strong:text-white prose-code:text-cyan-300 prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-white/10 prose-td:border-white/10 prose-th:border-white/10 prose-table:border-white/10 prose-table:border'
            : 'prose-slate prose-p:text-slate-800 prose-headings:text-cyan-800 prose-a:text-cyan-700 prose-strong:text-slate-900 prose-code:text-cyan-800 prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:border prose-pre:border-slate-800 prose-td:border-slate-300 prose-th:border-slate-300 prose-table:border-slate-300 prose-table:border'
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkMath, remarkGfm, remarkNoteEnhance]}
          rehypePlugins={[rehypeKatex]}
          components={markdownComponents}
        >
          {content}
        </ReactMarkdown>
      </div>
    </div>
  );
};

export default MarkdownRenderer;
