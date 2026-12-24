import { loadPdfjs } from '../pdf/pdfjs';
import { extractDocx } from './docx';
import { PDF_OPTIONS, extractPdf } from './pdf';
import { ImportError, MAX_BYTES, type Extracted, type Problem } from './types';

const starts = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b);

/** What kind of file this really is, from its first bytes rather than its name. */
export function sniff(bytes: Uint8Array): 'pdf' | 'zip' | 'oldWord' | null {
  // "%PDF-" may come after a little junk at the start of the file.
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  if (head.includes('%PDF-')) return 'pdf';
  if (starts(bytes, [0x50, 0x4b, 0x03, 0x04])) return 'zip';
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0])) return 'oldWord';
  return null;
}

/** Opens a PDF or .docx file, in the browser, with nothing sent anywhere. */
export async function readFile(file: File): Promise<Extracted> {
  if (file.size > MAX_BYTES) throw new ImportError('tooBig');
  if (file.size === 0) throw new ImportError('empty');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (kind === 'oldWord') throw new ImportError('oldWord');
  if (kind === 'zip') return extractDocx(bytes);
  if (kind !== 'pdf') throw new ImportError('wrongType');
  const { pdfjs, worker } = await loadPdfjs();
  const task = pdfjs.getDocument({ data: bytes, worker, ...PDF_OPTIONS });
  try {
    const doc = await task.promise;
    return await extractPdf(doc);
  } catch (e) {
    if (e instanceof ImportError) throw e;
    throw new ImportError((e as { name?: string })?.name === 'PasswordException' ? 'password' : 'damaged');
  } finally {
    void task.destroy();
  }
}

/** Words as software counts them: anything with a letter or a digit. */
export function countWords(lines: string[]): number {
  return lines.reduce((n, l) => n + l.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length, 0);
}

// Characters that mean the text was not stored as readable letters: the replacement
// character, private-use code points, control characters, and joined letters (ligatures).
// eslint-disable-next-line no-control-regex -- control characters are exactly what this looks for
const BROKEN = /[\uFFFD\uE000-\uF8FF\u0000-\u0008\u000B\u000C\u000E-\u001F\uFB00-\uFB06]|\(cid:\d+\)/u;
// "C V  B u i l d e r": letters spaced out one by one.
const SPACED = /(?:^|\s)(?:\p{L} ){4,}\p{L}(?=\s|$)/u;

/** The real problems software would have with this text. There is deliberately no score. */
export function problems(ex: Extracted): Problem[] {
  const out: Problem[] = [];
  if (countWords(ex.raw) === 0) return [{ kind: 'noText' }];
  if (ex.columnPages.length) out.push({ kind: 'columns', pages: ex.columnPages });
  const examples: string[] = [];
  for (const line of ex.raw) {
    const m = BROKEN.exec(line) ?? SPACED.exec(line);
    if (!m) continue;
    const from = Math.max(0, m.index - 20);
    examples.push((from ? '…' : '') + line.slice(from, m.index + m[0].length + 20).trim() + (m.index + m[0].length + 20 < line.length ? '…' : ''));
    if (examples.length === 3) break;
  }
  if (examples.length) out.push({ kind: 'brokenLetters', examples });
  return out;
}

