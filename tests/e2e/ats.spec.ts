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
  ],
  degrees: [
    {
      degree: 'Master Informatique',
      school: 'Université Fictive',
      city: 'Grenoble',
      start: ['09', '2017'],
      end: ['06', '2019'],
    },
  ],
  courses: [{ name: 'Accessibilité numérique', institution: 'Organisme Test', date: ['05', '2022'] }],
  skills: ['TypeScript', 'React', 'Tests automatisés'],
  languages: [
    { name: 'Français', level: 'Native' },
    { name: 'Anglais', level: 'Fluent' },
  ],
};

const long: FakeCV = {
  ...onePage,
  contact: { ...onePage.contact, fullName: 'Élodie Çakır-Brückner' },
  jobs: Array.from({ length: 9 }, (_, i) => ({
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
  })),
  degrees: [
    ...onePage.degrees,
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
    { name: 'Gestion de projet Agile', institution: 'Centre de formation fictif', date: ['', '2018'] },
  ],
};

const PLACEHOLDERS = ['MM', 'YYYY', 'undefined', 'null', 'NaN', 'Untitled', 'Select', '[object', 'Sans mois', 'No month', 'Lorem'];

function expectContent(text: string, cv: FakeCV) {
  const t = flat(text);
  const values = [
    ...Object.values(cv.contact),
    cv.summary,
    ...cv.jobs.flatMap((j) => [j.title, j.employer, j.city, ...j.description.split('\n')]),
    ...cv.degrees.flatMap((d) => [d.degree, d.school, d.city, d.description ?? '']),
    ...cv.courses.flatMap((c) => [c.name, c.institution]),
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
  expect(text).toContain('janv. 2006 – déc. 2007');
  expectNoPlaceholders(text);
  // No automatic hyphenation: every long word arrives whole.
  expect(flat(text)).toContain('pluridisciplinaire');
});
