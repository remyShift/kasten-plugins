import { defineConfig } from '@playwright/test';
import { resolve } from 'node:path';

/** Not Kasten's own e2e port, so both suites can run at once. */
const port = Number(process.env.PLUGINS_E2E_PORT ?? 3200);
const cache = resolve('.cache-e2e');

/** The plugins run in the Kasten published on npm, at the version package.json pins: the one users have. */
export default defineConfig({
  testDir: 'e2e',
  // A French browser, as in Kasten's specs: the plugins speak the reader's language.
  use: { baseURL: `http://localhost:${port}`, locale: 'fr-FR' },
  // Specs that write into the vault run last, so what the others read never shifts.
  projects: [
    { name: 'reads', testIgnore: /-writes\.spec\.ts/ },
    { name: 'writes', testMatch: /-writes\.spec\.ts/, dependencies: ['reads'] },
  ],
  webServer: {
    command: `node e2e/prepare.mjs && pnpm exec kasten --port ${port}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: false,
    env: {
      KASTEN_CONFIG: `${cache}/config.json`,
      KASTEN_CACHE_DIR: `${cache}/cache`,
      KASTEN_DATA_DIR: `${cache}/data`,
    },
  },
});
