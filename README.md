<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo/wordmark-light-text.svg" />
    <img src="public/logo/wordmark-dark-text.svg" alt="CV Builder" width="276" height="90" />
  </picture>
</p>

# CV Builder

**Live: [cv-ats-gratuit.vercel.app](https://cv-ats-gratuit.vercel.app)**

[![CI](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A free, open source CV builder that runs in your browser. Write your CV step by step, watch the real PDF update as you type, and download a single-column PDF made of real, selectable text, or a Word file when a recruiter asks for one.

No account needed, no payment, no watermark, no limits. Without an account, your data stays in your browser and nothing is sent anywhere. An optional account (Google sign-in) saves the CVs you choose, to find them on another device.

![Landing page](docs/screenshots/landing.png)

| Editor | Dark mode, review step | Mobile preview |
| --- | --- | --- |
| ![Editor with the live PDF preview](docs/screenshots/editor.png) | ![Review step in dark mode](docs/screenshots/editor-dark.png) | ![Mobile preview at 390 px](docs/screenshots/mobile-preview.png) |

## What it does

- **Guided steps**: contact (with links and an optional photo), experience (with projects), education (with courses), skills (with languages), summary, sections, design and review. You can jump to any step at any time.
- **Several CVs**: create, rename, duplicate and delete CVs (a deletion can be undone) from “My CVs” in the top bar. A new CV starts with four optional questions (name, email, job title, CV language) that you can skip. Returning visitors see “Continue my CV”.
- **Import my old CV**: drop or choose a PDF (read with pdf.js) or a Word file (.docx), from the welcome questions, “My CVs” or the home pages. You first see what software reads: the number of words, the text line by line, and only real problems (no text at all, as in a scan; two columns mixed together; broken letters such as joined “fi” characters). There is no score. Then the text is sorted into fields, in French or English: name, contact details, links, dates, sections, jobs, degrees, skills, languages and courses, including LinkedIn’s “Save to PDF” profile. A review shows your file’s text next to the proposed fields, marks the guesses with “Check”, and lists everything it could not place, so you can move it into any field. Words are never rewritten, invented or dropped. “Create my CV” always opens it as a new CV; your other CVs are never touched. Damaged, password-protected, too big (over 10 MB), old Word (.doc) and other files get a clear message. The import code is only downloaded when you choose a file.
- **CV check pages**: [`/fr/tester-cv-ats`](https://cv-ats-gratuit.vercel.app/fr/tester-cv-ats) and [`/en/ats-cv-check`](https://cv-ats-gratuit.vercel.app/en/ats-cv-check) show what software reads in a CV, then can turn it into a new CV in the editor. They say plainly that they are not a real ATS and guarantee nothing.
- **Live preview of the real PDF**: the pages you see are the actual PDF, rendered with pdf.js. Click the name, a section title or the line under it to change its colour.
- **One clean template**: single column, standard headings, no icons or tables. Contact details are plain text under your name. Each line of a description becomes a bullet. Empty fields leave no trace, and your text is never re-cased.
- **Links**: LinkedIn, GitHub, portfolio and links with your own label, added, reordered and deleted like any entry. The PDF shows a short address (`github.com/you`, without `https://`, `www.` or a trailing slash) that opens the full URL. Emails and phone numbers are clickable too. Only `http`, `https`, `mailto` and `tel` links are ever written into the PDF.
- **Projects and your own sections**: an optional projects section (name, role, link, dates, technologies, description) and sections you name yourself, such as certifications or volunteering. The sections step reorders and hides sections; hidden sections keep their content.
- **Design**: eight colours (including three blues) or your own for the name, the section titles and the lines, with “Apply to all titles” and “Back to black”. Body text always stays dark, and a colour below 4.5:1 contrast shows a warning. Eight self-hosted fonts with French accents (IBM Plex Sans, Inter, Source Sans 3, Lato, Open Sans, Merriweather, Source Serif 4, Lora), text size from 9.5 to 12 pt, name and title sizes, spacing and margins within safe limits. “Fit to one page” tightens spacing, sizes and margins until the CV fits (or says it cannot); “Reset design” goes back to the defaults. Neither touches your content, and both can be undone. Everything is also in the Design step, for keyboard and phone users.
- **Optional photo**: off by default. Crop, zoom, round or square, shown top right of the header while the text stays in one column. The photo is resized and re-encoded in your browser, which removes its metadata (location, camera).
- **Searchable lists**: one accessible combobox for languages and places. Type two letters or open the list, use the arrow keys, Enter and Escape; accents and case are ignored, and free text is always allowed. Language names come from your browser (`Intl.DisplayNames`), can be searched in French or English and are written in the CV language; a new language starts with no level. Cities, regions and countries come from GeoNames, bundled with the app and split by country so only what is needed is loaded; France and Morocco are suggested first.
- **Direct PDF download**: real text with embedded fonts that cover French accents (é è ç œ É Ç…). Ligatures (fi, fl, ffi) are turned off in every font, so each letter is its own character for parsers. Multi-page, A4 by default or US Letter. Each entry reads title, employer or school, then dates, so parsers attach every date to the right entry. No automatic hyphenation; long URLs and words wrap without added hyphens. Entry titles are kept with their first line when a page breaks.
- **English and French** interface, with a separate choice for the CV language on the first step (it controls headings, date formats and language levels, for example “Mar 2021 – Present” or “mars 2021 – Aujourd’hui”). A new CV starts in the interface language; a CV you have started, or a language you picked, is never changed.
- **Autosave** to your browser with a visible “Saved” status, and a clear message if browser storage is full. The current step is kept in the address, so a reload brings you back to it. CVs saved by the previous version are moved over automatically, with nothing lost.
- **Undo and redo** across many steps, with buttons or Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (inside a text field, these keep their usual text-editing meaning).
- **Try with an example**: fills in a fictional CV in your language. Every field you have not replaced yet is tracked: the review lists them with a link to each, a download asks first (it never blocks), and “Remove example content” clears only those fields, keeping everything you wrote. It can be undone, and the example never replaces your own data without asking first.
- **Word file (.docx)**: next to “Download PDF”, a small menu offers the same CV as a Word file, for when a recruiter or a website asks for one. It is made in your browser, with the same content, order and hidden sections as the PDF: one column of editable text, real Word styles (Title for the name, Heading 1 for sections, Heading 2 for entries), real bullet lists and clickable links (`http`, `https`, `mailto` and `tel` only). It follows the design (colours, sizes, spacing, margins, A4 or Letter) and sets the document language for the spellcheck. The web fonts are not on the recruiter’s computer, so the text uses Arial, or Georgia for the serif fonts. An optional photo sits at the top right, round or square, with alt text. Word shows every script with the reader’s fonts, so only the warning about example content comes before the download. The Word code (about 70 KB compressed) is only downloaded when you ask for a Word file. PDF remains the better choice for most applications, and a Word file is not guaranteed to pass every ATS either.
- **Compare with a job ad**: in the review step, paste the text of a job ad in French or English. You see two lists: what the CV already mentions, with each place (selecting one opens that field), and what the ad asks for that the CV does not mention. A missing item can be added to your skills with one click, with a note to add it only if it is true; it can be undone. Items that do not matter can be hidden. A third list, marked as less certain, shows words that are not in the list: tools recognised by their spelling or their place in a list (such as “PHPUnit” or “Fly.io”), even when they appear once, and other words the ad repeats. Names of companies, places and people are left out. The comparison uses plain rules and a word list of about 330 skills, tools, languages, diplomas and qualities, for office, tech, sales, shop, logistics, restaurant and care jobs, with synonyms, French and English pairs, accents and plurals (`src/match/terms.ts`). Whole words only: Java is not JavaScript, and “C”, “R”, “Go” and “Ruby” need code words around them. Negative sentences (“Java not required”, “pas besoin de permis”) are not counted as asked for and are listed apart; “not only” stays positive. Lines that look like the company description, pay and benefits, the application or legal text are left out and listed. There is no score and no percentage: it compares words, not meaning, and says nothing about how an ATS would rank a CV. The code and the list (about 23 KB compressed) are only downloaded when you open it.
- **Your data, your control**: JSON export (everything, including design, links and photo), validated JSON import, and “Clear my data” (this device only).
- **Optional account**: “Save to my account” in “My CVs” signs in with Google (PKCE) to find your CVs on another device. Nothing is sent before you choose which CVs to save; CVs created after that are saved as you type. Each CV shows where it is: “This device only”, “In my account” or “Not synced yet” (offline, for example, until the connection is back). A CV changed on two devices is never overwritten: both versions are kept and you choose one, or keep both. Signing out asks whether to keep the CVs on this device or remove them; a CV with changes not saved to the account is always kept. “My account” downloads everything as a ZIP of JSON files, deletes one CV from the account, or deletes the account and all its CVs. Job ads and interface settings are never sent. Without an account, none of this code is loaded.
- **Review step** with simple, explained checks: missing contact details, missing dates, empty descriptions, CVs longer than two pages, characters the PDF cannot show, text in the other language than the CV, a name without capitals, the same level for every language, overlapping jobs and odd dates. They are warnings only: nothing is ever changed for you. There is deliberately no “ATS score”.
- **Spellcheck** in the CV’s language: content fields carry the CV language, so the browser checks French text as French even with an English interface.
- **Real pages**: the home pages (`/fr`, `/en`) and the guides are built as static HTML that reads without JavaScript, with their own title, description, canonical address and Open Graph image, and `hreflang` only between real translations. `/` lets you choose a language and marks the one your browser prefers. The editor lives at `/fr/editor` and `/en/editor` (not indexed); old `/#/editor` links still work, and saved CVs open as before.
- **Guides with an example**: “CV pour une alternance”, “CV étudiant sans expérience”, “CV compatible ATS” and its English version, each with a fictional example CV that opens in the editor as a new CV. A guide can be marked as a draft (`src/site/guides/list.ts`): it then says so on the page, is not indexed, and is left out of the sitemap and the home page.
- **Accessible**: real labels and buttons, visible focus, full keyboard use, works at 390 px wide with an Edit / Preview switch, respects `prefers-reduced-motion`. Light and dark interface; the CV itself is always on white.

## What “ATS-friendly” means here

Applicant tracking systems (ATS) extract the text from your PDF and try to sort it into fields. This builder aims to make that extraction easy:

- the PDF contains **real text**, not an image;
- the text has **one reading order** (single column, no sidebar, no tables, no text boxes);
- **standard section headings** (Summary, Experience, Education, Skills, Languages…);
- **dates written in full** on their own line under each entry;
- **no information hidden in images, icons or colours** (a photo is optional and never carries text), and no placeholder text such as “MM/YYYY”;
- **no ligatures**: “office” is six characters, not four glyphs.

This is checked automatically: the end-to-end tests fill in a one-page and a three-page CV, download the PDFs, run `pdftotext`, and verify that every piece of content is present, that sections come out in the right order, that accents are intact and that no placeholder text appears. A unit test renders the CV with each of the eight fonts, with and without a photo, and reads it back with two independent parsers, pdf.js and MuPDF: same text in the same order, accents intact, the right link targets, one character per glyph, and the photo’s column kept clear of text. Another imports those PDFs back, in every font and both languages, and checks that every field comes back exactly, with nothing left unplaced.

**Limits.** The PDF fonts cover Latin (with every French accent, €, œ, typographic quotes and dashes), Greek and Cyrillic letters. Other scripts, such as Arabic, Hebrew, Chinese or Japanese, and emoji cannot be shown and would be left out of the PDF. The editor tells you: a note under the field names the characters, the review lists each field with a link to it, and the download asks for confirmation first (it never blocks). The list of characters each font can draw is generated by [`scripts/font-coverage.mjs`](scripts/font-coverage.mjs), and a test checks it against the text of real PDFs.

`pdftotext` is a reasonable proxy for “what a parser can read”, but it is not a real ATS. Products differ, some are old, and none of them were tested directly. Nobody can honestly guarantee that a CV will pass every ATS, and this project doesn’t. What you write still matters most.

## Privacy

The full text is on the privacy page ([`/en/privacy`](https://cv-ats-gratuit.vercel.app/en/privacy), [`/fr/confidentialite`](https://cv-ats-gratuit.vercel.app/fr/confidentialite)).

- There is no analytics, no cookies and no tracking.
- **Without an account**, there is no backend: your CVs are stored only in your browser’s `localStorage`: the list under `cv-builder:index` and each CV under `cv-builder:cv:<id>`. Interface preferences (language, theme) are stored under `cv-builder:prefs`. A job ad pasted in “Compare with a job ad” is stored with its CV under `cv-builder:job:<id>`, apart from the CV itself: it is never in the PDF, the Word file or the JSON export, and it is deleted with the CV, with “Delete the ad” or with “Clear my data”.
- Fonts, icons, language names and place names are bundled with the app or come from your browser. Without an account, the page makes **no request to any other domain**, including while you search places or switch fonts; an end-to-end test enforces this. A Content Security Policy on every page allows scripts, styles, fonts and requests from the site itself only, plus the Supabase project for the account.
- **With the optional account**, the CVs you choose are saved in Supabase (Paris, EU): the whole CV including the photo, its name and dates, in the `cvs` table. Row level security and explicit grants let each signed-in user read and change only their own rows; visitors who are not signed in have no right at all. Data is checked with the same schema as a JSON import before it is sent and when it comes back, and the database limits each account to 20 CVs of about 1 MB. Google gives the account its email address, name and profile picture. Job ads (`cv-builder:job:<id>`) and preferences are never sent. Deleting the account runs in a server function that checks the session and deletes the account with all its CVs, its sessions and its entries in the auth audit log. Accounts unused for 24 months are meant to be deleted by a monthly job (see [`supabase/README.md`](supabase/README.md)). There is no admin page that shows anyone’s CV.

**Once the monthly deletion is scheduled**, and only then, add this sentence to the “How long” list of the privacy page ([`src/site/privacy.ts`](src/site/privacy.ts)), after “Your account stays until you delete it.”:

- English: `An account not used for 24 months is deleted with all its CVs. No warning email is sent first, because the site sends no email.`
- French: `Un compte inutilisé pendant 24 mois est supprimé avec tous ses CV. Aucun e-mail de rappel n’est envoyé avant, car le site n’envoie pas d’e-mails.`
- The PDF and the Word file are generated on your device.
- **Importing an old CV** happens on your device too: the PDF or Word file is read in your browser and is never uploaded. No outside service is involved: the text is sorted by plain rules in the app’s own code. An end-to-end test checks that no request leaves the site during an import.
- The site moved from `cv-builder-six-nu.vercel.app` to `cv-ats-gratuit.vercel.app`. Browser storage belongs to one address, so visitors with CVs saved at the old one are shown how to export them there and import them here; everyone else is sent to the new address.
- “Clear my data” erases the open CV from this device; a copy in the account stays there. If you use a shared computer, clear your data and sign out when you are done.

## Run it locally

Requirements: Node.js 22.12+ (or 20.19+).

```bash
git clone https://github.com/Mosugar/cv-builder.git
cd cv-builder
npm install
npm run dev        # http://localhost:5173
```

Other scripts:

```bash
npm run build      # type-check, build and pre-render every page to dist/ (a static site)
npm run preview    # serve the production build
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end and PDF tests (Playwright)
```

The account is optional for development too. Without `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (in `.env.local`, never committed), the app is built without it. Its tests use a local Supabase in Docker, never the real project:

```bash
npx supabase@3.8.0 start   # local database, auth and functions, with the migrations in supabase/
npm run test:account       # the app against it, and the database rules with two users and a visitor
npx supabase@3.8.0 stop
```

The end-to-end tests need Chromium for Playwright (`npx playwright install chromium`) and `pdftotext`, `pdfinfo`, `pdffonts` and `pdfimages` from poppler (`brew install poppler` on macOS, `sudo apt-get install poppler-utils` on Debian/Ubuntu). The extracted PDF text is saved in `test-results/pdf-text/`.

The repository URL used for the footer and the “Star on GitHub” link, and the site address used for canonical links, live in [`src/config.ts`](src/config.ts).

`npm run build` runs `vite build`, then builds `src/ssr.tsx` for Node and runs [`scripts/prerender.mjs`](scripts/prerender.mjs), which writes each page as HTML (`dist/fr.html` is served at `/fr`), plus `sitemap.xml`, `robots.txt` and `404.html`. The social preview images in `public/` are drawn by [`scripts/og-images.mjs`](scripts/og-images.mjs). The site is deployed on Vercel (`vercel.json`: clean URLs, no trailing slash); the public address is set in [`src/config.ts`](src/config.ts).

The place data in `src/data/geo/` is generated by [`scripts/geonames.mjs`](scripts/geonames.mjs) from the GeoNames dumps (`cities5000`, `admin1CodesASCII` and the French alternate names); the script explains how to download them. The font widths used to pack lines are generated by [`scripts/font-metrics.mjs`](scripts/font-metrics.mjs), and the characters each font can draw by [`scripts/font-coverage.mjs`](scripts/font-coverage.mjs).

## Tech

Vite, React, TypeScript (strict), Tailwind CSS, [Supabase](https://supabase.com) for the optional account (loaded only when used), [@react-pdf/renderer](https://react-pdf.org) for PDF generation, [docx](https://docx.js.org) for the Word file, [pdf.js](https://mozilla.github.io/pdf.js/) for the preview and to read imported PDFs, Zod for import validation, Vitest and Playwright for tests, [MuPDF](https://mupdf.com) as a second PDF parser in the tests. CI runs lint, build, unit and end-to-end tests on every push and pull request.

```
src/
  cv/           data model, reducer, storage, validation, formatting, review checks, search
  data/geo/     GeoNames places, one file per country
  pdf/          the CV template and PDF rendering
  word/         the Word (.docx) file
  editor/       the guided editor, preview, shared entry list
  import/       reading PDF and Word files, sorting their text into fields, the import review
  match/        comparing a CV with a job ad, and its word list
  account/      the optional account: sign-in, sync, the account page
  site/         routes, page metadata, guides and the static pages
  landing/      the landing page
  i18n/         English and French interface text
  components/
    react-bits/ third-party animation components (see THIRD_PARTY_NOTICES.md)
tests/
  unit/         Vitest
  e2e/          Playwright, including the pdftotext checks
  fixtures/     fictional CV files for the import, and CVs saved by the live version
  account/      the account against a local Supabase (security rules and the app)
supabase/
  migrations/   the database tables, rights and limits
  functions/    the server function that deletes an account
```

## Authors

- **Ali Yara** ([@aliyara290](https://github.com/aliyara290)), author of the first version
- **Mohamed Sekkar** ([@Mosugar](https://github.com/Mosugar))

## Contributors

Thanks to everyone who helped:

- **Ali Yara** ([@aliyara290](https://github.com/aliyara290)): the first version
- **mahabub407** ([@mahabub407](https://github.com/mahabub407)): checks for courses and custom sections written in the other language (#13)
- **Mouradd74** ([@Mouradd74](https://github.com/Mouradd74)): letters such as Ł, ø and ß kept in file names (#20)
- **ysfce** ([@ysfce](https://github.com/ysfce)): action verb suggestions in French and English (#22)

## License

[MIT](LICENSE) © Ali Yara and Mohamed Sekkar.

Some parts come from other projects and keep their own licences: the components in [`src/components/react-bits/`](src/components/react-bits/) (React Bits, MIT + Commons Clause, **not** covered by this project's MIT licence), the fonts (SIL Open Font License) and the place names (GeoNames, CC BY 4.0). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## En français

**CV Builder** est un outil gratuit et open source pour créer un CV directement dans votre navigateur. Des étapes courtes (contact, expérience, formation, compétences, profil, sections, mise en page, relecture), un aperçu du vrai PDF mis à jour pendant la saisie, et un téléchargement en PDF sur une seule colonne, en vrai texte sélectionnable, ou en Word si un recruteur le demande. Plusieurs CV, liens cliquables, projets, sections personnalisées, couleurs, huit polices et photo facultative.

- **Gratuit** : sans compte obligatoire, sans paiement, sans filigrane et sans limite.
- **Privé** : sans compte, le CV est enregistré uniquement dans votre navigateur (`localStorage`), et la page n’envoie aucune requête vers un autre site. Un CV importé est lu dans votre navigateur, sans aucun envoi. Export JSON, import JSON et bouton « Effacer mes données » (cet appareil uniquement).
- **Compte facultatif** : « Enregistrer dans mon compte » (connexion Google) retrouve vos CV sur un autre appareil. Rien n’est envoyé avant que vous choisissiez quels CV enregistrer. Un CV modifié sur deux appareils n’est jamais écrasé : vous choisissez la version à garder. « Mon compte » permet de tout télécharger, de supprimer un CV du compte ou de supprimer le compte et tous ses CV. Les offres d’emploi ne sont jamais envoyées. Détails : [`/fr/confidentialite`](https://cv-ats-gratuit.vercel.app/fr/confidentialite).
- **Lisible par les ATS** : une seule colonne, des titres standard, des dates écrites en entier, pas d’icône ni de tableau, pas de ligatures. Les polices intégrées couvrent tous les accents français (é è ç œ É Ç…). Nos tests relisent les PDF générés avec `pdftotext`, pdf.js et MuPDF pour le vérifier.
- **Listes avec recherche** : langues et lieux (villes, régions, pays) avec suggestions, sans accents ni majuscules à respecter ; la France et le Maroc sont proposés en premier. Noms de lieux : [GeoNames](https://www.geonames.org) (CC BY 4.0).
- **Fichier Word (.docx)** : à côté de « Télécharger le PDF », un petit menu propose le même CV en fichier Word, pour un recruteur ou un site qui le demande. Il est créé dans votre navigateur, avec le même contenu, le même ordre et les mêmes sections masquées que le PDF : une seule colonne de texte modifiable, de vrais styles Word, de vraies listes à puces et des liens cliquables. Il suit la mise en page (couleurs, tailles, marges, A4 ou Letter). Les polices du site ne sont pas installées chez le recruteur : le texte est en Arial, ou en Georgia pour les polices à empattements. Le PDF reste le meilleur choix pour la plupart des candidatures, et un fichier Word ne garantit pas non plus de passer tous les ATS.
- **Importer mon ancien CV** : déposez un PDF ou un fichier Word (.docx). Vous voyez d’abord ce que lisent les logiciels (nombre de mots, texte ligne par ligne, vrais problèmes seulement, sans score), puis le texte est trié en champs, y compris pour un profil LinkedIn enregistré en PDF. Une relecture montre le texte d’origine à côté des champs proposés, marque les suppositions « À vérifier » et liste le texte non placé, à déplacer où vous voulez. Rien n’est réécrit, inventé ni perdu, et le CV importé s’ouvre toujours comme un nouveau CV. Le fichier est lu dans votre navigateur et n’est jamais envoyé.
- **Tester son CV** : la page [`/fr/tester-cv-ats`](https://cv-ats-gratuit.vercel.app/fr/tester-cv-ats) montre ce que lisent les logiciels dans un CV. Ce n’est pas un vrai ATS et elle ne garantit rien.
- **Comparer avec une offre** : à l’étape de relecture, collez le texte d’une offre d’emploi, en français ou en anglais. Vous voyez ce que votre CV mentionne déjà, avec l’endroit (un clic ouvre le champ), et ce que l’offre demande sans que votre CV le mentionne. Un élément absent peut être ajouté à vos compétences, seulement si c’est vrai, et l’ajout peut être annulé ; un élément sans intérêt peut être masqué. La présentation de l’entreprise, les avantages et les mentions légales sont laissés de côté autant que possible. Pas de score ni de pourcentage : la comparaison porte sur les mots, pas sur leur sens. L’offre reste dans votre navigateur, avec ce CV, et n’apparaît jamais dans le PDF ni dans le fichier Word.
- **Bilingue** : interface en français ou en anglais, avec un choix séparé pour la langue du CV (titres et dates).
- **Guides** : CV pour une alternance, CV étudiant sans expérience et CV compatible ATS, chacun avec un exemple fictif à ouvrir dans l’éditeur.

**Limites** : les polices du PDF couvrent l’alphabet latin (avec tous les accents français, €, œ, les guillemets et les tirets), le grec et le cyrillique. Les autres écritures, comme l’arabe, l’hébreu, le chinois ou le japonais, et les emoji ne peuvent pas être affichées et manqueraient dans le PDF. L’éditeur le signale : un message sous le champ indique les caractères concernés, la relecture liste chaque champ avec un lien vers lui, et le téléchargement demande une confirmation (sans jamais le bloquer). Enfin, aucun outil ne peut garantir qu’un CV passera tous les ATS. Ce projet ne le promet pas et n’affiche pas de « score ATS ».

En ligne : [cv-ats-gratuit.vercel.app](https://cv-ats-gratuit.vercel.app). Pour lancer le projet : `npm install` puis `npm run dev`.

Auteurs : Ali Yara ([@aliyara290](https://github.com/aliyara290)) et Mohamed Sekkar ([@Mosugar](https://github.com/Mosugar)). Merci aux contributeurs : Ali Yara, mahabub407, Mouradd74 et ysfce. Licence MIT, sauf le dossier `src/components/react-bits/` (licence MIT + Commons Clause de React Bits) ; voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) pour les composants, les polices et les noms de lieux.
