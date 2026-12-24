// The words "Compare with a job ad" looks for: skills, tools, languages, diplomas and qualities,
// for office, tech, sales, shop, logistics, restaurant and care jobs. Each line is
// [kind, French label, English label ('' when the same), spellings, options].
//
// Spellings are written without accents and separated by "|"; they are matched as whole words,
// after the same folding as the ad (accents, case, simple plurals, "de/des/the/of" ignored).
// Options apply to one-word spellings only, as longer ones are specific enough:
//   caps     the word must have a capital letter (React, Excel, Word: not "react quickly")
//   upper    the word must be in capitals (BUT, CAP, SEA)
//   ctx=…    a word of that context must be in the same sentence (C, R, Go need code words)
//   not=a,b  the word must not be followed by one of these (Java, not Java Script)
// Kind "x" marks phrases that are read and skipped, so their words match nothing else
// ("point de vente" is a shop, not selling).

export type TermKind = 'skill' | 'tool' | 'language' | 'diploma' | 'soft';
export type Context = 'code' | 'lang' | 'office' | 'degree' | 'data';

type Row = [TermKind | 'x', string, string, string, string?];

export const CONTEXTS: Record<Context, string> = {
  code:
    'langage language programmation programming developpement development developpeur developer develop developper developpez developpe coder codez programmez dev code coding codage logiciel software stack framework backend frontend fullstack embedded embarque api script scripting python java javascript typescript sql php ruby cpp csharp rust golang kotlin swift scala matlab linux git statistique statistic statistical data donnee analyse analysis analyst analyste algorithme algorithm programmeur programmer ingenieur engineer informatique computer web mobile',
  lang:
    'langue language parle parlee parler parlant ecrit ecrite oral orale courant courante bilingue bilingual fluent fluency fluently native maternelle niveau level maitrise maitriser maitrisez parlez speak speaks speaking spoken speaker written proficiency proficient toeic toefl ielts a1 a2 b1 b2 c1 c2 notion conversational business skill apprecie appreciee souhaite souhaitee exige exigee indispensable obligatoire atout requis requise required desirable preferred asset lu',
  office:
    'microsoft ms office excel word powerpoint outlook pack suite teams sharepoint google bureautique logiciel software tool outil 365 onenote',
  degree:
    'diplome diplomee degree bac niveau formation master licence bachelor etude ecole universite university college titulaire obtenu obtenue graduate graduated minimum equivalent requis exige exigee required',
  data: 'data donnee bi power dashboard visualisation visualization reporting analyse analysis analyst analyste sql excel kpi',
};

const ROWS: Row[] = [
  // Programming and the web
  ['tool', 'JavaScript', '', 'javascript|js|ecmascript|es6'],
  ['tool', 'TypeScript', '', 'typescript'],
  ['tool', 'Java', '', 'java', 'not=script'],
  ['tool', 'Python', '', 'python'],
  ['tool', 'C', '', 'c', 'caps ctx=code'],
  ['tool', 'C++', '', 'c++'],
  ['tool', 'C#', '', 'c#'],
  ['tool', '.NET', '', '.net|asp.net'],
  ['tool', 'PHP', '', 'php'],
  ['tool', 'Ruby', '', 'ruby'],
  ['tool', 'Ruby on Rails', '', 'ruby on rails'],
  ['tool', 'Ruby on Rails', '', 'rails', 'caps ctx=code'],
  ['tool', 'Go', '', 'golang'],
  ['tool', 'Go', '', 'go', 'caps ctx=code'],
  ['tool', 'Rust', '', 'rust', 'caps ctx=code'],
  ['tool', 'Kotlin', '', 'kotlin'],
  ['tool', 'Swift', '', 'swift', 'caps ctx=code'],
  ['tool', 'Scala', '', 'scala'],
  ['tool', 'R', '', 'r', 'caps ctx=code'],
  ['tool', 'SQL', '', 'sql|t-sql|pl/sql'],
  ['tool', 'MySQL', '', 'mysql'],
  ['tool', 'PostgreSQL', '', 'postgresql|postgres'],
  ['tool', 'MongoDB', '', 'mongodb|mongo'],
  ['tool', 'Oracle', '', 'oracle', 'caps ctx=code'],
  ['tool', 'NoSQL', '', 'nosql'],
  ['tool', 'HTML', '', 'html|html5'],
  ['tool', 'CSS', '', 'css|css3'],
  ['tool', 'Sass', '', 'sass|scss'],
  ['tool', 'Tailwind CSS', '', 'tailwind|tailwindcss'],
  ['tool', 'Bootstrap', '', 'bootstrap', 'caps'],
  ['tool', 'React Native', '', 'react native'],
  ['tool', 'React', '', 'react|reactjs|react.js', 'caps'],
  ['tool', 'Angular', '', 'angular|angularjs', 'caps'],
  ['tool', 'Vue.js', '', 'vue.js|vuejs'],
  ['tool', 'Vue.js', '', 'vue', 'caps ctx=code'],
  ['tool', 'Next.js', '', 'next.js|nextjs'],
  ['tool', 'Node.js', '', 'node.js|nodejs'],
  ['tool', 'Node.js', '', 'node', 'caps ctx=code'],
  ['tool', 'Express', '', 'express.js|expressjs'],
  ['tool', 'Django', '', 'django'],
  ['tool', 'Flask', '', 'flask', 'caps ctx=code'],
  ['tool', 'Spring', '', 'spring boot|spring framework'],
  ['tool', 'Spring', '', 'spring', 'caps ctx=code'],
  ['tool', 'Laravel', '', 'laravel'],
  ['tool', 'Symfony', '', 'symfony'],
  ['tool', 'Flutter', '', 'flutter'],
  ['tool', 'Flutter', '', 'dart', 'caps'],
  ['tool', 'Docker', '', 'docker'],
  ['tool', 'Kubernetes', '', 'kubernetes|k8s'],
  ['tool', 'Git', '', 'git'],
  ['tool', 'GitHub', '', 'github'],
  ['tool', 'GitLab', '', 'gitlab'],
  ['skill', 'CI/CD', '', 'ci/cd|cicd|integration continue|continuous integration|deploiement continu|continuous deployment|continuous delivery'],
  ['tool', 'AWS', '', 'aws|amazon web services'],
  ['tool', 'Azure', '', 'microsoft azure'],
  ['tool', 'Azure', '', 'azure', 'caps'],
  ['tool', 'Google Cloud', '', 'gcp|google cloud|google cloud platform'],
  ['tool', 'Linux', '', 'linux|unix'],
  ['tool', 'Terraform', '', 'terraform'],
  ['tool', 'Ansible', '', 'ansible'],
  ['tool', 'Jenkins', '', 'jenkins'],
  ['skill', 'API REST', 'REST APIs', 'api|api rest|rest api|restful|api restful'],
  ['tool', 'GraphQL', '', 'graphql'],
  ['skill', 'Tests automatisés', 'Automated testing', 'tests unitaires|test unitaire|unit tests|unit testing|tests automatises|automated testing|automated tests|test automation|jest|cypress|selenium|pytest|junit|tdd|playwright'],
  ['tool', 'Bash', '', 'bash|shell scripting|scripts shell|script shell'],
  ['tool', 'PowerShell', '', 'powershell'],
  ['tool', 'Windows', '', 'windows', 'caps'],
  ['tool', 'macOS', '', 'macos|mac os'],
  ['tool', 'Active Directory', '', 'active directory'],
  ['skill', 'Réseaux informatiques', 'Computer networks', 'reseaux informatiques|reseau informatique|administration reseau|network administration|tcp/ip|cisco|computer networks'],
  ['skill', 'Cybersécurité', 'Cybersecurity', 'cybersecurite|cybersecurity|cyber security|securite informatique|securite des systemes d information|information security|infosec'],
  ['tool', 'ITIL', '', 'itil'],
  ['tool', 'VMware', '', 'vmware'],
  ['skill', 'Support technique', 'Technical support', 'support technique|technical support|helpdesk|help desk|hotline|support informatique|it support|service desk|assistance utilisateurs|user support|support utilisateurs'],

  // Data
  ['skill', 'Analyse de données', 'Data analysis', 'analyse de donnees|analyse des donnees|data analysis|data analytics|analyste de donnees|data analyst'],
  ['skill', 'Statistiques', 'Statistics', 'statistiques|statistique|statistics|statistical'],
  ['skill', 'Machine learning', '', 'machine learning|apprentissage automatique|deep learning|ml', 'upper ctx=code'],
  ['skill', 'Big data', '', 'big data|hadoop'],
  ['skill', 'Big data', '', 'spark', 'caps ctx=code'],
  ['tool', 'ETL', '', 'etl'],
  ['tool', 'pandas', '', 'pandas|numpy|scikit-learn', 'ctx=code'],
  ['tool', 'Power BI', '', 'power bi|powerbi'],
  ['tool', 'Tableau', '', 'tableau', 'caps ctx=data'],
  ['tool', 'Looker Studio', '', 'looker|looker studio|google data studio'],
  ['tool', 'SAS', '', 'sas', 'upper ctx=code'],
  ['tool', 'Matlab', '', 'matlab'],
  ['skill', 'Data visualisation', 'Data visualisation', 'data visualisation|data visualization|dataviz|visualisation de donnees|visualisation des donnees'],

  // Office software
  ['tool', 'Excel', '', 'microsoft excel|ms excel'],
  ['tool', 'Excel', '', 'excel', 'caps'],
  ['tool', 'Word', '', 'microsoft word|ms word'],
  ['tool', 'Word', '', 'word', 'caps ctx=office'],
  ['tool', 'PowerPoint', '', 'powerpoint|power point'],
  ['tool', 'Outlook', '', 'outlook', 'caps'],
  ['tool', 'Pack Office', 'Microsoft Office', 'pack office|microsoft office|ms office|suite office|office 365|microsoft 365|m365|pack microsoft office|suite microsoft office'],
  ['skill', 'Bureautique', 'Office software', 'bureautique|office software|office tools|outils bureautiques|logiciels de bureautique'],
  ['tool', 'Google Workspace', '', 'google workspace|g suite|gsuite|google docs|google sheets|google drive'],
  ['tool', 'Microsoft Teams', '', 'microsoft teams'],
  ['tool', 'Microsoft Teams', '', 'teams', 'caps ctx=office'],
  ['tool', 'SharePoint', '', 'sharepoint'],
  ['tool', 'Slack', '', 'slack', 'caps'],
  ['tool', 'Notion', '', 'notion', 'caps ctx=office'],
  ['tool', 'Trello', '', 'trello'],
  ['tool', 'Jira', '', 'jira|confluence'],
  ['tool', 'Asana', '', 'asana'],
  ['tool', 'VBA', '', 'vba|macros vba|macro vba'],
  ['skill', 'Tableaux croisés dynamiques', 'Pivot tables', 'tableaux croises dynamiques|tableau croise dynamique|tcd|pivot tables|pivot table'],

  // Business software
  ['tool', 'SAP', '', 'sap', 'upper'],
  ['tool', 'Sage', '', 'sage', 'caps'],
  ['tool', 'Cegid', '', 'cegid'],
  ['tool', 'QuickBooks', '', 'quickbooks'],
  ['tool', 'Odoo', '', 'odoo'],
  ['tool', 'Salesforce', '', 'salesforce'],
  ['tool', 'HubSpot', '', 'hubspot'],
  ['tool', 'Zendesk', '', 'zendesk|freshdesk|intercom'],
  ['skill', 'CRM', '', 'crm|logiciel crm|outil crm|gestion de la relation client'],
  ['skill', 'ERP', '', 'erp|pgi'],
  ['skill', 'WMS', '', 'wms|warehouse management system'],

  // Design and media
  ['tool', 'Figma', '', 'figma'],
  ['tool', 'Photoshop', '', 'photoshop'],
  ['tool', 'Illustrator', '', 'illustrator', 'caps'],
  ['tool', 'InDesign', '', 'indesign'],
  ['tool', 'Suite Adobe', 'Adobe Creative Cloud', 'suite adobe|adobe creative suite|adobe creative cloud|creative cloud|adobe cc'],
  ['tool', 'Canva', '', 'canva'],
  ['skill', 'Montage vidéo', 'Video editing', 'montage video|video editing|premiere pro|final cut|after effects|davinci resolve'],
  ['skill', 'UX/UI design', '', 'ux|ui|ux/ui|ui/ux|ux design|ui design|user experience|experience utilisateur|user interface|interface utilisateur'],
  ['tool', 'AutoCAD', '', 'autocad'],
  ['tool', 'SolidWorks', '', 'solidworks'],
  ['tool', 'Revit', '', 'revit'],
  ['tool', 'WordPress', '', 'wordpress'],
  ['tool', 'Shopify', '', 'shopify'],
  ['tool', 'PrestaShop', '', 'prestashop'],
  ['tool', 'WooCommerce', '', 'woocommerce'],

  // Marketing
  ['skill', 'Marketing digital', 'Digital marketing', 'marketing digital|digital marketing|webmarketing|web marketing|marketing numerique|marketing en ligne|online marketing'],
  ['skill', 'Marketing', '', 'marketing'],
  ['skill', 'SEO', '', 'seo|referencement naturel|search engine optimization|search engine optimisation'],
  ['skill', 'Google Ads', '', 'google ads|adwords|referencement payant'],
  ['skill', 'Google Ads', '', 'sea', 'upper'],
  ['tool', 'Google Analytics', '', 'google analytics|ga4'],
  ['skill', 'Réseaux sociaux', 'Social media', 'reseaux sociaux|social media|community management|community manager|medias sociaux|social networks'],
  ['skill', 'Emailing', 'Email marketing', 'emailing|e-mailing|email marketing|newsletter|newsletters|campagnes email|email campaigns'],
  ['skill', 'Création de contenu', 'Content creation', 'creation de contenu|creation de contenus|content creation|content marketing|marketing de contenu'],
  ['skill', 'Rédaction', 'Writing', 'redaction|redactionnel|redactionnelle|writing skills|copywriting|content writing|redaction web|redaction de contenus|redaction de courriers|redaction de documents'],
  ['skill', 'Veille', 'Market research', 'veille|veille concurrentielle|veille technologique|market research|etude de marche|etudes de marche|market analysis|competitive intelligence'],
  ['skill', 'E-commerce', '', 'e-commerce|ecommerce|commerce en ligne|vente en ligne|online sales'],

  // Sales and shops
  ['skill', 'Vente', 'Sales', 'vente|ventes|sales|selling|vendre|vendeur|vendeuse|sell'],
  ['skill', 'Conseil client', 'Customer advice', 'conseil client|conseil clientele|conseils clients|conseiller les clients|conseiller la clientele|customer advice|advising customers|advise customers|conseil personnalise'],
  ['skill', 'Relation client', 'Customer service', 'relation client|relation clientele|relations clients|service client|service clientele|customer service|customer relations|customer relationship|customer care|customer support|support client|service apres vente|sav|after-sales|after sales service|customer experience|experience client'],
  ['skill', 'Accueil', 'Reception', 'accueil|accueillir|accueil client|accueil des clients|accueil clientele|accueil physique|accueil telephonique|reception|front desk|greeting customers|welcoming customers|greet customers|welcome customers'],
  ['skill', 'Encaissement', 'Cash handling', 'caisse|encaissement|encaissements|encaisser|tenue de caisse|cash handling|cash register|cashier|caissier|caissiere|point of sale|handling cash'],
  ['skill', 'Encaissement', 'Cash handling', 'pos|tpe', 'upper'],
  ['skill', 'Mise en rayon', 'Shelf stocking', 'mise en rayon|mise en rayons|reassort|reassortiment|remplissage des rayons|stocking shelves|shelf stocking|restocking|replenishment|restock shelves'],
  ['skill', 'Merchandising', '', 'merchandising|marchandisage|visual merchandising|implantation|mise en valeur des produits|balisage|etiquetage'],
  ['skill', 'Gestion des stocks', 'Stock management', 'gestion des stocks|gestion de stock|gestion du stock|stock management|inventory management|inventaire|inventaires|inventory|suivi des stocks|suivre les stocks|stock control'],
  ['skill', 'Prospection', 'Prospecting', 'prospection|prospecter|prospecting|lead generation|cold calling|demarchage|phoning|business development|developpement commercial'],
  ['skill', 'Négociation', 'Negotiation', 'negociation|negocier|negotiation|negotiating|negotiate|negotiation skills'],
  ['skill', 'Fidélisation', 'Customer retention', 'fidelisation|fideliser|customer retention|customer loyalty|loyalty programme|loyalty program'],
  ['skill', 'Vente additionnelle', 'Upselling', 'vente additionnelle|ventes additionnelles|vente complementaire|upselling|upsell|cross-selling|cross selling'],
  ['skill', 'Objectifs commerciaux', 'Sales targets', 'objectifs commerciaux|objectifs de vente|sales targets|sales goals|sales objectives|atteinte des objectifs'],
  ['skill', 'Commerce de détail', 'Retail', 'retail|commerce de detail|grande distribution|gms|grande surface'],
  ['soft', 'Sens commercial', 'Commercial sense', 'sens commercial|esprit commercial|fibre commerciale|commercial skills|sales skills|commercial mindset|business acumen|aisance commerciale'],
  ['x', '', '', 'point de vente|points de vente|surface de vente|espace de vente|lieu de vente|magasin de vente'],

  // Office and administration
  ['skill', 'Saisie de données', 'Data entry', 'saisie|saisie de donnees|saisie informatique|data entry|typing'],
  ['skill', 'Standard téléphonique', 'Switchboard', 'standard telephonique|switchboard|appels telephoniques|phone calls|answering calls|answering the phone'],
  ['skill', 'Gestion d’agenda', 'Diary management', 'gestion d agenda|gestion des agendas|gestion de l agenda|agenda|agendas|diary management|calendar management|calendars|prise de rendez-vous|prise de rdv|scheduling appointments|booking appointments'],
  ['skill', 'Classement et archivage', 'Filing and archiving', 'classement|archivage|filing|archiving|gestion documentaire|document management|records management'],
  ['skill', 'Gestion administrative', 'Office administration', 'gestion administrative|administratif|administrative|administration|travaux administratifs|taches administratives|administrative tasks|office administration|office management|secretariat'],
  ['skill', 'Facturation', 'Invoicing', 'facturation|factures|facturer|invoicing|invoices|billing'],
  ['skill', 'Comptabilité', 'Accounting', 'comptabilite|comptable|comptables|accounting|bookkeeping|accountancy|saisie comptable|ecritures comptables'],
  ['skill', 'Comptabilité fournisseurs et clients', 'Accounts payable and receivable', 'comptabilite fournisseurs|comptabilite clients|accounts payable|accounts receivable|comptes fournisseurs|comptes clients'],
  ['skill', 'Rapprochement bancaire', 'Bank reconciliation', 'rapprochement bancaire|rapprochements bancaires|bank reconciliation|bank reconciliations|reconciliation|reconciliations'],
  ['skill', 'Clôture comptable', 'Month-end close', 'cloture|clotures|cloture mensuelle|month-end|month end close|year-end|year end close'],
  ['skill', 'Fiscalité', 'Tax', 'fiscalite|tva|vat|declarations fiscales|tax returns|taxation'],
  ['skill', 'Trésorerie', 'Treasury', 'tresorerie|treasury|cash management|cash flow|cash-flow'],
  ['skill', 'Analyse financière', 'Financial analysis', 'analyse financiere|financial analysis|financial modelling|financial modeling|modelisation financiere'],
  ['skill', 'Contrôle de gestion', 'Management control', 'controle de gestion|management control|controlling|controleur de gestion'],
  ['skill', 'Budget', 'Budgeting', 'budget|budgets|budgetaire|budgeting|suivi budgetaire|gestion budgetaire'],
  ['skill', 'Audit', '', 'audit|audits|auditing|auditer'],
  ['skill', 'Reporting', '', 'reporting|reportings|tableaux de bord|tableau de bord|dashboards|dashboard|kpi|kpis|indicateurs de performance'],
  ['skill', 'Paie', 'Payroll', 'paie|paye|payroll|bulletins de paie|bulletins de salaire|payslips'],
  ['skill', 'Ressources humaines', 'Human resources', 'ressources humaines|rh|human resources|hr|grh|gestion des ressources humaines', 'upper'],
  ['skill', 'Recrutement', 'Recruitment', 'recrutement|recrutements|recruter|recruitment|recruiting|sourcing|talent acquisition'],
  ['skill', 'Achats', 'Purchasing', 'achats|achat|purchasing|procurement|acheteur|buyer|approvisionnement|approvisionnements|commandes fournisseurs'],
  ['skill', 'Relation fournisseurs', 'Supplier management', 'relation fournisseurs|relations fournisseurs|gestion des fournisseurs|suivi des fournisseurs|supplier management|vendor management|supplier relations|suppliers'],
  ['skill', 'Recouvrement', 'Debt collection', 'recouvrement|relances clients|relance clients|debt collection|credit control'],
  ['skill', 'Gestion de projet', 'Project management', 'gestion de projet|gestion de projets|project management|chef de projet|cheffe de projet|pilotage de projet|pilotage de projets|project manager|conduite de projet|managing projects|manage projects'],
  ['skill', 'Planification', 'Planning', 'planification|planifier|gestion des plannings|gestion du planning|elaboration des plannings|planning des equipes|scheduling|workforce planning|plannings'],
  ['skill', 'Amélioration continue', 'Continuous improvement', 'amelioration continue|continuous improvement|lean|kaizen|six sigma|5s|lean management'],
  ['skill', 'Contrôle qualité', 'Quality control', 'controle qualite|quality control|assurance qualite|quality assurance|qa|qualite', 'upper'],
  ['skill', 'Coordination', '', 'coordination|coordonner|coordinate|coordinating'],
  ['skill', 'Analyse des besoins', 'Needs analysis', 'analyse des besoins|analyse du besoin|needs analysis|recueil des besoins|requirements gathering|business analysis'],
  ['skill', 'Agile', '', 'agile|agilite|methodes agiles|methode agile|methodologie agile|agile methodology|agile methodologies'],
  ['skill', 'Scrum', '', 'scrum|scrum master|kanban'],
  ['skill', 'Prise de parole', 'Public speaking', 'prise de parole|prise de parole en public|public speaking|presentation skills|presentations orales'],
  ['skill', 'Orthographe', 'Spelling and grammar', 'orthographe|bonne orthographe|maitrise de l orthographe|spelling|grammar|grammaire'],
  ['skill', 'Formation', 'Training others', 'former les nouveaux|formation des nouveaux|formation des equipes|train new staff|training new staff|onboarding new staff|tutorat|tutoring|mentoring|mentorat'],
  ['skill', 'Pédagogie', 'Teaching', 'pedagogie|pedagogique|enseignement|enseigner|teaching|soutien scolaire|aide aux devoirs|homework help'],

  // Logistics and trades
  ['skill', 'Logistique', 'Logistics', 'logistique|logistics|supply chain|chaine logistique|chaine d approvisionnement'],
  ['skill', 'Préparation de commandes', 'Order picking', 'preparation de commandes|preparation des commandes|preparateur de commandes|preparatrice de commandes|order picking|order preparation|picking|pick and pack|order picker'],
  ['skill', 'Réception de marchandises', 'Goods receipt', 'reception des marchandises|reception de marchandises|reception des livraisons|receiving goods|goods receipt|goods in|controle des livraisons|dechargement|unloading'],
  ['skill', 'Expédition', 'Shipping', 'expedition|expeditions|shipping|dispatch|despatch|chargement|loading'],
  ['skill', 'Emballage', 'Packing', 'emballage|emballer|conditionnement|packing|packaging|filmage|palettisation|palletising|palletizing'],
  ['skill', 'Livraison', 'Delivery', 'livraison|livraisons|livrer|delivery|deliveries|livreur|livreuse|delivery driver'],
  ['skill', 'Manutention', 'Manual handling', 'manutention|port de charges|charges lourdes|manual handling|heavy lifting|lifting|manutentionnaire'],
  ['skill', 'Lecteur code-barres', 'Barcode scanner', 'douchette|lecteur code barre|lecteur de code barre|lecteur codes barres|scanner|barcode scanner|rf scanner|handheld scanner|terminal portable|terminal radio'],
  ['skill', 'FIFO', '', 'fifo|fefo|premier entre premier sorti'],
  ['diploma', 'CACES', 'CACES (forklift licence)', 'caces|caces r489|caces 1|caces 3|caces 5|r489'],
  ['skill', 'Chariot élévateur', 'Forklift', 'chariot elevateur|chariots elevateurs|cariste|forklift|fork lift|forklift truck|forklift driver|forklift operator'],
  ['skill', 'Transpalette', 'Pallet truck', 'transpalette|transpalettes|gerbeur|pallet truck|pallet jack|electric pallet truck|pallet trucks'],
  ['skill', 'Hygiène et sécurité', 'Health and safety', 'hygiene et securite|sante et securite|sante securite|health and safety|securite au travail|workplace safety|safety rules|regles de securite|consignes de securite|normes de securite|hse|qhse|epi|ppe', 'upper'],
  ['diploma', 'Habilitation électrique', 'Electrical clearance', 'habilitation electrique|habilitations electriques|electrical clearance|electrical certification'],
  ['skill', 'Maintenance', '', 'maintenance|maintenance preventive|preventive maintenance|maintenance curative'],
  ['skill', 'Dépannage', 'Troubleshooting', 'depannage|depanner|troubleshooting|troubleshoot|diagnostic de pannes|diagnostic|diagnosis'],
  ['skill', 'Lecture de plans', 'Reading technical drawings', 'lecture de plans|lire un plan|lecture de plan|blueprint reading|reading blueprints|technical drawings|plans techniques|reading plans'],
  ['skill', 'Électricité', 'Electrical work', 'electricite|electricien|electricienne|electrical work|electrician'],
  ['skill', 'Soudure', 'Welding', 'soudure|souder|soudeur|soudeuse|welding|welder'],
  ['skill', 'Nettoyage', 'Cleaning', 'nettoyage|nettoyer|entretien des locaux|entretien des espaces|menage|housekeeping|cleaning|bionettoyage'],
  ['diploma', 'Permis B', 'Driving licence', 'permis b|permis de conduire|driving licence|driving license|driver s license|drivers license|full driving licence|vehicule personnel|vehicule'],
  ['diploma', 'Permis C', 'HGV licence', 'permis c|permis ce|permis poids lourd|permis pl|hgv|hgv licence|cdl|commercial driver s license'],

  // Restaurants and hotels
  ['skill', 'Service en salle', 'Table service', 'service en salle|service a table|service en restauration|table service|waiting tables|serveur|serveuse|waiter|waitress|waiting staff|front of house'],
  ['skill', 'Bar', 'Bartending', 'bar|barman|barmaid|bartender|bartending|cocktails|cocktail|barista|preparation des boissons|preparing drinks'],
  ['skill', 'Cuisine', 'Cooking', 'cuisine|cuisiner|cuisinier|cuisiniere|cooking|cook|commis de cuisine|chef de partie|line cook|kitchen|food preparation|preparation culinaire'],
  ['skill', 'Mise en place', 'Mise en place', 'mise en place|mise en place de la salle'],
  ['skill', 'Plonge', 'Dishwashing', 'plonge|plongeur|plongeuse|dishwashing|dishwasher|kitchen porter'],
  ['skill', 'Prise de commande', 'Taking orders', 'prise de commande|prise de commandes|prendre les commandes|taking orders|take orders|order taking'],
  ['diploma', 'HACCP', '', 'haccp'],
  ['skill', 'Hygiène', 'Hygiene', 'hygiene|regles d hygiene|normes d hygiene|hygiene standards|hygiene alimentaire|food hygiene|food safety|securite alimentaire|hygiene rules'],
  ['skill', 'Allergènes', 'Allergens', 'allergenes|allergens|allergen'],
  ['skill', 'Restauration rapide', 'Fast food', 'restauration rapide|fast food|fast-food|quick service|qsr'],
  ['skill', 'Réservations', 'Bookings', 'reservation|reservations|booking|bookings|reservations clients'],

  // Care and childcare
  ['skill', 'Aide à la personne', 'Personal care', 'aide a la personne|aide a domicile|services a la personne|auxiliaire de vie|home care|personal care|elderly care|care of the elderly|accompagnement des personnes agees|personnes agees|caregiver|care worker|carer|support worker|home carer|aide aux personnes agees|maintien a domicile'],
  ['skill', 'Aide à la toilette', 'Personal hygiene care', 'aide a la toilette|toilette|soins d hygiene|soins d hygiene et de confort|personal hygiene|bathing|washing and dressing|soins de confort'],
  ['skill', 'Aide aux repas', 'Meal assistance', 'aide aux repas|aide a la prise des repas|aide au repas|meal assistance|help with meals|assistance with meals|preparation des repas|meal preparation|feeding assistance'],
  ['skill', 'Soins infirmiers', 'Nursing care', 'soins infirmiers|nursing|nursing care|infirmier|infirmiere|nurse|soins techniques'],
  ['skill', 'Transmissions', 'Care notes and handover', 'transmissions|transmissions ciblees|transmissions ecrites|care notes|handover|patient records|dossier patient|dossier de soins|dossier de soin'],
  ['skill', 'Prise des constantes', 'Vital signs', 'constantes|prise des constantes|prise de constantes|vital signs'],
  ['skill', 'Distribution des médicaments', 'Medication administration', 'distribution des medicaments|administration des medicaments|aide a la prise des medicaments|medication administration|medication|medicaments|administering medication'],
  ['skill', 'Accompagnement Alzheimer', 'Dementia care', 'alzheimer|dementia|demence|troubles cognitifs|dementia care|maladies neurodegeneratives'],
  ['skill', 'Mobilisation des patients', 'Moving and handling', 'transferts|mobilisation|mobilisation des patients|manutention des patients|patient handling|moving and handling|transferts de patients'],
  ['soft', 'Bientraitance', 'Dignity and respect', 'bientraitance|bientraitant|bientraitante|dignity|respect de la dignite|person-centred care|person-centered care'],
  ['skill', 'Petite enfance', 'Early childhood', 'petite enfance|early childhood|childcare|child care|garde d enfants|garde d enfant|babysitting|baby-sitting|nanny|eveil|early years'],
  ['diploma', 'BAFA', '', 'bafa'],
  ['diploma', 'CAP AEPE', 'CAP AEPE (early childhood)', 'cap aepe|cap petite enfance|cap accompagnant educatif petite enfance'],
  ['diploma', 'DEAS (aide-soignant)', 'DEAS (nursing assistant)', 'deas|diplome d etat d aide soignant|diplome d aide soignant|aide soignant|aide soignante|nursing assistant|healthcare assistant|care assistant'],
  ['diploma', 'DEAES', 'DEAES (social care)', 'deaes|diplome d etat d accompagnant educatif et social|accompagnant educatif et social|accompagnante educative et sociale'],
  ['diploma', 'Diplôme d’État infirmier', 'Registered nurse', 'diplome d etat infirmier|diplome d etat d infirmier|registered nurse|rgn|ifsi'],
  ['diploma', 'Premiers secours', 'First aid', 'premiers secours|psc1|sst|sauveteur secouriste du travail|first aid|cpr|gestes qui sauvent|afgsu|bls|secourisme'],

  // Diplomas and certificates
  ['diploma', 'Bac+5', 'Master’s degree', 'bac 5|master|masters|master s degree|masters degree|msc|master 2|mastere', 'ctx=degree'],
  ['diploma', 'Bac+3', 'Bachelor’s degree', 'bac 3|licence|licence pro|licence professionnelle|bachelor|bachelor s degree|bachelors degree|undergraduate degree|bsc|ba hons', 'ctx=degree'],
  ['diploma', 'Bac+2', 'Two-year degree', 'bac 2|bts|dut|but|deust|hnd|associate degree|foundation degree|associate s degree', 'upper'],
  ['diploma', 'Bac pro', 'Vocational baccalaureate', 'bac pro|bac professionnel|baccalaureat professionnel'],
  ['diploma', 'Baccalauréat', 'High school diploma', 'bac|baccalaureat|high school diploma|secondary school'],
  ['diploma', 'Doctorat', 'PhD', 'doctorat|phd|doctorate|doctoral'],
  ['diploma', 'MBA', '', 'mba'],
  ['diploma', 'Diplôme d’ingénieur', 'Engineering degree', 'diplome d ingenieur|ecole d ingenieur|ecole d ingenieurs|engineering degree|engineering school'],
  ['diploma', 'CAP', 'CAP (vocational certificate)', 'cap', 'upper'],
  ['diploma', 'BEP', 'BEP (vocational certificate)', 'bep'],
  ['diploma', 'Certification en anglais', 'English certificate', 'toeic|toefl|ielts|cambridge english|first certificate|linguaskill'],

  // Languages
  ['language', 'Anglais', 'English', 'anglais|english', 'ctx=lang'],
  ['language', 'Français', 'French', 'francais|french', 'ctx=lang'],
  ['language', 'Espagnol', 'Spanish', 'espagnol|spanish|castillan', 'ctx=lang'],
  ['language', 'Allemand', 'German', 'allemand|german', 'ctx=lang'],
  ['language', 'Italien', 'Italian', 'italien|italian', 'ctx=lang'],
  ['language', 'Portugais', 'Portuguese', 'portugais|portuguese', 'ctx=lang'],
  ['language', 'Arabe', 'Arabic', 'arabe|arabic', 'ctx=lang'],
  ['language', 'Néerlandais', 'Dutch', 'neerlandais|dutch|flamand|flemish', 'ctx=lang'],
  ['language', 'Chinois', 'Chinese', 'chinois|chinese|mandarin', 'ctx=lang'],
  ['language', 'Russe', 'Russian', 'russe|russian', 'ctx=lang'],
  ['language', 'Japonais', 'Japanese', 'japonais|japanese', 'ctx=lang'],
  ['language', 'Turc', 'Turkish', 'turc|turkish', 'ctx=lang'],
  ['language', 'Polonais', 'Polish', 'polonais|polish', 'ctx=lang'],
  ['language', 'Roumain', 'Romanian', 'roumain|romanian', 'ctx=lang'],
  ['language', 'Langue des signes', 'Sign language', 'langue des signes|langue des signes francaise|lsf|sign language|bsl|asl'],
  ['language', 'Bilingue', 'Bilingual', 'bilingue|bilingual'],

  // Qualities
  ['soft', 'Travail en équipe', 'Teamwork', 'travail en equipe|travailler en equipe|esprit d equipe|teamwork|team work|team player|team spirit|work in a team|working in a team|work as part of a team|collaboration|collaborer|collaborate|collaborative'],
  ['soft', 'Autonomie', 'Autonomy', 'autonomie|autonome|autonomous|independently|self-starter|self starter|work on your own'],
  ['soft', 'Rigueur', 'Attention to detail', 'rigueur|rigoureux|rigoureuse|rigorous|attention to detail|attention aux details|detail-oriented|detail oriented|meticulous|minutieux|minutieuse|precision|soigneux|soigneuse|careful'],
  ['soft', 'Sens de l’organisation', 'Organisational skills', 'sens de l organisation|capacite d organisation|bonne organisation|organise|organisee|organized|organised|organisational skills|organizational skills|well organised|well organized|organisationnel'],
  ['soft', 'Ponctualité', 'Punctuality', 'ponctualite|ponctuel|ponctuelle|punctual|punctuality|assiduite|assidu|assidue'],
  ['soft', 'Fiabilité', 'Reliability', 'fiabilite|fiable|reliable|reliability|dependable|trustworthy|serieux|serieuse'],
  ['soft', 'Dynamisme', 'Energy', 'dynamique|dynamisme|energetic|energique|enthusiastic|enthousiaste|enthousiasme|enthusiasm'],
  ['soft', 'Amabilité', 'Friendliness', 'souriant|souriante|sourire|aimable|amabilite|courtois|courtoise|courtoisie|friendly|polite|courteous|smiling|cheerful|politesse'],
  ['soft', 'Bonne présentation', 'Smart appearance', 'bonne presentation|presentation soignee|tenue correcte|well presented|well-presented|smart appearance|professional appearance'],
  ['soft', 'Patience', '', 'patience'],
  ['soft', 'Empathie', 'Empathy', 'empathie|empathique|empathy|empathetic|empathic|bienveillance|bienveillant|bienveillante|caring|compassion|compassionate|kindness'],
  ['soft', 'Écoute', 'Listening skills', 'ecoute|sens de l ecoute|qualites d ecoute|capacite d ecoute|listening|active listening|listening skills|good listener'],
  ['soft', 'Adaptabilité', 'Adaptability', 'adaptabilite|adaptable|adaptability|capacite d adaptation|flexibilite|flexible|flexibility|polyvalence|polyvalent|polyvalente|versatile|versatility|adaptation'],
  ['soft', 'Gestion du stress', 'Working under pressure', 'gestion du stress|resistance au stress|stress management|work under pressure|working under pressure|sous pression|calm under pressure|resistant au stress|resistante au stress|grace under pressure'],
  ['soft', 'Sens du service', 'Customer focus', 'sens du service|service oriented|customer focus|customer-focused|customer focused|orientation client|customer oriented|customer-oriented|client oriented|client-oriented|sens du client|service minded'],
  ['skill', 'Management d’équipe', 'Team management', 'management d equipe|gestion d equipe|gestion des equipes|piloter une equipe|piloter l equipe|animer une equipe|animer l equipe|management|manager une equipe|encadrement|encadrer|team management|people management|managing a team|manage a team|lead a team|leading a team|team leadership|chef d equipe|team lead|team leader|responsable d equipe|line management|superviser|supervise|supervising'],
  ['soft', 'Leadership', '', 'leadership'],
  ['soft', 'Gestion des conflits', 'Conflict resolution', 'gestion des conflits|gestion de conflits|resolution des conflits|resolution de conflits|conflict resolution|conflict management|resolving conflicts|desamorcer les conflits'],
  ['soft', 'Curiosité', 'Curiosity', 'curiosite|curieux|curieuse|curious|curiosity|eager to learn|envie d apprendre|willingness to learn|desire to learn|willing to learn'],
  ['soft', 'Créativité', 'Creativity', 'creativite|creatif|creative|creativity|creative thinking|imagination'],
  ['soft', 'Esprit d’analyse', 'Analytical skills', 'esprit d analyse|esprit analytique|capacite d analyse|capacites d analyse|analytical|analytical skills|analytical mind|analytique'],
  ['soft', 'Résolution de problèmes', 'Problem solving', 'resolution de problemes|resolution des problemes|problem solving|problem-solving|problem solver|solve problems|resoudre des problemes|resoudre les problemes|solving problems'],
  ['soft', 'Discrétion', 'Discretion', 'discretion|discret|discrete|confidentialite|confidentiality|discreet|confidential'],
  ['soft', 'Gestion du temps', 'Time management', 'gestion du temps|time management|gestion des priorites|prioriser|prioritise|prioritize|prioritisation|prioritization|manage your time|managing priorities|sens des priorites'],
  ['soft', 'Esprit d’initiative', 'Initiative', 'initiative|initiatives|prise d initiative|esprit d initiative|proactive|proactif|proactive|force de proposition|take initiative|self-motivated|self motivated'],
  ['soft', 'Aisance relationnelle', 'Interpersonal skills', 'aisance relationnelle|relationnel|relationnelle|sens du relationnel|qualites relationnelles|interpersonal skills|people skills|interpersonal|relationship building|sociable|contact humain|gout du contact|sens du contact'],
  ['soft', 'Communication', '', 'communication|communiquer|communicate|communication skills|communicating|communicant|communicante'],
  ['soft', 'Persévérance', 'Resilience', 'perseverance|tenacite|tenace|resilience|resilient|perseverant|perseverante|determination|determined'],
  ['soft', 'Motivation', '', 'motive|motivee|motivation|motivated|highly motivated|passionne|passionnee|passionate'],
  ['soft', 'Disponibilité', 'Availability', 'disponibilite|disponibilites|availability|weekends|week-end|week-ends|soirs|evenings|horaires decales|shift work'],
  ['x', '', '', 'lettre de motivation|cover letter|c est|c etait|go to|go-to|word of mouth|in a word|the word|node of|react to|react quickly|team building|teams of|r d|vehicule de fonction|vehicule de service|vehicule de societe|company car'],
];

export interface TermDef {
  id: string;
  kind: TermKind | 'x';
  fr: string;
  en: string;
  spellings: string[];
  caps: 'none' | 'caps' | 'upper';
  ctx: Context | null;
  notBefore: string[];
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, '-')
    .replace(/^-|-$/g, '');

export const TERMS: TermDef[] = ROWS.map(([kind, fr, en, spellings, options = ''], i) => {
  const opts = options.split(' ').filter(Boolean);
  const value = (key: string) => opts.find((o) => o.startsWith(`${key}=`))?.slice(key.length + 1);
  return {
    id: kind === 'x' ? `x${i}` : slug(en || fr),
    kind,
    fr,
    en: en || fr,
    spellings: spellings.split('|'),
    caps: opts.includes('upper') ? 'upper' : opts.includes('caps') ? 'caps' : 'none',
    ctx: (value('ctx') as Context | undefined) ?? null,
    notBefore: value('not')?.split(',') ?? [],
  };
});
