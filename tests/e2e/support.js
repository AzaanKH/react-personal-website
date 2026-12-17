// Shared setup for the browser suite. Every test gets a page that:
//   - fails the test on an uncaught error, a console error, or a Content-Security-Policy
//     violation (the CSP comes from netlify.toml, through scripts/serve-dist.js)
//   - never reaches another site: Google Fonts load (layout depends on them), every other
//     external request is stubbed, so results don't depend on TMDB, Steam or Sleeper
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { test as base, expect } from '@playwright/test'
import { routes, pageIds } from '../../src/lib/routes.js'
import { projects } from '../../src/data/projects.js'

const ROOT = path.resolve(import.meta.dirname, '../..')

// Every URL the site serves, with what it should show. Posts come from the build, so only
// published ones are listed.
export const PAGES = [
  ...pageIds.map((id) => ({ name: id, path: routes[id].path, title: routes[id].title })),
  ...projects.map((project) => ({ name: `project-${project.slug}`, path: `/projects/${project.slug}` })),
  ...readdirSync(path.join(ROOT, 'dist/blog'))
    .filter((file) => file.endsWith('.html'))
    .map((file) => ({ name: `post-${file.replace(/\.html$/, '')}`, path: `/blog/${file.replace(/\.html$/, '')}` })),
]

// Messages that aren't the site's fault: stubbed requests and the test server's 503s
// show up as "Failed to load resource", and WebKit logs viewport keys it doesn't support
// (interactive-widget is Chromium's, for Android's keyboard; Safari ignores it).
const IGNORED_CONSOLE = [/Failed to load resource/i, /Viewport argument key "interactive-widget" not recognized/]

const ALLOWED_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']

export const test = base.extend({
  theme: ['light', { option: true }],
  // Extra console/CSP lines a spec expects from its own tooling (not from the site).
  allowedProblems: [[], { option: true }],

  page: async ({ page, theme, allowedProblems, baseURL }, use, testInfo) => {
    const problems = []
    const origin = new URL(baseURL).origin

    await page.addInitScript((value) => {
      try {
        localStorage.setItem('v8-theme', value)
      } catch {
        // Storage blocked: the page falls back to the system theme.
      }
      window.__cspViolations = []
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__cspViolations.push(`${event.violatedDirective} blocked ${event.blockedURI || 'inline'}`)
      })
    }, theme)

    await page.route(
      (url) => url.origin !== origin && !ALLOWED_HOSTS.includes(url.hostname),
      (route) => {
        const type = route.request().resourceType()
        // Images get a 404 so posters fall back to their text tiles, as they do when a CDN
        // is down. Sleeper and anything else gets a 503 the code already handles.
        return route.fulfill({ status: type === 'image' ? 404 : 503, body: '' })
      },
    )

    page.on('pageerror', (error) => problems.push(`Uncaught: ${error.message}`))
    page.on('console', (message) => {
      if (message.type() !== 'error') return
      if (IGNORED_CONSOLE.some((pattern) => pattern.test(message.text()))) return
      problems.push(`Console error: ${message.text()}`)
    })

    await use(page)

    const csp = await page.evaluate(() => window.__cspViolations ?? []).catch(() => [])
    problems.push(...csp.map((line) => `CSP: ${line}`))
    problems.splice(0, problems.length, ...problems.filter((line) => !allowedProblems.some((pattern) => pattern.test(line))))
    if (problems.length) {
      await testInfo.attach('page-problems', { body: problems.join('\n'), contentType: 'text/plain' })
    }
    expect(problems, 'the page reported errors (see page-problems)').toEqual([])
  },
})

export { expect }

export const isPhone = (testInfo) => Boolean(testInfo.project.use.isMobile)
export const isChromium = (testInfo) => testInfo.project.name.includes('chromium')

// Waits for React to have replaced the prerendered HTML: the app root renders <main id="main">.
export async function gotoPage(page, url) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.locator('#main').waitFor()
  await page.locator('h1').first().waitFor({ state: 'attached' })
  return response
}

// Whether the page scrolls sideways, with the first few elements that stick out.
export function measureOverflow(page) {
  return page.evaluate(() => {
    const width = document.documentElement.clientWidth
    const wide = [...document.querySelectorAll('body *')]
      .filter((element) => {
        const box = element.getBoundingClientRect()
        return box.width > 0 && box.right > width + 1 && getComputedStyle(element).position !== 'fixed'
      })
      .filter((element) => !element.closest('[aria-hidden="true"], .carousel-viewport'))
      .slice(0, 5)
      .map((element) => `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`)
    return { scrollWidth: document.documentElement.scrollWidth, width, wide }
  })
}

export async function expectNoSidewaysScroll(page, label = '') {
  const overflow = await measureOverflow(page)
  expect(overflow.scrollWidth, `${label} scrolls sideways at ${overflow.width}px; sticking out: ${overflow.wide.join(', ')}`).toBeLessThanOrEqual(overflow.width + 1)
}
