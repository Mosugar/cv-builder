import { defaultDesign, defaultLayout, newId } from './defaults';
import { snapshotOf } from './exampleTracking';
import type { CV, Lang, LinkEntry } from './types';

/** A fictional CV used by "Try with an example". People and companies are invented. */
export function exampleCV(lang: Lang): CV {
  const cv = buildExample(lang);
  return { ...cv, example: snapshotOf(cv) };
}

/** Sections the example leaves empty, and the default look. */
const extras = () => ({
  projects: [],
  customSections: [],
  custom: [],
  layout: defaultLayout(),
  design: defaultDesign(),
  photo: null,
});

function buildExample(lang: Lang): CV {
  const d = (year: string, month = '') => ({ year, month });
  if (lang === 'fr') {
    return {
      ...extras(),
      example: null,
      settings: { cvLanguage: 'fr', paper: 'A4', cvLanguageChosen: false },
      contact: {
        fullName: 'Élise Garnier',
        headline: 'Cheffe de projet logistique',
        email: 'elise.garnier@example.com',
        phone: '+33 6 00 00 00 00',
        location: 'Lyon, France',
      },
      links: [{ id: newId(), kind: 'linkedin', label: '', url: 'linkedin.com/in/exemple-elise-garnier' }] as LinkEntry[],
      summary:
        'Cheffe de projet logistique avec six ans d’expérience dans la distribution. J’organise des flux entre entrepôts et magasins, je pilote des équipes de dix personnes et je simplifie les procédures pour réduire les délais.',
      experience: [
        {
          id: newId(),
          title: 'Cheffe de projet logistique',
          employer: 'Transports Vallée du Rhône (fictif)',
          city: 'Lyon',
          start: d('2021', '03'),
          end: d('', ''),
          current: true,
          description:
            'Pilotage du déménagement d’un entrepôt de 12 000 m² sans interruption des livraisons\nMise en place d’un suivi hebdomadaire des retards, délai moyen réduit de 18 %\nCoordination de trois prestataires et d’une équipe de dix personnes',
        },
        {
          id: newId(),
          title: 'Responsable d’équipe entrepôt',
          employer: 'Coopérative Sud Épicerie (fictif)',
          city: 'Valence',
          start: d('2018', '09'),
          end: d('2021', '02'),
          current: false,
          description:
            'Encadrement de huit préparateurs de commandes\nRéorganisation des zones de stockage, 25 % de déplacements en moins\nFormation des nouveaux arrivants à la sécurité',
        },
      ],
      education: [
        {
          id: newId(),
          degree: 'Master Management de la chaîne logistique',
          school: 'Université Exemple',
          city: 'Lyon',
          start: d('2016', '09'),
          end: d('2018', '06'),
          current: false,
          description: '',
        },
      ],
      skills: ['Planification des flux', 'Gestion d’équipe', 'Excel avancé', 'SAP (module WM)', 'Lean management'].map(
        (name) => ({ id: newId(), name }),
      ),
      languages: [
        { id: newId(), name: 'Français', level: 'native' },
        { id: newId(), name: 'Anglais', level: 'advanced' },
      ],
      courses: [
        {
          id: newId(),
          name: 'Certificat Sauveteur secouriste du travail',
          institution: 'Organisme de formation (fictif)',
          date: d('2022', '05'),
          description: '',
        },
      ],
    };
  }
  return {
    ...extras(),
    example: null,
    settings: { cvLanguage: 'en', paper: 'A4', cvLanguageChosen: false },
    contact: {
      fullName: 'Jordan Ellis',
      headline: 'Customer Support Team Lead',
      email: 'jordan.ellis@example.com',
      phone: '+44 7700 900000',
      location: 'Manchester, United Kingdom',
    },
    links: [{ id: newId(), kind: 'linkedin', label: '', url: 'linkedin.com/in/example-jordan-ellis' }] as LinkEntry[],
    summary:
      'Support team lead with seven years of experience in software companies. I build calm, well-documented support teams, keep response times low and turn customer feedback into clear reports for product teams.',
    experience: [
      {
        id: newId(),
        title: 'Customer Support Team Lead',
        employer: 'Northwind Software (fictional)',
        city: 'Manchester',
        start: d('2021', '04'),
        end: d('', ''),
        current: true,
        description:
          'Lead a team of nine support agents across email and chat\nCut first response time from 9 hours to 2 hours by reorganising shifts\nWrote 60 help centre articles that now answer the most common questions',
      },
      {
        id: newId(),
        title: 'Customer Support Specialist',
        employer: 'Brightline Apps (fictional)',
        city: 'Leeds',
        start: d('2018', '01'),
        end: d('2021', '03'),
        current: false,
        description:
          'Handled about 40 tickets a day with a satisfaction rate above 95%\nTrained six new colleagues on the ticketing tools',
      },
    ],
    education: [
      {
        id: newId(),
        degree: 'BA in Communication',
        school: 'Example University',
        city: 'Leeds',
        start: d('2014', '09'),
        end: d('2017', '06'),
        current: false,
        description: '',
      },
    ],
    skills: ['Zendesk', 'Team leadership', 'Knowledge base writing', 'SQL basics', 'Conflict resolution'].map(
      (name) => ({ id: newId(), name }),
    ),
    languages: [
      { id: newId(), name: 'English', level: 'native' },
      { id: newId(), name: 'Spanish', level: 'intermediate' },
    ],
    courses: [
      {
        id: newId(),
        name: 'Mental Health First Aid',
        institution: 'Training provider (fictional)',
        date: d('2023', '02'),
        description: '',
      },
    ],
  };
}
