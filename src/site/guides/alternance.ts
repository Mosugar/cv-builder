import { newId } from '../../cv/defaults';
import { d, makeExample } from './example';
import type { GuideContent } from './index';

export const alternance: GuideContent = {
  title: 'CV pour une alternance : conseils et exemple gratuit – CV Builder',
  description:
    'Comment écrire un CV d’alternance : le titre, la formation visée, le rythme, les expériences à mettre en avant. Avec un exemple de CV à ouvrir et modifier gratuitement.',
  h1: 'Faire un CV pour une alternance',
  intro: [
    'Un CV d’alternance n’est pas un CV de stage. L’entreprise recrute quelqu’un, souvent pour un ou deux ans, qui partagera son temps entre l’école et le travail. Elle a besoin de comprendre très vite trois choses : quel poste vous visez, quelle formation vous suivrez, et à quel rythme vous serez présent.',
    'Voici comment le montrer clairement, sans en rajouter.',
  ],
  sections: [
    {
      title: 'Dites-le dès le titre',
      blocks: [
        {
          p: 'Sous votre nom, remplacez un titre vague comme « Étudiant » par une ligne qui résume votre demande : le poste, le type de contrat et la date de début. Par exemple : « Alternance assistante RH – rentrée de septembre ».',
        },
        { p: 'Un recruteur qui trie de nombreuses candidatures voit ainsi tout de suite si votre profil correspond à son besoin.' },
      ],
    },
    {
      title: 'Précisez la formation et le rythme',
      blocks: [
        { p: 'Dans votre profil ou dans la formation, indiquez :' },
        {
          ul: [
            'le diplôme préparé, l’école et la ville ;',
            'les dates prévues de la formation ;',
            'le rythme de l’alternance, tel que l’école le communique (par exemple « 2 jours à l’école, 3 jours en entreprise » ou « une semaine sur deux »).',
          ],
        },
        {
          p: 'Le rythme change d’une école à l’autre : recopiez celui de votre programme plutôt qu’un exemple. Si votre admission n’est pas encore confirmée, écrivez « admission en cours » plutôt que de laisser croire qu’elle est acquise.',
        },
      ],
    },
    {
      title: 'Mettez en avant ce qui ressemble au poste',
      blocks: [
        {
          p: 'Stages, jobs étudiants, projets de cours, responsabilités dans une association : gardez ce qui se rapproche le plus des missions de l’offre, et décrivez ce que vous avez fait avec des verbes d’action.',
        },
        {
          ul: [
            'Plutôt que « Stage dans un cabinet comptable », écrivez ce que vous y avez fait : « Saisie des factures fournisseurs et classement des pièces justificatives ».',
            'Un job sans rapport direct montre quand même de la fiabilité : horaires tenus, contact avec la clientèle, travail en équipe.',
            'N’inventez pas de chiffres. Si vous en citez un, vous devez pouvoir l’expliquer en entretien.',
          ],
        },
      ],
    },
    {
      title: 'Adaptez le CV à chaque offre',
      blocks: [
        {
          p: 'Relisez l’offre et reprenez ses mots quand ils décrivent vraiment ce que vous savez faire : le nom exact d’un logiciel, d’une tâche ou d’un domaine. C’est aussi ce qui aide les logiciels de recrutement à trouver votre CV.',
        },
        { p: 'Gardez une version de base, puis dupliquez-la pour chaque candidature : CV Builder permet d’avoir plusieurs CV.' },
      ],
    },
    {
      title: 'Le reste : court et utile',
      blocks: [
        {
          ul: [
            'Une page suffit pour une alternance.',
            'Une ville suffit, inutile de donner votre adresse complète.',
            'Le permis ou la mobilité ne sont utiles que si le poste demande des déplacements.',
            'La photo est facultative en France : elle n’est jamais obligatoire.',
            'Pour les langues, donnez un niveau honnête. Si vous connaissez votre niveau européen (A1 à C2) ou un score de test, ajoutez-le, par exemple « Anglais (B2) ».',
          ],
        },
      ],
    },
    {
      title: 'Avant d’envoyer',
      blocks: [
        {
          p: 'Relisez à voix haute, faites relire si possible, puis téléchargez le CV en PDF. Beaucoup d’entreprises demandent aussi une lettre ou un message de motivation : reprenez-y le poste, la formation et le rythme, en une phrase chacun.',
        },
      ],
    },
  ],
  exampleTitle: 'Exemple : un CV d’alternance en ressources humaines',
  exampleIntro:
    'Inès est étudiante en BTS et cherche une alternance pour l’année suivante. Le titre annonce la demande, le profil donne la formation visée et le rythme, et chaque expérience décrit des tâches proches du poste. La personne et les organismes sont fictifs.',
  example: () =>
    makeExample('fr', {
      contact: {
        fullName: 'Inès Moreau (fictive)',
        headline: 'Alternance assistante RH – rentrée de septembre',
        email: 'ines.moreau@example.com',
        phone: '+33 6 00 00 00 00',
        location: 'Lyon, France',
      },
      summary:
        'Étudiante en deuxième année de BTS Support à l’action managériale, je cherche une alternance d’assistante RH pour préparer un bachelor Ressources humaines (admission en cours). Rythme prévu : 2 jours à l’école, 3 jours en entreprise.',
      experience: [
        {
          id: newId(),
          title: 'Stagiaire assistante administrative',
          employer: 'Cabinet comptable Rivière (fictif)',
          city: 'Villeurbanne',
          start: d('2026', '05'),
          end: d('2026', '06'),
          current: false,
          description:
            'Accueil téléphonique et prise de rendez-vous\nSaisie des factures fournisseurs et classement des pièces justificatives\nMise à jour du tableau de suivi des dossiers clients',
        },
        {
          id: newId(),
          title: 'Équipière, job étudiant',
          employer: 'Boulangerie des Pentes (fictif)',
          city: 'Lyon',
          start: d('2024', '07'),
          end: d('2025', '08'),
          current: false,
          description: 'Vente et encaissement le week-end\nOuverture du magasin et mise en place',
        },
      ],
      education: [
        {
          id: newId(),
          degree: 'BTS Support à l’action managériale',
          school: 'Lycée Lucie-Arnaud (fictif)',
          city: 'Lyon',
          start: d('2025', '09'),
          end: d('', ''),
          current: true,
          description: 'Gestion administrative, organisation de réunions, bases de la gestion du personnel',
        },
        {
          id: newId(),
          degree: 'Baccalauréat STMG',
          school: 'Lycée Lucie-Arnaud (fictif)',
          city: 'Lyon',
          start: d('2022', '09'),
          end: d('2025', '07'),
          current: false,
          description: '',
        },
      ],
      skills: ['Excel (tableaux croisés dynamiques)', 'Word', 'Rédaction de comptes rendus', 'Accueil téléphonique'].map((name) => ({ id: newId(), name })),
      languages: [
        { id: newId(), name: 'Français', level: 'native' },
        { id: newId(), name: 'Anglais (B2)', level: 'advanced' },
      ],
      customSections: [{ id: 'asso', title: 'Engagement associatif' }],
      custom: [
        {
          id: newId(),
          sectionId: 'asso',
          title: 'Trésorière',
          subtitle: 'Bureau des étudiants du lycée',
          start: d('2025', '10'),
          end: d('', ''),
          current: true,
          description: 'Suivi des dépenses et préparation du budget des sorties',
        },
      ],
    }),
};
