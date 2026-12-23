import { expect, test } from '@playwright/test';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { downloadPdf, fillCV, flat, goToStep, openEmptyEditor, pdfInfo, pdfText, type FakeCV } from './helpers';

// Fake data. The summary carries every accent we promise to keep.
const ACCENTS = 'é è ç œ É Ç';

const onePage: FakeCV = {
  contact: {
    fullName: 'Héloïse Lefèvre-Çelik',
    headline: 'Ingénieure logicielle',
    email: 'heloise.test@example.com',
    phone: '+33 6 00 00 00 01',
    location: 'Besançon, France',
    linkedin: 'linkedin.com/in/test-heloise',
  },
  summary: `Développeuse passionnée, cœur de métier : qualité et accessibilité. Accents testés : ${ACCENTS}.`,
  jobs: [
    {
      title: 'Développeuse front-end',
      employer: 'Société Fictive Œuvre',
      city: 'Besançon',
      start: ['03', '2021'],
      current: true,
      description: 'Refonte de l’interface, réduction de 40 % du temps de chargement\nMise en place de tests automatisés',
    },
    {
      title: 'Stagiaire développement',
      employer: 'Atelier Numérique Test',
      city: 'Dijon',
      start: ['09', '2019'],
      end: ['02', '2021'],
      description: 'Création d’un outil interne de suivi des commandes',
    },
    {
      title: 'Bénévole',
      employer: 'Association Fictive',
      city: 'Lyon',
      start: ['', '2018'],
      end: ['', '2019'],
      description: '',
    },
  ],
  degrees: [
    {
      degree: 'Master Informatique',
      school: 'Université Fictive',
      city: 'Grenoble',
      start: ['09', '2017'],
      end: ['06', '2019'],
    },
    {
      degree: 'Licence Mathématiques',
      school: 'Université Exemple',
      city: 'Lyon',
      start: ['09', '2014'],
      end: ['06', '2017'],
      description: 'Projet tuteuré en statistiques',
    },
  ],
  courses: [
    { name: 'Accessibilité numérique', institution: 'Organisme Test', date: ['05', '2022'] },
    { name: 'Sécurité web', institution: 'Centre Test', date: ['11', '2020'], description: 'Atelier pratique OWASP' },
  ],
  skills: ['TypeScript', 'React', 'Tests automatisés'],
  languages: [
    { name: 'Français', level: 'Native' },
    { name: 'Anglais', level: 'Fluent' },
  ],
};

const longJobs: FakeCV['jobs'] = Array.from({ length: 9 }, (_, i) => ({
    title: `Poste numéro ${i + 1} – Chargée d’études`,
    employer: `Entreprise Fictive ${i + 1}`,
    city: i % 2 ? 'Montréal' : 'Genève',
    start: ['01', String(2006 + i * 2)] as [string, string],
    end: ['12', String(2007 + i * 2)] as [string, string],
    description: [
      `Réalisation ${i + 1}.1 : pilotage d’une équipe pluridisciplinaire et suivi budgétaire détaillé sur plusieurs trimestres consécutifs`,
      `Réalisation ${i + 1}.2 : élaboration de tableaux de bord pour la direction générale, présentés chaque mois en comité`,
      `Réalisation ${i + 1}.3 : coordination avec les équipes régionales afin d’harmoniser les procédures et réduire les délais`,
      `Réalisation ${i + 1}.4 : rédaction de notes de synthèse et accompagnement au changement auprès des collaborateurs`,
      `Réalisation ${i + 1}.5 : négociation avec les fournisseurs, économies mesurées et documentées dans un rapport annuel`,
      `Réalisation ${i + 1}.6 : animation d’ateliers trimestriels avec les partenaires et suivi des plans d’action décidés ensemble`,
    ].join('\n'),
}));

const long: FakeCV = {
  ...onePage,
  contact: { ...onePage.contact, fullName: 'Élodie Çakır-Brückner' },
  jobs: [
    ...longJobs,
    { title: 'Bénévole', employer: 'Association Fictive', city: 'Lyon', start: ['', '2004'], end: ['', '2005'], description: '' },
  ],
  degrees: [
    onePage.degrees[0]!,
    {
      degree: 'Licence Économie',
      school: 'Université Exemple',
      city: 'Strasbourg',
      start: ['09', '2004'],
      end: ['06', '2007'],
      description: 'Mémoire sur l’économie circulaire',
    },
  ],
  courses: [
    ...onePage.courses,
    { name: 'Gestion de projet Agile', institution: 'Centre de formation fictif', date: ['', '2018'], description: 'Méthodes Scrum et Kanban' },
  ],
};

interface Dated {
  title: string;
  sub: string;
  date: string;
}

/**
 * Every dated entry must read "title, then employer/school, then date" with nothing in between,
 * so a parser always attaches the date to the right entry.
 */
function expectDatesInFlow(text: string, entries: Dated[]) {
  const t = flat(text);
  let cursor = 0;
  for (const e of entries) {
    const title = flat(e.title);
    const at = t.indexOf(title, cursor);
    expect(at, `title "${e.title}" not found in order`).toBeGreaterThanOrEqual(0);
    const after = at + title.length;
    const expected = flat([e.sub, e.date].filter(Boolean).join(' '));
    expect(t.slice(after, after + expected.length + 1).trim(), `date of "${e.title}"`).toBe(expected);
    cursor = after + expected.length;
  }
}

const onePageDates: Dated[] = [
  { title: 'Développeuse front-end', sub: 'Société Fictive Œuvre, Besançon', date: 'Mar 2021 – Present' },
  { title: 'Stagiaire développement', sub: 'Atelier Numérique Test, Dijon', date: 'Sep 2019 – Feb 2021' },
  { title: 'Bénévole', sub: 'Association Fictive, Lyon', date: '2018 – 2019' },
  { title: 'Master Informatique', sub: 'Université Fictive, Grenoble', date: 'Sep 2017 – Jun 2019' },
  { title: 'Licence Mathématiques', sub: 'Université Exemple, Lyon', date: 'Sep 2014 – Jun 2017' },
  { title: 'Accessibilité numérique', sub: 'Organisme Test', date: 'May 2022' },
  { title: 'Sécurité web', sub: 'Centre Test', date: 'Nov 2020' },
];

const longDates: Dated[] = [
  ...longJobs.map((j, i) => ({
    title: j.title,
    sub: `${j.employer}, ${j.city}`,
    date: `janv. ${2006 + i * 2} – déc. ${2007 + i * 2}`,
  })),
  { title: 'Bénévole', sub: 'Association Fictive, Lyon', date: '2004 – 2005' },
  { title: 'Master Informatique', sub: 'Université Fictive, Grenoble', date: 'sept. 2017 – juin 2019' },
  { title: 'Licence Économie', sub: 'Université Exemple, Strasbourg', date: 'sept. 2004 – juin 2007' },
  { title: 'Accessibilité numérique', sub: 'Organisme Test', date: 'mai 2022' },
  { title: 'Gestion de projet Agile', sub: 'Centre de formation fictif', date: '2018' },
];

const PLACEHOLDERS = ['MM', 'YYYY', 'undefined', 'null', 'NaN', 'Untitled', 'Select', '[object', 'Sans mois', 'No month', 'Lorem'];

function expectContent(text: string, cv: FakeCV) {
  const t = flat(text);
  const values = [
    ...Object.values(cv.contact),
    cv.summary,
    ...cv.jobs.flatMap((j) => [j.title, j.employer, j.city, ...j.description.split('\n')]),
    ...cv.degrees.flatMap((d) => [d.degree, d.school, d.city, d.description ?? '']),
    ...cv.courses.flatMap((c) => [c.name, c.institution, c.description ?? '']),
    ...cv.skills,
    ...cv.languages.map((l) => l.name),
  ].filter(Boolean);
  for (const v of values) expect(t, `missing: ${v}`).toContain(flat(v));
}

function expectOrder(text: string, items: string[]) {
  const t = flat(text);
  let last = -1;
  for (const item of items) {
    const i = t.indexOf(item, last + 1);
    expect(i, `"${item}" should come after the previous item`).toBeGreaterThan(last);
    last = i;
  }
}

function expectNoPlaceholders(text: string) {
  for (const p of PLACEHOLDERS) expect(text, `placeholder "${p}" leaked`).not.toMatch(new RegExp(`\\b${p.replace('[', '\\[')}`));
}

/** Keeps the PDF and its extracted text for inspection (uploaded by CI). */
function saveArtifact(name: string, file: string, text: string) {
  mkdirSync('test-results/pdf-text', { recursive: true });
  writeFileSync(`test-results/pdf-text/${name}.txt`, text);
  copyFileSync(file, `test-results/pdf-text/${name}.pdf`);
}

test('one-page CV: complete, ordered, accents intact', async ({ page }) => {
  await openEmptyEditor(page);
  await fillCV(page, onePage);
  const file = await downloadPdf(page);
  const text = pdfText(file);
  saveArtifact('one-page', file, text);

  expect(pdfInfo(file)).toMatchObject({ pages: 1 });
  expect(pdfInfo(file).size).toContain('(A4)');
  expectContent(text, onePage);
  expect(text).toContain(ACCENTS);
  expect(text).toContain('Héloïse Lefèvre-Çelik');
  expectOrder(text, [
    'Héloïse Lefèvre-Çelik',
    'heloise.test@example.com',
    'Summary',
    'Experience',
    'Développeuse front-end',
    'Mar 2021 – Present',
    'Stagiaire développement',
    'Sep 2019 – Feb 2021',
    'Education',
    'Master Informatique',
    'Skills',
    'Languages',
    'Français – Native',
    'Courses and certifications',
    'Accessibilité numérique',
  ]);
  expectDatesInFlow(text, onePageDates);
  expectNoPlaceholders(text);
  // Descriptions become bullets, one per line.
  expect(text).toContain('• Mise en place de tests automatisés');
});

test('long CV: multi-page, nothing lost, French headings and Letter paper', async ({ page }) => {
  test.setTimeout(150_000);
  await openEmptyEditor(page);
  await fillCV(page, long);
  await page.getByTestId('cv-language').selectOption('fr');
  await page.getByTestId('paper').selectOption('LETTER');
  await goToStep(page, 'Review');
  // The review step warns about length but never blocks the download.
  await expect(page.getByText('Your CV is longer than two pages')).toBeVisible({ timeout: 15_000 });

  const file = await downloadPdf(page);
  const text = pdfText(file);
  saveArtifact('long', file, text);

  const info = pdfInfo(file);
  expect(info.pages).toBeGreaterThanOrEqual(3);
  expect(info.size).toContain('(letter)');
  expectContent(text, long);
  expect(text).toContain(ACCENTS);
  expectOrder(text, [
    'Élodie Çakır-Brückner',
    'Profil',
    'Expérience professionnelle',
    ...long.jobs.map((j) => j.title),
    'Formation',
    'Master Informatique',
    'Licence Économie',
    'Compétences',
    'Langues',
    'Français – Langue maternelle',
    'Cours et certifications',
    'Gestion de projet Agile',
  ]);
  expectDatesInFlow(text, longDates);
  expectNoPlaceholders(text);
  // No automatic hyphenation: every long word arrives whole.
  expect(flat(text)).toContain('pluridisciplinaire');
});

const student: FakeCV = {
  contact: {
    fullName: 'Inès Dubreuil-Ngô',
    headline: 'Étudiante en BTS Commerce, en recherche d’alternance',
    email: 'ines.test@example.com',
    phone: '06 00 00 00 02',
    location: 'Saint-Étienne',
    linkedin: '',
  },
  summary: 'Étudiante motivée en BTS NDRC, je recherche une alternance de deux ans dans la vente à partir de septembre 2026.',
  jobs: [
    {
      title: 'Équipière polyvalente (job d’été)',
      employer: 'Boulangerie Fictive',
      city: 'Saint-Étienne',
      start: ['07', '2025'],
      end: ['08', '2025'],
      description: 'Accueil et conseil des clients\nGestion de la caisse',
    },
  ],
  degrees: [
    {
      degree: 'BTS Négociation et digitalisation de la relation client',
      school: 'Lycée Fictif Jean-Exemple',
      city: 'Saint-Étienne',
      start: ['09', '2025'],
      end: ['', ''],
    },
  ],
  courses: [],
  skills: ['Relation client', 'Pack Office', 'Réseaux sociaux'],
  languages: [{ name: 'Anglais', level: 'Intermediate' }],
};

test('French one-page student CV: every date stays with its entry', async ({ page }) => {
  await openEmptyEditor(page);
  await fillCV(page, student);
  await goToStep(page, 'Education');
  await page.locator('li[data-entry]').first().getByRole('button', { expanded: false }).click().catch(() => {});
  await page.getByLabel('I still study here').check();
  await page.getByTestId('cv-language').selectOption('fr');
  const file = await downloadPdf(page);
  const text = pdfText(file);
  saveArtifact('student-fr', file, text);
  expect(pdfInfo(file).pages).toBe(1);
  expectDatesInFlow(text, [
    { title: 'Équipière polyvalente (job d’été)', sub: 'Boulangerie Fictive, Saint-Étienne', date: 'juil. 2025 – août 2025' },
    {
      title: 'BTS Négociation et digitalisation de la relation client',
      sub: 'Lycée Fictif Jean-Exemple, Saint-Étienne',
      date: 'sept. 2025 – Aujourd’hui',
    },
  ]);
  expectOrder(text, ['Profil', 'Expérience professionnelle', 'Formation', 'Compétences', 'Langues', 'Anglais – Intermédiaire']);
  expectNoPlaceholders(text);
});

const devJobs: FakeCV['jobs'] = Array.from({ length: 6 }, (_, i) => ({
  title: ['Staff Engineer', 'Senior Engineer', 'Software Engineer II', 'Software Engineer', 'Junior Developer', 'Intern'][i]!,
  employer: `Fictional Company ${String.fromCharCode(65 + i)} Ltd`,
  city: ['London', 'Bristol', 'Remote', 'Berlin', 'Leeds', 'York'][i]!,
  start: [String(i + 1).padStart(2, '0'), String(2024 - i * 2)] as [string, string],
  end: ['12', String(2025 - i * 2)] as [string, string],
  description: Array.from(
    { length: 5 },
    (_, j) =>
      `Led ${j + 2} engineers to rebuild the ${['billing', 'search', 'auth', 'data', 'mobile', 'infra'][i]} service, cutting p95 latency by ${20 + j}% and on-call pages by half over two quarters while mentoring juniors`,
  ).join('\n'),
}));

const developer: FakeCV = {
  contact: {
    fullName: 'Max Oyelaran',
    headline: 'Senior Software Engineer',
    email: 'max.test@example.com',
    phone: '+44 7700 900123',
    location: 'Bristol, United Kingdom',
    linkedin: 'linkedin.com/in/test-max',
  },
  summary: 'Backend-leaning engineer with ten years of experience building reliable services.',
  jobs: devJobs,
  degrees: [
    { degree: 'BSc Computer Science', school: 'Example University', city: 'Leeds', start: ['', '2010'], end: ['', '2013'] },
  ],
  courses: [{ name: 'Kubernetes Administrator', institution: 'Training Org', date: ['03', '2021'] }],
  skills: ['TypeScript', 'Go', 'PostgreSQL'],
  languages: [{ name: 'English', level: 'Native' }],
};

test('English multi-page developer CV: every date stays with its entry', async ({ page }) => {
  test.setTimeout(150_000);
  await openEmptyEditor(page);
  await fillCV(page, developer);
  const file = await downloadPdf(page);
  const text = pdfText(file);
  saveArtifact('developer-en', file, text);
  expect(pdfInfo(file).pages).toBeGreaterThanOrEqual(2);
  expectContent(text, developer);
  expectDatesInFlow(text, [
    ...devJobs.map((j, i) => ({
      title: j.title,
      sub: `${j.employer}, ${j.city}`,
      date: `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'][i]} ${2024 - i * 2} – Dec ${2025 - i * 2}`,
    })),
    { title: 'BSc Computer Science', sub: 'Example University, Leeds', date: '2010 – 2013' },
    { title: 'Kubernetes Administrator', sub: 'Training Org', date: 'Mar 2021' },
  ]);
  expectNoPlaceholders(text);
});
