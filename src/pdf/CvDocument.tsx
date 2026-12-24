import { Document, Image, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { safeDesign } from '../cv/design';
import { isAllowedHref, type LinkItem } from '../cv/links';
import { cvOutline, documentTitle, tidy, type OutlineSection as OutlineSectionData } from '../cv/outline';
import type { CV, Design } from '../cv/types';
import { fontStack } from './fonts';
import { contentWidth, fitSize, packItems, packLines } from './metrics';

const INK = '#111111';
const MUTED = '#444444';
export const PHOTO_SIZE = 76;
const PHOTO_GAP = 16;

/** Ligatures (fi, fl, ffi) join letters into one glyph, which some parsers read wrongly. */
const NO_LIGATURES = { liga: false, clig: false, dlig: false };

function makeStyles(d: Design) {
  const gap = (n: number) => Math.round(n * d.spacing * 10) / 10;
  return StyleSheet.create({
    page: {
      fontFamily: fontStack(d.font),
      fontSize: d.bodySize,
      lineHeight: 1.38,
      color: INK,
      paddingTop: Math.round(d.margin * 0.83),
      paddingBottom: Math.round(d.margin * 0.92),
      paddingHorizontal: d.margin,
      // react-pdf's typing lacks this style; it is passed to the shaping engine as is.
      ...({ fontFeatureSettings: NO_LIGATURES } as object),
    },
    header: { flexDirection: 'row', alignItems: 'flex-start' },
    headerText: { flex: 1 },
    photo: { width: PHOTO_SIZE, height: PHOTO_SIZE, marginLeft: PHOTO_GAP, objectFit: 'cover' },
    name: { fontSize: d.nameSize, fontWeight: 700, lineHeight: 1.2, color: d.colors.name },
    headline: { fontSize: d.bodySize * 1.15, marginTop: 2 },
    contact: { fontSize: d.bodySize * 0.95, color: MUTED },
    contactBlock: { marginTop: 5 },
    section: { marginTop: gap(14) },
    heading: {
      fontSize: d.headingSize,
      fontWeight: 700,
      color: d.colors.headings,
      paddingBottom: 2,
      marginBottom: gap(6),
      borderBottomWidth: 0.75,
      borderBottomColor: d.colors.lines,
    },
    entry: { marginBottom: gap(8) },
    title: { fontWeight: 700 },
    sub: { color: MUTED },
    date: { color: MUTED },
    link: { color: MUTED, textDecoration: 'none' },
    bullet: { flexDirection: 'row', marginTop: 1.5 },
    bulletMark: { width: 10 },
    bulletText: { flex: 1 },
    paragraph: {},
  });
}

type Styles = ReturnType<typeof makeStyles>;

/** A link the PDF engine may write: only http, https, mailto and tel targets are kept. */
function SafeLink({ href, style, children }: { href: string | null; style: Styles['link']; children: string }) {
  if (!href || !isAllowedHref(href)) return <>{children}</>;
  return (
    <Link src={href} style={style}>
      {children}
    </Link>
  );
}

function BulletLine({ s, text }: { s: Styles; text: string }) {
  return (
    <View style={s.bullet}>
      <Text style={s.bulletMark}>•</Text>
      <Text style={s.bulletText}>{tidy(text)}</Text>
    </View>
  );
}

interface EntryProps {
  s: Styles;
  title: string;
  sub: string;
  /** A short clickable address shown on the subtitle line. */
  link?: LinkItem | null;
  date: string;
  /** Plain lines shown before the bullets, such as the technologies of a project. */
  extra?: string;
  bullets: string[];
}

/**
 * Title, employer/school and date each sit on their own line, in reading order, so a parser
 * always finds the date right after the entry it belongs to. The header and first bullet are
 * kept together so an entry never starts alone at the bottom of a page.
 */
function Entry({ s, title, sub, link, date, extra, bullets }: EntryProps) {
  return (
    <View style={s.entry}>
      <View wrap={false}>
        {title ? <Text style={s.title}>{tidy(title)}</Text> : null}
        {sub || link ? (
          <Text style={s.sub}>
            {tidy(sub)}
            {sub && link ? ' · ' : ''}
            {link ? (
              <SafeLink href={link.href} style={s.link}>
                {link.text}
              </SafeLink>
            ) : null}
          </Text>
        ) : null}
        {date ? <Text style={s.date}>{date}</Text> : null}
        {extra ? <Text>{tidy(extra)}</Text> : null}
        {bullets[0] ? <BulletLine s={s} text={bullets[0]} /> : null}
      </View>
      {bullets.slice(1).map((line, i) => (
        <View key={i} wrap={false}>
          <BulletLine s={s} text={line} />
        </View>
      ))}
    </View>
  );
}

/** Lines packed ahead of time so a separator never dangles at a line break. */
function PackedLines({ lines }: { lines: string[] }) {
  return (
    <>
      {lines.map((line, i) => (
        <Text key={i}>{line}</Text>
      ))}
    </>
  );
}

function Section({ s, title, children }: { s: Styles; title: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.heading} minPresenceAhead={48}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function ContactLine({ s, items, size }: { s: Styles; items: LinkItem[]; size: number }) {
  return (
    <Text style={[s.contact, { fontSize: size }]}>
      {items.map((item, i) => (
        <Text key={i}>
          {i > 0 ? ' | ' : ''}
          {item.prefix}
          {item.href ? (
            <SafeLink href={item.href} style={s.link}>
              {item.text.slice(item.prefix.length)}
            </SafeLink>
          ) : (
            item.text.slice(item.prefix.length)
          )}
        </Text>
      ))}
    </Text>
  );
}

function OutlineSection({ s, section, width, d }: { s: Styles; section: OutlineSectionData; width: number; d: Design }) {
  return (
    <Section s={s} title={section.title}>
      {section.kind === 'paragraphs'
        ? section.paragraphs.map((para, i) => (
            <Text key={i} style={s.paragraph}>
              {para}
            </Text>
          ))
        : section.kind === 'items'
          ? <PackedLines lines={packLines(section.items, ' · ', width, d.bodySize, d.font)} />
          : section.entries.map((e) => (
              <Entry key={e.id} s={s} title={e.title} sub={e.sub} link={e.link} date={e.date} extra={e.extra} bullets={e.bullets} />
            ))}
    </Section>
  );
}

export function CvDocument({ cv }: { cv: CV }) {
  const outline = cvOutline(cv);
  const d = safeDesign(cv.design);
  const s = makeStyles(d);
  const width = contentWidth(cv.settings.paper, d.margin);
  const photo = cv.photo;
  const headerWidth = photo ? width - PHOTO_SIZE - PHOTO_GAP : width;
  const contactSize = d.bodySize * 0.95;
  const contactLines = packItems(outline.contact, ' | ', headerWidth, contactSize, d.font);

  return (
    <Document
      title={documentTitle(cv)}
      author={outline.name ? cv.contact.fullName.trim() : undefined}
      creator="CV Builder"
      language={outline.lang === 'fr' ? 'fr-FR' : 'en'}
    >
      <Page size={cv.settings.paper} style={s.page}>
        <View style={s.header}>
          <View style={s.headerText}>
            {outline.name ? <Text style={s.name}>{outline.name}</Text> : null}
            {outline.headline ? <Text style={s.headline}>{outline.headline}</Text> : null}
            {contactLines.length > 0 && (
              <View style={s.contactBlock}>
                {contactLines.map((line, i) => (
                  // A single item too long for the line (a long URL) is shrunk to fit instead of being cut.
                  <ContactLine
                    key={i}
                    s={s}
                    items={line}
                    size={fitSize(line.map((x) => x.text).join(' | '), headerWidth, contactSize, 6.5, d.font)}
                  />
                ))}
              </View>
            )}
          </View>
          {photo ? (
            <Image src={photo.data} style={[s.photo, { borderRadius: photo.shape === 'round' ? PHOTO_SIZE / 2 : 4 }]} />
          ) : null}
        </View>
        {outline.sections.map((section) => (
          <OutlineSection key={section.id} s={s} section={section} width={width} d={d} />
        ))}
      </Page>
    </Document>
  );
}
