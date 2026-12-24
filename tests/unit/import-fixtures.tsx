/* eslint-disable react-refresh/only-export-components -- test helpers, never hot-reloaded */
/// <reference types="node" />
// Fictional CV files to test the import with: other layouts than ours, a LinkedIn profile saved
// as PDF, a scan without text and Word files. Every person and company here is made up.
// `WRITE_FIXTURES=1 npx vitest run tests/unit/import-files.test.tsx` writes them to
// tests/fixtures/import/ for the end-to-end tests.
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { Document, Image, Page, Text, View, renderToBuffer } from '@react-pdf/renderer';
import * as mupdf from 'mupdf';
import type { ReactNode } from 'react';
import { FONT_FILES } from '../../src/pdf/fontFiles';
import { PDF_FONT, registerFonts } from '../../src/pdf/fonts';

/** The app's PDF fonts, read from the project folder (Vite gives "/node_modules/…" addresses). */
export function registerTestFonts() {
  const abs = (p: string) => join(process.cwd(), p);
  registerFonts(
    Object.fromEntries(
      Object.entries(FONT_FILES).map(([id, f]) => [
        id,
        { regular: abs(f.regular), bold: abs(f.bold), ext: f.ext && { regular: abs(f.ext.regular), bold: abs(f.ext.bold) } },
      ]),
    ) as typeof FONT_FILES,
  );
}

/** A small grey JPEG made with MuPDF, so no image file is needed. */
export function photoData(): string {
  const pix = new mupdf.Pixmap(mupdf.ColorSpace.DeviceRGB, [0, 0, 64, 64], false);
  pix.clear(200);
  return `data:image/jpeg;base64,${Buffer.from(pix.asJPEG(80, false)).toString('base64')}`;
}

const font = PDF_FONT;
const H = ({ children }: { children: string }) => <Text style={{ fontSize: 12, fontWeight: 700, marginTop: 12, marginBottom: 4 }}>{children}</Text>;
const B = ({ children }: { children: string }) => <Text style={{ fontWeight: 700 }}>{children}</Text>;
const Row = ({ left, right }: { left: ReactNode; right: string }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
    <View>{left}</View>
    <Text>{right}</Text>
  </View>
);
const Li = ({ children }: { children: string }) => <Text>– {children}</Text>;

/** A French CV from a word processor: headings in capitals, dates aligned to the right. */
export function oneColumnFr() {
  return renderToBuffer(
    <Document>
      <Page size="A4" style={{ fontFamily: font, fontSize: 10, padding: 50 }}>
        <Text style={{ fontSize: 22, fontWeight: 700 }}>Camille Marchand</Text>
        <Text style={{ fontSize: 12 }}>Responsable logistique</Text>
        <Text>06 12 34 56 78 • camille.marchand@example.com • 44000 Nantes</Text>
        <H>PROFIL</H>
        <Text>Responsable logistique depuis six ans, j’organise les flux d’un entrepôt de 12 000 m² et j’encadre une équipe de quinze personnes.</Text>
        <H>EXPÉRIENCES PROFESSIONNELLES</H>
        <Row left={<B>Responsable logistique — Transports Fictifs, Nantes</B>} right="Sept. 2019 – Aujourd’hui" />
        <Li>Pilotage de l’entrepôt et des inventaires tournants</Li>
        <Li>Baisse de 18 % des erreurs de préparation</Li>
        <Row left={<B>Chef d’équipe — Entrepôt Exemple, Rennes</B>} right="Mars 2016 – Août 2019" />
        <Li>Planification des équipes de nuit</Li>
        <H>FORMATION</H>
        <Text>2014 – 2016 Master Logistique, Université Fictive de Nantes</Text>
        <Text>2011 – 2014 Licence Gestion, Université Fictive de Rennes</Text>
        <H>COMPÉTENCES</H>
        <Text>Excel, SAP, WMS Reflex, Gestion des stocks, Management d’équipe</Text>
        <H>LANGUES</H>
        <Text>Anglais : courant ; Espagnol : notions</Text>
        <H>CENTRES D’INTÉRÊT</H>
        <Text>Course à pied, photographie</Text>
      </Page>
    </Document>,
  );
}

/** An English CV with a sidebar: contact, skills and languages on the left, the rest on the right. */
export function twoColumnsEn() {
  const side = { width: 160, paddingRight: 18 };
  return renderToBuffer(
    <Document>
      <Page size="A4" style={{ fontFamily: font, fontSize: 9.5, padding: 40, flexDirection: 'row' }}>
        <View style={side}>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 70, marginBottom: 6 }}>CONTACT</Text>
          <Text>priya.fictional@example.com</Text>
          <Text>+44 7700 900456</Text>
          <Text>Bristol, United Kingdom</Text>
          <Text>linkedin.com/in/priya-fictional</Text>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 18, marginBottom: 6 }}>SKILLS</Text>
          <Text>Figma</Text>
          <Text>User research</Text>
          <Text>Prototyping</Text>
          <Text>Accessibility (WCAG 2.2)</Text>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 18, marginBottom: 6 }}>LANGUAGES</Text>
          <Text>English – Native</Text>
          <Text>Spanish – Intermediate</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 24, fontWeight: 700 }}>Priya Fictional</Text>
          <Text style={{ fontSize: 12, marginBottom: 8 }}>Product Designer</Text>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 6 }}>PROFILE</Text>
          <Text>Product designer with seven years of experience in health and public services. I turn research into simple, accessible interfaces.</Text>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 6 }}>EXPERIENCE</Text>
          <B>Senior Product Designer</B>
          <Text>Fictional Health | Bristol</Text>
          <Text>Jan 2021 – Present</Text>
          <Text>• Redesigned the booking flow used by 40,000 patients a month</Text>
          <Text>• Ran fortnightly research sessions with patients and nurses</Text>
          <Text style={{ marginTop: 6, fontWeight: 700 }}>Product Designer</Text>
          <Text>Example Council | Bath</Text>
          <Text>Sep 2017 – Dec 2020</Text>
          <Text>• Built the council’s first design system</Text>
          <Text style={{ fontSize: 11, fontWeight: 700, marginTop: 14, marginBottom: 6 }}>EDUCATION</Text>
          <B>BA Graphic Design</B>
          <Text>Fictional University of the West</Text>
          <Text>2013 – 2016</Text>
        </View>
      </Page>
    </Document>,
  );
}

/** The layout of a LinkedIn profile saved with "Save to PDF": a sidebar, then the profile. */
export function linkedin(lang: 'en' | 'fr') {
  const fr = lang === 'fr';
  const side = { width: 150, paddingRight: 16 };
  const head = (t: string) => <Text style={{ fontSize: 13, marginTop: 14, marginBottom: 4 }}>{t}</Text>;
  const big = (t: string) => <Text style={{ fontSize: 15, marginTop: 14, marginBottom: 6 }}>{t}</Text>;
  const grey = (t: string) => <Text style={{ color: '#666' }}>{t}</Text>;
  return renderToBuffer(
    <Document>
      <Page size="LETTER" style={{ fontFamily: font, fontSize: 10, padding: 36, flexDirection: 'row' }}>
        <View style={side}>
          {head(fr ? 'Coordonnées' : 'Contact')}
          <Text>jordan.fictional@example.com</Text>
          <Text>www.linkedin.com/in/jordan-</Text>
          <Text>fictional-0a1b2c (LinkedIn)</Text>
          <Text>jordan-fictional.dev (Personal)</Text>
          {head(fr ? 'Principales compétences' : 'Top Skills')}
          <Text>Product Management</Text>
          <Text>Roadmapping</Text>
          <Text>SQL</Text>
          {head(fr ? 'Langues' : 'Languages')}
          <Text>{fr ? 'Anglais (Capacité professionnelle complète)' : 'French (Professional Working)'}</Text>
          <Text>{fr ? 'Français (Bilingue ou langue natale)' : 'English (Native or Bilingual)'}</Text>
          {head('Certifications')}
          <Text>Scrum Master Fundamentals</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 26 }}>Jordan Fictional</Text>
          <Text style={{ fontSize: 12 }}>{fr ? 'Product Manager chez Fictional Apps' : 'Product Manager at Fictional Apps'}</Text>
          {grey('Lyon, Auvergne-Rhône-Alpes, France')}
          {big(fr ? 'Résumé' : 'Summary')}
          <Text>
            {fr
              ? 'Product manager depuis huit ans, je travaille avec des équipes de développement et de design pour livrer des applications utiles.'
              : 'Product manager for eight years, working with engineering and design teams to ship useful apps.'}
          </Text>
          {big(fr ? 'Expérience' : 'Experience')}
          <Text style={{ fontSize: 12 }}>Fictional Apps</Text>
          <Text style={{ fontSize: 11 }}>Product Manager</Text>
          {grey(fr ? 'mars 2021 - aujourd’hui (3 ans 10 mois)' : 'March 2021 - Present (3 years 10 months)')}
          {grey('Lyon, Auvergne-Rhône-Alpes, France')}
          <Text>{fr ? 'Responsable de l’application mobile et de sa feuille de route.' : 'Owner of the mobile app and its roadmap.'}</Text>
          <Text style={{ fontSize: 12, marginTop: 10 }}>Example Studio</Text>
          {grey(fr ? '4 ans 2 mois' : '4 years 2 months')}
          <Text style={{ fontSize: 11 }}>Senior Product Owner</Text>
          {grey(fr ? 'janvier 2019 - février 2021 (2 ans 2 mois)' : 'January 2019 - February 2021 (2 years 2 months)')}
          {grey('Paris, Île-de-France, France')}
          <Text style={{ fontSize: 11, marginTop: 8 }}>Product Owner</Text>
          {grey(fr ? 'janvier 2017 - décembre 2018 (2 ans)' : 'January 2017 - December 2018 (2 years)')}
          {big(fr ? 'Formation' : 'Education')}
          <Text style={{ fontSize: 12 }}>Université Fictive</Text>
          <Text>{fr ? 'Master, Management · (2014 - 2016)' : 'Master’s degree, Management · (2014 - 2016)'}</Text>
          <Text style={{ color: '#666', marginTop: 30, textAlign: 'center' }}>{fr ? 'Page 1 sur 1' : 'Page 1 of 1'}</Text>
        </View>
      </Page>
    </Document>,
  );
}

/** A scanned CV: one picture, no text at all. */
export function imageOnly() {
  return renderToBuffer(
    <Document>
      <Page size="A4" style={{ padding: 40 }}>
        <Image src={photoData()} style={{ width: 515, height: 700 }} />
      </Page>
    </Document>,
  );
}

/** A PDF that only opens with a password, made with MuPDF. */
export async function passwordProtected() {
  const doc = mupdf.Document.openDocument(new Uint8Array(await oneColumnFr()), 'application/pdf') as mupdf.PDFDocument;
  return Buffer.from(doc.saveToBuffer('encrypt=aes-256,user-password=secret,owner-password=owner').asUint8Array());
}

/** The start of a real PDF, cut off: what a broken download looks like. */
export async function damaged() {
  const pdf = await oneColumnFr();
  return Buffer.concat([pdf.subarray(0, 600), Buffer.from('this file was cut off')]);
}

/* ------------------------------------------------------------------ Word */

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(data: Buffer) {
  let c = 0xffffffff;
  for (const b of data) c = CRC[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** A zip file; every part is compressed, like Word does. */
export function zip(files: Record<string, string>): Buffer {
  const local: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content, 'utf8');
    const data = deflateRawSync(raw);
    const nameBuf = Buffer.from(name, 'utf8');
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(8, 8);
    head.writeUInt32LE(crc32(raw), 14);
    head.writeUInt32LE(data.length, 18);
    head.writeUInt32LE(raw.length, 22);
    head.writeUInt16LE(nameBuf.length, 26);
    local.push(head, nameBuf, data);
    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);
    dir.writeUInt16LE(20, 6);
    dir.writeUInt16LE(8, 10);
    dir.writeUInt32LE(crc32(raw), 16);
    dir.writeUInt32LE(data.length, 20);
    dir.writeUInt32LE(raw.length, 24);
    dir.writeUInt16LE(nameBuf.length, 28);
    dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);
    offset += head.length + nameBuf.length + data.length;
  }
  const size = central.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(files).length, 8);
  end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...local, ...central, end]);
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (text: string, { bold = false, size = 0 } = {}) =>
  `<w:r><w:rPr>${bold ? '<w:b/>' : ''}${size ? `<w:sz w:val="${size * 2}"/>` : ''}</w:rPr>${text
    .split('\t')
    .map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`)
    .join('<w:tab/>')}</w:r>`;
const p = (body: string, { style = '', list = false } = {}) =>
  `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${list ? '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>' : ''}<w:tabs><w:tab w:val="right" w:pos="9000"/></w:tabs></w:pPr>${body}</w:p>`;
const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"';

function docx(header: string, paragraphs: string[]): Buffer {
  return zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
    'word/document.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${paragraphs.join('')}</w:body></w:document>`,
    'word/header1.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${header}</w:hdr>`,
  });
}

/** A text box, with the copy Word keeps for old readers: it must be read once, not twice. */
const textBox = (text: string) =>
  `<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><w:txbxContent>${p(run(text))}</w:txbxContent></w:drawing></mc:Choice><mc:Fallback><w:pict><w:txbxContent>${p(run(text))}</w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>`;

export function wordFr(): Buffer {
  return docx(p(run('Tél. : 07 11 22 33 44 | Email : nadia.fictive@example.com')), [
    p(run('Nadia Benali-Fictive', { bold: true, size: 20 }), { style: 'Title' }),
    p(run('Infirmière diplômée d’État')),
    textBox('Toulouse, France'),
    p(run('Profil', { bold: true, size: 13 }), { style: 'Heading1' }),
    p(run('Infirmière depuis cinq ans en service de chirurgie, attentive aux patients et à la qualité des soins.')),
    p(run('Expérience professionnelle', { bold: true, size: 13 }), { style: 'Heading1' }),
    p(run('Infirmière – Clinique Fictive, Toulouse', { bold: true }) + run('\tJanvier 2021 – Aujourd’hui')),
    p(run('Soins post-opératoires pour 12 patients par jour'), { list: true }),
    p(run('Formation des nouveaux arrivants'), { list: true }),
    p(run('Infirmière – Hôpital Exemple, Albi', { bold: true }) + run('\t2019 – 2020')),
    p(run('Service de médecine interne'), { list: true }),
    p(''),
    p(run('Formation', { bold: true, size: 13 }), { style: 'Heading1' }),
    p(run('Diplôme d’État d’infirmier – IFSI Fictif, Toulouse', { bold: true }) + run('\t2016 – 2019')),
    p(run('Compétences', { bold: true, size: 13 }), { style: 'Heading1' }),
    p(run('Soins post-opératoires · Gestion de la douleur · Dossier patient informatisé')),
    p(run('Langues', { bold: true, size: 13 }), { style: 'Heading1' }),
    p(run('Français : langue maternelle, Arabe : courant, Anglais (B2)')),
  ]);
}

export function wordEn(): Buffer {
  return docx(p(run('sam.fictional@example.com\t+1 (555) 014-2398\tgithub.com/samfictional')), [
    p(run('Sam Fictional', { bold: true, size: 24 }), { style: 'Title' }),
    p(run('Backend Developer · Austin, TX, USA')),
    p(run('Experience', { bold: true, size: 14 }), { style: 'Heading1' }),
    p(run('Backend Developer at Example Payments', { bold: true }) + run('\tMay 2022 – Present')),
    p(run('Built the refunds API in Go, handling 2 million requests a day'), { list: true }),
    p(run('Junior Developer at Fictional Retail', { bold: true }) + run('\tJun 2020 – Apr 2022')),
    p(run('Moved nightly batch jobs to a queue'), { list: true }),
    p(run('Education', { bold: true, size: 14 }), { style: 'Heading1' }),
    p(run('BS Computer Science, Fictional State University', { bold: true }) + run('\t2016 – 2020')),
    p(run('Skills', { bold: true, size: 14 }), { style: 'Heading1' }),
    p(run('Go, PostgreSQL, Kafka, Docker, Kubernetes')),
    p(run('Projects', { bold: true, size: 14 }), { style: 'Heading1' }),
    p(run('Open data bike map', { bold: true })),
    p(run('Shows free bikes in real time'), { list: true }),
  ]);
}

/** Word styles only, no direct bold: the name in Heading 1, sections in Heading 2, jobs in Heading 3. */
export function wordHeadingLevels(): Buffer {
  return docx('', [
    p(run('Lou Fictive'), { style: 'Heading1' }),
    p(run('lou.fictive@example.com | Nantes, France')),
    p(run('Expérience'), { style: 'Heading2' }),
    p(run('Libraire'), { style: 'Heading3' }),
    p(run('Librairie Fictive, Nantes')),
    p(run('2020 – 2024')),
    p(run('Conseil aux clients'), { list: true }),
    p(run('Vendeur'), { style: 'Heading3' }),
    p(run('Magasin Exemple, Rennes')),
    p(run('2018 – 2020')),
    p(run('Formation'), { style: 'Heading2' }),
    p(run('Licence Lettres'), { style: 'Heading3' }),
    p(run('Université Fictive, Nantes')),
    p(run('2015 – 2018')),
  ]);
}
