// Writes every page as static HTML after `vite build`, using the server entry built from
// src/ssr.tsx: real content readable without JavaScript, plus sitemap.xml and robots.txt.
// Run by `npm run build`.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = process.env.DIST_DIR || 'dist';
const { buildPages, sitemapPaths, contentSecurityPolicy, SITE_URL, OLD_HOSTS } = await import(pathToFileURL(join('dist-ssr', 'ssr.js')).href);
const template = readFileSync(join(dist, 'index.html'), 'utf8');

// The two interface fonts, fetched with the HTML so text does not reflow when they arrive.
const fonts = readdirSync(join(dist, 'assets')).filter((f) => /^instrument-(serif-latin-400-normal|sans-latin-wght-normal)-.*\.woff2$/.test(f));
const preload = fonts.map((f) => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`).join('\n    ');

// At a former address, visitors with nothing saved go straight to the new one. Those with CVs
// saved there stay, so the app can show them how to export them (browser storage is per address).
const oldHost = `<script>
      (function () {
        if (${JSON.stringify(OLD_HOSTS)}.indexOf(location.hostname) < 0) return;
        try {
          if (localStorage.getItem('cv-builder:index') || localStorage.getItem('cv-builder:data')) return;
        } catch (e) {}
        location.replace(${JSON.stringify(SITE_URL)} + location.pathname + location.search + location.hash);
      })();
    </script>`;

// "/": links from before the editor had its own address (/#/editor/review) go to it, and the
// language the browser prefers is marked as suggested. Nothing is chosen for the visitor.
const chooser = `<script>
      (function () {
        var lang;
        try { lang = JSON.parse(localStorage.getItem('cv-builder:prefs') || '{}').lang; } catch (e) {}
        if (lang !== 'fr' && lang !== 'en') lang = /^fr/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'fr' : 'en';
        var old = /^#\\/editor(?:\\/([a-z]+))?/.exec(location.hash);
        if (old) return location.replace('/' + lang + '/editor' + (old[1] ? '#' + old[1] : ''));
        var card = document.querySelector('[data-lang="' + lang + '"]');
        if (card) card.setAttribute('data-suggested', '');
      })();
    </script>`;

// Animated text starts hidden until the script runs; without JavaScript, show it as is.
const noJsReveal = '<noscript><style>.split-parent,.invisible{visibility:visible!important}</style></noscript>';

for (const page of buildPages()) {
  let html = template
    .replace(/<html lang="[^"]*">/, `<html lang="${page.lang}">`)
    .replace(/<!-- page:head -->[\s\S]*?<!-- \/page:head -->/, `${page.head}\n    ${preload}\n    ${oldHost}`)
    .replace('<div id="root"></div>', `${page.noscript ? `<noscript><p style="padding:1rem">${page.noscript}</p></noscript>\n    ` : ''}<div id="root">${page.body}</div>`);
  if (page.hydrated) html = html.replace('</head>', `  ${noJsReveal}\n  </head>`);
  if (!page.script) {
    html = html.replace(/\s*<script type="module"[^>]*><\/script>/g, '').replace(/\s*<link rel="modulepreload"[^>]*>/g, '');
  }
  if (page.file === 'index.html') html = html.replace('</body>', `  ${chooser}\n  </body>`);
  // Every inline script of the page, allowed by its hash and nothing else (JSON-LD is data, not run).
  const hashes = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => `sha256-${createHash('sha256').update(m[1]).digest('base64')}`,
  );
  html = html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${contentSecurityPolicy(hashes)}" />`);
  const out = join(dist, page.file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
}

const urls = sitemapPaths().map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`);
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
rmSync('dist-ssr', { recursive: true, force: true });
console.log(`prerendered ${buildPages().length} pages, sitemap with ${urls.length} addresses`);
