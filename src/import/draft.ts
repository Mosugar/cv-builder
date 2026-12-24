import { newEntry, newId } from '../cv/defaults';
import { CV_HEADINGS } from '../cv/format';
import type { CV } from '../cv/types';
import type { Messages } from '../i18n/en';
import type { Draft } from './sort';
import { linkKind, splitLanguage } from './text';

export interface Target {
  key: string;
  label: string;
}

const entryName = (fallback: string, ...names: string[]) => names.map((n) => n.trim()).find(Boolean) ?? fallback;

/** Every field an unplaced piece of text can be moved into. */
export function moveTargets(cv: CV, m: Messages['import']): Target[] {
  const t = m.targets;
  const h = CV_HEADINGS[cv.settings.cvLanguage];
  const desc = (section: string, id: string, name: string) => ({ key: `desc:${section}:${id}`, label: t.descriptionOf(name) });
  return [
    { key: 'fullName', label: t.fullName },
    { key: 'headline', label: t.headline },
    { key: 'location', label: t.location },
    { key: 'summary', label: t.summary },
    { key: 'link', label: t.link },
    ...cv.experience.map((e, i) => desc('experience', e.id, entryName(`${m.origin.experience} ${i + 1}`, e.title, e.employer))),
    { key: 'job', label: t.job },
    ...cv.education.map((e, i) => desc('education', e.id, entryName(`${m.origin.education} ${i + 1}`, e.degree, e.school))),
    { key: 'degree', label: t.degree },
    ...cv.projects.map((e, i) => desc('projects', e.id, entryName(`${m.origin.projects} ${i + 1}`, e.name))),
    { key: 'project', label: t.project },
    { key: 'skill', label: t.skill },
    { key: 'language', label: t.language },
    ...cv.courses.map((e, i) => desc('courses', e.id, entryName(`${m.origin.courses} ${i + 1}`, e.name))),
    { key: 'course', label: t.course },
    ...cv.customSections.map((s) => ({ key: `entry:${s.id}`, label: t.entryIn(s.title || h.other) })),
    { key: 'other', label: t.other },
  ];
}

const append = (current: string, text: string, sep: string) => (current.trim() ? `${current}${sep}${text}` : text);

/** Moves one unplaced piece of text into a field. The text is added as it is, never changed. */
export function moveUnplaced(draft: Draft, unplacedId: string, key: string): Draft {
  const item = draft.unplaced.find((u) => u.id === unplacedId);
  if (!item) return draft;
  const cv = structuredClone(draft.cv);
  const text = item.text;
  const c = cv.contact;
  switch (key) {
    case 'fullName':
    case 'headline':
    case 'location':
      c[key] = append(c[key], text, ' ');
      break;
    case 'summary':
      cv.summary = append(cv.summary, text, '\n');
      break;
    case 'link':
      cv.links.push({ id: newId(), kind: linkKind(text), label: '', url: text });
      break;
    case 'skill':
      cv.skills.push({ id: newId(), name: text });
      break;
    case 'language': {
      const { name, level } = splitLanguage(text);
      cv.languages.push({ id: newId(), name, level });
      break;
    }
    case 'job':
      cv.experience.push({ ...newEntry('experience'), title: text });
      break;
    case 'degree':
      cv.education.push({ ...newEntry('education'), degree: text });
      break;
    case 'project':
      cv.projects.push({ ...newEntry('projects'), name: text });
      break;
    case 'course':
      cv.courses.push({ ...newEntry('courses'), name: text });
      break;
    case 'other': {
      const title = CV_HEADINGS[cv.settings.cvLanguage].other;
      let section = cv.customSections.find((s) => s.title === title);
      if (!section) {
        section = { id: newId(), title };
        cv.customSections.push(section);
        cv.layout.order.push(`custom:${section.id}`);
      }
      cv.custom.push({ ...newEntry('custom'), sectionId: section.id, title: text });
      break;
    }
    default: {
      const [kind, a, b] = key.split(':');
      if (kind === 'entry' && a) cv.custom.push({ ...newEntry('custom'), sectionId: a, title: text });
      if (kind === 'desc' && a && b) {
        const list = cv[a as 'experience' | 'education' | 'projects' | 'courses'];
        const entry = list?.find((e) => e.id === b);
        if (entry) entry.description = append(entry.description, text, '\n');
      }
    }
  }
  const unplaced = draft.unplaced.filter((u) => u.id !== unplacedId);
  const origin = [...draft.origin];
  if (origin[item.line] === 'unplaced' && !unplaced.some((u) => u.line === item.line)) origin[item.line] = 'moved';
  return { ...draft, cv, unplaced, origin };
}
