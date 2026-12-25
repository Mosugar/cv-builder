// Invented job ads for the comparison tests: companies, places and people are fictional.
// Each lists terms that must be found, and traps that must not be.

export interface AdCase {
  name: string;
  text: string;
  found: string[];
  notFound: string[];
  /** Wrong matches that remain, reported in the pull request: company descriptions without a heading. */
  knownWrong?: string[];
}

export const ADS: AdCase[] = [
  {
    name: 'fr: vendeur en magasin de sport',
    text: `Vendeur / Vendeuse en magasin de sport (H/F) – CDI temps partiel

Qui sommes-nous ?
Sportiva Fictive est le leader français de la distribution d'articles de sport, avec 120 magasins en France. C'est une entreprise où il fait bon travailler.

Vos missions :
- Accueillir et conseiller les clients sur la surface de vente
- Assurer l'encaissement et la tenue de caisse
- Participer à la mise en rayon, au réassort et aux inventaires
- Contribuer aux objectifs de vente du point de vente

Votre profil :
Souriant(e), dynamique et à l'aise avec le travail en équipe. Disponible le week-end et les jours fériés. Une première expérience dans la vente est un plus.

Ce que nous offrons :
Prime sur objectifs, mutuelle, remise de 30 % sur les articles de sport.`,
    found: ['reception', 'customer-advice', 'cash-handling', 'shelf-stocking', 'stock-management', 'sales-targets', 'teamwork', 'friendliness', 'energy', 'availability', 'sales'],
    notFound: ['c', 'french', 'retail'],
  },
  {
    name: 'fr: développeur full stack',
    text: `Développeur Full Stack JavaScript (H/F)

À propos de nous
Fondée en 2015, Nuage Fictif édite un logiciel de réservation utilisé par 2 000 restaurants. Notre équipe R&D compte 25 personnes. Go !

Le poste
Vous rejoignez l'équipe produit pour développer de nouvelles fonctionnalités, du front au back.
- Développement d'interfaces en React et TypeScript
- Conception d'API REST avec Node.js et PostgreSQL
- Écriture de tests unitaires et revue de code sur GitLab
- Déploiement avec Docker sur AWS, intégration continue

Profil recherché
- 3 ans d'expérience minimum en JavaScript
- Maîtrise de Git et des méthodes agiles (Scrum)
- Anglais technique lu et écrit
- Curiosité et autonomie

Avantages : télétravail 2 jours par semaine, tickets restaurant, BSPCE.`,
    found: ['javascript', 'react', 'typescript', 'rest-apis', 'node.js', 'postgresql', 'automated-testing', 'gitlab', 'docker', 'aws', 'ci-cd', 'git', 'agile', 'scrum', 'english', 'curiosity', 'autonomy'],
    notFound: ['java', 'r', 'go', 'c'],
  },
  {
    name: 'fr: préparateur de commandes cariste',
    text: `Préparateur de commandes cariste (H/F)

Notre client, une plateforme logistique de la région lyonnaise, recherche un préparateur de commandes.

Missions
Vous serez en charge de la préparation des commandes à l'aide d'une douchette, de la réception des marchandises et du chargement des camions. Vous utiliserez un chariot élévateur et un transpalette électrique. Vous respectez les consignes de sécurité et la méthode FIFO.

Profil
CACES R489 catégorie 1 et 3 obligatoire. Rigoureux et ponctuel, vous supportez le port de charges. Permis B apprécié.

Rémunération : 12,50 € brut de l'heure + primes. Horaires en 2x8.`,
    found: ['order-picking', 'barcode-scanner', 'goods-receipt', 'shipping', 'forklift', 'pallet-truck', 'health-and-safety', 'fifo', 'caces-forklift-licence', 'attention-to-detail', 'punctuality', 'manual-handling', 'driving-licence'],
    notFound: [],
    knownWrong: ['logistics'],
  },
  {
    name: 'fr: assistant administratif',
    text: `Assistant(e) administratif(ve) – cabinet d'expertise comptable

L'entreprise
Le Cabinet Durand Fictif accompagne depuis 1998 plus de 400 artisans et commerçants.

Vos missions
- Accueil physique et téléphonique des clients
- Gestion des agendas et prise de rendez-vous
- Saisie des factures et suivi de la facturation
- Classement et archivage des dossiers
- Rédaction de courriers

Compétences
Maîtrise du Pack Office, notamment Word et Excel. Bonne orthographe. Notions d'anglais appréciées. Vous êtes organisé(e), discret(e) et rigoureux(se).

Informations complémentaires
Poste à pourvoir immédiatement, 35 h par semaine, mutuelle d'entreprise.`,
    found: ['reception', 'diary-management', 'data-entry', 'invoicing', 'filing-and-archiving', 'writing', 'microsoft-office', 'word', 'excel', 'spelling-and-grammar', 'english', 'organisational-skills', 'discretion', 'attention-to-detail'],
    notFound: ['notion'],
    knownWrong: ['accounting'],
  },
  {
    name: 'fr: serveur en restaurant',
    text: `Serveur / Serveuse – Brasserie Le Comptoir Fictif

Brasserie familiale de 80 couverts, cuisine traditionnelle faite maison, ouverte 7 jours sur 7.

Vos missions :
Vous assurez la mise en place de la salle, la prise de commande, le service à table et l'encaissement. Vous conseillez les clients sur les plats et les vins et vous veillez au respect des règles d'hygiène (HACCP).

Profil :
Expérience de 1 an en service en salle souhaitée. Anglais apprécié pour la clientèle touristique. Bonne présentation, sens du service et résistance au stress.

Salaire : 1 900 € brut mensuel, deux jours de repos consécutifs, repas offert.`,
    found: ['mise-en-place', 'taking-orders', 'table-service', 'cash-handling', 'hygiene', 'haccp', 'english', 'smart-appearance', 'customer-focus', 'working-under-pressure'],
    notFound: ['french'],
    knownWrong: ['cooking'],
  },
  {
    name: 'fr: aide-soignant en EHPAD',
    text: `Aide-soignant(e) diplômé(e) – EHPAD Les Tilleuls Fictifs

L'EHPAD Les Tilleuls Fictifs accueille 84 résidents dans un cadre verdoyant.

Missions
- Aide à la toilette et aux soins d'hygiène et de confort
- Aide à la prise des repas
- Prise des constantes et transmissions ciblées dans le dossier de soins
- Accompagnement des résidents atteints de la maladie d'Alzheimer
- Participation aux transferts avec le lève-personne

Profil
Titulaire du DEAS. Vous faites preuve d'empathie, de patience et de bientraitance. Le travail en équipe pluridisciplinaire vous motive.

Ce poste est ouvert aux personnes en situation de handicap. Conformément au RGPD, vos données sont conservées deux ans.`,
    found: ['personal-hygiene-care', 'meal-assistance', 'vital-signs', 'care-notes-and-handover', 'dementia-care', 'moving-and-handling', 'deas-nursing-assistant', 'empathy', 'patience', 'dignity-and-respect', 'teamwork'],
    notFound: ['nursing-care'],
    knownWrong: ['reception'],
  },
  {
    name: 'en: customer service advisor',
    text: `Customer Service Advisor (French speaking)

About us
Northwind Fictional is a market leader in home insurance, with 900 employees across Europe. Our growth comes from word of mouth.

The role
You will answer customer calls and emails in English and French, log every case in Zendesk and follow up until it is solved. You react quickly and keep calm when customers are upset.

About you
- Fluent French and English, written and spoken
- Excellent communication and listening skills
- Able to work under pressure and excel at problem solving
- Comfortable with Microsoft Office and a CRM

What we offer
Competitive salary, 25 days annual leave, pension scheme.`,
    found: ['customer-service', 'zendesk', 'english', 'french', 'communication', 'listening-skills', 'working-under-pressure', 'problem-solving', 'microsoft-office', 'crm'],
    notFound: ['excel', 'word', 'react'],
  },
  {
    name: 'en: data analyst',
    text: `Data Analyst

Example Retail Group is looking for a data analyst to join the commercial insights team. You will work closely with our R&D department and C-level stakeholders. We need a go-getter.

Responsibilities
- Write SQL queries to extract and clean data
- Build dashboards in Tableau and Power BI
- Analyse sales trends with Python or R and present findings
- Maintain Excel reporting packs

Requirements
- Degree in statistics, mathematics or a related field
- Strong analytical skills and attention to detail
- Good knowledge of statistics

Benefits
Hybrid working, private health insurance, annual bonus.`,
    found: ['sql', 'tableau', 'power-bi', 'python', 'r', 'excel', 'reporting', 'statistics', 'analytical-skills', 'attention-to-detail', 'data-analysis'],
    notFound: ['c', 'go', 'high-school-diploma'],
    knownWrong: ['retail'],
  },
  {
    name: 'en: warehouse operative',
    text: `Warehouse Operative – Night Shifts

Example Logistics Ltd runs 14 sites across the UK and is proud to be a living wage employer.

What you'll do
- Order picking with a handheld scanner
- Loading and unloading delivery vehicles
- Operating a forklift truck (counterbalance and reach)
- Following health and safety procedures at all times

What we're looking for
- A valid forklift licence is desirable but training is provided
- Comfortable with manual handling and heavy lifting
- Reliable, punctual and a team player
- Available for night shifts and weekends

Perks
Overtime paid at time and a half, free parking, pension, employee discount.`,
    found: ['order-picking', 'barcode-scanner', 'shipping', 'goods-receipt', 'forklift', 'health-and-safety', 'manual-handling', 'reliability', 'punctuality', 'teamwork', 'availability'],
    notFound: ['microsoft-teams'],
  },
  {
    name: 'en: retail sales assistant',
    text: `Retail Sales Assistant – Part Time

Join the friendly team at Example Books, an independent bookshop open till 8pm.

Your role
- Greet customers and help them find the right book
- Handle cash and card payments on the till
- Keep shelves tidy, restock shelves and help with visual merchandising
- Take part in stock counts and process deliveries

About you
- Previous retail or customer service experience
- Friendly, patient and well presented
- Good communication skills

Pay: £11.50 per hour. Staff discount of 25%.`,
    found: ['reception', 'shelf-stocking', 'merchandising', 'customer-service', 'friendliness', 'smart-appearance', 'communication', 'retail', 'delivery'],
    notFound: [],
  },
  {
    name: 'en: backend engineer',
    text: `Backend Engineer (Go)

About the company
Example Payments builds payment tools used by 3,000 shops. Our frontend uses JavaScript, but this role is backend only.

What you will do
- Build and run services in Go on Kubernetes
- Design PostgreSQL schemas and REST APIs
- Improve our CI/CD pipelines on GitHub
- Work on performance-critical parts written in C or C++

What you bring
- 4+ years of backend development
- Experience with Docker and AWS
- Clear written English
- A pragmatic, collaborative approach

Benefits
Stock options, remote work budget, 30 days of paid time off.`,
    found: ['go', 'kubernetes', 'postgresql', 'rest-apis', 'ci-cd', 'github', 'c', 'c++', 'docker', 'aws', 'english', 'teamwork'],
    notFound: ['java', 'javascript'],
  },
  {
    name: 'en: care assistant',
    text: `Care Assistant – Residential Care Home

Example Care Homes is an equal opportunities employer. We welcome applications regardless of age, disability or background.

Main duties
- Support residents with personal care, washing and dressing
- Help with meals and encourage residents to eat and drink
- Assist with medication rounds under supervision
- Use moving and handling equipment safely
- Write clear care notes at the end of each shift

The person
- Experience in dementia care is an advantage
- First aid certificate or willingness to complete one
- Kind, patient and empathetic
- NVQ Level 2 in Health and Social Care desirable, NVQ Level 3 even better

We offer paid training, pension and free meals on shift.`,
    found: ['personal-care', 'personal-hygiene-care', 'meal-assistance', 'medication-administration', 'moving-and-handling', 'care-notes-and-handover', 'dementia-care', 'first-aid', 'empathy'],
    notFound: ['availability'],
  },
];
