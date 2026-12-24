import { beforeEach, describe, expect, test } from 'vitest';
import { defaultSettings, emptyCV, newEntry } from '../../src/cv/defaults';
import { loadCV, loadJobAd, readRawCV, removeSavedCV, saveCV, saveJobAd } from '../../src/cv/storage';
import type { CV, Lang } from '../../src/cv/types';
import { compare, splitAd } from '../../src/match/compare';
import { ADS } from './job-ads';

function cvWith(lang: Lang, fill: (cv: CV) => void): CV {
  const cv = emptyCV(defaultSettings(lang));
  fill(cv);
  return cv;
}

const skill = (name: string) => ({ ...newEntry('skills'), name });
const ids = (list: { id: string }[]) => list.map((r) => r.id);
/** Every term the ad mentions, with an empty CV. */
const adTerms = (text: string) => ids(compare(emptyCV(defaultSettings('en')), text).missing);

describe('the 12 example ads', () => {
  for (const ad of ADS) {
    test(ad.name, () => {
      const found = adTerms(ad.text);
      expect(found).toEqual(expect.arrayContaining(ad.found));
      for (const trap of ad.notFound) expect(found, trap).not.toContain(trap);
    });
  }
});

describe('spellings, synonyms and languages', () => {
  const found = (cv: CV, ad: string) => ids(compare(cv, ad).found);

  test('JS and JavaScript, Node and Node.js, caisse and encaissement are the same', () => {
    const cv = cvWith('fr', (c) => (c.skills = [skill('JS'), skill('Node'), skill('Caisse')]));
    expect(found(cv, 'Maîtrise de JavaScript et Node.js. Vous assurez l’encaissement.')).toEqual(
      expect.arrayContaining(['javascript', 'node.js', 'cash-handling']),
    );
  });

  test('accents, capitals and plurals do not matter', () => {
    const cv = cvWith('fr', (c) => (c.experience = [{ ...newEntry('experience'), title: 'Vendeuse', description: 'Participation aux inventaires\nNEGOCIATION avec les fournisseurs' }]));
    expect(found(cv, 'Vous réalisez l’inventaire et menez la négociation.')).toEqual(expect.arrayContaining(['stock-management', 'negotiation']));
  });

  test('a French CV matches an English ad, and the other way round', () => {
    const fr = cvWith('fr', (c) => {
      c.skills = [skill('Gestion de projet'), skill('Relation client')];
      c.languages = [{ ...newEntry('languages'), name: 'Anglais', level: 'fluent' }];
    });
    expect(found(fr, 'Strong project management and customer service. Fluent English.')).toEqual(
      expect.arrayContaining(['project-management', 'customer-service', 'english']),
    );
    const en = cvWith('en', (c) => (c.skills = [skill('Teamwork'), skill('Forklift')]));
    expect(found(en, 'Travail en équipe et conduite de chariot élévateur.')).toEqual(expect.arrayContaining(['teamwork', 'forklift']));
  });

  test('a term is named in the CV language, as it would be added to the skills', () => {
    const ad = 'Vous assurez l’encaissement.';
    expect(compare(emptyCV(defaultSettings('fr')), ad).missing[0]!.label).toBe('Encaissement');
    expect(compare(emptyCV(defaultSettings('en')), ad).missing[0]!.label).toBe('Cash handling');
  });
});

describe('traps', () => {
  test('Java is not JavaScript, in the ad or in the CV', () => {
    expect(adTerms('Expert JavaScript et TypeScript.')).not.toContain('java');
    expect(adTerms('Our frontend uses Java Script.')).not.toContain('java');
    const cv = cvWith('en', (c) => (c.skills = [skill('Java')]));
    const r = compare(cv, 'You know JavaScript well.');
    expect(ids(r.missing)).toContain('javascript');
    expect(ids(r.found)).not.toContain('javascript');
  });

  test('C, R and Go need words about code around them', () => {
    const none = adTerms(`C'est une belle entreprise. Notre service R&D grandit. Go ! Ready, set, go.\nVitamine C offerte. C-level stakeholders. A go-getter.`);
    for (const id of ['c', 'r', 'go']) expect(none).not.toContain(id);
    const some = adTerms('Vous développez en C et en Go. Analyse statistique avec R ou Python.');
    expect(some).toEqual(expect.arrayContaining(['c', 'go', 'r', 'python']));
  });

  test('only whole words match', () => {
    const found = adTerms('Excellent customer skills. A reactive, scalable and gitless approach. Javanese speakers. Nodes and graphs.');
    for (const id of ['excel', 'react', 'scala', 'git', 'java', 'node.js']) expect(found).not.toContain(id);
  });

  test('ordinary words are not taken for tools', () => {
    const found = adTerms('Answer every customer by word of mouth, react quickly and excel at planning. Our teams of five work in a team.');
    for (const id of ['word', 'react', 'excel', 'microsoft-teams']) expect(found).not.toContain(id);
    expect(found).toContain('teamwork');
  });

  test('a language needs a word about languages, so a French company is not a skill', () => {
    expect(adTerms('Entreprise française, leader du secteur.')).not.toContain('french');
    expect(adTerms('Français et anglais courants exigés.')).toEqual(expect.arrayContaining(['french', 'english']));
    expect(adTerms('Langues :\n- Anglais\n- Espagnol')).toEqual(expect.arrayContaining(['english', 'spanish']));
  });

  test('"point de vente" is a shop, not selling', () => {
    expect(adTerms('Vous travaillez dans notre point de vente de Lyon.')).not.toContain('sales');
  });

  test('the longest phrase wins', () => {
    expect(adTerms('Expérience en React Native.')).toEqual(['react-native']);
    expect(adTerms('Ruby on Rails')).toEqual(['ruby-on-rails']);
  });
});

describe('the company, benefits and legal text are left out', () => {
  const ad = `Développeur React
Qui sommes-nous ?
Nous sommes une start-up de 40 personnes qui utilise Python partout.
Missions
Développer l’interface en React.
Avantages : formation Excel offerte, mutuelle.
Nous offrons
- Une salle de sport et des cours de Python.
Ce poste est ouvert aux personnes en situation de handicap, quelles que soient leurs compétences en Java.`;

  test('only the job counts', () => {
    expect(adTerms(ad)).toEqual(['react']);
  });

  test('the lines left out are listed', () => {
    const { ignored } = splitAd(ad);
    expect(ignored).toEqual([
      'Nous sommes une start-up de 40 personnes qui utilise Python partout.',
      'Avantages : formation Excel offerte, mutuelle.',
      'Une salle de sport et des cours de Python.',
      'Ce poste est ouvert aux personnes en situation de handicap, quelles que soient leurs compétences en Java.',
    ]);
  });

  test('a short "Lieu : Lyon" line does not hide what follows', () => {
    expect(adTerms('Lieu : Lyon\nMaîtrise de Docker.')).toEqual(['docker']);
  });
});

describe('where each term is in the CV', () => {
  const cv = cvWith('en', (c) => {
    c.contact.headline = 'Sales assistant';
    c.summary = 'Five years of cash handling.';
    c.experience = [{ ...newEntry('experience'), id: 'job1', title: 'Cashier', employer: 'Example Mart', description: 'Restocking shelves\nCash handling' }];
    c.skills = [{ ...newEntry('skills'), id: 's1', name: 'Merchandising' }];
    c.customSections = [{ id: 'vol', title: 'Volunteering' }];
    c.custom = [{ ...newEntry('custom'), id: 'c1', sectionId: 'vol', title: 'Food bank', subtitle: '', description: 'Stock management' }];
    c.layout.hidden = ['custom:vol'];
  });
  const r = compare(cv, 'Retail sales assistant: cash handling, restock shelves, visual merchandising, stock control, forklift.');
  const term = (id: string) => [...r.found, ...r.missing].find((t) => t.id === id)!;

  test('each place points to the field to open', () => {
    expect(term('cash-handling').places.map((p) => [p.step, p.section, p.entryId, p.field, p.area])).toEqual([
      ['summary', undefined, undefined, 'summary', 'summary'],
      ['experience', 'experience', 'job1', 'title', 'experience'],
      ['experience', 'experience', 'job1', 'description', 'experience'],
    ]);
    expect(term('merchandising').places).toMatchObject([{ step: 'skills', section: 'skills', entryId: 's1', field: 'name', entry: 'Merchandising' }]);
    expect(term('sales').places).toMatchObject([{ step: 'contact', field: 'headline', area: 'headline' }]);
  });

  test('a place in a hidden section says so', () => {
    expect(term('stock-management').places).toMatchObject([{ step: 'sections', section: 'custom', entryId: 'c1', sectionTitle: 'Volunteering', hidden: true }]);
  });

  test('what the CV lacks is listed apart', () => {
    expect(ids(r.missing)).toEqual(['retail', 'forklift']);
  });

  test('the comparison never changes the CV', () => {
    const before = structuredClone(cv);
    compare(cv, ADS[0]!.text);
    expect(cv).toEqual(before);
  });
});

describe('other repeated words', () => {
  test('words the ad repeats, not in the list, are listed apart, with their place in the CV', () => {
    const cv = cvWith('fr', (c) => (c.summary = 'J’aime la randonnée et le vélo.'));
    const r = compare(cv, 'Vous animerez des sorties vélo. Le vélo est au cœur du poste : réparation vélo, location de vélos. Sorties en groupe, sorties scolaires.');
    expect(r.words.map((w) => [w.label, w.count, w.places.length])).toEqual([
      ['vélo', 4, 1],
      ['sorties', 3, 0],
    ]);
  });

  test('names always written with a capital and common words are left out', () => {
    const r = compare(emptyCV(defaultSettings('en')), 'Join Fictionalia today. Fictionalia stores are great. Your team will work with the team.');
    expect(r.words).toEqual([]);
  });
});

describe('any text is safe', () => {
  test('emoji, symbols, markup and an empty ad', () => {
    expect(compare(emptyCV(defaultSettings('fr')), '').missing).toEqual([]);
    expect(() => compare(emptyCV(defaultSettings('fr')), '🚀🔥 <b>Python</b> & "SQL" \u0000 ' + 'x'.repeat(20000))).not.toThrow();
    expect(adTerms('🚀 <li>Python</li> & SQL')).toEqual(['python', 'sql']);
  });
});

describe('the ad is stored with its CV, apart from it', () => {
  beforeEach(() => localStorage.clear());

  test('saving the ad leaves the saved CV untouched, and deleting the CV deletes the ad', () => {
    const cv = cvWith('fr', (c) => (c.contact.fullName = 'Zoé Fictive'));
    saveCV('a', cv);
    const raw = readRawCV('a');
    expect(saveJobAd('a', { text: 'Vendeur H/F', hidden: ['sales'] })).toBe(true);
    expect(readRawCV('a')).toBe(raw);
    expect(loadCV('a')).toEqual(cv);
    expect(loadJobAd('a')).toEqual({ text: 'Vendeur H/F', hidden: ['sales'] });
    expect(loadJobAd('b')).toBeNull();
    removeSavedCV('a');
    expect(loadJobAd('a')).toBeNull();
  });

  test('null deletes the ad, and unreadable data is ignored', () => {
    saveJobAd('a', { text: 'x', hidden: [] });
    saveJobAd('a', null);
    expect(localStorage.getItem('cv-builder:job:a')).toBeNull();
    localStorage.setItem('cv-builder:job:a', '{not json');
    expect(loadJobAd('a')).toBeNull();
    localStorage.setItem('cv-builder:job:a', JSON.stringify({ text: 'ok', hidden: [1, 'x'] }));
    expect(loadJobAd('a')).toEqual({ text: 'ok', hidden: ['x'] });
  });
});
