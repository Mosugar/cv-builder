import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { CV_HEADINGS, formatDate, formatLanguage, formatRange, joinParts, toBullets } from '../cv/format';
import type { CV } from '../cv/types';
import { PAGE_MARGIN_X, contentWidth, fitSize, packLines, tidy } from './metrics';

export const PDF_FONT = 'CVSans';

const INK = '#111111';
const CONTACT_SIZE = 9.5;
const BODY_SIZE = 10;
const MUTED = '#444444';

const s = StyleSheet.create({
  page: {
    fontFamily: PDF_FONT,
    fontSize: BODY_SIZE,
    lineHeight: 1.38,
    color: INK,
    paddingTop: 40,
    paddingBottom: 44,
    paddingHorizontal: PAGE_MARGIN_X,
  },
  name: { fontSize: 20, fontWeight: 700, lineHeight: 1.2 },
  headline: { fontSize: 11.5, marginTop: 2 },
  contact: { fontSize: CONTACT_SIZE, color: MUTED },
  contactBlock: { marginTop: 5 },
  section: { marginTop: 14 },
  heading: {
    fontSize: 11.5,
    fontWeight: 700,
    paddingBottom: 2,
    marginBottom: 6,
    borderBottomWidth: 0.75,
    borderBottomColor: INK,
  },
  entry: { marginBottom: 8 },
  title: { fontWeight: 700 },
  sub: { color: MUTED },
  date: { color: MUTED },
  bullet: { flexDirection: 'row', marginTop: 1.5 },
  bulletMark: { width: 10 },
  bulletText: { flex: 1 },
  paragraph: {},
});

function Bullets({ text, skipFirst = false }: { text: string; skipFirst?: boolean }) {
  const lines = toBullets(text).slice(skipFirst ? 1 : 0);
  return (
    <>
      {lines.map((line, i) => (
        <View key={i} style={s.bullet} wrap={false}>
          <Text style={s.bulletMark}>•</Text>
          <Text style={s.bulletText}>{tidy(line)}</Text>
        </View>
      ))}
    </>
  );
}

interface EntryProps {
  title: string;
  sub: string;
  date: string;
  description: string;
}

/**
 * Title, employer/school and date each sit on their own line, in reading order, so a parser
 * always finds the date right after the entry it belongs to. The header and first bullet are
 * kept together so an entry never starts alone at the bottom of a page.
 */
function Entry({ title, sub, date, description }: EntryProps) {
  const first = toBullets(description)[0];
  return (
    <View style={s.entry}>
      <View wrap={false}>
        {title ? <Text style={s.title}>{tidy(title)}</Text> : null}
        {sub ? <Text style={s.sub}>{tidy(sub)}</Text> : null}
        {date ? <Text style={s.date}>{date}</Text> : null}
        {first ? (
          <View style={s.bullet}>
            <Text style={s.bulletMark}>•</Text>
            <Text style={s.bulletText}>{tidy(first)}</Text>
          </View>
        ) : null}
      </View>
      <Bullets text={description} skipFirst />
    </View>
  );
}

/** Lines packed ahead of time so a separator never dangles at a line break. */
function PackedLines({ lines, size }: { lines: string[]; size: number }) {
  return (
    <>
      {lines.map((line, i) => (
        <Text key={i} style={{ fontSize: size }}>
          {line}
        </Text>
      ))}
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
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

export function CvDocument({ cv }: { cv: CV }) {
  const lang = cv.settings.cvLanguage;
  const h = CV_HEADINGS[lang];
  const c = cv.contact;
  const width = contentWidth(cv.settings.paper);
  const contactItems = [c.email, c.phone, c.location, c.linkedin, c.website].map(tidy).filter(Boolean);
  const contactLines = packLines(contactItems, ' | ', width, CONTACT_SIZE);

  const experience = cv.experience.filter((e) => filled(e.title, e.employer, e.city, e.description, e.start.year));
  const education = cv.education.filter((e) => filled(e.degree, e.school, e.city, e.description, e.start.year));
  const skills = cv.skills.map((x) => tidy(x.name)).filter(Boolean);
  const languages = cv.languages.filter((l) => l.name.trim()).map((l) => formatLanguage(tidy(l.name), l.level, lang));
  const courses = cv.courses.filter((x) => filled(x.name, x.institution, x.description));

  return (
    <Document
      title={c.fullName.trim() ? `CV – ${c.fullName.trim()}` : 'CV'}
      author={c.fullName.trim() || undefined}
      creator="CV Builder"
      language={lang === 'fr' ? 'fr-FR' : 'en'}
    >
      <Page size={cv.settings.paper} style={s.page}>
        {c.fullName.trim() ? <Text style={s.name}>{tidy(c.fullName)}</Text> : null}
        {c.headline.trim() ? <Text style={s.headline}>{tidy(c.headline)}</Text> : null}
        {contactLines.length > 0 && (
          <View style={s.contactBlock}>
            {contactLines.map((line, i) => (
              // A single item too long for the line (a long URL) is shrunk to fit instead of being cut.
              <Text key={i} style={[s.contact, { fontSize: fitSize(line, width, CONTACT_SIZE) }]}>
                {line}
              </Text>
            ))}
          </View>
        )}

        {cv.summary.trim() ? (
          <Section title={h.summary}>
            {cv.summary
              .split(/\r?\n/)
              .map(tidy)
              .filter(Boolean)
              .map((para, i) => (
                <Text key={i} style={s.paragraph}>
                  {para}
                </Text>
              ))}
          </Section>
        ) : null}

        {experience.length > 0 && (
          <Section title={h.experience}>
            {experience.map((e) => (
              <Entry
                key={e.id}
                title={e.title.trim()}
                sub={joinParts([e.employer, e.city], ', ')}
                date={formatRange(e, lang)}
                description={e.description}
              />
            ))}
          </Section>
        )}

        {education.length > 0 && (
          <Section title={h.education}>
            {education.map((e) => (
              <Entry
                key={e.id}
                title={e.degree.trim()}
                sub={joinParts([e.school, e.city], ', ')}
                date={formatRange(e, lang)}
                description={e.description}
              />
            ))}
          </Section>
        )}

        {skills.length > 0 && (
          <Section title={h.skills}>
            <PackedLines lines={packLines(skills, ' · ', width, BODY_SIZE)} size={BODY_SIZE} />
          </Section>
        )}

        {languages.length > 0 && (
          <Section title={h.languages}>
            <PackedLines lines={packLines(languages, ' · ', width, BODY_SIZE)} size={BODY_SIZE} />
          </Section>
        )}

        {courses.length > 0 && (
          <Section title={h.courses}>
            {courses.map((x) => (
              <Entry
                key={x.id}
                title={x.name.trim()}
                sub={x.institution.trim()}
                date={formatDate(x.date, lang)}
                description={x.description}
              />
            ))}
          </Section>
        )}
      </Page>
    </Document>
  );
}
