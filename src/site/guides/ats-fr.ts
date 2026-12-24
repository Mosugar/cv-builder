import { newId } from '../../cv/defaults';
import { d, makeExample } from './example';
import type { GuideContent } from './index';

export const atsFr: GuideContent = {
  title: 'CV compatible ATS : ce qui compte vraiment – CV Builder',
  description:
    'Ce que fait un logiciel de recrutement (ATS) avec votre CV, ce qui l’aide à le lire, ce qui relève du mythe, et comment vérifier votre PDF vous-même en deux minutes.',
  h1: 'Un CV que les logiciels de recrutement savent lire',
  intro: [
    'Beaucoup d’entreprises reçoivent les candidatures dans un ATS (applicant tracking system) : un logiciel qui stocke les CV, en extrait le texte et aide les recruteurs à les trier et à les retrouver.',
    'Si le logiciel lit mal votre CV, une expérience peut se retrouver dans le mauvais champ, ou ne pas sortir dans une recherche. Voici ce qui aide vraiment, et ce qui relève du mythe.',
  ],
  sections: [
    {
      title: 'Ce que fait un ATS, et ce qu’il ne fait pas',
      blocks: [
        {
          p: 'Un ATS extrait le texte de votre fichier et essaie de le ranger dans des champs : nom, coordonnées, postes, dates, formation, compétences. Les recruteurs cherchent ensuite parmi les candidatures, souvent par mots-clés, et lisent les CV retenus.',
        },
        {
          p: 'Il n’existe pas « un » ATS, mais de nombreux produits, configurés différemment par chaque entreprise, et certains sont anciens. Des éliminations automatiques peuvent aussi venir des questions du formulaire de candidature (disponibilité, permis, autorisation de travail), et pas seulement du CV. Mais un CV mal lu reste un CV difficile à trouver et à lire.',
        },
      ],
    },
    {
      title: 'Ce qui aide vraiment',
      blocks: [
        {
          ul: [
            'Une seule colonne, pour que le texte n’ait qu’un ordre de lecture possible.',
            'Du vrai texte : pas un scan, pas une image exportée en PDF.',
            'Des titres de sections standard : Expérience professionnelle, Formation, Compétences, Langues.',
            'Pour chaque poste, l’intitulé et l’employeur, puis les dates écrites en entier sur leur propre ligne, juste en dessous.',
            'Vos coordonnées dans le corps du document, pas dans l’en-tête ou le pied de page d’un traitement de texte, que certains logiciels ignorent.',
            'Aucune information seulement dans une icône, un graphique ou une barre de niveau.',
            'Le format demandé par l’offre : un PDF en texte convient presque toujours, un fichier Word si on vous le demande.',
          ],
        },
      ],
    },
    {
      title: 'Les mots-clés, sans tricher',
      blocks: [
        {
          p: 'Les recruteurs cherchent avec les mots de leur offre. Reprenez-les quand ils décrivent vraiment votre expérience : le nom exact d’un logiciel, une certification, un intitulé de poste équivalent au vôtre.',
        },
        {
          p: 'Évitez les listes de mots-clés copiées de l’offre ou le texte blanc caché : un humain finit toujours par lire le CV, et certains logiciels affichent ce texte en clair.',
        },
      ],
    },
    {
      title: 'Méfiez-vous des « scores ATS »',
      blocks: [
        {
          p: 'Aucun outil public ne sait quel ATS utilise une entreprise ni comment il est réglé. Un « score ATS » est une estimation propre à l’outil qui le calcule. Il peut servir de liste de vérification, pas de garantie.',
        },
        { p: 'C’est pourquoi CV Builder n’affiche pas de score : la relecture signale des problèmes concrets, et vous décidez.' },
      ],
    },
    {
      title: 'Vérifiez votre PDF en deux minutes',
      blocks: [
        { p: 'Vous pouvez voir à peu près ce qu’un logiciel lit :' },
        {
          ul: [
            'ouvrez votre PDF, sélectionnez tout le texte (Ctrl+A ou ⌘+A) et copiez-le ;',
            'collez-le dans un bloc-notes ;',
            'vérifiez que tout y est, dans l’ordre, avec les accents, et que les mots ne sont pas collés ou coupés.',
          ],
        },
        {
          p: 'Regardez en particulier les mots avec « fi » ou « fl » : certaines polices les fusionnent en un seul caractère (une ligature), que des logiciels lisent mal. Si le texte collé est en désordre, c’est probablement ce qu’un ATS verra aussi.',
        },
      ],
    },
    {
      title: 'Ce que fait CV Builder, et ses limites',
      blocks: [
        {
          p: 'CV Builder produit un PDF sur une colonne, en vrai texte, avec des titres standard, les dates sur leur propre ligne sous chaque poste, et sans ligatures. Nos tests automatiques relisent les PDF avec trois outils d’extraction de texte (pdftotext, pdf.js et MuPDF).',
        },
        {
          p: 'Ces outils ne sont pas de vrais ATS, et aucun produit d’ATS n’a été testé directement. Personne ne peut garantir honnêtement qu’un CV passera tous les ATS. Ce que vous écrivez compte toujours plus que la mise en page.',
        },
      ],
    },
  ],
  exampleTitle: 'Exemple : un CV simple, facile à lire pour un logiciel',
  exampleIntro:
    'Une colonne, des titres standard, des dates complètes et des compétences qui reprennent le vocabulaire du métier. La personne et les entreprises sont fictives.',
  example: () =>
    makeExample('fr', {
      contact: {
        fullName: 'Sophie Laurent (fictive)',
        headline: 'Comptable fournisseurs',
        email: 'sophie.laurent@example.com',
        phone: '+33 6 00 00 00 00',
        location: 'Bordeaux, France',
      },
      summary:
        'Comptable fournisseurs avec cinq ans d’expérience en PME et en cabinet. Je traite la chaîne complète, de la réception des factures aux règlements, et je prépare les éléments de clôture mensuelle.',
      experience: [
        {
          id: newId(),
          title: 'Comptable fournisseurs',
          employer: 'Atlantique Matériaux (fictif)',
          city: 'Bordeaux',
          start: d('2022', '01'),
          end: d('', ''),
          current: true,
          description:
            'Saisie et contrôle des factures fournisseurs, rapprochement avec les bons de commande\nPréparation des règlements et suivi des relances\nRapprochements bancaires et préparation de la clôture mensuelle',
        },
        {
          id: newId(),
          title: 'Assistante comptable',
          employer: 'Cabinet Martin & Associés (fictif)',
          city: 'Mérignac',
          start: d('2020', '09'),
          end: d('2021', '12'),
          current: false,
          description: 'Tenue de la comptabilité de petites entreprises clientes\nPréparation des déclarations de TVA',
        },
      ],
      education: [
        {
          id: newId(),
          degree: 'BTS Comptabilité et gestion',
          school: 'Lycée Camille-Rivaud (fictif)',
          city: 'Bordeaux',
          start: d('2018', '09'),
          end: d('2020', '06'),
          current: false,
          description: '',
        },
      ],
      skills: ['Comptabilité fournisseurs', 'Rapprochement bancaire', 'Déclarations de TVA', 'Sage 100', 'Excel (RECHERCHEV, tableaux croisés dynamiques)'].map(
        (name) => ({ id: newId(), name }),
      ),
      languages: [
        { id: newId(), name: 'Français', level: 'native' },
        { id: newId(), name: 'Anglais', level: 'intermediate' },
      ],
    }),
};
