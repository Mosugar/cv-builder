import { ImportError, type Extracted, type Line } from './types';

/** Unzipped parts larger than this are refused: a CV's text is a few hundred kilobytes at most. */
const MAX_PART = 30 * 1024 * 1024;

interface ZipEntry {
  name: string;
  method: number;
  size: number;
  offset: number;
}

function zipEntries(bytes: Uint8Array): ZipEntry[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end of central directory record is in the last 64 KB.
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new ImportError('damaged');
  const count = view.getUint16(end + 10, true);
  let p = view.getUint32(end + 16, true);
  const entries: ZipEntry[] = [];
  const decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50) throw new ImportError('damaged');
    const nameLength = view.getUint16(p + 28, true);
    entries.push({
      method: view.getUint16(p + 10, true),
      size: view.getUint32(p + 20, true),
      offset: view.getUint32(p + 42, true),
      name: decoder.decode(bytes.subarray(p + 46, p + 46 + nameLength)),
    });
    p += 46 + nameLength + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
  }
  return entries;
}

async function inflate(data: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > MAX_PART) {
      await reader.cancel();
      throw new ImportError('tooBig');
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

async function readEntry(bytes: Uint8Array, entry: ZipEntry): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const p = entry.offset;
  if (p + 30 > bytes.length || view.getUint32(p, true) !== 0x04034b50) throw new ImportError('damaged');
  const start = p + 30 + view.getUint16(p + 26, true) + view.getUint16(p + 28, true);
  const data = bytes.subarray(start, start + entry.size);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method === 8) return new TextDecoder().decode(await inflate(data));
  throw new ImportError('damaged');
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === '#' ? String.fromCodePoint(parseInt(e[1] === 'x' || e[1] === 'X' ? e.slice(2) : e.slice(1), e[1]?.toLowerCase() === 'x' ? 16 : 10)) : ENTITIES[e] ?? m,
  );

interface Paragraph {
  text: string;
  boldChars: number;
  chars: number;
  size: number;
  /** 0 for a title style, 1 for Heading 1 and so on; null for any other paragraph. */
  level: number | null;
  bullet: boolean;
}

const on = (attrs: string) => !/w:val="(?:0|false|none)"/.test(attrs);

/**
 * The paragraphs of a Word part, in order. Text boxes are read where they close; the copy Word
 * keeps for old readers (mc:Fallback) and deleted text are skipped, so nothing is read twice.
 */
export function paragraphs(xml: string): Paragraph[] {
  const body = xml.replace(/<mc:Fallback\b[\s\S]*?<\/mc:Fallback>/g, '');
  const out: Paragraph[] = [];
  const stack: Paragraph[] = [];
  let inText = false;
  let runBold = false;
  let inRunProps = false;
  let inTabStops = false;
  const tag = /<(\/?)([\w:]+)([^>]*?)(\/?)>|([^<]+)/g;
  for (const m of body.matchAll(tag)) {
    const [, close, name, attrs = '', selfClose, text] = m;
    const p = stack[stack.length - 1];
    if (text !== undefined) {
      if (inText && p) {
        const t = decode(text);
        p.text += t;
        const n = t.replace(/\s/g, '').length;
        p.chars += n;
        if (runBold) p.boldChars += n;
      }
      continue;
    }
    switch (name) {
      case 'w:p':
        if (close) {
          const done = stack.pop();
          if (done) out.push(done);
        } else if (!selfClose) stack.push({ text: '', boldChars: 0, chars: 0, size: 0, level: null, bullet: false });
        break;
      case 'w:t':
        inText = !close && !selfClose;
        break;
      case 'w:r':
        if (!close) runBold = false;
        break;
      case 'w:rPr':
        inRunProps = !close && !selfClose;
        break;
      case 'w:b':
        if (inRunProps && on(attrs)) runBold = true;
        break;
      case 'w:sz':
        if (inRunProps && p) p.size = Math.max(p.size, Number(/w:val="(\d+)"/.exec(attrs)?.[1] ?? 0) / 2);
        break;
      case 'w:tabs':
        // Tab stop positions, not tab characters.
        inTabStops = !close && !selfClose;
        break;
      case 'w:tab':
        if (p && !close && !inTabStops) p.text += '\t';
        break;
      case 'w:br':
      case 'w:cr':
        if (p) p.text += '\n';
        break;
      case 'w:noBreakHyphen':
        if (p) p.text += '-';
        break;
      case 'w:pStyle': {
        const style = /w:val="(?:Heading|Titre|Title|Titl|berschrift)(\d*)"/i.exec(attrs);
        if (p && style) p.level = Number(style[1] || 0);
        break;
      }
      case 'w:numPr':
        if (p && !close) p.bullet = true;
        break;
    }
  }
  return out;
}

const XML_PARTS = /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/;

function partOrder(name: string): number {
  if (name.startsWith('word/header')) return 0;
  if (name === 'word/document.xml') return 1;
  return 2;
}

/**
 * The heading level that marks sections: the highest one used at least twice. A name set in
 * Heading 1 is used once; entries set in a lower level than their sections are not sections.
 */
function sectionLevel(all: Paragraph[]): number | null {
  const counts = new Map<number, number>();
  for (const p of all) if (p.level) counts.set(p.level, (counts.get(p.level) ?? 0) + 1);
  const used = [...counts].filter(([, n]) => n >= 2).map(([level]) => level);
  return used.length ? Math.min(...used) : null;
}

/** Reads a .docx file: headers first (contact details often sit there), then the body, then footers. */
export async function extractDocx(bytes: Uint8Array): Promise<Extracted> {
  const entries = zipEntries(bytes);
  if (!entries.some((e) => e.name === 'word/document.xml')) throw new ImportError('wrongType');
  const parts = entries.filter((e) => XML_PARTS.test(e.name)).sort((p, q) => partOrder(p.name) - partOrder(q.name) || p.name.localeCompare(q.name));
  const read: Paragraph[][] = [];
  for (const part of parts) read.push(paragraphs(await readEntry(bytes, part)));
  const top = sectionLevel(read.flat());
  const lines: Line[] = [];
  let gap = false;
  for (const list of read) {
    for (const p of list) {
      // A heading below the section level is an entry title, which Word styles show in bold.
      const below = p.level !== null && p.level > 0 && top !== null && p.level > top;
      const pieces = p.text.split('\n').map((s) => s.replace(/[ \u00a0]+/g, ' ').replace(/ ?\t ?/g, '\t').trim());
      if (pieces.every((s) => !s)) {
        gap = true;
        continue;
      }
      for (const text of pieces) {
        if (!text) continue;
        lines.push({
          text,
          size: p.size,
          bold: below || (p.chars > 0 && p.boldChars / p.chars >= 0.6),
          x: 0,
          right: 0,
          page: 1,
          breakBefore: gap,
          full: false,
          heading: p.level !== null && !below,
          bullet: p.bullet,
        });
        gap = false;
      }
    }
    gap = true;
  }
  return { kind: 'docx', pages: 1, raw: lines.map((l) => l.text), lines, columnPages: [] };
}
