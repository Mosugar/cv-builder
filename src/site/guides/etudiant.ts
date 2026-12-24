import { newId } from '../../cv/defaults';
import { d, makeExample } from './example';
import type { GuideContent } from './index';

export const etudiant: GuideContent = {
  title: 'CV étudiant sans expérience : quoi mettre, avec un exemple – CV Builder',
  description:
    'Premier CV sans expérience professionnelle : ce qui compte comme expérience, comment décrire ses projets et ses jobs, et un exemple de CV étudiant à modifier gratuitement.',
  h1: 'Un CV étudiant, même sans expérience',
  intro: [
    'Personne n’attend d’un étudiant une longue carrière. Sur un premier CV, un recruteur cherche des preuves que vous savez apprendre, vous organiser et tenir vos engagements.',
    'Vous en avez sans doute plus que vous ne le pensez : il s’agit surtout de les écrire clairement.',
  ],
  sections: [
    {
      title: 'Commencez par la formation',
      blocks: [
        {
          p: 'Sans expérience professionnelle, votre formation est votre point fort : placez-la en premier, juste après le profil. Indiquez le diplôme en cours, l’établissement, la ville et les dates.',
        },
        {
          p: 'Ajoutez une ligne sur ce qui se rapporte au poste : une matière, un projet de groupe, une mention au bac. Inutile de lister toutes vos notes.',
        },
      ],
    },
    {
      title: 'Ce qui compte comme expérience',
      blocks: [
        { p: 'Une expérience n’a pas besoin d’être un CDI. Tout ce qui montre que vous avez tenu un rôle compte :' },
        {
          ul: [
            'jobs d’été, baby-sitting, aide aux devoirs ;',
            'bénévolat, responsabilités dans une association ou un club ;',
            'projets de cours, surtout ceux faits en équipe ;',
            'projets personnels : un site, une application, un événement organisé ;',
            'stages, y compris un stage d’observation.',
          ],
        },
        { p: 'CV Builder a une section Projets, et vous pouvez créer vos propres sections, par exemple « Bénévolat ».' },
      ],
    },
    {
      title: 'Décrivez des actions, pas des qualités',
      blocks: [
        {
          p: '« Dynamique et motivé » ne prouve rien, et tout le monde l’écrit. Décrivez plutôt ce que vous avez fait : « Accueil des clients et tenue de la caisse le week-end pendant deux étés » montre de la fiabilité sans avoir à le dire.',
        },
        { p: 'Une ligne par action, un verbe au début, et seulement des faits que vous pouvez raconter en entretien.' },
      ],
    },
    {
      title: 'Compétences et langues, honnêtement',
      blocks: [
        {
          ul: [
            'Ne citez que les outils que vous avez vraiment utilisés, et précisez si ce sont des bases.',
            'Évitez les barres, étoiles et pourcentages : « Excel 80 % » ne veut rien dire pour un recruteur, et les logiciels de recrutement les lisent mal.',
            'Pour les langues, donnez un niveau que vous pourrez tenir si l’entretien change de langue. Ajoutez votre niveau européen (A1 à C2) si vous le connaissez.',
          ],
        },
      ],
    },
    {
      title: 'Un profil de deux ou trois phrases',
      blocks: [
        {
          p: 'En haut du CV, dites ce que vous étudiez, ce que vous cherchez (stage, job, alternance) et à partir de quand. C’est souvent la seule partie lue en entier.',
        },
      ],
    },
    {
      title: 'Une page, sobre et lisible',
      blocks: [
        {
          p: 'Une seule page suffit largement. Une seule colonne, des titres simples et une police lisible facilitent la lecture, par les humains comme par les logiciels.',
        },
        {
          p: 'Les centres d’intérêt sont facultatifs : gardez-les seulement s’ils disent quelque chose de vous, comme un sport pratiqué en club ou un instrument appris depuis longtemps.',
        },
      ],
    },
  ],
  exampleTitle: 'Exemple : un premier CV d’étudiant en informatique',
  exampleIntro:
    'Lucas n’a jamais travaillé dans son domaine. Son CV met la formation en premier, présente deux projets concrets et un job d’animateur qui montre qu’il sait encadrer un groupe. La personne et les établissements sont fictifs.',
  example: () =>
    makeExample('fr', {
      contact: {
        fullName: 'Lucas Bernard (fictif)',
        headline: 'Étudiant en informatique – stage d’été en développement web',
        email: 'lucas.bernard@example.com',
        phone: '+33 6 00 00 00 00',
        location: 'Nantes, France',
      },
      summary:
        'Étudiant en deuxième année de licence informatique, je cherche un stage d’été de deux mois en développement web, disponible à partir de juin. J’aime construire des outils utiles et apprendre en équipe.',
      layout: { order: ['summary', 'education', 'projects', 'experience', 'skills', 'languages', 'courses'], hidden: [] },
      education: [
        {
          id: newId(),
          degree: 'Licence Informatique, 2e année',
          school: 'Université de l’Erdre (fictif)',
          city: 'Nantes',
          start: d('2025', '09'),
          end: d('', ''),
          current: true,
          description: 'Programmation, bases de données, projet de groupe sur une application de réservation',
        },
        {
          id: newId(),
          degree: 'Baccalauréat général, spécialités mathématiques et NSI',
          school: 'Lycée Anne-Sarrazin (fictif)',
          city: 'Nantes',
          start: d('2022', '09'),
          end: d('2025', '07'),
          current: false,
          description: 'Mention bien',
        },
      ],
      projects: [
        {
          id: newId(),
          name: 'Site de l’association de quartier',
          role: 'Conception et mise en ligne',
          url: '',
          technologies: 'HTML, CSS, JavaScript',
          start: d('2025', '03'),
          end: d('2025', '06'),
          current: false,
          description: 'Agenda des événements et formulaire de contact\nMise à jour par les bénévoles sans connaissances techniques',
        },
        {
          id: newId(),
          name: 'Application de révision',
          role: 'Projet personnel',
          url: '',
          technologies: 'Python',
          start: d('2024', '10'),
          end: d('2025', '01'),
          current: false,
          description: 'Fiches de révision avec répétition espacée, utilisées par plusieurs camarades de classe',
        },
      ],
      experience: [
        {
          id: newId(),
          title: 'Animateur en centre de loisirs (BAFA)',
          employer: 'Centre de loisirs Les Coquelicots (fictif)',
          city: 'Rezé',
          start: d('2024', '07'),
          end: d('2025', '08'),
          current: false,
          description: 'Encadrement d’un groupe d’enfants de 8 à 11 ans pendant les vacances d’été\nPréparation et animation d’activités',
        },
      ],
      skills: ['HTML et CSS', 'JavaScript (bases)', 'Python', 'Git'].map((name) => ({ id: newId(), name })),
      languages: [
        { id: newId(), name: 'Français', level: 'native' },
        { id: newId(), name: 'Anglais (B1)', level: 'intermediate' },
        { id: newId(), name: 'Espagnol (A2)', level: 'basic' },
      ],
    }),
};
