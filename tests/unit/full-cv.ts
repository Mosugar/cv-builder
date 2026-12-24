// A full CV in both languages, used to check that exported files come back complete when they
// are imported, and the comparison of an imported CV with the one that was exported.
import { expect } from 'vitest';
import { defaultDesign, emptyCV, newId } from '../../src/cv/defaults';
import { displayUrl } from '../../src/cv/links';
import type { CV, FontId, Lang } from '../../src/cv/types';

const d = (year: string, month = '') => ({ year, month });
const range = (start: ReturnType<typeof d>, end: ReturnType<typeof d> | null) => ({ start, end: end ?? d(''), current: end === null });

export function fullCV(lang: Lang, font: FontId = 'plex-sans'): CV {
  const fr = lang === 'fr';
  const cv = emptyCV({ cvLanguage: lang, paper: 'A4', cvLanguageChosen: true });
  const volunteering = { id: newId(), title: fr ? 'Bénévolat' : 'Side quests' };
  return {
    ...cv,
    design: { ...defaultDesign(), font },
    contact: {
      fullName: fr ? 'Élise Garçon-Œuvray' : 'Morgan O’Neill',
      headline: fr ? 'Chargée d’affaires à Saint-Étienne' : 'Senior Accounts Payable Specialist',
      email: fr ? 'elise.garcon@example.com' : 'morgan.oneill@example.org',
      phone: fr ? '+33 6 12 34 56 78' : '+44 7700 900123',
      location: fr ? 'Saint-Étienne, France' : 'Manchester, United Kingdom',
    },
    links: [
      { id: newId(), kind: 'linkedin', label: '', url: 'https://www.linkedin.com/in/test-person/' },
      { id: newId(), kind: 'github', label: '', url: 'github.com/test-person' },
      { id: newId(), kind: 'custom', label: 'Behance', url: 'behance.net/test-person' },
    ],
    summary: fr
      ? 'Chargée d’affaires avec huit ans d’expérience dans des PME industrielles. Je suis les flux financiers, je négocie avec les fournisseurs et je prépare les clôtures mensuelles avec les équipes comptables, en France et à l’étranger.'
      : 'Accounts payable specialist with eight years of experience in manufacturing companies. I follow cash flows, negotiate with suppliers and prepare month-end closing with accounting teams, in the United Kingdom and abroad.',
    experience: [
      {
        id: newId(),
        title: fr ? 'Chargée d’affaires' : 'Accounts Payable Lead',
        employer: fr ? 'Office fictif' : 'Northway Supplies',
        city: fr ? 'Lyon' : 'Leeds',
        ...range(d('2021', '03'), null),
        description: fr
          ? 'Flux financiers suivis chaque semaine pour quarante fournisseurs, avec un tableau de bord partagé et des alertes en cas de retard\nOffre réfléchie, déjà signée'
          : 'Followed weekly cash flows for forty suppliers, with a shared dashboard and alerts whenever a payment ran late\nCut late payments by 30%',
      },
      {
        id: newId(),
        title: fr ? 'Assistante comptable' : 'Accounting Assistant',
        employer: fr ? 'Cabinet Martin & Associés' : 'Hartley & Co Accountants',
        city: fr ? 'Mérignac' : 'Stockport',
        ...range(d('2018', '09'), d('2021', '02')),
        description: fr ? 'Tenue de la comptabilité de petites entreprises' : 'Bookkeeping for small business clients',
      },
      {
        id: newId(),
        title: fr ? 'Stagiaire' : 'Intern',
        employer: fr ? 'Atelier fictif' : 'Fictional Workshop',
        city: '',
        ...range(d('2017'), d('2018')),
        description: '',
      },
    ],
    projects: [
      {
        id: newId(),
        name: fr ? 'Fiche efficace' : 'Invoice tracker',
        role: fr ? 'Conception' : 'Design',
        url: 'github.com/test-person/tracker',
        technologies: 'TypeScript, React',
        ...range(d('2023'), d('2024')),
        description: fr ? 'Affichage fluide des factures' : 'Shows every unpaid invoice',
      },
    ],
    education: [
      {
        id: newId(),
        degree: fr ? 'Master Finance' : 'BSc Accounting and Finance',
        school: fr ? 'Université fictive' : 'Pennine University',
        city: fr ? 'Grenoble' : 'Manchester',
        ...range(d('2016', '09'), d('2018', '06')),
        description: fr ? 'Mémoire sur les délais de paiement' : 'Dissertation on payment terms',
      },
      {
        id: newId(),
        degree: fr ? 'BTS Comptabilité et gestion' : 'AAT Level 3 Diploma',
        school: fr ? 'Lycée Camille-Rivaud' : 'Pennine College',
        city: '',
        ...range(d('2014'), d('2016')),
        description: '',
      },
    ],
    skills: (fr
      ? ['Comptabilité fournisseurs', 'Rapprochement bancaire', 'Sage 100', 'Excel (RECHERCHEV, tableaux croisés dynamiques)', 'Négociation']
      : ['Accounts payable', 'Bank reconciliation', 'Sage 50', 'Excel (VLOOKUP, pivot tables)', 'Negotiation']
    ).map((name) => ({ id: newId(), name })),
    languages: [
      { id: newId(), name: fr ? 'Français' : 'English', level: 'native' },
      { id: newId(), name: fr ? 'Anglais' : 'French', level: 'fluent' },
      { id: newId(), name: fr ? 'Espagnol' : 'Spanish', level: 'basic' },
      { id: newId(), name: fr ? 'Italien' : 'Italian', level: '' },
    ],
    courses: [
      { id: newId(), name: fr ? 'Gestion de trésorerie' : 'Cash management', institution: fr ? 'Organisme fictif' : 'Fictional Institute', date: d('2022', '05'), description: '' },
      { id: newId(), name: 'Excel', institution: '', date: d('2020'), description: fr ? 'Tableaux croisés dynamiques' : 'Pivot tables' },
    ],
    customSections: [volunteering],
    custom: [
      {
        id: newId(),
        sectionId: volunteering.id,
        title: fr ? 'Trésorière' : 'Treasurer',
        subtitle: fr ? 'Banque alimentaire fictive' : 'Fictional Food Bank',
        ...range(d('2019'), null),
        description: fr ? 'Comptes annuels de l’association' : 'Yearly accounts of the charity',
      },
    ],
    layout: { order: ['summary', 'experience', 'projects', 'education', 'skills', 'languages', 'courses', `custom:${volunteering.id}`], hidden: [] },
  };
}

const omit = (o: object, ...keys: string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const strip = (list: object[]) => list.map((x) => omit(x, 'id'));

export function expectSame(got: CV, want: CV) {
  expect(got.settings.cvLanguage).toBe(want.settings.cvLanguage);
  expect(got.contact).toEqual(want.contact);
  expect(got.links.map((l) => [l.kind, l.label, displayUrl(l.url)])).toEqual(want.links.map((l) => [l.kind, l.label, displayUrl(l.url)]));
  expect(got.summary).toBe(want.summary);
  expect(strip(got.experience)).toEqual(strip(want.experience));
  expect(strip(got.projects)).toEqual(strip(want.projects));
  expect(strip(got.education)).toEqual(strip(want.education));
  expect(got.skills.map((s) => s.name)).toEqual(want.skills.map((s) => s.name));
  expect(strip(got.languages)).toEqual(strip(want.languages));
  expect(strip(got.courses)).toEqual(strip(want.courses));
  expect(got.customSections.map((s) => s.title)).toEqual(want.customSections.map((s) => s.title));
  expect(got.custom.map((e) => omit(e, 'id', 'sectionId'))).toEqual(want.custom.map((e) => omit(e, 'id', 'sectionId')));
}
