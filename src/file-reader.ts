// Reading an uploaded photo or file in the browser, with no extra libraries.
// Images are resized and returned as JPEG data URLs for text reading.
// PDF, DOCX, ODT, PPTX, XLSX, HTML and plain text files are read here.
// Every failure carries a short message a student can act on. No provider or
// model names appear in this file.

export interface UploadReadResult {
  kind: 'image' | 'document';
  name: string;
  size: number;
  /** Extracted text for documents. Empty for images until text is read. */
  text: string;
  /** Resized image (up to 1600 px) as a JPEG data URL. Images only. */
  dataUrl?: string;
  /** Small preview image as a JPEG data URL. Images only. */
  preview?: string;
  /** Short label such as "PDF 3 pages" or "Photo". */
  detail: string;
}

export class UploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UploadError';
  }
}

export const MAX_UPLOAD_MB = 20;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;
export const MAX_TEXT_CHARS = 24000;

export const UPLOAD_ACCEPT = [
  'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/bmp',
  '.pdf', '.txt', '.md', '.markdown', '.csv', '.tsv', '.json', '.log',
  '.html', '.htm', '.docx', '.odt', '.pptx', '.xlsx',
].join(',');

const MSG = {
  empty: 'This file is empty. Pick a file that has content.',
  tooLarge: `This file is larger than ${MAX_UPLOAD_MB} MB. Upload a smaller file or a single page.`,
  unsupported: 'This file type is not supported. Upload an image (PNG, JPG, WEBP), PDF, TXT, MD, CSV, DOCX, ODT, PPTX or XLSX file.',
  legacyWord: 'Older Word .doc files are not supported. Save the file as .docx or PDF and upload it again.',
  legacySlides: 'Older PowerPoint .ppt files are not supported. Save the file as .pptx or PDF and upload it again.',
  legacySheet: 'Older Excel .xls files are not supported. Save the file as .xlsx or PDF and upload it again.',
  svg: 'SVG images are not supported. Upload a PNG, JPG or WEBP image instead.',
  heic: 'HEIC or HEIF photos are not supported here. Convert the photo to JPG or PNG and upload it again.',
  badImage: 'We could not open this image. Upload a PNG, JPG, WEBP, GIF or BMP image instead.',
  smallImage: 'This image is too small to read. Upload a larger photo or screenshot.',
  lockedPdf: 'This PDF is password protected. Remove the password and upload it again.',
  scannedPdf: 'We could not find selectable text in this PDF. It may be a scanned image. Upload a photo or screenshot of the page as an image instead.',
  badPdf: 'We could not read this PDF. It may be damaged. Try another PDF, or upload a photo of the page.',
  badDocx: 'We could not read this Word file. It may be damaged. Save it again as .docx or PDF and upload it.',
  badOdt: 'We could not read this document. It may be damaged. Save it again or upload a PDF.',
  badPptx: 'We could not read this presentation. It may be damaged. Save it again as .pptx or PDF and upload it.',
  badXlsx: 'We could not read this spreadsheet. It may be damaged. Save it again as .xlsx or PDF and upload it.',
  noText: 'No readable text was found in this file. Upload a file with readable text or a clear photo instead.',
};

function extOf(name: string): string {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  return m ? m[1].toLowerCase() : '';
}

function tidyText(input: string): string {
  return String(input || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+$/g, '').replace(/^[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function countAlnum(text: string): number {
  return (text.match(/[A-Za-z0-9\u0900-\u097F\u4e00-\u9fff]/g) || []).length;
}

function clampText(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) return text;
  const cut = text.slice(0, MAX_TEXT_CHARS);
  const nl = cut.lastIndexOf('\n');
  return (nl > MAX_TEXT_CHARS * 0.6 ? cut.slice(0, nl) : cut).replace(/\s+$/, '');
}

function readableText(raw: string): string {
  const text = tidyText(raw);
  if (countAlnum(text) < 2) throw new UploadError(MSG.noText);
  return clampText(text);
}

function decodeEntities(s: string): string {
  return String(s || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, n) => {
      try { return String.fromCodePoint(parseInt(n, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCodePoint(Number(n)); } catch { return ''; }
    })
    .replace(/&amp;/g, '&');
}

function htmlToText(html: string): string {
  return decodeEntities(
    String(html || '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<\/(p|div|section|article|li|tr|h[1-6]|table|ul|ol|blockquote)>/gi, '\n')
      .replace(/<(?:br|hr)\b[^>]*>/gi, '\n')
      .replace(/<\/t[dh]>/gi, ' | ')
      .replace(/<[^>]+>/g, ' ')
  );
}

function stripXmlTags(xml: string): string {
  return decodeEntities(String(xml || '').replace(/<[^>]+>/g, ' '));
}

// --- Compression and ZIP (DOCX, ODT, PPTX, XLSX) ------------------------------

async function inflateBytes(bytes: Uint8Array, format: 'deflate' | 'deflate-raw'): Promise<Uint8Array> {
  const ds = new DecompressionStream(format);
  const stream = new Blob([bytes as unknown as BlobPart]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function readZip(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const min = Math.max(0, bytes.length - 22 - 65535);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a ZIP file');
  const count = view.getUint16(eocd + 10, true);
  let off = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder('utf-8');
  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < count && off + 46 <= bytes.length; i++) {
    if (view.getUint32(off, true) !== 0x02014b50) break;
    const method = view.getUint16(off + 10, true);
    const compSize = view.getUint32(off + 20, true);
    const nameLen = view.getUint16(off + 28, true);
    const extraLen = view.getUint16(off + 30, true);
    const commentLen = view.getUint16(off + 32, true);
    const localOff = view.getUint32(off + 42, true);
    if (off + 46 + nameLen > bytes.length) break;
    const name = decoder.decode(bytes.subarray(off + 46, off + 46 + nameLen));
    off += 46 + nameLen + extraLen + commentLen;
    if (!name || name.endsWith('/')) continue;
    if (compSize === 0 || compSize > 80 * 1024 * 1024) continue;
    if (localOff + 30 > bytes.length || view.getUint32(localOff, true) !== 0x04034b50) continue;
    const lName = view.getUint16(localOff + 26, true);
    const lExtra = view.getUint16(localOff + 28, true);
    const start = localOff + 30 + lName + lExtra;
    if (start + compSize > bytes.length) continue;
    const raw = bytes.subarray(start, start + compSize);
    try {
      if (method === 0) out.set(name, raw.slice());
      else if (method === 8) out.set(name, await inflateBytes(raw, 'deflate-raw'));
    } catch {
      // skip a broken entry, keep the rest
    }
  }
  return out;
}

function zipText(zip: Map<string, Uint8Array>, name: string): string {
  const data = zip.get(name);
  return data ? new TextDecoder('utf-8').decode(data) : '';
}

// --- Word (.docx) ------------------------------------------------------------

function docxXmlToText(xml: string): string {
  const clean = xml
    .replace(/<w:del\b[\s\S]*?<\/w:del>/g, '')
    .replace(/<w:instrText\b[^>]*>[\s\S]*?<\/w:instrText>/g, '')
    .replace(/<w:instrText\b[^>]*\/>/g, '');
  let out = '';
  const re = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>|<w:cr\b[^>]*\/>|<\/w:p>|<\/w:tc>|<\/w:tr>|<\/w:tbl>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    if (m[1] !== undefined) out += decodeEntities(m[1]);
    else if (m[0].startsWith('<w:tab')) out += '\t';
    else if (m[0].startsWith('<w:br') || m[0].startsWith('<w:cr')) out += '\n';
    else if (m[0] === '</w:tc>') out += ' | ';
    else out += '\n';
  }
  return out
    .split('\n')
    .map((line) => line.replace(/\s*\|\s*$/, '').replace(/^[ \t]*\|[ \t]*$/, ''))
    .join('\n');
}

async function parseDocx(file: File): Promise<string> {
  let zip: Map<string, Uint8Array>;
  try { zip = await readZip(new Uint8Array(await file.arrayBuffer())); } catch { throw new UploadError(MSG.badDocx); }
  const xml = zipText(zip, 'word/document.xml');
  if (!xml) throw new UploadError(MSG.badDocx);
  const extra: string[] = [];
  for (const [name, data] of zip) {
    if (/^word\/(header|footer)\d*\.xml$/.test(name)) {
      const t = tidyText(docxXmlToText(new TextDecoder('utf-8').decode(data)));
      if (t) extra.push(t);
    }
  }
  const body = docxXmlToText(xml);
  const notes = zipText(zip, 'word/footnotes.xml');
  const tail = notes ? docxXmlToText(notes) : '';
  return readableText([body, tail, ...extra].join('\n\n'));
}

// --- OpenDocument Text (.odt) ------------------------------------------------

function odtXmlToText(xml: string): string {
  return decodeEntities(
    String(xml || '')
      .replace(/<text:note\b[\s\S]*?<\/text:note>/g, ' ')
      .replace(/<text:s\b[^>]*\/>/g, ' ')
      .replace(/<text:tab\b[^>]*\/>/g, '\t')
      .replace(/<text:line-break\b[^>]*\/>/g, '\n')
      .replace(/<\/(?:text:p|text:h)>/g, '\n')
      .replace(/<\/table:table-cell>/g, ' | ')
      .replace(/<\/table:table-row>/g, '\n')
      .replace(/<[^>]+>/g, '')
  );
}

async function parseOdt(file: File): Promise<string> {
  let zip: Map<string, Uint8Array>;
  try { zip = await readZip(new Uint8Array(await file.arrayBuffer())); } catch { throw new UploadError(MSG.badOdt); }
  const xml = zipText(zip, 'content.xml');
  if (!xml) throw new UploadError(MSG.badOdt);
  return readableText(
    odtXmlToText(xml).split('\n').map((line) => line.replace(/\s*\|\s*$/, '')).join('\n')
  );
}

// --- PowerPoint (.pptx) ------------------------------------------------------

function slideNumber(name: string): number {
  const m = /slide(\d+)\.xml$/.exec(name);
  return m ? Number(m[1]) : 0;
}

async function parsePptx(file: File): Promise<string> {
  let zip: Map<string, Uint8Array>;
  try { zip = await readZip(new Uint8Array(await file.arrayBuffer())); } catch { throw new UploadError(MSG.badPptx); }
  const slides = [...zip.keys()].filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => slideNumber(a) - slideNumber(b));
  if (slides.length === 0) throw new UploadError(MSG.badPptx);
  const parts: string[] = [];
  for (const name of slides) {
    const xml = new TextDecoder('utf-8').decode(zip.get(name));
    let out = '';
    const re = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>|<a:br\b[^>]*\/>|<\/a:p>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(xml))) {
      if (m[1] !== undefined) out += decodeEntities(m[1]);
      else out += '\n';
    }
    const text = tidyText(out);
    if (text) parts.push(`Slide ${slideNumber(name)}:\n${text}`);
  }
  return readableText(parts.join('\n\n'));
}

// --- Excel (.xlsx) -----------------------------------------------------------

function columnIndex(ref: string): number {
  const m = /^([A-Z]+)/i.exec(ref || '');
  if (!m) return 0;
  let n = 0;
  for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return Math.min(80, Math.max(0, n - 1));
}

async function parseXlsx(file: File): Promise<string> {
  let zip: Map<string, Uint8Array>;
  try { zip = await readZip(new Uint8Array(await file.arrayBuffer())); } catch { throw new UploadError(MSG.badXlsx); }
  const shared: string[] = [];
  const ssXml = zipText(zip, 'xl/sharedStrings.xml');
  if (ssXml) {
    const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let sm: RegExpExecArray | null;
    while ((sm = siRe.exec(ssXml))) {
      const body = sm[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
      let text = '';
      const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRe.exec(body))) text += decodeEntities(tm[1]);
      shared.push(text);
    }
  }
  const sheets = [...zip.keys()]
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => {
      const na = Number((/sheet(\d+)\.xml$/.exec(a) || [])[1] || 0);
      const nb = Number((/sheet(\d+)\.xml$/.exec(b) || [])[1] || 0);
      return na - nb;
    });
  if (sheets.length === 0) throw new UploadError(MSG.badXlsx);
  const parts: string[] = [];
  for (let si = 0; si < sheets.length; si++) {
    const xml = new TextDecoder('utf-8').decode(zip.get(sheets[si]));
    const lines: string[] = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rm: RegExpExecArray | null;
    while ((rm = rowRe.exec(xml))) {
      const cells: string[] = [];
      const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cm: RegExpExecArray | null;
      while ((cm = cellRe.exec(rm[1]))) {
        const attrs = cm[1] || '';
        const body = cm[2] || '';
        const type = (/t="([^"]+)"/.exec(attrs) || [])[1] || '';
        const ref = (/r="([^"]+)"/.exec(attrs) || [])[1] || '';
        const col = columnIndex(ref);
        if (col > 60) continue;
        let val = '';
        if (type === 'inlineStr') {
          const tRe = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g;
          let tm: RegExpExecArray | null;
          while ((tm = tRe.exec(body))) val += decodeEntities(tm[1]);
        } else {
          const vm = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(body);
          const raw = vm ? decodeEntities(vm[1]) : '';
          if (type === 's') {
            const idx = Number(raw);
            val = Number.isInteger(idx) && idx >= 0 && idx < shared.length ? shared[idx] : '';
          } else if (type === 'b') {
            val = raw === '1' ? 'TRUE' : raw === '0' ? 'FALSE' : '';
          } else {
            val = raw;
          }
        }
        val = val.replace(/\s*\n\s*/g, ' ').trim();
        while (cells.length < col) cells.push('');
        cells[col] = val;
      }
      while (cells.length && cells[cells.length - 1] === '') cells.pop();
      if (cells.some((c) => c !== '')) lines.push(cells.join(' | '));
    }
    if (lines.length) parts.push(`Sheet ${si + 1}:\n${lines.join('\n')}`);
  }
  return readableText(parts.join('\n\n'));
}

// --- PDF ---------------------------------------------------------------------

let winAnsiDecoder: TextDecoder | null = null;

function winAnsiText(codes: number[]): string {
  try {
    if (!winAnsiDecoder) winAnsiDecoder = new TextDecoder('windows-1252');
    return winAnsiDecoder.decode(new Uint8Array(codes));
  } catch {
    return codes.map((c) => String.fromCharCode(c)).join('');
  }
}

function binaryString(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as unknown as number[]);
  }
  return out;
}

function hexToUnicode(hex: string): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length <= 2) return clean.length === 2 ? String.fromCharCode(parseInt(clean, 16)) : '';
  let out = '';
  for (let i = 0; i + 3 < clean.length; i += 4) {
    out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
  }
  return out;
}

function parseCMap(src: string, map: Map<number, string>) {
  const charBlocks = /beginbfchar([\s\S]*?)endbfchar/g;
  let m: RegExpExecArray | null;
  while ((m = charBlocks.exec(src))) {
    const pairRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/g;
    let p: RegExpExecArray | null;
    while ((p = pairRe.exec(m[1]))) {
      const code = parseInt(p[1], 16);
      const value = hexToUnicode(p[2]);
      if (!Number.isNaN(code) && value) map.set(code, value);
    }
  }
  const rangeBlocks = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = rangeBlocks.exec(src))) {
    const itemRe = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]*)\])/g;
    let p: RegExpExecArray | null;
    while ((p = itemRe.exec(m[1]))) {
      const lo = parseInt(p[1], 16);
      const hi = Math.min(parseInt(p[2], 16), lo + 4095);
      if (Number.isNaN(lo) || Number.isNaN(hi)) continue;
      if (p[3]) {
        const base = hexToUnicode(p[3]);
        if (!base) continue;
        const chars = [...base];
        for (let c = lo; c <= hi; c++) {
          const lastCode = chars[chars.length - 1].charCodeAt(0) + (c - lo);
          const value = chars.length > 1
            ? chars.slice(0, -1).join('') + String.fromCharCode(lastCode)
            : String.fromCharCode(lastCode);
          map.set(c, value);
        }
      } else if (p[4]) {
        const arr = [...p[4].matchAll(/<([0-9a-fA-F]+)>/g)].map((x) => hexToUnicode(x[1]));
        for (let c = lo; c <= hi && c - lo < arr.length; c++) {
          if (arr[c - lo]) map.set(c, arr[c - lo]);
        }
      }
    }
  }
}

function decodePdfLiteral(inner: string, map: Map<number, string>): string {
  const codes: number[] = [];
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (ch !== '\\') { codes.push(ch.charCodeAt(0) & 255); continue; }
    i++;
    const n = inner[i];
    if (n === undefined) break;
    if (n === 'n') codes.push(10);
    else if (n === 'r') codes.push(13);
    else if (n === 't') codes.push(9);
    else if (n === 'b') codes.push(8);
    else if (n === 'f') codes.push(12);
    else if (n === '\r') { if (inner[i + 1] === '\n') i++; }
    else if (n === '\n') { /* line continuation */ }
    else if (n >= '0' && n <= '7') {
      let oct = n;
      while (oct.length < 3 && inner[i + 1] >= '0' && inner[i + 1] <= '7') oct += inner[++i];
      codes.push(parseInt(oct, 8) & 255);
    } else codes.push(n.charCodeAt(0) & 255);
  }
  return decodePdfBytes(codes, map);
}

function decodePdfBytes(codes: number[], map: Map<number, string>): string {
  if (codes.length === 0) return '';
  const mapKeys = map.size;
  let hasTwoByte = false;
  if (mapKeys > 0) {
    for (const k of map.keys()) { if (k > 255) { hasTwoByte = true; break; } }
  }
  if (hasTwoByte && codes.length % 2 === 0) {
    let all = true;
    const pairs: number[] = [];
    for (let i = 0; i < codes.length; i += 2) {
      const code = (codes[i] << 8) | codes[i + 1];
      pairs.push(code);
      if (!map.has(code)) { all = false; break; }
    }
    if (all) return pairs.map((c) => map.get(c) || '').join('');
  }
  // Build runs: glyphs that are mapped are decoded one by one; the rest are
  // decoded as windows-1252 bytes.
  let out = '';
  let run: number[] = [];
  const flush = () => {
    if (run.length) { out += winAnsiText(run); run = []; }
  };
  for (const c of codes) {
    const hit = map.get(c);
    if (hit !== undefined) { flush(); out += hit; }
    else run.push(c);
  }
  flush();
  return out;
}

function decodePdfHex(hex: string, map: Map<number, string>): string {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const codes: number[] = [];
  for (let i = 0; i < clean.length; i += 2) codes.push(parseInt((clean.slice(i, i + 2) + '0').slice(0, 2), 16));
  return decodePdfBytes(codes, map);
}

function extractPdfContentText(content: string, map: Map<number, string>): string {
  let out = '';
  const re = /\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]+>|\[(?:\((?:\\[\s\S]|[^\\()])*\)|<[0-9A-Fa-f\s]+>|[^\[\]])*\]\s*TJ|T\*|Td|TD|Tm|ET|Tj|'|"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content))) {
    const tok = m[0];
    if (tok[0] === '(') {
      out += decodePdfLiteral(tok.slice(1, -1), map);
    } else if (tok[0] === '<') {
      out += decodePdfHex(tok.slice(1, -1), map);
    } else if (tok[0] === '[') {
      const inner = tok.replace(/\]\s*TJ$/, '').slice(1);
      const itemRe = /\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]+>|-?\d*\.?\d+/g;
      let im: RegExpExecArray | null;
      while ((im = itemRe.exec(inner))) {
        const it = im[0];
        if (it[0] === '(') out += decodePdfLiteral(it.slice(1, -1), map);
        else if (it[0] === '<') out += decodePdfHex(it.slice(1, -1), map);
        else if (parseFloat(it) <= -180) out += ' ';
      }
    } else if (out && !out.endsWith('\n')) {
      out += '\n';
    }
  }
  return out;
}

async function parsePdf(file: File): Promise<{ text: string; pages: number }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const raw = binaryString(bytes);
  if (/\/Encrypt\s/.test(raw)) throw new UploadError(MSG.lockedPdf);

  const cmapSources: string[] = [];
  const contentSources: string[] = [];
  const streamRe = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    if (end < 0) break;
    const dictStart = raw.lastIndexOf('<<', m.index);
    const dict = dictStart >= 0 ? raw.slice(dictStart, m.index) : '';
    streamRe.lastIndex = end + 9;
    if (/\/Subtype\s*\/Image/.test(dict)) continue;
    if (/\/Filter/.test(dict) && !/\/FlateDecode/.test(dict)) continue;
    let data = bytes.subarray(start, end);
    while (data.length && (data[data.length - 1] === 10 || data[data.length - 1] === 13)) {
      data = data.subarray(0, data.length - 1);
    }
    if (data.length === 0) continue;
    if (/\/FlateDecode/.test(dict)) {
      try {
        data = await inflateBytes(data, 'deflate');
      } catch {
        try { data = await inflateBytes(data, 'deflate-raw'); } catch { continue; }
      }
    }
    const src = binaryString(data);
    if (/beginbfchar|beginbfrange/.test(src)) { cmapSources.push(src); continue; }
    if (/\bBT\b/.test(src) && /(?:Tj|TJ)/.test(src)) contentSources.push(src);
  }
  if (contentSources.length === 0) {
    if (!/\/Type\s*\/Page\b/.test(raw) && !/\/Pages\b/.test(raw)) throw new UploadError(MSG.badPdf);
    throw new UploadError(MSG.scannedPdf);
  }

  const map = new Map<number, string>();
  for (const src of cmapSources) parseCMap(src, map);

  const lines: string[] = [];
  for (const src of contentSources) {
    const text = extractPdfContentText(src, map);
    for (const line of text.split('\n')) {
      const t = line.replace(/[ \t]{2,}/g, ' ').trim();
      if (t) lines.push(t);
    }
  }
  const text = tidyText(lines.join('\n'));
  if (countAlnum(text) < 2) throw new UploadError(MSG.scannedPdf);
  const pageMatches = raw.match(/\/Type\s*\/Page\b/g);
  const pages = pageMatches ? pageMatches.length : 0;
  return { text: clampText(text), pages };
}

// --- Images ------------------------------------------------------------------

async function loadImageSource(file: File): Promise<{ w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void }> {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    return {
      w: bmp.width,
      h: bmp.height,
      draw: (ctx, w, h) => { ctx.drawImage(bmp, 0, 0, w, h); bmp.close?.(); },
    };
  } catch {
    // fall through to the <img> path
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        w: img.naturalWidth,
        h: img.naturalHeight,
        draw: (ctx, w, h) => { ctx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url); },
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new UploadError(MSG.badImage));
    };
    img.src = url;
  });
}

function imageToJpeg(
  src: { w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void },
  maxSide: number,
  quality: number,
): string {
  const scale = Math.min(1, maxSide / Math.max(src.w, src.h));
  const w = Math.max(1, Math.round(src.w * scale));
  const h = Math.max(1, Math.round(src.h * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new UploadError(MSG.badImage);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  src.draw(ctx, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}

async function parseImage(file: File): Promise<UploadReadResult> {
  let src: { w: number; h: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void };
  try { src = await loadImageSource(file); } catch (e) {
    if (e instanceof UploadError) throw e;
    throw new UploadError(MSG.badImage);
  }
  if (!src.w || !src.h) throw new UploadError(MSG.badImage);
  if (src.w < 12 || src.h < 12) throw new UploadError(MSG.smallImage);
  const dataUrl = imageToJpeg(src, 1600, 0.86);
  const preview = imageToJpeg(src, 520, 0.78);
  return {
    kind: 'image',
    name: file.name || 'photo.jpg',
    size: file.size,
    text: '',
    dataUrl,
    preview,
    detail: `${src.w} x ${src.h} image`,
  };
}

// --- Entry point -------------------------------------------------------------

export async function readUploadFile(file: File): Promise<UploadReadResult> {
  if (!file) throw new UploadError(MSG.empty);
  if (file.size === 0) throw new UploadError(MSG.empty);
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError(MSG.tooLarge);

  const ext = extOf(file.name);
  const mime = (file.type || '').toLowerCase();
  const name = file.name || `upload.${ext || 'file'}`;
  const base = { name, size: file.size };

  if (ext === 'svg' || mime === 'image/svg+xml') throw new UploadError(MSG.svg);
  if (ext === 'heic' || ext === 'heif' || /image\/(heic|heif)/.test(mime)) throw new UploadError(MSG.heic);
  if (ext === 'doc') throw new UploadError(MSG.legacyWord);
  if (ext === 'ppt') throw new UploadError(MSG.legacySlides);
  if (ext === 'xls') throw new UploadError(MSG.legacySheet);

  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext) || (mime.startsWith('image/') && mime !== 'image/svg+xml');
  if (isImage) {
    const result = await parseImage(file);
    return { ...result, name, size: file.size };
  }

  if (ext === 'pdf' || mime === 'application/pdf') {
    try {
      const pdf = await parsePdf(file);
      const detail = pdf.pages > 0 ? `PDF, ${pdf.pages} ${pdf.pages === 1 ? 'page' : 'pages'}` : 'PDF';
      return { kind: 'document', ...base, text: pdf.text, detail };
    } catch (e) {
      if (e instanceof UploadError) throw e;
      throw new UploadError(MSG.badPdf);
    }
  }

  if (ext === 'docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const text = await parseDocx(file);
    return { kind: 'document', ...base, text, detail: 'Word document' };
  }
  if (ext === 'odt' || mime === 'application/vnd.oasis.opendocument.text') {
    const text = await parseOdt(file);
    return { kind: 'document', ...base, text, detail: 'Text document' };
  }
  if (ext === 'pptx' || mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') {
    const text = await parsePptx(file);
    return { kind: 'document', ...base, text, detail: 'Presentation' };
  }
  if (ext === 'xlsx' || mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') {
    const text = await parseXlsx(file);
    return { kind: 'document', ...base, text, detail: 'Spreadsheet' };
  }

  const textExts = ['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'log', 'html', 'htm', 'xml', 'rst', 'yaml', 'yml'];
  const isText = textExts.includes(ext) || mime.startsWith('text/') || mime === 'application/json' || mime === 'application/xml';
  if (isText) {
    const raw = new TextDecoder('utf-8').decode(new Uint8Array(await file.arrayBuffer()));
    const text = ext === 'html' || ext === 'htm' || mime === 'text/html' ? htmlToText(raw) : raw;
    return {
      kind: 'document',
      ...base,
      text: readableText(text),
      detail: ext === 'pdf' ? 'PDF' : ext === 'csv' || ext === 'tsv' ? 'Data file' : 'Text file',
    };
  }

  throw new UploadError(MSG.unsupported);
}
