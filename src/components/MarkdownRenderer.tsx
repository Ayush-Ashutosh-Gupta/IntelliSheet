import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { marked } from 'marked';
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

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const CREDIT = 'AAG Studios - AAG AI Maniac Builder';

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
    parsedBody = marked.parse(placeholderMd) as string;
  } catch (e) {
    parsedBody = placeholderMd.replace(/\n/g, '<br/>');
  }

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
  <title>${title} - IntelliSheet</title>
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

    @media (max-width: 640px) {
      body { padding: 16px 10px; }
      .container { padding: 24px 16px; border-radius: 16px; }
      .header { flex-wrap: wrap; gap: 10px; margin-bottom: 24px; }
      .header-title { font-size: 20px; }
      h1 { font-size: 23px; }
      h2 { font-size: 19px; }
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
      <h1 class="header-title" style="margin:0; border:none; padding:0;">${title}</h1>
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
          'prose max-w-none break-words transition-colors duration-300',
          theme === 'dark'
            ? 'prose-invert prose-p:text-zinc-300 prose-headings:text-cyan-400 prose-a:text-cyan-400 prose-strong:text-white prose-code:text-cyan-300 prose-pre:bg-zinc-950 prose-pre:border prose-pre:border-white/10 prose-td:border-white/10 prose-th:border-white/10 prose-table:border-white/10 prose-table:border'
            : 'prose-slate prose-p:text-slate-800 prose-headings:text-cyan-800 prose-a:text-cyan-700 prose-strong:text-slate-900 prose-code:text-cyan-800 prose-pre:bg-slate-900 prose-pre:text-slate-100 prose-pre:border prose-pre:border-slate-800 prose-td:border-slate-300 prose-th:border-slate-300 prose-table:border-slate-300 prose-table:border'
        )}
      >
        <ReactMarkdown
          remarkPlugins={[remarkMath, remarkGfm]}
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
