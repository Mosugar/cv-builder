import { Document, Image, Link, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import type { ReactNode } from 'react';
import { sectionOrder } from '../cv/defaults';
import { safeDesign } from '../cv/design';
import { CV_HEADINGS, formatDate, formatLanguage, formatRange, joinParts, toBullets } from '../cv/format';
import { displayUrl, isAllowedHref, linkItem, mailtoHref, telHref, webHref, type LinkItem } from '../cv/links';
import type { CV, Design, SectionId } from '../cv/types';
import { fontStack } from './fonts';
import { contentWidth, fitSize, packItems, packLines, tidy } from './metrics';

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
  description: string;
}

/**
 * Title, employer/school and date each sit on their own line, in reading order, so a parser
 * always finds the date right after the entry it belongs to. The header and first bullet are
 * kept together so an entry never starts alone at the bottom of a page.
 */
function Entry({ s, title, sub, link, date, extra, description }: EntryProps) {
  const bullets = toBullets(description);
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

const filled = (...values: string[]) => values.some((v) => v.trim() !== '');

type ContactItem = LinkItem;

/** Email, phone, city and links, in that order, with their link targets. */
function contactItems(cv: CV): ContactItem[] {
  const c = cv.contact;
  const items: ContactItem[] = [];
  const email = tidy(c.email);
  if (email) items.push({ text: email, prefix: '', href: mailtoHref(email) });
  const phone = tidy(c.phone);
  if (phone) items.push({ text: phone, prefix: '', href: telHref(phone) });
  const location = tidy(c.location);
  if (location) items.push({ text: location, prefix: '', href: null });
  for (const link of cv.links) {
    const item = linkItem({ ...link, url: tidy(link.url), label: tidy(link.label) });
    if (item) items.push(item);
  }
  return items;
}

function ContactLine({ s, items, size }: { s: Styles; items: ContactItem[]; size: number }) {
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

export function CvDocument({ cv }: { cv: CV }) {
  const lang = cv.settings.cvLanguage;
  const h = CV_HEADINGS[lang];
  const d = safeDesign(cv.design);
  const s = makeStyles(d);
  const c = cv.contact;
  const width = contentWidth(cv.settings.paper, d.margin);
  const photo = cv.photo;
  const headerWidth = photo ? width - PHOTO_SIZE - PHOTO_GAP : width;
  const contactSize = d.bodySize * 0.95;
  const contactLines = packItems(contactItems(cv), ' | ', headerWidth, contactSize, d.font);
  const hidden = new Set(cv.layout.hidden);

  const render = (id: SectionId): ReactNode => {
    if (hidden.has(id)) return null;
    switch (id) {
      case 'summary': {
        const paragraphs = cv.summary.split(/\r?\n/).map(tidy).filter(Boolean);
        return paragraphs.length ? (
          <Section key={id} s={s} title={h.summary}>
            {paragraphs.map((para, i) => (
              <Text key={i} style={s.paragraph}>
                {para}
              </Text>
            ))}
          </Section>
        ) : null;
      }
      case 'experience': {
        const list = cv.experience.filter((e) => filled(e.title, e.employer, e.city, e.description, e.start.year));
        return list.length ? (
          <Section key={id} s={s} title={h.experience}>
            {list.map((e) => (
              <Entry
                key={e.id}
                s={s}
                title={e.title.trim()}
                sub={joinParts([e.employer, e.city], ', ')}
                date={formatRange(e, lang)}
                description={e.description}
              />
            ))}
          </Section>
        ) : null;
      }
      case 'projects': {
        const list = cv.projects.filter((p) => filled(p.name, p.role, p.url, p.technologies, p.description));
        return list.length ? (
          <Section key={id} s={s} title={h.projects}>
            {list.map((p) => {
              const href = webHref(p.url);
              const link = p.url.trim() ? { text: href ? displayUrl(p.url) : tidy(p.url), prefix: '', href } : null;
              return (
                <Entry
                  key={p.id}
                  s={s}
                  title={p.name.trim()}
                  sub={p.role.trim()}
                  link={link}
                  date={formatRange(p, lang)}
                  // French puts a space before the colon.
                  extra={p.technologies.trim() ? `${h.technologies}${lang === 'fr' ? ' : ' : ': '}${tidy(p.technologies)}` : ''}
                  description={p.description}
                />
              );
            })}
          </Section>
        ) : null;
      }
      case 'education': {
        const list = cv.education.filter((e) => filled(e.degree, e.school, e.city, e.description, e.start.year));
        return list.length ? (
          <Section key={id} s={s} title={h.education}>
            {list.map((e) => (
              <Entry
                key={e.id}
                s={s}
                title={e.degree.trim()}
                sub={joinParts([e.school, e.city], ', ')}
                date={formatRange(e, lang)}
                description={e.description}
              />
            ))}
          </Section>
        ) : null;
      }
      case 'skills': {
        const skills = cv.skills.map((x) => tidy(x.name)).filter(Boolean);
        return skills.length ? (
          <Section key={id} s={s} title={h.skills}>
            <PackedLines lines={packLines(skills, ' · ', width, d.bodySize, d.font)} />
          </Section>
        ) : null;
      }
      case 'languages': {
        const languages = cv.languages.filter((l) => l.name.trim()).map((l) => formatLanguage(tidy(l.name), l.level, lang));
        return languages.length ? (
          <Section key={id} s={s} title={h.languages}>
            <PackedLines lines={packLines(languages, ' · ', width, d.bodySize, d.font)} />
          </Section>
        ) : null;
      }
      case 'courses': {
        const list = cv.courses.filter((x) => filled(x.name, x.institution, x.description));
        return list.length ? (
          <Section key={id} s={s} title={h.courses}>
            {list.map((x) => (
              <Entry
                key={x.id}
                s={s}
                title={x.name.trim()}
                sub={x.institution.trim()}
                date={formatDate(x.date, lang)}
                description={x.description}
              />
            ))}
          </Section>
        ) : null;
      }
      default: {
        const sectionId = id.slice('custom:'.length);
        const section = cv.customSections.find((x) => x.id === sectionId);
        const list = cv.custom.filter((e) => e.sectionId === sectionId && filled(e.title, e.subtitle, e.description, e.start.year));
        if (!section || list.length === 0) return null;
        return (
          <Section key={id} s={s} title={tidy(section.title) || h.other}>
            {list.map((e) => (
              <Entry
                key={e.id}
                s={s}
                title={e.title.trim()}
                sub={e.subtitle.trim()}
                date={formatRange(e, lang)}
                description={e.description}
              />
            ))}
          </Section>
        );
      }
    }
  };

  return (
    <Document
      title={c.fullName.trim() ? `CV – ${c.fullName.trim()}` : 'CV'}
      author={c.fullName.trim() || undefined}
      creator="CV Builder"
      language={lang === 'fr' ? 'fr-FR' : 'en'}
    >
      <Page size={cv.settings.paper} style={s.page}>
        <View style={s.header}>
          <View style={s.headerText}>
            {c.fullName.trim() ? <Text style={s.name}>{tidy(c.fullName)}</Text> : null}
            {c.headline.trim() ? <Text style={s.headline}>{tidy(c.headline)}</Text> : null}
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
        {sectionOrder(cv).map(render)}
      </Page>
    </Document>
  );
}
