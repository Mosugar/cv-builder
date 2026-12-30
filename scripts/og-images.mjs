// Draws the social preview images (Open Graph), 1200×630, in French and English, with the
// site's own fonts. Run after changing the copy: node scripts/og-images.mjs
// Writes public/og-fr.png and public/og-en.png.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Embedded, so the page needs no file or network access.
const font = (p) => `data:font/woff2;base64,${readFileSync(resolve('node_modules', p)).toString('base64')}`;
// The logo file, as it is.
const logo = `data:image/svg+xml;base64,${readFileSync(resolve('public/logo/wordmark-dark-text.svg')).toString('base64')}`;
const COPY = {
  fr: {
    title: 'Un CV clair, lisible par les recruteurs comme par les logiciels.',
    points: ['Gratuit', 'Sans compte obligatoire', 'Sans filigrane', 'Compatible ATS'],
  },
  en: {
    title: 'A clear CV that people and software can read.',
    points: ['Free', 'No account needed', 'No watermark', 'ATS-friendly'],
  },
};

const page = (lang) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><style>
@font-face { font-family: Serif; src: url(${font('@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2')}); }
@font-face { font-family: Sans; src: url(${font('@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2')}); font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; background: #f3f0e8; color: #16140f; font-family: Sans; display: flex; padding: 64px 72px; gap: 56px; overflow: hidden;
  background-image: radial-gradient(#d9d3c5 1.4px, transparent 1.4px); background-size: 24px 24px; }
.left { flex: 1; display: flex; flex-direction: column; }
.logo { display: block; width: 172px; height: 56px; }
h1 { font-family: Serif; font-weight: 400; font-size: ${lang === 'fr' ? 64 : 76}px; line-height: 1; letter-spacing: -0.01em; margin-top: auto; }
ul { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 10px; margin-top: 34px; }
li { border: 1.5px solid #16140f; border-radius: 999px; padding: 7px 16px; font-size: 22px; font-weight: 600; }
.url { margin-top: 26px; font-size: 22px; color: #645e53; }
.sheet { width: 330px; flex: none; align-self: center; background: #fff; border-radius: 4px; padding: 30px 28px; transform: rotate(2deg);
  box-shadow: 0 1px 2px rgba(0,0,0,.06), 0 30px 60px -20px rgba(0,0,0,.35); font-size: 12px; color: #111; }
.sheet b { display: block; } .n { font-size: 22px; } .h { margin-top: 16px; border-bottom: 1.5px solid #111; padding-bottom: 3px; font-size: 13px; }
.l { height: 7px; background: #e4e0d6; border-radius: 4px; margin-top: 8px; }
</style></head><body>
<div class="left">
  <img class="logo" src="${logo}" alt="CV Builder">
  <h1>${COPY[lang].title}</h1>
  <ul>${COPY[lang].points.map((p) => `<li>${p}</li>`).join('')}</ul>
  <p class="url">cv-ats-gratuit.vercel.app</p>
</div>
<div class="sheet">
  <b class="n">${lang === 'fr' ? 'Élise Garnier' : 'Jordan Ellis'}</b>
  <div class="l" style="width:70%"></div>
  <b class="h">${lang === 'fr' ? 'Profil' : 'Summary'}</b><div class="l"></div><div class="l"></div><div class="l" style="width:60%"></div>
  <b class="h">${lang === 'fr' ? 'Expérience professionnelle' : 'Experience'}</b><div class="l" style="width:80%"></div><div class="l"></div><div class="l"></div><div class="l" style="width:75%"></div>
  <b class="h">${lang === 'fr' ? 'Formation' : 'Education'}</b><div class="l" style="width:85%"></div><div class="l" style="width:50%"></div>
  <b class="h">${lang === 'fr' ? 'Compétences' : 'Skills'}</b><div class="l" style="width:90%"></div>
</div>
</body></html>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of ['fr', 'en']) {
  await tab.setContent(page(lang));
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `public/og-${lang}.png` });
}
await browser.close();
console.log('wrote public/og-fr.png and public/og-en.png');
