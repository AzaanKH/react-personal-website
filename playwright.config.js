// Browser suite (tests/e2e): the built site in real browsers, served the way Netlify
// serves it (scripts/serve-dist.js: netlify.toml's headers, CSP included, and rewrites;
// functions answer from fixtures). Build first: `npm run build`, or `npm run verify`.
//
// Projects: desktop and phone Chromium always; desktop Safari and iPhone (WebKit) when
// this machine can launch WebKit. On Linux that needs system libraries:
//   sudo npx playwright install-deps webkit
// E2E_WEBKIT=1 forces the WebKit projects on, E2E_WEBKIT=0 off. CI installs and runs them.
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { defineConfig, devices } from '@playwright/test'
import { applyCpuBudget } from './scripts/lib/cpuBudget.js'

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

// Headless browsers draw WebGL on the CPU, and the Room's 3D scene is what makes this suite
// slow. Under WSL2, /dev/dxg passes the Windows GPU through, and Mesa's d3d12 driver
// draws with it: the Room's tests run several times faster and use less CPU.
// E2E_GPU=0 turns it off (to compare, or if the GPU driver misbehaves), E2E_GPU=1 forces it.
const gpu = process.env.E2E_GPU ? process.env.E2E_GPU === '1' : !process.env.CI && existsSync('/dev/dxg')
const gpuEnv = { ...process.env, GALLIUM_DRIVER: 'd3d12' }
const chromiumGpu = gpu ? { launchOptions: { env: gpuEnv, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl-egl'] } } : {}
const webkitGpu = gpu ? { launchOptions: { env: gpuEnv } } : {}

// Locally the run keeps to half the CPUs at a lower priority (scripts/lib/cpuBudget.js;
// E2E_CPUS=<n> or all), with a worker per two of them: all 172 tests take ~2.5 min on a
// 12-thread machine and leave the other half free. More workers than that only make
// WebKit's tests take turns for the same CPUs.
const cpus = applyCpuBudget()
const localWorkers = Math.max(1, Math.min(4, Math.floor(cpus / 2), webkit && !gpu ? 2 : 4))

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results/e2e',
  fullyParallel: true,
  // Without a GPU the Room renders WebGL in software, which is CPU- and memory-heavy, so
  // CI and WebKit without one keep to 2.
  workers: process.env.CI ? 2 : Number(process.env.E2E_WORKERS ?? localWorkers),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  // @shots is the screenshot gallery (`npm run shots`), not a test.
  grepInvert: process.env.SHOTS ? undefined : /@shots/,
  // Drawing Home's room in software can hold the main thread for over 10s on a slow CI
  // machine, and a check gets no answer until it's done.
  timeout: gpu ? 45_000 : 60_000,
  expect: { timeout: gpu ? 8_000 : 20_000 },
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    timezoneId: 'America/Los_Angeles',
    locale: 'en-US',
  },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, ...chromiumGpu } },
    { name: 'phone-chromium', use: { ...devices['Pixel 8'], ...chromiumGpu } },
    ...(webkit
      ? [
          { name: 'desktop-webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 }, ...webkitGpu } },
          { name: 'iphone-webkit', use: { ...devices['iPhone 17'], ...webkitGpu } },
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
