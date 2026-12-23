# CV Builder

[![CI](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/Mosugar/cv-builder/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A free, open source CV builder that runs entirely in your browser. Write your CV in six short steps, watch the real PDF update as you type, and download a single-column PDF made of real, selectable text.

No account, no payment, no watermark, no limits. There is no server: your data stays in your browser.

![Landing page](docs/screenshots/landing.png)

| Editor | Dark mode, review step | Mobile preview |
| --- | --- | --- |
| ![Editor with the live PDF preview](docs/screenshots/editor.png) | ![Review step in dark mode](docs/screenshots/editor-dark.png) | ![Mobile preview at 390 px](docs/screenshots/mobile-preview.png) |

## What it does

- **Guided steps**: contact, experience, education (with courses), skills (with languages), summary and review. You can jump to any step at any time.
- **Live preview of the real PDF**: the pages you see are the actual PDF, rendered with pdf.js.
- **One clean template**: single column, standard headings, no photo, icons or tables. Contact details are plain text under your name. Each line of a description becomes a bullet. Empty fields leave no trace, and your text is never re-cased.
- **Direct PDF download**: real text with an embedded font (IBM Plex Sans) that covers French accents and ligatures (é è ç œ É Ç…). Multi-page, A4 by default or US Letter. Each entry reads title, employer or school, then dates, so parsers attach every date to the right entry. No automatic hyphenation; long URLs and words wrap without added hyphens. Entry titles are kept with their first line when a page breaks.
- **English and French** interface, with a separate choice for the CV language on the first step (it controls headings, date formats and language levels, for example “Mar 2021 – Present” or “mars 2021 – Aujourd’hui”). A new CV starts in the interface language; a CV you have started, or a language you picked, is never changed.
- **Autosave** to your browser with a visible “Saved” status. The current step is kept in the address, so a reload brings you back to it.
- **Undo and redo** across many steps, with buttons or Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (inside a text field, these keep their usual text-editing meaning).
- **Try with an example**: fills in a fictional CV in your language. Every field you have not replaced yet is tracked: the review lists them with a link to each, a download asks first (it never blocks), and “Remove example content” clears only those fields, keeping everything you wrote. It can be undone, and the example never replaces your own data without asking first.
- **Your data, your control**: JSON export, validated JSON import, and “Clear my data”.
- **Review step** with simple, explained checks: missing contact details, missing dates, empty descriptions, CVs longer than two pages. There is deliberately no “ATS score”.
- **Accessible**: real labels and buttons, visible focus, full keyboard use, works at 390 px wide with an Edit / Preview switch, respects `prefers-reduced-motion`. Light and dark interface; the CV itself is always on white.

## What “ATS-friendly” means here

Applicant tracking systems (ATS) extract the text from your PDF and try to sort it into fields. This builder aims to make that extraction easy:

- the PDF contains **real text**, not an image;
- the text has **one reading order** (single column, no sidebar, no tables, no text boxes);
- **standard section headings** (Summary, Experience, Education, Skills, Languages…);
- **dates written in full** on the line of each entry;
- **no information hidden in images, icons or colours**, and no placeholder text such as “MM/YYYY”.

This is checked automatically: the end-to-end tests fill in a one-page and a three-page CV, download the PDFs, run `pdftotext`, and verify that every piece of content is present, that sections come out in the right order, that accents are intact and that no placeholder text appears.

**Limits.** `pdftotext` is a reasonable proxy for “what a parser can read”, but it is not a real ATS. Products differ, some are old, and none of them were tested directly. Nobody can honestly guarantee that a CV will pass every ATS, and this project doesn’t. What you write still matters most.

## Privacy

- There is no backend, no analytics, no cookies and no tracking.
- Your CV is stored only in your browser’s `localStorage` (key `cv-builder:data`). Interface preferences (language, theme) are stored under `cv-builder:prefs`.
- Fonts and icons are bundled with the app. The page makes **no request to any other domain**; an end-to-end test enforces this.
- The PDF is generated on your device.
- “Clear my data” erases everything from this browser. If you use a shared computer, clear your data when you are done.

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
npm run build      # type-check and build to dist/ (a static site, deployable anywhere)
npm run preview    # serve the production build
npm run lint
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end and PDF tests (Playwright)
```

The end-to-end tests need Chromium for Playwright (`npx playwright install chromium`) and `pdftotext` / `pdfinfo` from poppler (`brew install poppler` on macOS, `sudo apt-get install poppler-utils` on Debian/Ubuntu). The extracted PDF text is saved in `test-results/pdf-text/`.

The repository URL used for the footer and the “Star on GitHub” link lives in [`src/config.ts`](src/config.ts).

## Tech

Vite, React, TypeScript (strict), Tailwind CSS, [@react-pdf/renderer](https://react-pdf.org) for PDF generation, [pdf.js](https://mozilla.github.io/pdf.js/) for the preview, Zod for import validation, Vitest and Playwright for tests. CI runs lint, build, unit and end-to-end tests on every push and pull request.

```
src/
  cv/           data model, reducer, storage, validation, formatting, review checks
  pdf/          the CV template and PDF rendering
  editor/       the guided editor, preview, shared entry list
  landing/      the landing page
  i18n/         English and French interface text
  components/
    react-bits/ third-party animation components (see licence below)
tests/
  unit/         Vitest
  e2e/          Playwright, including the pdftotext checks
```

## Authors

- **Ali Yara** ([@aliyara290](https://github.com/aliyara290)), author of the first version
- **Mohamed Sekkar** ([@Mosugar](https://github.com/Mosugar))

## License

[MIT](LICENSE) © Ali Yara and Mohamed Sekkar.

**Exception:** the folder [`src/components/react-bits/`](src/components/react-bits/) contains components from [React Bits](https://reactbits.dev) by David Haz. They are **not covered by this project’s MIT licence**; they are distributed under the MIT + Commons Clause licence included in that folder ([`LICENSE.md`](src/components/react-bits/LICENSE.md)). The CV font, IBM Plex Sans, and the interface fonts, Instrument Serif and Instrument Sans, are under the SIL Open Font License.

---

## En français

**CV Builder** est un outil gratuit et open source pour créer un CV directement dans votre navigateur. Six étapes courtes (contact, expérience, formation, compétences, profil, relecture), un aperçu du vrai PDF mis à jour pendant la saisie, et un téléchargement en PDF sur une seule colonne, en vrai texte sélectionnable.

- **Gratuit** : sans compte, sans paiement, sans filigrane et sans limite.
- **Privé** : il n’y a pas de serveur. Le CV est enregistré uniquement dans votre navigateur (`localStorage`), et la page n’envoie aucune requête vers un autre site. Export JSON, import JSON et bouton « Effacer mes données ».
- **Lisible par les ATS** : une seule colonne, des titres standard, des dates écrites en entier, pas de photo, d’icône ni de tableau. La police intégrée couvre tous les accents français (é è ç œ É Ç…). Nos tests extraient le texte des PDF générés avec `pdftotext` pour le vérifier.
- **Bilingue** : interface en français ou en anglais, avec un choix séparé pour la langue du CV (titres et dates).

**Limites** : aucun outil ne peut garantir qu’un CV passera tous les ATS. Ce projet ne le promet pas et n’affiche pas de « score ATS ».

Pour lancer le projet : `npm install` puis `npm run dev`.

Auteurs : Ali Yara ([@aliyara290](https://github.com/aliyara290)) et Mohamed Sekkar ([@Mosugar](https://github.com/Mosugar)). Licence MIT, sauf le dossier `src/components/react-bits/` (licence MIT + Commons Clause de React Bits).
