// A second set of invented job ads, written before the word list was extended, in varied
// styles: very short, no headings, informal, negatives, a job outside the list. Companies,
// places and people are fictional.
import type { AdCase } from './job-ads';

export interface AdCase2 extends AdCase {
  /** Words the "less certain" list must show: tools that are not in the word list. */
  unknown?: string[];
  /** Words it must not show: the company, places, people, days, months. */
  notUnknown?: string[];
}

export const ADS_2: AdCase2[] = [
  {
    name: 'fr: très courte, vendeur',
    text: 'Cherche vendeur H/F à Lyon. Caisse, mise en rayon, accueil. Dispo le samedi.',
    found: ['sales', 'cash-handling', 'shelf-stocking', 'reception'],
    notFound: [],
    notUnknown: ['Lyon', 'Cherche', 'Dispo'],
  },
  {
    name: 'fr: développeur sans titres',
    text: `L'agence Pixelune Fictive cherche un développeur PHP pour renforcer son équipe à Nantes. Notre stack : Laravel 11, Livewire, Vue.js 3, Tailwind, Redis, MariaDB, Eloquent. Tu écriras des tests avec PHPUnit et Pest, nos pipelines tournent sur GitLab CI et nos serveurs sont chez OVH. Tu connais les règles d'accessibilité (RGAA) et tu suis tes tickets dans Linear. Une expérience avec Inertia ou Filament est un plus.`,
    found: ['php', 'laravel', 'livewire', 'vue.js', 'tailwind-css', 'redis', 'mariadb', 'eloquent', 'phpunit', 'pest', 'gitlab-ci', 'ovhcloud', 'accessibility-wcag-rgaa', 'linear'],
    notFound: [],
    unknown: ['Inertia', 'Filament'],
    notUnknown: ['Pixelune', 'Fictive', 'Nantes', 'Notre'],
  },
  {
    name: 'fr: ton familier, épicerie',
    text: `Rejoins l'équipe de l'Épicerie du Coin Fictive !
Tu accueilles et conseilles nos clients avec le sourire, tu encaisses et tu tiens la caisse en fin de journée. Tu veilles à la propreté du magasin, tu contrôles les dates de péremption et tu respectes la chaîne du froid. Tu maîtrises les bases d'Excel ? C'est un plus. Tu es dispo le dimanche matin.`,
    found: ['reception', 'customer-advice', 'cash-handling', 'cleanliness', 'expiry-dates', 'cold-chain', 'excel', 'friendliness'],
    notFound: ['c'],
    notUnknown: ['Rejoins', 'Épicerie', 'Coin', 'Fictive'],
  },
  {
    name: 'en: support with chat tools',
    text: `Customer Support Specialist (remote, UK hours)
You will answer customers on live chat and email using Intercom and Freshdesk, write help articles in Confluence and report bugs in Linear. Ruby, our CTO, will onboard you in your first week, and Mia from the support team will be your buddy. Calm under pressure, clear written English, and a genuine interest in helping people.`,
    found: ['live-chat', 'intercom', 'freshdesk', 'confluence', 'linear', 'english', 'working-under-pressure'],
    notFound: ['ruby'],
    notUnknown: ['Ruby', 'Mia', 'UK'],
  },
  {
    name: 'en + fr: négations',
    text: `Frontend developer
You will not work with Angular: the whole app is in React. We don't need Java. Kotlin not required. No experience in PHP needed. This role is not only about React but also about TypeScript and accessibility (WCAG).
Pas besoin de permis. Aucune expérience en SAP requise. Sans CACES. Vous ne ferez pas de Python. Non seulement la vente, mais aussi le conseil client.`,
    found: ['react', 'typescript', 'accessibility-wcag-rgaa', 'sales', 'customer-advice'],
    notFound: ['angular', 'java', 'kotlin', 'php', 'driving-licence', 'sap', 'caces-forklift-licence', 'python'],
  },
  {
    name: 'fr: métier hors liste, apiculteur',
    text: `Ouvrier apicole saisonnier (H/F) – Miellerie des Coteaux Fictive
Missions
Visite des ruchers, extraction du miel, mise en pots et étiquetage. Vous utiliserez un enfumoir, une désoperculeuse et le logiciel Beebot pour le suivi des colonies. Traitement contre le varroa selon le calendrier sanitaire.
Profil
Pas d'allergie aux piqûres, permis B indispensable, travail en extérieur de mars à septembre.`,
    found: ['driving-licence'],
    notFound: [],
    unknown: ['Beebot'],
    notUnknown: ['Miellerie', 'Coteaux', 'Fictive', 'Visite', 'Traitement', 'mars', 'septembre'],
  },
  {
    name: 'fr: électricien',
    text: `Électricien bâtiment (H/F)
Vos missions : tirage de câbles, pose de chemins de câbles, raccordement des tableaux électriques et dépannage. Travaux en hauteur sur nacelle.
Votre profil : habilitations électriques B1V, BR, B2V, BC et H0B0 à jour, CACES R486 (PEMP), lecture de plans, rigueur et respect des règles de sécurité.`,
    found: ['cable-pulling', 'troubleshooting', 'working-at-height', 'aerial-work-platform', 'electrical-clearance', 'caces-forklift-licence', 'reading-technical-drawings', 'attention-to-detail', 'health-and-safety'],
    notFound: [],
  },
  {
    name: 'fr: alternance développeur',
    text: `Alternance – Concepteur Développeur d'Applications (CDA)
Formation : titre professionnel CDA, niveau 6, inscrit au RNCP, après un DWWM ou un bac+2 en informatique.
En entreprise, tu développes des API en Java avec Spring Boot, tu écris des tests JUnit, des tests de bout en bout avec Playwright ou Cypress, et tu participes aux revues de code sur GitHub. Bonus : notions de Docker.`,
    found: ['cda-application-developer', 'professional-title-rncp', 'dwwm-web-developer', 'two-year-degree', 'rest-apis', 'java', 'spring', 'junit', 'playwright', 'cypress', 'github', 'docker'],
    notFound: [],
  },
  {
    name: 'en: start-up stack',
    text: `Example Labs is hiring a full-stack engineer in Bristol. Our stack: SvelteKit, Supabase, Deno, Tailwind and PostgreSQL, deployed on Fly.io. On Mondays we demo what we shipped. You speak fluent English and love small teams.`,
    found: ['tailwind-css', 'postgresql', 'english'],
    notFound: [],
    unknown: ['SvelteKit', 'Supabase', 'Deno', 'Fly.io'],
    notUnknown: ['Example', 'Labs', 'Bristol', 'Mondays', 'Our', 'You'],
  },
];
