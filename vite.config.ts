/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

/** In development, page addresses (/fr, /en/editor, /fr/cv-ats…) all load index.html; main.tsx picks the page. */
function devPages(): Plugin {
  return {
    name: 'dev-pages',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const path = req.url?.split('?')[0] ?? '';
        if (!path.includes('.') && !path.startsWith('/@') && !path.startsWith('/node_modules/')) req.url = '/index.html';
        next();
      });
    },
  };
}

export default defineConfig({
  base: '/',
  // Each address is its own HTML file (see scripts/prerender.mjs), with no catch-all fallback.
  appType: 'mpa',
  plugins: [react(), tailwindcss(), devPages()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.ts', 'tests/unit/**/*.test.tsx'],
  },
});
