<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo/wordmark-light-text.svg" />
    <img src="public/logo/wordmark-dark-text.svg" alt="CV Builder" width="276" height="90" />
  </picture>
</p>

# CV Builder

**A free, open source CV builder that runs in your browser and gives you a clean, single-column PDF that people and applicant tracking software (ATS) can read.**

**Live: [cv-ats-gratuit.vercel.app](https://cv-ats-gratuit.vercel.app)**, in English and French.

[![CI](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

No account needed, no payment, no watermark. Without an account, your CVs stay in your browser and nothing is sent anywhere. An optional account (Google sign-in) saves the CVs you choose, to find them on another device.

![The editor on the Experience step, next to the live preview of the real PDF. The CV belongs to Jordan Ellis, a fictional person.](docs/screenshots/editor.png)

![The review step comparing the same fictional CV with a job ad: what the CV already mentions, and what the ad asks for that it does not.](docs/screenshots/job-match.png)

<sub>Screenshots of the live site. Jordan Ellis and the companies in the CV are made up.</sub>

## Features

All of these are live on the site today.

**Writing your CV**

- **Eight guided steps**: contact, experience, education, skills, summary, sections, design and review. Jump to any step at any time.
- **Live preview of the real PDF**, updated as you type. Click the name, a section title or a line to change its colour.
- **Several CVs** in “My CVs”: create, rename, duplicate and delete them (a deletion can be undone).
- **Links** (LinkedIn, GitHub, portfolio or your own label), **projects**, **sections you name yourself** (certifications, volunteering…), and an optional **photo**, off by default.
- **Searchable lists** for languages and places (cities, regions and countries from GeoNames, bundled with the app).
- **Try with an example**: fills in a fictional CV in your language, and tracks which fields you have not replaced yet.
- **Undo and redo**, and **autosave** to your browser with a visible “Saved” status.
- **English and French** interface, with a separate choice for the CV’s language (headings, dates, language levels).

**Design and download**

- **One clean template**: one column, standard headings, no icons or tables. Choose the colours, one of eight fonts that cover French accents, sizes, spacing and margins. “Fit to one page” tightens the layout until it fits, or says it cannot.
- **PDF download** made of real, selectable text with embedded fonts. A4 or US Letter, on several pages if needed.
- **Word file (.docx)** with the same content, for when a recruiter or a website asks for one.

**Checking your CV**

- **Review step** with simple warnings: missing contact details or dates, empty descriptions, a CV longer than two pages, characters the PDF cannot show, and more. Nothing is changed for you, and there is deliberately no “ATS score”.
- **Compare with a job ad**: paste an ad, in French or English, and see what your CV already mentions and what the ad asks for that it does not. It compares words, not meaning, and gives no score.
- **Import my old CV**: drop a PDF or a Word file. You first see what software reads in it, then its text is sorted into fields for you to check. Nothing is rewritten, invented or dropped, and it always opens as a new CV.
- **CV check pages** ([`/en/ats-cv-check`](https://cv-ats-gratuit.vercel.app/en/ats-cv-check), [`/fr/tester-cv-ats`](https://cv-ats-gratuit.vercel.app/fr/tester-cv-ats)) that show what software reads in a CV. They say plainly that they are not a real ATS.

**Around the editor**

- **Guides**, each with a fictional example CV that opens in the editor: [CV compatible ATS](https://cv-ats-gratuit.vercel.app/fr/cv-ats) and its [English version](https://cv-ats-gratuit.vercel.app/en/ats-friendly-resume), [CV pour une alternance](https://cv-ats-gratuit.vercel.app/fr/cv-alternance) and [CV étudiant sans expérience](https://cv-ats-gratuit.vercel.app/fr/cv-etudiant-sans-experience).
- **Your data, your control**: JSON export and import, and “Clear my data” (this device only).
- **Optional account**: “Save to my account” in “My CVs” signs in with Google to find the CVs you choose on another device. Nothing is sent before you choose, and a CV changed on two devices is never overwritten. Job ads and preferences are never sent. Without an account, none of this code is loaded.
- **Accessible**: real labels, visible focus, full keyboard use, works on a phone with an Edit / Preview switch, light and dark interface, respects reduced motion.

## What “ATS-friendly” means here

Applicant tracking systems extract the text from a PDF and try to sort it into fields. This builder makes that easy: real text rather than an image, one reading order (no sidebar, tables or text boxes), standard section headings, dates written in full under each entry, nothing hidden in images or icons, and no ligatures (“office” is six characters, not four glyphs).

The tests check it: they download PDFs, read them back with `pdftotext`, pdf.js and MuPDF, and verify that every piece of content is there, in the right order, with accents intact.

**Limits.** The PDF fonts cover Latin (with every French accent), Greek and Cyrillic. Other scripts, such as Arabic, Hebrew, Chinese or Japanese, and emoji cannot be shown in the PDF; the editor says so before you download. `pdftotext` is a reasonable stand-in for a parser, but it is not a real ATS, and no ATS was tested directly. Nobody can honestly guarantee that a CV will pass every ATS, and this project doesn’t.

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

Requirements: Node.js 22.12 or later (or 20.19+).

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

The end-to-end tests need Chromium for Playwright (`npx playwright install chromium`) and the poppler tools (`brew install poppler` on macOS, `sudo apt-get install poppler-utils` on Debian/Ubuntu).

<details>
<summary>How the build and the data scripts work</summary>

`npm run build` runs `vite build`, then builds `src/ssr.tsx` for Node and runs [`scripts/prerender.mjs`](scripts/prerender.mjs), which writes each page as HTML (`dist/fr.html` is served at `/fr`), plus `sitemap.xml`, `robots.txt` and `404.html`. The site is deployed on Vercel (`vercel.json`: clean URLs, no trailing slash). The public address and the repository URL live in [`src/config.ts`](src/config.ts).

- [`scripts/og-images.mjs`](scripts/og-images.mjs) draws the social preview images in `public/`.
- [`scripts/geonames.mjs`](scripts/geonames.mjs) generates the place data in `src/data/geo/` from the GeoNames dumps; the script explains how to download them.
- [`scripts/font-metrics.mjs`](scripts/font-metrics.mjs) generates the font widths used to pack lines, and [`scripts/font-coverage.mjs`](scripts/font-coverage.mjs) the characters each font can draw.

</details>

## Tech

Vite, React, TypeScript (strict), Tailwind CSS, [Supabase](https://supabase.com) for the optional account (loaded only when used), [@react-pdf/renderer](https://react-pdf.org) for the PDF, [docx](https://docx.js.org) for the Word file, [pdf.js](https://mozilla.github.io/pdf.js/) for the preview and for reading imported PDFs, Zod for import validation, Vitest and Playwright for tests, and [MuPDF](https://mupdf.com) as a second PDF parser in the tests. CI runs lint, build, unit and end-to-end tests on every push and pull request.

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

Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

CV Builder is made by:

- **Ali Yara** ([@aliyara290](https://github.com/aliyara290)), who wrote the first version the project started from
- **Mohamed Sekkar** ([@Mosugar](https://github.com/Mosugar))

Thanks to the contributors:

- **mahabub407** ([@mahabub407](https://github.com/mahabub407)): checks for courses and custom sections written in the other language (#13)
- **Mouradd74** ([@Mouradd74](https://github.com/Mouradd74)): letters such as Ł, ø and ß kept in file names (#20)
- **ysfce** ([@ysfce](https://github.com/ysfce)): action verb suggestions in French and English (#22)

## License

[MIT](LICENSE) © Ali Yara and Mohamed Sekkar.

Some parts come from other projects and keep their own licences: the components in [`src/components/react-bits/`](src/components/react-bits/) (React Bits, MIT + Commons Clause, **not** covered by this project’s MIT licence), the fonts (SIL Open Font License) and the place names (GeoNames, CC BY 4.0). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## En français

**CV Builder est un créateur de CV gratuit et open source qui fonctionne dans votre navigateur et produit un PDF clair, sur une seule colonne, lisible par les recruteurs comme par les logiciels de recrutement (ATS).**

En ligne : [cv-ats-gratuit.vercel.app](https://cv-ats-gratuit.vercel.app), en français et en anglais.

- **Gratuit** : sans compte obligatoire, sans paiement, sans filigrane.
- **Privé** : sans compte, vos CV restent dans votre navigateur, et la page n’envoie aucune requête vers un autre site. Un CV importé est lu dans votre navigateur, sans aucun envoi.
- **Compte facultatif** : « Enregistrer dans mon compte » (connexion Google) retrouve sur un autre appareil les CV que vous choisissez. Rien n’est envoyé avant ce choix, et les offres d’emploi ne sont jamais envoyées. Détails : [`/fr/confidentialite`](https://cv-ats-gratuit.vercel.app/fr/confidentialite).
- **Huit étapes guidées**, un aperçu du vrai PDF pendant la saisie, plusieurs CV, liens, projets, sections personnalisées, photo facultative, couleurs et huit polices avec tous les accents français.
- **Téléchargement** en PDF en vrai texte sélectionnable, ou en fichier Word si un recruteur le demande.
- **Relecture** avec des avertissements simples, sans « score ATS », et **comparaison avec une offre d’emploi** : ce que votre CV mentionne déjà et ce que l’offre demande sans que votre CV le mentionne.
- **Importer mon ancien CV** (PDF ou Word) et **tester son CV** sur [`/fr/tester-cv-ats`](https://cv-ats-gratuit.vercel.app/fr/tester-cv-ats), qui précise que ce n’est pas un vrai ATS.
- **Guides** avec un exemple fictif à ouvrir dans l’éditeur : CV pour une alternance, CV étudiant sans expérience et CV compatible ATS.

**Limites** : les polices du PDF couvrent l’alphabet latin (avec tous les accents français), le grec et le cyrillique ; les autres écritures et les emoji n’apparaissent pas dans le PDF, et l’éditeur le signale avant le téléchargement. Aucun outil ne peut garantir qu’un CV passera tous les ATS, et ce projet ne le promet pas.

Pour lancer le projet : `npm install` puis `npm run dev` (Node.js 22.12 ou plus récent).

Auteurs : Ali Yara ([@aliyara290](https://github.com/aliyara290)), qui a écrit la première version, et Mohamed Sekkar ([@Mosugar](https://github.com/Mosugar)). Merci aux contributeurs : mahabub407, Mouradd74 et ysfce. Licence MIT, sauf le dossier `src/components/react-bits/` (licence MIT + Commons Clause de React Bits) ; voir [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
