import { test as base, chromium, type BrowserContext } from '@playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Built extension — must be rebuilt (`npm run build`) before running these
// tests so dist/ reflects the current source.
const EXTENSION_PATH = path.resolve(__dirname, '..', 'dist');

// Chrome only loads unpacked extensions in a *persistent* context — never in
// the default browser.launch() flow used by normal Playwright tests.
export const test = base.extend<{
  context: BrowserContext;
  extensionId: string;
}>({
  context: async ({}, use) => {
    if (!fs.existsSync(path.join(EXTENSION_PATH, 'manifest.json'))) {
      throw new Error(
        `No build found at ${EXTENSION_PATH}. Run "npm run build" before the e2e suite.`,
      );
    }

    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'treadmill-typer-pw-'));

    const context = await chromium.launchPersistentContext(userDataDir, {
      // No real X server in this environment — Chromium's "new" headless
      // mode (unlike legacy --headless) still loads and runs extensions.
      headless: false,
      executablePath: '/usr/bin/chromium',
      args: [
        '--headless=new',
        '--no-sandbox',
        // Headless tabs are otherwise treated as backgrounded/occluded, which
        // throttles requestAnimationFrame to near-zero — the rAF physics
        // loop in useTreadmill.ts would never actually tick.
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding',
        '--disable-background-timer-throttling',
        `--disable-extensions-except=${EXTENSION_PATH}`,
        `--load-extension=${EXTENSION_PATH}`,
      ],
    });

    await use(context);

    await context.close();
    fs.rmSync(userDataDir, { recursive: true, force: true });
  },

  extensionId: async ({ context }, use) => {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent('serviceworker', { timeout: 15_000 });
    // Service worker URL: chrome-extension://<id>/src/background/index.ts
    await use(worker.url().split('/')[2]);
  },
});

export const expect = test.expect;
