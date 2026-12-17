// Browser suite (tests/e2e): the built site in real browsers, served the way Netlify
// serves it (scripts/serve-dist.js: netlify.toml's headers, CSP included, and rewrites;
// functions answer from fixtures). Build first: `npm run build`, or `npm run verify`.
//
// Projects: desktop and phone Chromium always; desktop Safari and iPhone (WebKit) when
// this machine can launch WebKit. On Linux that needs system libraries:
//   sudo npx playwright install-deps webkit
// E2E_WEBKIT=1 forces the WebKit projects on, E2E_WEBKIT=0 off. CI installs and runs them.
import { execFileSync } from 'node:child_process'
import { defineConfig, devices } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 4173)

function webkitAvailable() {
  if (process.env.E2E_WEBKIT) return process.env.E2E_WEBKIT === '1'
  if (process.platform !== 'linux') return true
  try {
    return execFileSync('ldconfig', ['-p'], { encoding: 'utf8' }).includes('libgtk-4.so.1')
  } catch {
    return false
  }
}

const webkit = webkitAvailable()
if (!webkit && !process.env.E2E_QUIET) {
  console.log('[e2e] WebKit projects skipped: missing system libraries. Run `sudo npx playwright install-deps webkit` to add Safari coverage.')
}

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  // The Room renders WebGL in software in headless browsers, which is CPU- and memory-heavy;
  // more workers than this starve each other and time out.
  workers: process.env.CI ? 2 : Number(process.env.E2E_WORKERS ?? (webkit ? 2 : 4)),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  // @shots is the screenshot gallery (`npm run shots`), not a test.
  grepInvert: process.env.SHOTS ? undefined : /@shots/,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone-chromium', use: { ...devices['Pixel 8'] } },
    ...(webkit
      ? [
          { name: 'desktop-webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
          { name: 'iphone-webkit', use: { ...devices['iPhone 17'] } },
        ]
      : []),
  ],
  webServer: {
    command: `node scripts/serve-dist.js --port ${PORT} --quiet`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 15_000,
  },
})
