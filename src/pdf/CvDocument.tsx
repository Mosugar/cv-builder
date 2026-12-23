import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { CV_HEADINGS, formatDate, formatLanguage, formatRange, joinParts, toBullets } from '../cv/format';
import type { CV } from '../cv/types';

export const PDF_FONT = 'CVSans';

const INK = '#111111';
const MUTED = '#444444';

const s = StyleSheet.create({
  page: {
    fontFamily: PDF_FONT,
    fontSize: 10,
    lineHeight: 1.38,
    color: INK,
    paddingTop: 40,
    paddingBottom: 44,
    paddingHorizontal: 48,
  },
  name: { fontSize: 20, fontWeight: 700, lineHeight: 1.2 },
  headline: { fontSize: 11.5, marginTop: 2 },
  contact: { fontSize: 9.5, color: MUTED, marginTop: 5 },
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
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  title: { fontWeight: 700, flexShrink: 1, paddingRight: 12 },
  date: { color: MUTED, flexShrink: 0, textAlign: 'right' },
  sub: { color: MUTED },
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
          <Text style={s.bulletText}>{line}</Text>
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

/** Keeps the title, subtitle and first bullet together so an entry never starts at the bottom of a page alone. */
function Entry({ title, sub, date, description }: EntryProps) {
  const first = toBullets(description)[0];
  return (
    <View style={s.entry}>
      <View wrap={false}>
        {(title || date) && (
          <View style={s.row}>
            <Text style={s.title}>{title}</Text>
            {date ? <Text style={s.date}>{date}</Text> : null}
          </View>
        )}
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
        {first ? (
          <View style={s.bullet}>
            <Text style={s.bulletMark}>•</Text>
            <Text style={s.bulletText}>{first}</Text>
          </View>
        ) : null}
      </View>
      <Bullets text={description} skipFirst />
    </View>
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
  const contactLine = joinParts([c.email, c.phone, c.location, c.linkedin, c.website], '  |  ');

  const experience = cv.experience.filter((e) => filled(e.title, e.employer, e.city, e.description, e.start.year));
  const education = cv.education.filter((e) => filled(e.degree, e.school, e.city, e.description, e.start.year));
  const skills = cv.skills.map((x) => x.name.trim()).filter(Boolean);
  const languages = cv.languages.filter((l) => l.name.trim()).map((l) => formatLanguage(l.name, l.level, lang));
  const courses = cv.courses.filter((x) => filled(x.name, x.institution, x.description));

  return (
    <Document
      title={c.fullName.trim() ? `CV – ${c.fullName.trim()}` : 'CV'}
      author={c.fullName.trim() || undefined}
      creator="CV Builder"
      language={lang === 'fr' ? 'fr-FR' : 'en'}
    >
      <Page size={cv.settings.paper} style={s.page}>
        {c.fullName.trim() ? <Text style={s.name}>{c.fullName.trim()}</Text> : null}
        {c.headline.trim() ? <Text style={s.headline}>{c.headline.trim()}</Text> : null}
        {contactLine ? <Text style={s.contact}>{contactLine}</Text> : null}

        {cv.summary.trim() ? (
          <Section title={h.summary}>
            <Text style={s.paragraph}>{cv.summary.trim()}</Text>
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
            <Text style={s.paragraph}>{skills.join('  ·  ')}</Text>
          </Section>
        )}

        {languages.length > 0 && (
          <Section title={h.languages}>
            <Text style={s.paragraph}>{languages.join('  ·  ')}</Text>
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
