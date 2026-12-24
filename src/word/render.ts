import {
  AlignmentType,
  BorderStyle,
  BuilderElement,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  TextRun,
  TextWrappingSide,
  TextWrappingType,
  UnderlineType,
  VerticalPositionRelativeFrom,
  type IParagraphOptions,
  type ParagraphChild,
} from 'docx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { FONTS, safeDesign } from '../cv/design';
import { isAllowedHref, type LinkItem } from '../cv/links';
import { cvOutline, documentTitle, type OutlineEntry, type OutlineSection } from '../cv/outline';
import type { CV, Design, Lang, Paper, Photo } from '../cv/types';

// The same values as the PDF, so both files look alike.
const INK = '111111';
const MUTED = '444444';
const PHOTO_SIZE = 76;
const PHOTO_GAP = 16;
const LINE_HEIGHT = 1.38;

/** Page sizes in twentieths of a point. */
const PAGE: Record<Paper, { width: number; height: number }> = {
  A4: { width: 11906, height: 16838 },
  LETTER: { width: 12240, height: 15840 },
};

const PHOTO_ALT: Record<Lang, (name: string) => string> = {
  en: (name) => (name ? `Photo of ${name}` : 'Photo'),
  fr: (name) => (name ? `Photo de ${name}` : 'Photo'),
};

const LANGUAGE: Record<Lang, string> = { en: 'en-US', fr: 'fr-FR' };

/** The web fonts are not on the reader's computer: Word uses Arial or Georgia instead. */
export function wordFont(font: Design['font']): 'Arial' | 'Georgia' {
  return FONTS.find((f) => f.id === font)?.serif ? 'Georgia' : 'Arial';
}

const twips = (pt: number) => Math.round(pt * 20);
const halfPoints = (pt: number) => Math.round(pt * 2);
/** Line height "at least" this size, so a larger letter or emoji never gets cut. */
const line = (size: number, factor = LINE_HEIGHT) => ({ line: twips(size * factor), lineRule: 'atLeast' as const });

/**
 * Characters XML cannot hold at all (control characters other than tab and line breaks, lone
 * surrogates) would make the file unreadable; they are invisible, so they are dropped. Every
 * other character, emoji included, is kept as typed. & < > are escaped by the library.
 */
export function xmlSafe(text: string): string {
  // eslint-disable-next-line no-control-regex -- these are exactly the characters to remove
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
}

const run = (text: string, options: { style?: string } = {}) => new TextRun({ text: xmlSafe(text), ...options });

/** A link Word may open: only http, https, mailto and tel targets; anything else stays text. */
function link(text: string, href: string | null): ParagraphChild {
  if (!href || !isAllowedHref(href)) return run(text);
  return new ExternalHyperlink({ link: href, children: [run(text, { style: 'Hyperlink' })] });
}

function linkRuns(item: LinkItem): ParagraphChild[] {
  const out: ParagraphChild[] = [];
  if (item.prefix) out.push(run(item.prefix));
  out.push(link(item.text.slice(item.prefix.length), item.href));
  return out;
}

/** Drawing sizes are in English Metric Units: 12,700 to the point. */
const emu = (pt: number) => Math.round(pt * 12700);

/** The photo sits at the top right of the text area, as in the PDF. */
function photoRun(photo: Photo, name: string, lang: Lang, width: number): ImageRun | null {
  const match = /^data:image\/(jpeg|jpg|png);base64,(.+)$/.exec(photo.data);
  if (!match) return null;
  const bytes = Uint8Array.from(atob(match[2]!), (c) => c.charCodeAt(0));
  const pixels = (PHOTO_SIZE * 96) / 72;
  const alt = PHOTO_ALT[lang](name);
  return new ImageRun({
    type: match[1] === 'png' ? 'png' : 'jpg',
    data: bytes,
    transformation: { width: pixels, height: pixels },
    altText: { name: alt, description: alt, title: alt },
    floating: {
      // An exact offset rather than "align right", which some readers ignore.
      horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, offset: emu(width - PHOTO_SIZE) },
      verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
      allowOverlap: false,
      margins: { left: emu(PHOTO_GAP) },
      wrap: { type: TextWrappingType.SQUARE, side: TextWrappingSide.LEFT },
    },
  });
}

/** Moves what follows below the photo, like the PDF, where sections start under the header. */
const clearBreak = () =>
  new TextRun({
    children: [new BuilderElement({ name: 'w:br', attributes: { type: { key: 'w:type', value: 'textWrapping' }, clear: { key: 'w:clear', value: 'all' } } })],
  });

/**
 * Title, details and date are kept with the first bullet, so an entry never starts alone at the
 * bottom of a page, and each bullet stays whole.
 */
function entryParagraphs(e: OutlineEntry, gap: number): Paragraph[] {
  const out: IParagraphOptions[] = [];
  if (e.title) out.push({ heading: HeadingLevel.HEADING_2, children: [run(e.title)] });
  if (e.sub || e.link) {
    const children: ParagraphChild[] = [];
    if (e.sub) children.push(run(e.sub));
    if (e.sub && e.link) children.push(run(' · '));
    if (e.link) children.push(link(e.link.text, e.link.href));
    out.push({ style: 'EntryDetails', children });
  }
  if (e.date) out.push({ style: 'EntryDetails', children: [run(e.date)] });
  if (e.extra) out.push({ keepNext: true, keepLines: true, children: [run(e.extra)] });
  const head = out.length;
  for (const text of e.bullets) out.push({ numbering: { reference: 'bullets', level: 0 }, keepLines: true, children: [run(text)] });
  // Only the header lines wait for the next one; the last line never pulls the next entry along.
  if (out.length === head && head > 0) out[head - 1] = { ...out[head - 1], keepNext: false };
  return out.map((p, i) => new Paragraph(i === out.length - 1 ? { ...p, spacing: { after: twips(gap) } } : p));
}

function sectionParagraphs(section: OutlineSection, gap: (n: number) => number): Paragraph[] {
  const heading = new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run(section.title)] });
  switch (section.kind) {
    case 'paragraphs':
      return [heading, ...section.paragraphs.map((text) => new Paragraph({ children: [run(text)] }))];
    case 'items':
      // One paragraph: Word wraps it between items as the reader's page allows.
      return [heading, new Paragraph({ children: [run(section.items.join(' · '))] })];
    case 'entries':
      return [heading, ...section.entries.flatMap((e) => entryParagraphs(e, gap(8)))];
  }
}

/** A rough height of the header text, to know whether it reaches below the photo. */
function headerHeight(name: string, headline: string, contact: string, d: Design, width: number): number {
  let h = 0;
  if (name) h += d.nameSize * 1.2 * Math.ceil((name.length * d.nameSize * 0.55) / width);
  if (headline) h += 2 + d.bodySize * 1.15 * LINE_HEIGHT * Math.ceil((headline.length * d.bodySize * 1.15 * 0.5) / width);
  if (contact) h += 5 + d.bodySize * 0.95 * LINE_HEIGHT * Math.ceil((contact.length * d.bodySize * 0.95 * 0.5) / width);
  return h;
}

function buildDocument(cv: CV): Document {
  const outline = cvOutline(cv);
  const d = safeDesign(cv.design);
  const gap = (n: number) => Math.round(n * d.spacing * 10) / 10;
  const font = wordFont(d.font);
  const lang = outline.lang;
  const page = PAGE[cv.settings.paper];
  const width = page.width / 20 - d.margin * 2;

  const header: IParagraphOptions[] = [];
  if (outline.name) header.push({ heading: HeadingLevel.TITLE, children: [run(outline.name)] });
  if (outline.headline) header.push({ style: 'Subtitle', children: [run(outline.headline)] });
  if (outline.contact.length) {
    header.push({
      style: 'Contact',
      children: outline.contact.flatMap((item, i) => [...(i > 0 ? [run(' | ')] : []), ...linkRuns(item)]),
    });
  }
  const photo = cv.photo ? photoRun(cv.photo, outline.name, lang, width) : null;
  if (photo) {
    if (header.length === 0) header.push({ children: [] });
    header[0] = { ...header[0], children: [...(header[0]!.children ?? []), photo] };
    const contact = outline.contact.map((c) => c.text).join(' | ');
    const last = header.length - 1;
    if (headerHeight(outline.name, outline.headline, contact, d, width - PHOTO_SIZE - PHOTO_GAP) < PHOTO_SIZE) {
      header[last] = { ...header[last], children: [...(header[last]!.children ?? []), clearBreak()] };
    }
  }

  const body = [...header.map((p) => new Paragraph(p)), ...outline.sections.flatMap((s) => sectionParagraphs(s, gap))];

  return new Document({
    title: xmlSafe(documentTitle(cv)),
    creator: xmlSafe(outline.name),
    styles: {
      default: {
        document: {
          run: { font, size: halfPoints(d.bodySize), color: INK, language: { value: LANGUAGE[lang] } },
          paragraph: { spacing: { before: 0, after: 0, ...line(d.bodySize) } },
        },
        title: {
          run: { font, size: halfPoints(d.nameSize), bold: true, color: d.colors.name.slice(1) },
          paragraph: { spacing: { before: 0, after: 0, ...line(d.nameSize, 1.2) } },
        },
        heading1: {
          run: { font, size: halfPoints(d.headingSize), bold: true, color: d.colors.headings.slice(1) },
          paragraph: {
            keepNext: true,
            keepLines: true,
            spacing: { before: twips(gap(14)), after: twips(gap(6)), ...line(d.headingSize) },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: d.colors.lines.slice(1), space: 2 } },
          },
        },
        heading2: {
          run: { font, size: halfPoints(d.bodySize), bold: true, color: INK },
          paragraph: { keepNext: true, keepLines: true, spacing: { before: 0, after: 0, ...line(d.bodySize) } },
        },
        hyperlink: { run: { color: MUTED, underline: { type: UnderlineType.NONE } } },
      },
      paragraphStyles: [
        // Also on Normal: some readers ignore the document defaults.
        {
          id: 'Normal',
          name: 'Normal',
          quickFormat: true,
          run: { font, size: halfPoints(d.bodySize), color: INK },
        },
        {
          id: 'Subtitle',
          name: 'Subtitle',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { font, size: halfPoints(d.bodySize * 1.15), color: INK },
          paragraph: { spacing: { before: twips(2), after: 0, ...line(d.bodySize * 1.15) } },
        },
        {
          id: 'Contact',
          name: 'Contact',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { size: halfPoints(d.bodySize * 0.95), color: MUTED },
          paragraph: { spacing: { before: twips(5), after: 0, ...line(d.bodySize * 0.95) } },
        },
        {
          id: 'EntryDetails',
          name: 'Entry details',
          basedOn: 'Normal',
          next: 'Normal',
          quickFormat: true,
          run: { color: MUTED },
          paragraph: { keepNext: true, keepLines: true },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '•',
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: { indent: { left: twips(10), hanging: twips(10) }, spacing: { before: twips(1.5) } },
                run: { font },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: page,
            margin: {
              top: twips(Math.round(d.margin * 0.83)),
              bottom: twips(Math.round(d.margin * 0.92)),
              left: twips(d.margin),
              right: twips(d.margin),
              header: 0,
              footer: 0,
            },
          },
        },
        children: body.length ? body : [new Paragraph({ children: [] })],
      },
    ],
  });
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Only the title, the author and the language: no dates, no software name, no other field. */
function coreProperties(title: string, author: string, lang: Lang): string {
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">' +
    `<dc:title>${escape(xmlSafe(title))}</dc:title>` +
    (author ? `<dc:creator>${escape(xmlSafe(author))}</dc:creator>` : '') +
    `<dc:language>${LANGUAGE[lang]}</dc:language>` +
    '</cp:coreProperties>'
  );
}

/** The library only draws square pictures: the photo gets the PDF's round or softly rounded frame. */
function photoShape(xml: string, shape: Photo['shape']): string {
  const geometry =
    shape === 'round'
      ? '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>'
      : // A 4 pt radius on a 76 pt photo, as in the PDF.
        `<a:prstGeom prst="roundRect"><a:avLst><a:gd name="adj" fmla="val ${Math.round((4 / PHOTO_SIZE) * 100000)}"/></a:avLst></a:prstGeom>`;
  return xml.replace(/<a:prstGeom prst="rect">[\s\S]*?<\/a:prstGeom>/, geometry);
}

/** Builds the Word file as bytes, entirely in the browser. */
export async function buildCvDocx(cv: CV): Promise<Uint8Array> {
  const packed = new Uint8Array(await Packer.toArrayBuffer(buildDocument(cv)));
  const files = unzipSync(packed);
  files['docProps/core.xml'] = strToU8(coreProperties(documentTitle(cv), cv.contact.fullName.trim(), cv.settings.cvLanguage));
  if (cv.photo && files['word/document.xml']) {
    files['word/document.xml'] = strToU8(photoShape(strFromU8(files['word/document.xml']), cv.photo.shape));
  }
  return zipSync(files);
}

export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export async function renderCvDocx(cv: CV): Promise<Blob> {
  return new Blob([(await buildCvDocx(cv)) as BlobPart], { type: DOCX_TYPE });
}
