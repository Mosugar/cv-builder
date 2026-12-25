import { defineConfig, devices } from '@playwright/test';
import { local } from './tests/account/local';

// The account tests: the app built against the local Supabase (see tests/account/local.ts),
// served on its own port, with its own build folder.
const PORT = 5174;
const { url, key } = local();

export default defineConfig({
  testDir: 'tests/account',
  timeout: 90_000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-account' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/`,
    acceptDownloads: true,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `vite build --outDir dist-account && vite build --ssr src/ssr.tsx --outDir dist-ssr && DIST_DIR=dist-account node scripts/prerender.mjs && vite preview --outDir dist-account --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key },
  },
});
