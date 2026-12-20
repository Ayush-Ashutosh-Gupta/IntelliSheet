// Note quality helpers shared by the note renderer, the HTML export and the
// AI note generators. The module parses the custom graph and diagram blocks,
// renders them as responsive SVG, checks that every required section exists
// and fills any gap deterministically if the model reply is incomplete.

export type NoteBlockKind = 'graph' | 'diagram';

export interface RenderedNoteBlock {
  kind: NoteBlockKind;
  title: string;
  svg: string;
  html: string;
  error?: never;
}

export interface InvalidNoteBlock {
  kind: NoteBlockKind;
  error: string;
  title?: never;
  svg?: never;
  html?: never;
}

export type NoteBlockResult = RenderedNoteBlock | InvalidNoteBlock;

export interface GraphSpec {
  type: 'bar' | 'line' | 'pie';
  title: string;
  labels: string[];
  values: number[];
  unit: string;
}

export interface DiagramNode {
  id: string;
  label: string;
}

export interface DiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface DiagramSpec {
  title: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
}

const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch] || ch);
}

function hashId(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h.toString(36);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function cleanText(value: string): string {
  return String(value ?? '')
    .replace(/[\u2014\u2013]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(text: string, max: number): string {
  const value = cleanText(text);
  if (value.length <= max) return value;
  return `${value.slice(0, Math.max(1, max - 1)).trimEnd()}...`;
}

function wrapLabel(text: string, maxChars: number, maxLines = 2): string[] {
  const words = cleanText(text).split(' ').filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
      continue;
    }
    if (current) {
      lines.push(current);
      current = '';
    }
    if (word.length > maxChars) {
      let rest = word;
      while (rest.length > maxChars) {
        lines.push(rest.slice(0, maxChars));
        rest = rest.slice(maxChars);
      }
      current = rest;
    } else {
      current = word;
    }
    if (lines.length >= maxLines) break;
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === 0) lines.push(truncate(text, maxChars));
  const consumed = lines.join(' ').replace(/\s+/g, ' ').trim();
  if (consumed.length < cleanText(text).length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = truncate(`${last}...`, maxChars).replace(/\.\.\.\.\.\.$/, '...');
    if (!lines[lines.length - 1].endsWith('...')) {
      lines[lines.length - 1] = `${truncate(last, Math.max(1, maxChars - 3))}...`;
    }
  }
  return lines;
}

function formatNumber(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const abs = Math.abs(value);
  if (abs >= 1000000) {
    const short = value / 1000000;
    return `${Number(short.toFixed(1))}M`;
  }
  if (abs >= 10000) return Math.round(value).toLocaleString('en-US');
  const rounded = Math.round(value * 100) / 100;
  return String(rounded);
}

function formatTick(value: number, step: number): string {
  const abs = Math.abs(value);
  if (abs >= 1000000) return `${Number((value / 1000000).toFixed(1))}M`;
  if (abs >= 10000) return `${Number((value / 1000).toFixed(1))}k`;
  const decimals = step < 1 ? Math.min(2, Math.ceil(-Math.log10(step))) : 0;
  return value.toFixed(decimals).replace(/\.0+$/, '');
}

function splitItems(raw: string): string[] {
  const text = raw.trim();
  if (!text) return [];
  if (text.includes('|')) return text.split('|').map((s) => s.trim()).filter(Boolean);
  if (text.includes(';')) return text.split(';').map((s) => s.trim()).filter(Boolean);
  if (text.includes(',')) return text.split(',').map((s) => s.trim()).filter(Boolean);
  return text.split(/\s{2,}/).map((s) => s.trim()).filter(Boolean);
}

// ---------------------------------------------------------------------------
// Graph blocks
// ---------------------------------------------------------------------------

export function parseGraphSource(source: string): GraphSpec | { error: string } {
  const fields: Record<string, string> = {};
  for (const rawLine of String(source ?? '').replace(/\r/g, '').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_ ]*)\s*:\s*(.*)$/);
    if (!match) continue;
    const key = match[1].trim().toLowerCase();
    fields[key] = match[2].trim();
  }

  const rawType = (fields.type || 'bar').toLowerCase();
  const type = rawType === 'line' || rawType === 'pie' || rawType === 'bar' ? rawType : null;
  if (!type) return { error: 'Graph type must be bar, line or pie.' };

  const rawLabels = fields.labels || fields.categories || fields.x || '';
  const rawValues = fields.values || fields.data || fields.y || '';
  if (!rawLabels) return { error: 'Graph needs labels.' };
  if (!rawValues) return { error: 'Graph needs values.' };

  let labels = splitItems(rawLabels)
    .map((label) => truncate(label.replace(/[\[\]]/g, ''), 48))
    .filter(Boolean);
  let values = splitItems(rawValues)
    .map((item) => {
      const match = item.replace(/,/g, '').match(/[-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?/i);
      return match ? Number(match[0]) : NaN;
    })
    .filter((value) => Number.isFinite(value));

  if (labels.length < 2 || values.length < 2) {
    return { error: 'Graph needs at least two labels and two values.' };
  }

  if (labels.length > values.length) labels = labels.slice(0, values.length);
  if (values.length > labels.length) {
    values = values.slice(0, labels.length);
  }

  const maxItems = 10;
  if (labels.length > maxItems) {
    labels = labels.slice(0, maxItems);
    values = values.slice(0, maxItems);
  }

  if (type === 'pie') {
    const pairs = labels
      .map((label, index) => ({ label, value: values[index] }))
      .filter((pair) => pair.value > 0);
    if (pairs.length < 2) return { error: 'Pie graph needs at least two positive values.' };
    labels = pairs.map((pair) => pair.label);
    values = pairs.map((pair) => pair.value);
  }

  if (type !== 'pie' && values.every((value) => value === 0)) {
    return { error: 'Graph values cannot all be zero.' };
  }

  const title = truncate(fields.title || 'Data Graph', 70) || 'Data Graph';
  const unit = truncate(fields.unit || fields.units || '', 14);
  return { type, title, labels, values, unit };
}

function buildTicks(min: number, max: number): { ticks: number[]; min: number; max: number; step: number } {
  let lo = min;
  let hi = max;
  if (lo === hi) {
    const pad = Math.abs(lo) > 0.01 ? Math.abs(lo) * 0.2 : 1;
    lo -= pad;
    hi += pad;
  }
  const span = hi - lo;
  const rough = span / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1e-9))));
  const normalized = rough / magnitude;
  const step = magnitude * (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10);
  const niceMin = Math.floor(lo / step) * step;
  const niceMax = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin, guard = 0; v <= niceMax + step * 0.001 && guard < 12; v += step, guard += 1) {
    ticks.push(Math.round(v * 1e9) / 1e9);
  }
  if (ticks.length < 2) ticks.push(niceMax + step);
  return { ticks, min: ticks[0], max: ticks[ticks.length - 1], step };
}

function svgOpen(title: string, width: number, height: number, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}" class="nb-svg"><title>${esc(title)}</title>${defs}`;
}

function renderAxes(
  spec: GraphSpec,
  width: number,
  height: number,
): { svg: string; left: number; top: number; plotW: number; plotH: number; mapY: (v: number) => number; plotBottom: number } {
  const left = 62;
  const right = 22;
  const top = 34;
  const bottomMargin = 74;
  const plotW = width - left - right;
  const plotH = height - top - bottomMargin;
  const plotBottom = top + plotH;

  let min = Math.min(...spec.values);
  let max = Math.max(...spec.values);
  if (min >= 0) min = 0;
  if (max <= 0) max = 0;
  const paddedMin = min < 0 && Math.max(...spec.values) <= 0 ? min : Math.min(0, min);
  const tickData = buildTicks(paddedMin, max <= 0 ? 0 : max);
  const { ticks } = tickData;
  const lo = tickData.min;
  const hi = tickData.max;
  const mapY = (value: number) => top + plotH - ((value - lo) / (hi - lo || 1)) * plotH;

  const parts: string[] = [];
  for (const tick of ticks) {
    const y = clamp(mapY(tick), top, plotBottom);
    parts.push(`<line class="nb-grid" x1="${left}" y1="${y.toFixed(1)}" x2="${left + plotW}" y2="${y.toFixed(1)}" />`);
    parts.push(
      `<text class="nb-axis-label" x="${left - 9}" y="${(y + 4).toFixed(1)}" text-anchor="end">${esc(formatTick(tick, tickData.step))}</text>`,
    );
  }
  parts.push(
    `<line class="nb-axis" x1="${left}" y1="${top}" x2="${left}" y2="${plotBottom}" />`,
    `<line class="nb-axis" x1="${left}" y1="${plotBottom}" x2="${left + plotW}" y2="${plotBottom}" />`,
  );
  if (spec.unit) {
    parts.push(
      `<text class="nb-unit" x="${left}" y="18">Unit: ${esc(truncate(spec.unit, 14))}</text>`,
    );
  }
  return { svg: parts.join(''), left, top, plotW, plotH, mapY, plotBottom };
}

function renderBarGraph(spec: GraphSpec): { svg: string; width: number; height: number } {
  const width = 720;
  const height = 408;
  const axes = renderAxes(spec, width, height);
  const { left, plotW, mapY, plotBottom } = axes;
  const count = spec.labels.length;
  const slot = plotW / count;
  const barW = clamp(slot * 0.56, 18, 62);
  const zeroY = mapY(0);
  const parts: string[] = [svgOpen(spec.title, width, height), axes.svg];

  spec.labels.forEach((label, index) => {
    const value = spec.values[index];
    const centerX = left + slot * index + slot / 2;
    const valueY = mapY(value);
    const top = Math.min(valueY, zeroY);
    const barHeight = Math.max(2, Math.abs(zeroY - valueY));
    const colorClass = `nb-c${(index % 6) + 1}`;
    parts.push(
      `<rect class="nb-bar ${colorClass}" x="${(centerX - barW / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${barW.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="5" />`,
    );
    const labelY = value >= 0 ? Math.max(16, top - 7) : Math.min(height - 58, top + barHeight + 16);
    parts.push(
      `<text class="nb-value" x="${centerX.toFixed(1)}" y="${labelY.toFixed(1)}" text-anchor="middle">${esc(formatNumber(value))}</text>`,
    );
    const maxChars = clamp(Math.floor(slot / 6.8), 6, 16);
    const lines = wrapLabel(label, maxChars, 2);
    const labelX = centerX.toFixed(1);
    const startY = plotBottom + 22;
    const tspans = lines
      .map((line, lineIndex) => `<tspan x="${labelX}" dy="${lineIndex === 0 ? 0 : 15}">${esc(line)}</tspan>`)
      .join('');
    parts.push(
      `<text class="nb-cat-label" x="${labelX}" y="${startY}" text-anchor="middle">${tspans}</text>`,
    );
  });
  parts.push('</svg>');
  return { svg: parts.join(''), width, height };
}

function renderLineGraph(spec: GraphSpec): { svg: string; width: number; height: number } {
  const width = 720;
  const height = 408;
  const axes = renderAxes(spec, width, height);
  const { left, plotW, mapY, plotBottom } = axes;
  const count = spec.labels.length;
  const stepX = count > 1 ? plotW / (count - 1) : plotW;
  const inset = count > 1 ? Math.min(34, stepX * 0.16) : plotW / 2;
  // Even spacing across the plot with a small inset on both sides.
  const xAt = (index: number) => left + inset + ((plotW - inset * 2) * index) / Math.max(1, count - 1);
  const points = spec.labels.map((_, index) => ({ x: xAt(index), y: mapY(spec.values[index]) }));
  const parts: string[] = [svgOpen(spec.title, width, height), axes.svg];
  const pointString = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  parts.push(`<polyline class="nb-line nb-c1" points="${pointString}" fill="none" />`);

  spec.labels.forEach((label, index) => {
    const point = points[index];
    const value = spec.values[index];
    parts.push(
      `<circle class="nb-dot nb-c${(index % 6) + 1}" cx="${point.x.toFixed(1)}" cy="${point.y.toFixed(1)}" r="5" />`,
    );
    const valueY = clamp(point.y - 11, 16, plotBottom - 4);
    parts.push(
      `<text class="nb-value" x="${point.x.toFixed(1)}" y="${valueY.toFixed(1)}" text-anchor="middle">${esc(formatNumber(value))}</text>`,
    );
    const slot = count > 1 ? (plotW - inset * 2) / (count - 1) : plotW;
    const maxChars = clamp(Math.floor(slot / 6.6), 6, 16);
    const lines = wrapLabel(label, maxChars, 2);
    const labelX = point.x.toFixed(1);
    const tspans = lines
      .map((line, lineIndex) => `<tspan x="${labelX}" dy="${lineIndex === 0 ? 0 : 15}">${esc(line)}</tspan>`)
      .join('');
    parts.push(
      `<text class="nb-cat-label" x="${labelX}" y="${(plotBottom + 22).toFixed(1)}" text-anchor="middle">${tspans}</text>`,
    );
  });
  parts.push('</svg>');
  return { svg: parts.join(''), width, height };
}

function renderPieGraph(spec: GraphSpec): { svg: string; width: number; height: number } {
  const width = 720;
  const labels = [...spec.labels];
  const values = [...spec.values];
  const maxSlices = 8;
  if (labels.length > maxSlices) {
    const keptLabels = labels.slice(0, maxSlices - 1);
    const keptValues = values.slice(0, maxSlices - 1);
    const restLabels = labels.slice(maxSlices - 1);
    const restValue = values.slice(maxSlices - 1).reduce((sum, value) => sum + value, 0);
    keptLabels.push(`Other (${restLabels.length} items)`);
    keptValues.push(restValue);
    labels.splice(0, labels.length, ...keptLabels);
    values.splice(0, values.length, ...keptValues);
  }

  const height = clamp(150 + labels.length * 34, 300, 470);
  const cx = 186;
  const cy = height / 2 + 6;
  const radius = 118;
  const total = values.reduce((sum, value) => sum + value, 0) || 1;
  const parts: string[] = [svgOpen(spec.title, width, height)];
  let angle = -Math.PI / 2;

  labels.forEach((label, index) => {
    const value = values[index];
    const fraction = value / total;
    if (fraction <= 0) return;
    const sweep = fraction * Math.PI * 2;
    const colorClass = `nb-c${(index % 6) + 1}`;
    if (sweep >= Math.PI * 2 - 0.0001) {
      parts.push(`<circle class="nb-slice ${colorClass}" cx="${cx}" cy="${cy}" r="${radius}" />`);
    } else {
      const startX = cx + radius * Math.cos(angle);
      const startY = cy + radius * Math.sin(angle);
      const endAngle = angle + sweep;
      const endX = cx + radius * Math.cos(endAngle);
      const endY = cy + radius * Math.sin(endAngle);
      const largeArc = sweep > Math.PI ? 1 : 0;
      parts.push(
        `<path class="nb-slice ${colorClass}" d="M ${cx} ${cy} L ${startX.toFixed(1)} ${startY.toFixed(1)} A ${radius} ${radius} 0 ${largeArc} 1 ${endX.toFixed(1)} ${endY.toFixed(1)} Z" />`,
      );
    }
    if (fraction >= 0.06) {
      const mid = angle + sweep / 2;
      const labelX = cx + radius * 0.62 * Math.cos(mid);
      const labelY = cy + radius * 0.62 * Math.sin(mid);
      parts.push(
        `<text class="nb-pie-label" x="${labelX.toFixed(1)}" y="${(labelY + 4).toFixed(1)}" text-anchor="middle">${esc(`${Math.round(fraction * 100)}%`)}</text>`,
      );
    }
    angle += sweep;
  });

  const legendX = 344;
  const itemH = 27;
  const startY = cy - ((labels.length - 1) * itemH) / 2;
  labels.forEach((label, index) => {
    const value = values[index];
    const pct = (value / total) * 100;
    const y = startY + index * itemH;
    parts.push(
      `<rect class="nb-legend-box nb-c${(index % 6) + 1}" x="${legendX}" y="${(y - 10).toFixed(1)}" width="12" height="12" rx="3" />`,
      `<text class="nb-legend-label" x="${legendX + 20}" y="${(y + 1).toFixed(1)}">${esc(truncate(label, 30))}</text>`,
      `<text class="nb-legend-value" x="${width - 18}" y="${(y + 1).toFixed(1)}" text-anchor="end">${esc(`${formatNumber(value)}${spec.unit ? ` ${spec.unit}` : ''} (${pct.toFixed(pct >= 10 ? 0 : 1)}%)`)}</text>`,
    );
  });
  parts.push('</svg>');
  return { svg: parts.join(''), width, height };
}

export function renderGraphSVG(spec: GraphSpec): { svg: string; width: number; height: number } {
  if (spec.type === 'pie') return renderPieGraph(spec);
  if (spec.type === 'line') return renderLineGraph(spec);
  return renderBarGraph(spec);
}

// ---------------------------------------------------------------------------
// Diagram blocks
// ---------------------------------------------------------------------------

export function parseDiagramSource(source: string): DiagramSpec | { error: string } {
  const nodes: DiagramNode[] = [];
  const edges: DiagramEdge[] = [];
  const known = new Set<string>();
  const edgeKeys = new Set<string>();
  let title = 'Concept Diagram';

  const addNode = (id: string, label?: string) => {
    const cleanId = id.trim();
    if (!cleanId) return;
    const existing = nodes.find((node) => node.id === cleanId);
    const cleanLabel = label ? truncate(label.replace(/^["']|["']$/g, '').replace(/[\[\]]/g, ''), 64) : '';
    if (existing) {
      if (cleanLabel && existing.label === existing.id) existing.label = cleanLabel;
      return;
    }
    if (nodes.length >= 16) return;
    nodes.push({ id: cleanId, label: cleanLabel || cleanId });
    known.add(cleanId);
  };

  const lines = String(source ?? '').replace(/\r/g, '').split('\n');
  for (const rawLine of lines) {
    const line = rawLine
      .trim()
      .replace(/^[-*+]\s+/, '')
      .replace(/[;,]\s*$/, '')
      .replace(/^graph\s+(TD|LR|RL|BT)\s*$/i, '');
    if (!line || line.startsWith('#') || line.startsWith('//')) continue;
    if (/^(graph|flowchart)\s+(TD|LR|RL|BT)?\s*$/i.test(line)) continue;
    if (/^```/.test(line)) continue;

    const titleMatch = line.match(/^title\s*:\s*(.+)$/i);
    if (titleMatch) {
      title = truncate(titleMatch[1], 70) || title;
      continue;
    }

    const edgeMatch = line.match(
      /^([A-Za-z0-9_]+)(?:\s*\[([^\]]*)\])?\s*(?:-->|->|=>|\u2192)\s*([A-Za-z0-9_]+)(?:\s*\[([^\]]*)\])?(?:\s*(?::|\|)\s*(.+))?$/,
    );
    if (edgeMatch) {
      const from = edgeMatch[1];
      const to = edgeMatch[3];
      addNode(from, edgeMatch[2]);
      addNode(to, edgeMatch[4]);
      const edgeLabel = edgeMatch[5] ? truncate(edgeMatch[5], 24) : '';
      const key = `${from}>${to}`;
      if (from !== to && !edgeKeys.has(key) && edges.length < 28) {
        edgeKeys.add(key);
        edges.push({ from, to, label: edgeLabel || undefined });
      }
      continue;
    }

    const nodeMatch = line.match(/^([A-Za-z0-9_]+)\s*\[\s*(.+?)\s*\]$/);
    if (nodeMatch) {
      addNode(nodeMatch[1], nodeMatch[2]);
      continue;
    }

    // Typed node declaration such as A[Start] without a link is already
    // handled above; anything else is ignored so stray prose never breaks
    // a valid diagram.
  }

  if (nodes.length < 2 || edges.length < 1) {
    return { error: 'Diagram needs at least two nodes and one link.' };
  }
  return { title, nodes: nodes.slice(0, 14), edges };
}

function layoutDiagram(spec: DiagramSpec) {
  const nodeW = 172;
  const nodeH = 50;
  const hGap = 34;
  const rowGap = 26;
  const layerGap = 56;
  const pad = 20;
  const maxCols = 3;

  const ids = spec.nodes.map((node) => node.id);
  const outgoing = new Map<string, string[]>();
  const incoming = new Map<string, string[]>();
  for (const id of ids) {
    outgoing.set(id, []);
    incoming.set(id, []);
  }
  for (const edge of spec.edges) {
    if (!outgoing.has(edge.from) || !outgoing.has(edge.to)) continue;
    outgoing.get(edge.from)!.push(edge.to);
    incoming.get(edge.to)!.push(edge.from);
  }

  // Layered layout: nodes with no parents sit in the first layer, every
  // other node is placed one layer below its deepest parent.
  const layer = new Map<string, number>();
  const queue: string[] = [];
  for (const id of ids) {
    if ((incoming.get(id) || []).length === 0) {
      layer.set(id, 0);
      queue.push(id);
    }
  }
  if (queue.length === 0) {
    layer.set(ids[0], 0);
    queue.push(ids[0]);
  }
  const visits = new Map<string, number>();
  while (queue.length > 0) {
    const id = queue.shift()!;
    const count = (visits.get(id) || 0) + 1;
    if (count > 6) continue;
    visits.set(id, count);
    const base = layer.get(id) ?? 0;
    for (const next of outgoing.get(id) || []) {
      const candidate = Math.min(base + 1, 8);
      if (!layer.has(next) || (layer.get(next) as number) < candidate) {
        layer.set(next, candidate);
        queue.push(next);
      }
    }
  }
  for (const id of ids) {
    if (!layer.has(id)) layer.set(id, 0);
  }

  const layerNumbers = Array.from(new Set(Array.from(layer.values()))).sort((a, b) => a - b);
  const rows: { ids: string[]; y: number }[] = [];
  let cursorY = pad;
  let maxRowCount = 1;
  layerNumbers.forEach((layerNumber, layerIndex) => {
    const layerIds = ids.filter((id) => layer.get(id) === layerNumber);
    const chunkCount = Math.max(1, Math.ceil(layerIds.length / maxCols));
    for (let chunk = 0; chunk < chunkCount; chunk += 1) {
      const chunkIds = layerIds.slice(chunk * maxCols, chunk * maxCols + maxCols);
      rows.push({ ids: chunkIds, y: cursorY });
      maxRowCount = Math.max(maxRowCount, chunkIds.length);
      cursorY += nodeH + (chunk < chunkCount - 1 ? rowGap : 0);
    }
    if (layerIndex < layerNumbers.length - 1) cursorY += layerGap;
  });

  const width = Math.max(360, maxRowCount * nodeW + (maxRowCount - 1) * hGap + pad * 2);
  const height = cursorY + pad;
  const positions = new Map<string, { x: number; y: number; layer: number }>();
  for (const row of rows) {
    const count = row.ids.length;
    const rowWidth = count * nodeW + Math.max(0, count - 1) * hGap;
    const startX = (width - rowWidth) / 2;
    row.ids.forEach((id, index) => {
      positions.set(id, {
        x: startX + index * (nodeW + hGap),
        y: row.y,
        layer: layer.get(id) ?? 0,
      });
    });
  }

  const roots = new Set(ids.filter((id) => (incoming.get(id) || []).length === 0));
  if (roots.size === 0) roots.add(ids[0]);
  return { positions, roots, width, height, nodeW, nodeH };
}

export function renderDiagramSVG(spec: DiagramSpec): { svg: string; width: number; height: number } {
  const uid = hashId(`${spec.title}|${spec.nodes.map((n) => `${n.id}:${n.label}`).join('|')}|${spec.edges.map((e) => `${e.from}>${e.to}`).join('|')}`);
  const { positions, roots, width, height, nodeW, nodeH } = layoutDiagram(spec);
  const markerId = `nb-arrow-${uid}`;
  const defs = `<defs><marker id="${markerId}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7.5" markerHeight="7.5" orient="auto-start-reverse"><path class="nb-arrow-head" d="M 0 0 L 10 5 L 0 10 Z" /></marker></defs>`;
  const parts: string[] = [svgOpen(spec.title, width, height, defs)];

  // Edges first so the nodes sit above the arrow ends.
  for (const edge of spec.edges) {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) continue;
    let sx: number;
    let sy: number;
    let ex: number;
    let ey: number;
    const horizontal = Math.abs(to.y - from.y) < 4;
    if (horizontal) {
      const forward = to.x >= from.x;
      sx = forward ? from.x + nodeW : from.x;
      sy = from.y + nodeH / 2;
      ex = forward ? to.x : to.x + nodeW;
      ey = to.y + nodeH / 2;
    } else {
      const down = to.y > from.y;
      sx = from.x + nodeW / 2;
      sy = down ? from.y + nodeH : from.y;
      ex = to.x + nodeW / 2;
      ey = down ? to.y : to.y + nodeH;
    }
    // Keep the arrow tip just outside the target box.
    const arrowGap = 2;
    if (to.y > from.y) ey -= arrowGap;
    else if (to.y < from.y) ey += arrowGap;
    else ex += to.x >= from.x ? -arrowGap : arrowGap;
    const finalPath = horizontal
      ? `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${((sx + ex) / 2).toFixed(1)} ${sy.toFixed(1)}, ${((sx + ex) / 2).toFixed(1)} ${ey.toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`
      : `M ${sx.toFixed(1)} ${sy.toFixed(1)} C ${sx.toFixed(1)} ${((sy + ey) / 2).toFixed(1)}, ${ex.toFixed(1)} ${((sy + ey) / 2).toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    parts.push(
      `<path class="nb-edge" d="${finalPath}" fill="none" marker-end="url(#${markerId})" />`,
    );
    if (edge.label) {
      const lx = (sx + ex) / 2;
      const ly = Math.abs(to.y - from.y) < 4 ? sy - 7 : (sy + ey) / 2;
      parts.push(
        `<text class="nb-edge-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${esc(truncate(edge.label, 24))}</text>`,
      );
    }
  }

  for (const node of spec.nodes) {
    const pos = positions.get(node.id);
    if (!pos) continue;
    const lines = wrapLabel(node.label, 21, 2);
    const centerX = pos.x + nodeW / 2;
    const centerY = pos.y + nodeH / 2;
    const firstDy = lines.length > 1 ? -7 : 0;
    const tspans = lines
      .map((line, index) => `<tspan x="${centerX.toFixed(1)}" dy="${index === 0 ? firstDy : 15}">${esc(line)}</tspan>`)
      .join('');
    const isRoot = roots.has(node.id);
    parts.push(
      `<g class="nb-node-group${isRoot ? ' nb-node-root' : ''}"><title>${esc(node.label)}</title><rect class="nb-node" x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}" width="${nodeW}" height="${nodeH}" rx="12" /><text class="nb-node-label" x="${centerX.toFixed(1)}" y="${centerY.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${tspans}</text></g>`,
    );
  }

  parts.push('</svg>');
  return { svg: parts.join(''), width, height };
}

// ---------------------------------------------------------------------------
// Shared block rendering
// ---------------------------------------------------------------------------

export function buildFigureHTML(kind: NoteBlockKind, title: string, svg: string): string {
  return `<figure class="note-visual note-visual-${kind}"><figcaption>${esc(title)}</figcaption><div class="note-visual-scroll">${svg}</div></figure>`;
}

export function renderNoteBlock(kind: string, source: string): NoteBlockResult {
  const lower = String(kind || '').toLowerCase();
  if (lower === 'graph') {
    const parsed = parseGraphSource(source);
    if ('error' in parsed) return { kind: 'graph', error: parsed.error };
    const { svg } = renderGraphSVG(parsed);
    return { kind: 'graph', title: parsed.title, svg, html: buildFigureHTML('graph', parsed.title, svg) };
  }
  if (lower === 'diagram') {
    const parsed = parseDiagramSource(source);
    if ('error' in parsed) return { kind: 'diagram', error: parsed.error };
    const { svg } = renderDiagramSVG(parsed);
    return { kind: 'diagram', title: parsed.title, svg, html: buildFigureHTML('diagram', parsed.title, svg) };
  }
  return { kind: 'graph', error: 'Unknown visual block.' };
}

const FENCED_VISUAL_RE = /^[ \t]*```[ \t]*(graph|diagram)\b[^\n]*\n([\s\S]*?)^[ \t]*```[ \t]*$/gim;

/**
 * Converts graph and diagram fences into HTML figures for the HTML export.
 * Invalid fences are dropped, matching the on-screen renderer.
 */
export function pullVisualBlocks(markdown: string): { markdown: string; html: string[] } {
  const html: string[] = [];
  const replaced = String(markdown ?? '').replace(
    FENCED_VISUAL_RE,
    (_full: string, lang: string, body: string) => {
      const result = renderNoteBlock(String(lang).toLowerCase(), body);
      if (!result || result.error) return '';
      html.push(result.html);
      return `\n\n@@NOTE_VISUAL_${html.length - 1}@@\n\n`;
    },
  );
  return { markdown: replaced, html };
}

/** Removes invalid graph or diagram fences from generated notes. */
export function sanitizeNoteBlocks(markdown: string): string {
  const cleaned = String(markdown ?? '').replace(
    FENCED_VISUAL_RE,
    (full: string, lang: string, body: string) => {
      const result = renderNoteBlock(String(lang).toLowerCase(), body);
      return result && !result.error ? full : '';
    },
  );
  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

// ---------------------------------------------------------------------------
// Prompt text
// ---------------------------------------------------------------------------

export const NOTE_SECTION_ORDER = [
  'topics',
  'concepts',
  'table',
  'facts',
  'diagram',
  'graph',
  'examples',
  'pitfalls',
  'questions',
] as const;

export type NoteSectionKey = (typeof NOTE_SECTION_ORDER)[number];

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
};

const NOTE_SECTION_HEADINGS: Record<NoteSectionKey, string> = {
  topics: '## 1. Important Topics',
  concepts: '## 2. Key Concepts',
  table: '',
  facts: '## 3. Formula Sheet and Key Facts',
  diagram: '## 4. Concept Diagram',
  graph: '## 5. Data Graph',
  examples: '## 6. Worked Examples',
  pitfalls: '## 7. Common Pitfalls and Mistakes',
  questions: '## 8. Important Questions with Answers',
};

export function notesPromptBlockSyntax(): string {
  return `Graph block syntax (use the exact tag graph):
\`\`\`graph
type: bar
title: Clear title saying what the data shows
labels: First label | Second label | Third label | Fourth label
values: 12 | 18 | 9 | 15
unit: marks
\`\`\`
- type is bar, line or pie. Use line for trends over time, pie for parts of a whole, bar for comparisons.
- 3 to 8 labels and exactly the same number of values. Separate items with |.
- unit is optional (for example %, marks, years, count). Never write words in values.

Diagram block syntax (use the exact tag diagram):
\`\`\`diagram
title: Concept Map
A[Main Topic] -> B[First Idea]
A[Main Topic] -> C[Second Idea]
B[First Idea] -> D[Key Detail]
\`\`\`
- IDs are single words with letters or numbers. Labels are 2 to 5 words. Use 5 to 9 nodes and 4 to 9 links.
- Put the main idea first, then branches for parts, stages, causes, effects or comparisons.`;
}

export function buildNotesPrompt(options: {
  track: 'academic' | 'competitive';
  contextLines: string[];
  topic: string;
}): string {
  const academic = options.track === 'academic';
  const context = options.contextLines.filter(Boolean).join('\n');
  return `You are IntelliSheet-AI, an expert teacher and exam coach. Write COMPLETE, exam-ready ${academic ? 'academic notes' : 'competitive exam notes'} for the syllabus below.

${context}

MANDATORY OUTPUT RULES
- Return only the notes in Markdown. No greeting, no closing note, and never mention these rules.
- Start with one title line as \`# <Short chapter title>\`.
- Every note MUST contain all nine numbered sections below, with the exact \`##\` headings, in this order. A missing section makes the notes unusable.
- Use sub-headings only as \`###\` lines and follow the exact sub-heading style given for each section. Do not add extra \`#\` or \`##\` headings.
- Use real, accurate subject content for this topic. Never write placeholders such as "add here", "TODO", "varies" or "relevant content".
- Write in clear, simple English. Use LaTeX $...$ or $$...$$ for all mathematics.
- Keep explanations tight and information-dense (about 1200 to 1800 words plus tables and visuals) so the reply is never cut short. Finish every section completely.

TEXT HIERARCHY AND STYLE RULES
- Bold key terms with **term**, italicise emphasis or contrasts with *word*, and underline a critical rule or final result with ++text++.
- Semantic inline markers (use them across the note, never inside headings):
  - [[key: key term or definition to remember]] for key terms and core rules.
  - [[warn: warning, trap or common mistake]] for warnings and pitfalls.
  - [[example: small example or analogy]] for examples.
  - [[tip: exam tip or shortcut]] for exam tips and memory hooks.
  - [[big: key point to remember]] for one-line key points that should stand out larger than normal explanation text.
- Keep body text normal size, and use [[big: ...]] only for the most important takeaway in a paragraph or section.
- Use these heading styles consistently: \`### Definition: <term>\` for definitions, \`### Example N: <title>\` for worked examples, \`### Pitfall: <title>\` for common pitfalls, \`### QN. <question>\` for important questions, \`### Summary: <title>\` for summaries and quick revision, and \`### Exam tip: <title>\` for exam tips. Important topics and important questions keep their own section heading styles.

## 1. Important Topics
A bullet list of 6 to 10 most important topics from the chapter(s). Each bullet must use \`- **Topic name:**\` followed by one line on why it matters in exams. Mark the most important term in each line with [[key: ...]].

## 2. Key Concepts
Deep explanations of every core concept using short paragraphs, bullets and consistent \`### Definition: <term>\` sub-headings. Then add a Markdown table with columns Concept | Meaning | Key formula or rule | Exam tip and at least 4 rows. Use real pipes and a header separator line. Use [[big: ...]] for the single most important takeaway per concept and [[example: ...]] for a quick example.

## 3. Formula Sheet and Key Facts
A Markdown table of all formulas, laws, values and must-remember facts with columns Formula or Fact | What each symbol means | When to use it (use Key fact | Explanation | Example if the topic has no formulas). Follow it with a \`### Summary: Memory hooks\` sub-heading and memory tricks or mnemonics. Use [[warn: ...]] for conditions where a formula fails.

## 4. Concept Diagram
A visual flow or concept map inside a fenced block with the exact tag diagram.

${notesPromptBlockSyntax().split('Diagram block syntax (use the exact tag diagram):')[1].trim()}

## 5. Data Graph
A chart inside a fenced block with the exact tag graph, using REAL data from the chapter: numerical facts, comparison values, percentages, counts, years or syllabus marks weightage. Do not invent fake survey numbers or statistics. If the chapter has no statistical data, chart a real countable set from the chapter (for example the number of types, steps, components or examples per category) and make the title say exactly what is counted. Never leave the graph empty and never use words in values.

${notesPromptBlockSyntax().split('Graph block syntax (use the exact tag graph):')[1].split('Diagram block syntax')[0].trim()}

## 6. Worked Examples
2 to 3 fully solved examples from easy to exam level. Start each one with \`### Example N: <short title>\`, then write the question, **Step 1:**, **Step 2:** and so on, and **Final answer:**. Show the working, not only the answer. Underline the final result with ++...++ and use [[tip: ...]] for the exam shortcut. Include at least one numerical or application example where the topic allows it.

## 7. Common Pitfalls and Mistakes
4 to 6 specific mistakes students make on this topic. Give each one a \`### Pitfall: <short title>\` sub-heading followed by a bullet: \`- **Mistake:** ... **Fix:** ...\`. Wrap the warning in [[warn: ...]] and underline the fix with ++...++.

## 8. Important Questions with Answers
5 to 7 high-probability exam questions with full answers. Mix short answers, reasoning and numerical questions. Give each one a \`### Q1. <question>\` sub-heading followed by **Answer:** ... and show steps for numerical questions. Mark the key term with [[key: ...]] and add an exam tip with [[tip: ...]] where useful.

## 9. Quick Revision and Exam Trends
${
  academic
    ? `- Very Important Questions (VIQs) with brief answers.
- Previous Year Questions (PYQs) and trend analysis of the chapter.
- Mnemonics and memory hooks.`
    : `- Level 2 and Level 3 questions with elegant solutions.
- PYQ analysis and shortcuts for the exam.
- Time-saving tricks and mental-math strategies.`
}
- Use \`### Summary: Quick revision\` and \`### Exam tip: ...\` sub-headings in this section.
- A final "Quick Revision Table" Markdown table with columns Topic | One-line revision | Must-remember point and at least 5 rows.

Before you answer, check silently: the \`#\` title and all nine \`##\` headings are present, sub-headings follow their section styles, semantic markers and ++underline++ are used correctly, at least two Markdown tables are included, the diagram block and graph block follow the exact syntax, there are at least two worked examples, four pitfalls, five questions with answers and six important topics.`;
}

// ---------------------------------------------------------------------------
// Audit and targeted repair
// ---------------------------------------------------------------------------

const SECTION_MATCHERS: Record<
  Exclude<NoteSectionKey, 'table' | 'graph' | 'diagram'>,
  { heading: string; pattern: RegExp }
> = {
  topics: {
    heading: '## Important Topics',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(important|key|must[- ]know|high[- ]yield)\s+topics?\b/i,
  },
  concepts: {
    heading: '## Key Concepts',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(key|core|main|advanced)\s+(concepts?|theory|ideas?)\b/i,
  },
  facts: {
    heading: '## Formula Sheet and Key Facts',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(formula(e)?\s+sheet|formulas?\s+and\s+(key\s+)?facts|key\s+facts|quick\s+revision\s+(sheet|table)|cheat\s+sheet|facts?\s+at\s+a\s+glance)\b/i,
  },
  examples: {
    heading: '## Worked Examples',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(worked|solved|illustrative|model)\s+examples?\b/i,
  },
  pitfalls: {
    heading: '## Common Pitfalls and Mistakes',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(common\s+)?(pitfalls?|mistakes?)\b/i,
  },
  questions: {
    heading: '## Important Questions with Answers',
    pattern: /^#{1,4}\s*(?:\d+[.)]\s*)?(?:.*\b)?(important|high[- ]yield|exam|practice|expected)\s+questions?\b/i,
  },
};

function normalizeHeadingText(line: string): string {
  return line
    .replace(/^#{1,6}\s*/, '')
    .replace(/^\d+(?:\.\d+)*[.)]?\s*/, '')
    .replace(/[*_`]/g, '')
    .replace(/:$/, '')
    .trim()
    .toLowerCase();
}

export function hasMarkdownTable(content: string): boolean {
  const lines = String(content ?? '').split('\n');
  const separator = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;
  for (let i = 1; i < lines.length - 1; i += 1) {
    if (!lines[i - 1].includes('|') || !separator.test(lines[i])) continue;
    if (lines[i + 1].includes('|') && !separator.test(lines[i + 1])) {
      const headerCells = lines[i - 1].split('|').filter((cell) => cell.trim()).length;
      const rowCells = lines[i + 1].split('|').filter((cell) => cell.trim()).length;
      if (headerCells >= 2 && rowCells >= 2) return true;
    }
  }
  return false;
}

function sectionBody(content: string, pattern: RegExp): string | null {
  const lines = String(content ?? '').split('\n');
  let best: string | null = null;
  let bestScore = -1;
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!/^#{1,4}\s/.test(line)) continue;
    if (!pattern.test(line)) continue;
    const level = (line.match(/^#+/) || ['#'])[0].length;
    const body: string[] = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const next = lines[j];
      const nextHeading = next.match(/^(#{1,4})\s/);
      if (nextHeading && nextHeading[1].length <= level) break;
      body.push(next);
    }
    const text = body.join('\n').trim();
    const score = text.replace(/[\s>*_`#-]/g, '').length;
    if (score > bestScore) {
      best = text;
      bestScore = score;
    }
  }
  return best;
}

function hasValidVisual(content: string, kind: 'graph' | 'diagram'): boolean {
  const re = new RegExp('^[ \\t]*```[ \\t]*' + kind + '\\b[^\\n]*\\n([\\s\\S]*?)^[ \\t]*```[ \\t]*$', 'gim');
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    const result = renderNoteBlock(kind, match[1]);
    if (result && !result.error) return true;
  }
  return false;
}

export function auditNotes(content: string): NoteSectionKey[] {
  const text = String(content ?? '');
  const missing: NoteSectionKey[] = [];

  (['topics', 'concepts', 'facts', 'examples', 'pitfalls', 'questions'] as const).forEach((key) => {
    const body = sectionBody(text, SECTION_MATCHERS[key].pattern);
    if (!body || body.replace(/[\s>*_`#-]/g, '').length < 20) missing.push(key);
  });

  const questionBody = sectionBody(text, SECTION_MATCHERS.questions.pattern);
  if (!missing.includes('questions')) {
    if (!questionBody || !/\banswer\s*[:\-]/i.test(questionBody)) missing.push('questions');
  }
  const exampleBody = sectionBody(text, SECTION_MATCHERS.examples.pattern);
  if (!missing.includes('examples')) {
    if (!exampleBody || !/(step\s*1|step\s*one|solution|final answer)/i.test(exampleBody)) missing.push('examples');
  }
  const pitfallBody = sectionBody(text, SECTION_MATCHERS.pitfalls.pattern);
  if (!missing.includes('pitfalls')) {
    const pitfallCount = (pitfallBody || '').split('\n').filter((line) => /^\s*(?:[-*+]|\d+[.)])\s+\S/.test(line)).length;
    if (pitfallCount < 2) missing.push('pitfalls');
  }

  if (!hasMarkdownTable(text)) missing.push('table');
  if (!hasValidVisual(text, 'diagram')) missing.push('diagram');
  if (!hasValidVisual(text, 'graph')) missing.push('graph');

  return NOTE_SECTION_ORDER.filter((key) => missing.includes(key));
}

export function buildRepairPrompt(missing: NoteSectionKey[], options: { topic: string }): string {
  const blocks: string[] = [];
  for (const key of missing) {
    if (key === 'table') {
      blocks.push(
        '- **Concept Table** (needed because the notes have no Markdown table): add a Markdown table with columns Concept | Meaning | Key formula or rule | Exam tip and at least 4 rows. Place it directly under a "### Quick Revision Table" heading.',
      );
      continue;
    }
    if (key === 'diagram') {
      blocks.push(
        `- ${NOTE_SECTION_HEADINGS.diagram} (needed because no valid diagram block exists): include one fenced diagram block using the exact diagram syntax:\n${notesPromptBlockSyntax()
          .split('Diagram block syntax (use the exact tag diagram):')[1]
          .trim()}`,
      );
      continue;
    }
    if (key === 'graph') {
      blocks.push(
        `- ${NOTE_SECTION_HEADINGS.graph} (needed because no valid graph block exists): include one fenced graph block using REAL data from the topic, using the exact graph syntax:\n${notesPromptBlockSyntax()
          .split('Graph block syntax (use the exact tag graph):')[1]
          .split('Diagram block syntax')[0]
          .trim()}`,
      );
      continue;
    }
    const heading = NOTE_SECTION_HEADINGS[key];
    const details: Record<Exclude<NoteSectionKey, 'table' | 'graph' | 'diagram'>, string> = {
      topics: '6 to 10 bullets in the format **Topic name** followed by why it matters in exams.',
      concepts: 'Clear explanations of every core concept, with a short table if useful.',
      facts: 'A Markdown table of formulas, laws and key facts with what each symbol means and when to use it, plus memory tricks.',
      examples: '2 to 3 fully solved examples with the question, **Step 1:**, **Step 2:** and **Final answer:**.',
      pitfalls: '4 to 6 bullets in the format **Mistake:** ... **Fix:** ...',
      questions: '5 to 7 questions, each as **Q1. ...** followed by **Answer:** with full working.',
    };
    blocks.push(`- ${heading}: ${details[key]}`);
  }

  return `The notes on "${options.topic}" are missing some required sections. Return ONLY the missing sections listed below, with the exact headings and complete content. Do not repeat sections that already exist. Do not add greetings or closing text. Use real, accurate content for this topic.

MISSING SECTIONS:
${blocks.join('\n\n')}`;
}

// ---------------------------------------------------------------------------
// Deterministic fallbacks
// ---------------------------------------------------------------------------

export interface NoteFillContext {
  topic: string;
  chapters?: string[];
}

function stripInlineMarkdown(text: string): string {
  return cleanText(
    String(text ?? '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\[\[(?:key|warn|example|tip|big|summary):\s*([\s\S]*?)\]\]/gi, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/\+\+([^+]+)\+\+/g, '$1')
      .replace(/\*([^*\s][^*]*?)\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''),
  );
}

function tableCell(text: string, max = 150): string {
  return truncate(
    stripInlineMarkdown(text)
      .replace(/\|/g, '/')
      .replace(/\s+/g, ' '),
    max,
  );
}

function sentenceTrim(text: string, max = 220): string {
  const clean = stripInlineMarkdown(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastStop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (lastStop > max * 0.5) return cut.slice(0, lastStop + 1).trim();
  return `${cut.trimEnd()}...`;
}

function topicLabel(ctx: NoteFillContext): string {
  const chapter = (ctx.chapters || []).map((item) => cleanText(item)).find(Boolean);
  const raw = chapter || cleanText(ctx.topic).split(/[,;\n]/)[0] || 'This topic';
  return truncate(stripInlineMarkdown(raw), 44);
}

function chapterItems(ctx: NoteFillContext): string[] {
  const items = (ctx.chapters || []).map((item) => stripInlineMarkdown(item)).filter(Boolean);
  if (items.length > 0) return items;
  return cleanText(ctx.topic)
    .split(/[,;\n]/)
    .map((item) => stripInlineMarkdown(item))
    .filter(Boolean);
}

interface ConceptItem {
  term: string;
  definition: string;
}

const GENERIC_SECTION_HEADS = /^(important topics?|key concepts?|formula|concept diagram|data graph|worked examples?|common pitfalls|important questions|quick revision|exam trends|quick revision table|practice questions|examples?|summary|introduction|conclusion|overview)$/i;

function stripNumberPrefix(text: string): string {
  return text.replace(/^\d+(?:\.\d+)*[.)]?\s*/, '').trim();
}

function headingsOf(content: string): string[] {
  const results: string[] = [];
  for (const rawLine of String(content ?? '').split('\n')) {
    const match = rawLine.trim().match(/^#{2,4}\s+(.+)$/);
    if (!match) continue;
    const title = stripNumberPrefix(stripInlineMarkdown(match[1])).replace(/:$/, '');
    if (title.length < 3 || title.length > 64) continue;
    if (GENERIC_SECTION_HEADS.test(title)) continue;
    if (/^(topic|chapter)\s+\d+$/i.test(title)) continue;
    if (!results.includes(title)) results.push(title);
  }
  return results.slice(0, 10);
}

function bulletLines(content: string): string[] {
  const results: string[] = [];
  for (const rawLine of String(content ?? '').split('\n')) {
    const match = rawLine.match(/^\s*(?:[-*+]|\d+[.)])\s+(.+)$/);
    if (!match) continue;
    const line = cleanText(match[1]);
    if (line.length < 18 || line.length > 320) continue;
    if (!results.includes(line)) results.push(line);
  }
  return results;
}

function definitionsOf(content: string): ConceptItem[] {
  const results: ConceptItem[] = [];
  const seen = new Set<string>();
  const push = (rawTerm: string, rawDef: string) => {
    const term = truncate(stripInlineMarkdown(rawTerm).replace(/[:.\-]+$/, ''), 56);
    const definition = sentenceTrim(rawDef, 240);
    if (term.length < 2 || definition.length < 12) return;
    const key = term.toLowerCase();
    if (seen.has(key) || GENERIC_SECTION_HEADS.test(term)) return;
    seen.add(key);
    results.push({ term, definition });
  };

  const boldRe = /^\s*(?:[-*+]|\d+[.)])\s+\*\*([^*]{2,64})\*\*\s*[:\-]\s*(.+)$/;
  const plainRe = /^\s*(?:[-*+]|\d+[.)])\s+([A-Z][A-Za-z0-9 /()'+-]{1,48}):\s+(.+)$/;
  const defRe = /^\s*(?:[-*+]|\d+[.)])\s+(.+?)\s+[:\-]\s+(.+)$/;
  const lines = String(content ?? '').split('\n');
  for (const line of lines) {
    const bold = line.match(boldRe);
    if (bold) {
      push(bold[1], bold[2]);
      continue;
    }
    const plain = line.match(plainRe);
    if (plain && plain[1].split(' ').length <= 6) {
      push(plain[1], plain[2]);
    }
  }
  if (results.length < 4) {
    for (const line of lines) {
      const match = line.match(defRe);
      if (!match) continue;
      const rawTerm = stripInlineMarkdown(match[1]);
      if (rawTerm.length > 44 || rawTerm.split(' ').length > 5) continue;
      if (/^(step|example|mistake|fix|answer|note|hint|tip|question)$/i.test(rawTerm)) continue;
      if (match[2].length < 24) continue;
      push(rawTerm, match[2]);
    }
  }
  return results.slice(0, 10);
}

function collectConcepts(content: string, ctx: NoteFillContext): ConceptItem[] {
  const concepts = definitionsOf(content);
  const seen = new Set(concepts.map((item) => item.term.toLowerCase()));
  const keyPoints = keyPointsOf(content);

  const add = (term: string, definition: string) => {
    const cleanTerm = truncate(stripInlineMarkdown(term), 56);
    if (cleanTerm.length < 2) return;
    const key = cleanTerm.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    concepts.push({ term: cleanTerm, definition: sentenceTrim(definition, 240) });
  };

  if (concepts.length < 3) {
    for (const heading of headingsOf(content)) {
      if (concepts.length >= 8) break;
      const definition = keyPoints.find((point) => point.toLowerCase().includes(heading.toLowerCase().slice(0, 12)));
      add(
        heading,
        definition
          ? stripInlineMarkdown(definition)
          : `Important part of ${topicLabel(ctx)}; revise its meaning, rules and one solved example.`.replace('one solved example', 'one exam example'),
      );
    }
  }
  if (concepts.length < 2) {
    for (const chapter of chapterItems(ctx)) {
      if (concepts.length >= 4) break;
      add(
        chapter,
        `Key syllabus topic in ${topicLabel(ctx)}; expect definition, reasoning and application questions in the exam.`,
      );
    }
  }
  if (concepts.length < 2) {
    const topic = topicLabel(ctx);
    add(topic, `Main idea of the chapter ${topic}; learn its meaning, rules and exam applications.`);
    add('Key rules and facts', 'Important rules, formulas and facts from the chapter that you must recall in the exam.');
  }
  return concepts.slice(0, 10);
}

function keyPointsOf(content: string): string[] {
  const results: string[] = [];
  for (const line of bulletLines(content)) {
    const clean = stripInlineMarkdown(line);
    if (clean.length < 20 || clean.length > 260) continue;
    if (/^(mistake|fix|answer|step \d|q\d+)/i.test(clean)) continue;
    if (!results.includes(clean)) results.push(clean);
    if (results.length >= 30) break;
  }
  return results;
}

interface NumericTable {
  labels: string[];
  values: number[];
  unit: string;
  title: string;
  numericHeader: string;
  labelHeader: string;
}

function parseMarkdownTableRows(lines: string[]): string[][] {
  return lines.map((line) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .replace(/\\\|/g, '\u0001')
      .split('|')
      .map((cell) => cell.replace(/\u0001/g, '|').trim()),
  );
}

function extractNumericTable(content: string): NumericTable | null {
  const lines = String(content ?? '').split('\n');
  const separator = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;
  for (let i = 1; i < lines.length - 1; i += 1) {
    if (!lines[i - 1].includes('|') || !separator.test(lines[i]) || !lines[i + 1].includes('|')) continue;
    const header = parseMarkdownTableRows([lines[i - 1]])[0];
    if (header.length < 2) continue;
    const rows: string[][] = [];
    for (let j = i + 1; j < lines.length; j += 1) {
      const line = lines[j];
      if (!line.trim() || !line.includes('|') || separator.test(line)) break;
      if (/^\s*#{1,6}\s/.test(line) || /^```/.test(line.trim())) break;
      rows.push(parseMarkdownTableRows([line])[0]);
      if (rows.length >= 40) break;
    }
    if (rows.length < 3) continue;

    for (let col = 1; col < header.length; col += 1) {
      const parsed: { label: string; value: number; unit: string }[] = [];
      for (const row of rows) {
        const cell = stripInlineMarkdown(row[col] ?? '');
        if (!cell) continue;
        const numMatch = cell.match(/^([-+]?\d[\d,]*(?:\.\d+)?)\s*(.*)$/);
        if (!numMatch) continue;
        const suffix = numMatch[2].trim();
        if (suffix.length > 0 && !/^(%|[A-Za-z\u00b0\u00b5][A-Za-z\u00b0\u00b5/^.\u00b2\u00b3 -]{0,12})$/.test(suffix)) continue;
        const value = Number(numMatch[1].replace(/,/g, ''));
        if (!Number.isFinite(value)) continue;
        const label = stripInlineMarkdown(row[0] ?? '');
        if (label.length < 2) continue;
        parsed.push({ label, value, unit: suffix });
      }
      if (parsed.length < 3) continue;
      if (parsed.every((item) => item.value === 0)) continue;
      const limited = parsed.slice(0, 8);
      const units = Array.from(new Set(limited.map((item) => item.unit).filter(Boolean)));
      const unit = units.length === 1 ? units[0] : '';
      const labelHeader = stripInlineMarkdown(header[0] ?? 'Category') || 'Category';
      const numericHeader = stripInlineMarkdown(header[col] ?? 'Value') || 'Value';
      const title = truncate(`${numericHeader} by ${labelHeader}`, 66);
      return {
        labels: limited.map((item) => truncate(item.label, 40)),
        values: limited.map((item) => item.value),
        unit,
        title,
        numericHeader,
        labelHeader,
      };
    }
  }
  return null;
}

function countItems(content: string, key: NoteSectionKey, pattern: RegExp): number {
  if (key === 'topics') {
    const body = sectionBody(content, SECTION_MATCHERS.topics.pattern);
    if (body) {
      const count = body.split('\n').filter((line) => /^\s*(?:[-*+]|\d+[.)])\s+\S/.test(line)).length;
      if (count > 0) return count;
    }
  }
  if (key === 'questions') {
    const body = sectionBody(content, SECTION_MATCHERS.questions.pattern);
    if (body) {
      const count = (body.match(/\banswer\s*[:\-]/gi) || []).length;
      if (count > 0) return count;
    }
  }
  if (key === 'pitfalls') {
    const body = sectionBody(content, SECTION_MATCHERS.pitfalls.pattern);
    if (body) {
      const count = body.split('\n').filter((line) => /^\s*(?:[-*+]|\d+[.)])\s+\S/.test(line)).length;
      if (count > 0) return count;
    }
  }
  if (key === 'examples') {
    const body = sectionBody(content, SECTION_MATCHERS.examples.pattern);
    if (body) {
      const count = (body.match(/^\s*(?:\*\*)?(?:example|solved example)\s*\d+/gim) || []).length;
      if (count > 0) return count;
    }
  }
  const body = sectionMap(content, key);
  if (body) {
    const sentences = body.split(/(?<=[.!?])\s+/).filter((part) => part.trim().length > 20).length;
    if (sentences > 0) return sentences;
  }
  return 0;
}

function sectionMap(content: string, key: NoteSectionKey): string | null {
  if (key === 'concepts') return sectionBody(content, SECTION_MATCHERS.concepts.pattern);
  if (key === 'table') {
    const lines = String(content ?? '').split('\n');
    const separator = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/;
    for (let i = 2; i < lines.length; i += 1) {
      if (separator.test(lines[i - 1])) {
        const rows = lines.slice(i).filter((line) => line.includes('|') && !/^\s*#/.test(line) && !separator.test(line));
        let count = 0;
        for (const row of rows) {
          if (!row.trim()) break;
          count += 1;
        }
        return count > 0 ? new Array(count).fill('x').join('\n') : null;
      }
    }
    return null;
  }
  if (key === 'facts') return sectionBody(content, SECTION_MATCHERS.facts.pattern);
  return sectionBody(content, patternFor(key));
}

function patternFor(key: NoteSectionKey): RegExp {
  switch (key) {
    case 'topics':
      return SECTION_MATCHERS.topics.pattern;
    case 'concepts':
      return SECTION_MATCHERS.concepts.pattern;
    case 'facts':
      return SECTION_MATCHERS.facts.pattern;
    case 'examples':
      return SECTION_MATCHERS.examples.pattern;
    case 'pitfalls':
      return SECTION_MATCHERS.pitfalls.pattern;
    case 'questions':
      return SECTION_MATCHERS.questions.pattern;
    default:
      return /$^/;
  }
}

function graphFence(spec: GraphSpec): string {
  const labels = spec.labels.map((label) => cleanText(label).replace(/\|/g, '/')).join(' | ');
  const values = spec.values.map((value) => String(Math.round(value * 100) / 100)).join(' | ');
  const lines = [
    '```graph',
    `type: ${spec.type}`,
    `title: ${cleanText(spec.title).replace(/`/g, "'")}`,
    `labels: ${labels}`,
    `values: ${values}`,
  ];
  if (spec.unit) lines.push(`unit: ${cleanText(spec.unit)}`);
  lines.push('```');
  return lines.join('\n');
}

function diagramFence(title: string, rootLabel: string, children: string[]): string {
  const cleanRoot = truncate(cleanText(rootLabel).replace(/[\[\]]/g, ''), 34) || 'Main Topic';
  const lines = ['```diagram', `title: ${truncate(cleanText(title), 60)}`, `R[${cleanRoot}]`];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  children.slice(0, 7).forEach((child, index) => {
    const label = truncate(cleanText(child).replace(/[\[\]]/g, ''), 34);
    if (!label) return;
    const id = letters[index];
    lines.push(`${id}[${label}]`);
    lines.push(`R -> ${id}`);
  });
  lines.push('```');
  return lines.join('\n');
}

function buildFallbackDiagram(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx)
    .map((item) => item.term)
    .filter((term) => term.toLowerCase() !== topicLabel(ctx).toLowerCase());
  const extras = chapterItems(ctx).filter(
    (item) => !concepts.some((term) => term.toLowerCase() === item.toLowerCase()),
  );
  const children = Array.from(new Set([...concepts, ...extras])).slice(0, 6);
  if (children.length < 2) {
    children.push('Key Definitions', 'Solved Examples');
  }
  return `## Concept Diagram\n\n${diagramFence(`${topicLabel(ctx)} concept map`, topicLabel(ctx), children)}`;
}

function buildFallbackGraph(content: string, ctx: NoteFillContext): string {
  const numeric = extractNumericTable(content);
  if (numeric) {
    const looksLikeYears = numeric.labels.every((label) => /^(19|20)\d{2}$/.test(label.trim()));
    const spec: GraphSpec = {
      type: looksLikeYears ? 'line' : 'bar',
      title: numeric.title,
      labels: numeric.labels,
      values: numeric.values,
      unit: numeric.unit,
    };
    const parsed = parseGraphSource(graphFence(spec).replace(/```graph|```/g, ''));
    if (!('error' in parsed)) return `## Data Graph\n\n${graphFence(parsed)}`;
  }

  const metrics: { label: string; value: number }[] = [
    { label: 'Key topics', value: countItems(content, 'topics', /./) },
    { label: 'Key concepts', value: countItems(content, 'concepts', /./) },
    { label: 'Worked examples', value: countItems(content, 'examples', /./) },
    { label: 'Pitfalls', value: countItems(content, 'pitfalls', /./) },
    { label: 'Questions', value: countItems(content, 'questions', /./) },
  ];
  const usable = metrics.filter((item) => item.value > 0);
  if (usable.length < 3) {
    const concepts = collectConcepts(content, ctx);
    const keyPoints = keyPointsOf(content);
    const sentences = String(content ?? '')
      .split(/(?<=[.!?])\s+/)
      .filter((part) => part.trim().length > 20).length;
    const fallback = [
      { label: 'Key concepts', value: Math.max(concepts.length, 1) },
      { label: 'Key points', value: Math.max(keyPoints.length, 1) },
      { label: 'Explained ideas', value: Math.max(sentences, 1) },
    ];
    usable.splice(0, usable.length, ...fallback);
  }
  const spec: GraphSpec = {
    type: 'bar',
    title: 'Content coverage in these notes (items per section)',
    labels: usable.slice(0, 5).map((item) => item.label),
    values: usable.slice(0, 5).map((item) => item.value),
    unit: 'items',
  };
  return `## Data Graph\n\n${graphFence(spec)}`;
}

function buildFallbackTopics(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const items: { term: string; note: string }[] = [];
  const seen = new Set<string>();
  const add = (term: string, note: string) => {
    const cleanTerm = truncate(stripInlineMarkdown(term), 60);
    if (cleanTerm.length < 2 || seen.has(cleanTerm.toLowerCase())) return;
    seen.add(cleanTerm.toLowerCase());
    items.push({ term: cleanTerm, note: sentenceTrim(note, 150) });
  };
  for (const chapter of chapterItems(ctx)) {
    add(chapter, `Important syllabus area of ${topicLabel(ctx)}; expect direct definitions and application questions.`);
  }
  for (const concept of concepts) {
    add(concept.term, concept.definition);
  }
  for (const heading of headingsOf(content)) {
    add(heading, `Frequently asked sub-topic of ${topicLabel(ctx)}; revise the key rules and one example.`);
  }
  const label = topicLabel(ctx);
  const focusAreas: [string, string][] = [
    ['Core definitions and notation', `Learn the exact wording and notation of every definition in ${label}.`],
    ['Rules, formulas and properties', `Memorise each rule and formula in ${label}, with the conditions for using it.`],
    ['Applications and numerical problems', 'Practise multi-step problems and show every step in your working.'],
    ['Diagrams and graphs', 'Revise how to read, label and draw the key diagrams and graphs.'],
    ['Common mistakes to avoid', 'Check the pitfalls section and write down how to avoid each one.'],
    ['Exam-style questions', 'Solve the important questions again without looking at the answers.'],
  ];
  for (const [term, note] of focusAreas) {
    if (items.length >= 6) break;
    add(term, note);
  }
  return `## Important Topics\n\n${items
    .slice(0, 10)
    .map((item) => `- **${item.term}:** ${item.note}`)
    .join('\n')}`;
}

function buildFallbackConcepts(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const keyPoints = keyPointsOf(content);
  const parts = concepts.slice(0, 6).map((concept, index) => {
    const extra = keyPoints.find(
      (point) => !point.toLowerCase().includes(concept.term.toLowerCase().slice(0, 8)) && point.length > 40,
    );
    const tail = index === 0 && extra ? ` ${extra}` : '';
    return `### Definition: ${concept.term}\n${concept.definition}${tail}`;
  });
  return `## Key Concepts\n\n${parts.join('\n\n')}`;
}

function buildFallbackTable(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const keyPoints = keyPointsOf(content);
  const rows: ConceptItem[] = concepts.slice(0, 7);
  if (rows.length < 3) {
    rows.push({
      term: topicLabel(ctx),
      definition: `Core topic of this chapter; revise its definitions, rules and exam applications.`,
    });
  }
  const formulaFor = (concept: ConceptItem): string => {
    const formula = concept.definition.match(/\$[^$]+\$/);
    if (formula) return formula[0];
    const point = keyPoints.find((item) => /\$[^$]+\$/.test(item));
    if (point) {
      const match = point.match(/\$[^$]+\$/);
      if (match) return match[0];
    }
    return 'Use the definition and its conditions.';
  };
  const lines = [
    '## Quick Revision Table',
    '',
    '| Concept | Meaning | Key formula or rule | Exam tip |',
    '| --- | --- | --- | --- |',
    ...rows.map(
      (row) =>
        `| ${tableCell(row.term, 50)} | ${tableCell(row.definition, 130)} | ${tableCell(formulaFor(row), 70)} | ${tableCell('Write the conditions and units before you solve.', 70)} |`,
    ),
  ];
  return lines.join('\n');
}

function buildFallbackFacts(content: string, ctx: NoteFillContext): string {
  const formulas: string[] = [];
  const formulaRe = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let match: RegExpExecArray | null;
  while ((match = formulaRe.exec(String(content ?? ''))) !== null) {
    const formula = cleanText(match[1] || match[2]);
    if (formula.length > 1 && !formulas.includes(formula)) formulas.push(formula);
    if (formulas.length >= 10) break;
  }
  const concepts = collectConcepts(content, ctx);
  const keyPoints = keyPointsOf(content);
  const lines: string[] = ['## Formula Sheet and Key Facts', ''];

  if (formulas.length > 0) {
    lines.push('| Formula | What it means | When to use |', '| --- | --- | --- |');
    formulas.slice(0, 8).forEach((formula, index) => {
      const concept = concepts[index % concepts.length];
      const meaning = concept ? `${concept.term}: ${sentenceTrim(concept.definition, 80)}` : 'Key relation from the chapter.';
      lines.push(
        `| ${tableCell(`$${formula}$`, 80)} | ${tableCell(meaning, 120)} | ${tableCell('Apply it when the question gives the matching quantities or conditions.', 90)} |`,
      );
    });
  } else {
    lines.push('| Key fact | Explanation | Example |', '| --- | --- | --- |');
    concepts.slice(0, 6).forEach((concept) => {
      lines.push(
        `| ${tableCell(concept.term, 50)} | ${tableCell(concept.definition, 140)} | ${tableCell(`Use it in a definition or reasoning answer on ${topicLabel(ctx)}.`, 80)} |`,
      );
    });
  }

  const extras = keyPoints.slice(0, 3);
  if (extras.length > 0) {
    lines.push('', '**Must-remember points**', ...extras.map((point) => `- ${sentenceTrim(point, 180)}`));
  }
  const terms = concepts.slice(0, 4).map((item) => item.term);
  if (terms.length >= 2) {
    lines.push('', '### Summary: Memory hooks', '', `**Memory hook:** link ${terms[0]} to ${terms[1]}${terms[2] ? ` and ${terms[2]}` : ''} with a short story, then recall the rules in order.`);
  }
  return lines.join('\n');
}

function buildFallbackExamples(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const numeric = extractNumericTable(content);
  const keyPoints = keyPointsOf(content);
  const parts: string[] = ['## Worked Examples', ''];

  if (numeric && numeric.values.length >= 2) {
    const unit = numeric.unit ? ` ${numeric.unit}` : '';
    const total = numeric.values.reduce((sum, value) => sum + value, 0);
    const highestIndex = numeric.values.indexOf(Math.max(...numeric.values));
    const lowestIndex = numeric.values.indexOf(Math.min(...numeric.values));
    const [first, second] = numeric.labels;
    const [firstValue, secondValue] = numeric.values;
    parts.push(
      `### Example 1: Total and range from the table`,
      '',
      `**Question:** The table lists ${first} = ${formatNumber(firstValue)}${unit} and ${second} = ${formatNumber(secondValue)}${unit}. Find the total of all listed values and the difference between the highest and the lowest value.`,
      '',
      `**Step 1:** Add all listed values: ${numeric.values.map((value) => formatNumber(value)).join(' + ')} = ${formatNumber(total)}${unit}.`,
      '',
      `**Step 2:** The highest value is for ${numeric.labels[highestIndex]} (${formatNumber(numeric.values[highestIndex])}${unit}) and the lowest value is for ${numeric.labels[lowestIndex]} (${formatNumber(numeric.values[lowestIndex])}${unit}).`,
      '',
      `**Step 3:** Difference = ${formatNumber(numeric.values[highestIndex])} - ${formatNumber(numeric.values[lowestIndex])} = ${formatNumber(numeric.values[highestIndex] - numeric.values[lowestIndex])}${unit}.`,
      '',
      `**Final answer:** Total = ${formatNumber(total)}${unit}; difference = ${formatNumber(numeric.values[highestIndex] - numeric.values[lowestIndex])}${unit}.`,
      '',
    );
  }

  const first = concepts[0];
  const second = concepts[1] || concepts[0];
  const number = numeric ? 2 : 1;

  parts.push(
    `### Example ${number}: Define ${first.term}`,
    '',
    `**Question:** Define ${first.term} and state why it is important in ${topicLabel(ctx)}.`,
    '',
    `**Step 1:** Write the meaning in one clear line: ${first.definition}`,
    '',
    `**Step 2:** Add the key rule or fact linked to it${keyPoints[0] ? `: ${sentenceTrim(keyPoints[0], 150)}` : '.'}`,
    '',
    `**Step 3:** Finish with the exam link: questions on ${first.term} usually ask for the definition and one direct application.`,
    '',
    `**Final answer:** ${first.term} means ${first.definition}`,
    '',
    `### Example ${number + 1}: Compare ${first.term} and ${second.term}`,
    '',
    `**Question:** Compare ${first.term} and ${second.term} and show one common mistake to avoid.`,
    '',
    `**Step 1:** State the meaning of ${first.term}: ${sentenceTrim(first.definition, 140)}`,
    '',
    `**Step 2:** State the meaning of ${second.term}: ${sentenceTrim(second.definition, 140)}`,
    '',
    `**Step 3:** Write one clear difference: each term has its own conditions and use, so never swap their definitions in an answer.`,
    '',
    `**Final answer:** ${first.term} and ${second.term} are separate ideas; state each definition with its own rule and one example.`,
  );
  return parts.join('\n');
}

function buildFallbackPitfalls(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const keyPoints = keyPointsOf(content);
  const unitsMatter = /\b(unit|units|si unit|magnitude|direction|sign)\b/i.test(String(content ?? ''));
  const bullets: string[] = [];
  const a = concepts[0];
  const b = concepts[1] || concepts[0];
  const c = concepts[2] || concepts[0];

  bullets.push(
    `- **Mistake:** Using ${a.term} without checking the conditions given in the question. **Fix:** Underline the given data first, then choose the rule that matches those conditions.`,
  );
  if (a.term.toLowerCase() !== b.term.toLowerCase()) {
    bullets.push(
      `- **Mistake:** Mixing up ${a.term} and ${b.term} in definitions and one-word answers. **Fix:** Compare them side by side: ${sentenceTrim(a.definition, 70)} vs ${sentenceTrim(b.definition, 70)}.`,
    );
  }
  bullets.push(
    unitsMatter
      ? '- **Mistake:** Dropping units, signs or directions in the final step. **Fix:** Carry units through every step and check the sign before writing the answer.'
      : '- **Mistake:** Writing long, vague answers without the key term or rule. **Fix:** Start with the definition, add the rule or fact, and finish with a one-line example.',
  );
  bullets.push(
    `- **Mistake:** Memorising ${c.term} without practising a question on it. **Fix:** Solve one worked example and one exam-style question without looking at the notes.`,
  );
  if (keyPoints[0]) {
    bullets.push(
      `- **Mistake:** Skipping the key statement that ${/^\p{L}/u.test(keyPoints[0]) ? keyPoints[0].charAt(0).toLowerCase() + keyPoints[0].slice(1) : keyPoints[0]}. **Fix:** Turn that statement into a flashcard and revise it on the day before the exam.`,
    );
  }
  return `## Common Pitfalls and Mistakes\n\n${bullets.slice(0, 6).join('\n')}`;
}

function buildFallbackQuestions(content: string, ctx: NoteFillContext): string {
  const concepts = collectConcepts(content, ctx);
  const keyPoints = keyPointsOf(content);
  const numeric = extractNumericTable(content);
  const topic = topicLabel(ctx);
  const a = concepts[0];
  const b = concepts[1] || concepts[0];
  const c = concepts[2] || concepts[0];
  const items: { q: string; a: string }[] = [];

  items.push({
    q: `What is ${a.term}?`,
    a: a.definition,
  });
  items.push({
    q: `Explain the role of ${b.term} in ${topic}.`,
    a: `${b.definition}${keyPoints[0] ? ` Key point: ${sentenceTrim(keyPoints[0], 140)}` : ''}`,
  });
  if (numeric) {
    const highest = numeric.values.indexOf(Math.max(...numeric.values));
    const unit = numeric.unit ? ` ${numeric.unit}` : '';
    items.push({
      q: `From the data table, which category has the highest value and what is it?`,
      a: `${numeric.labels[highest]} has the highest value, ${formatNumber(numeric.values[highest])}${unit}. Compare all listed values before concluding.`,
    });
  } else {
    items.push({
      q: `Why is ${c.term} important for ${topic}?`,
      a: `${c.definition} In the exam, link it to a definition, a rule and one application to score full marks.`,
    });
  }
  items.push({
    q: `State two key facts about ${topic} that you must remember.`,
    a:
      keyPoints.length >= 2
        ? `1. ${sentenceTrim(keyPoints[0], 130)} 2. ${sentenceTrim(keyPoints[1], 130)}`
        : `1. ${sentenceTrim(a.definition, 130)} 2. ${sentenceTrim(b.definition, 130)}`,
  });
  items.push({
    q: `Give one common mistake students make in ${topic} and explain how to avoid it.`,
    a: `A common mistake is using ${a.term} without checking the given conditions. Avoid it by writing the given data and the matching rule before you start the solution.`,
  });
  items.push({
    q: `How should you structure an answer on ${topic} to score full marks?`,
    a: 'Write the definition, state the relevant formula or rule, show each step with units or reasons, and finish with a clear final answer.',
  });

  return `## Important Questions with Answers\n\n${items
    .slice(0, 6)
    .map((item, index) => `### Q${index + 1}. ${item.q}\n\n**Answer:** ${item.a}`)
    .join('\n\n')}`;
}

function fallbackSection(key: NoteSectionKey, content: string, ctx: NoteFillContext): string {
  switch (key) {
    case 'topics':
      return buildFallbackTopics(content, ctx);
    case 'concepts':
      return buildFallbackConcepts(content, ctx);
    case 'table':
      return buildFallbackTable(content, ctx);
    case 'facts':
      return buildFallbackFacts(content, ctx);
    case 'diagram':
      return buildFallbackDiagram(content, ctx);
    case 'graph':
      return buildFallbackGraph(content, ctx);
    case 'examples':
      return buildFallbackExamples(content, ctx);
    case 'pitfalls':
      return buildFallbackPitfalls(content, ctx);
    case 'questions':
      return buildFallbackQuestions(content, ctx);
    default:
      return '';
  }
}

/**
 * Guarantees that every required note section is present. The AI repair call
 * is optional and never throws; any section that is still missing after the
 * repair is filled with deterministic content built from the notes.
 */
export async function ensureNotesComplete(
  raw: string,
  options: {
    topic: string;
    chapters?: string[];
    generate?: (prompt: string) => Promise<string>;
  },
): Promise<string> {
  const ctx: NoteFillContext = { topic: options.topic, chapters: options.chapters };
  let content = sanitizeNoteBlocks(String(raw ?? ''));
  let missing = auditNotes(content);

  if (missing.length > 0 && typeof options.generate === 'function') {
    try {
      const repaired = await options.generate(buildRepairPrompt(missing, { topic: topicLabel(ctx) }));
      const clean = sanitizeNoteBlocks(String(repaired ?? '')).replace(/^```(?:markdown|md)\s*\n([\s\S]*?)\n```$/i, '$1');
      if (clean && /^#{1,4}\s+\S/m.test(clean)) {
        content = sanitizeNoteBlocks(`${content}\n\n${clean}`);
      }
    } catch {
      // Keep the original notes and use deterministic fallbacks below.
    }
    missing = auditNotes(content);
  }

  // Fill order: content sections first, graph last so it can chart the
  // final counts of the sections that were just added.
  const order: NoteSectionKey[] = [
    'topics',
    'concepts',
    'table',
    'facts',
    'diagram',
    'examples',
    'pitfalls',
    'questions',
    'graph',
  ];
  for (const key of order) {
    if (!missing.includes(key)) continue;
    const addition = fallbackSection(key, content, ctx);
    if (addition) content = sanitizeNoteBlocks(`${content}\n\n${addition}`);
  }

  // Final safety pass for any section that a fallback could not satisfy.
  const stillMissing = auditNotes(content);
  for (const key of stillMissing) {
    if (key === 'graph' || key === 'diagram' || key === 'table') continue;
    const addition = fallbackSection(key, content, ctx);
    if (addition) content = sanitizeNoteBlocks(`${content}\n\n${addition}`);
  }
  return content.trim();
}
