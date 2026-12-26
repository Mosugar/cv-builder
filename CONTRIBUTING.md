# Contributing

Thanks for helping. Small, focused changes are the easiest to review.

## Run it

You need Node.js 22.12+ (or 20.19+).

```bash
npm install
npm run dev        # http://localhost:5173
```

## Run the tests

```bash
npm run lint
npm run build      # type-checks too
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end and PDF tests (Playwright)
```

The end-to-end tests run in Chromium, Firefox and WebKit (`npx playwright install chromium firefox webkit`) and need poppler for `pdftotext` (`brew install poppler` on macOS, `sudo apt-get install poppler-utils` on Debian/Ubuntu).

## Propose a change

1. Open an issue first for anything larger than a small fix, so we can agree on the approach. Issues labelled [good first issue](https://github.com/Mosugar/cv-builder/labels/good%20first%20issue) are a good place to start.
2. Fork the repository and create a branch from `main`.
3. Keep the change small, add or update tests, and check that lint, build and all tests pass.
4. Open a pull request that says what changed and why. CI runs the same checks.

A few rules the project keeps:

- No backend, analytics, cookies or requests to other domains. Fonts, icons and data are bundled.
- Interface text exists in English and French (`src/i18n/`).
- The PDF stays single-column real text that parsers can read.
- Code in `src/components/react-bits/` is under its own licence; don't copy it elsewhere.

By contributing, you agree that your work is published under the project's [MIT licence](LICENSE).
