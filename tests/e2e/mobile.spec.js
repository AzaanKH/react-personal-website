// Phone-only behaviour, from bugs this site has actually had on phones:
//   - the menu closed on touchstart, so a tapped link landed on the page underneath
//   - focus jumped to Home when Escape beat the menu's focus frame
//   - controls under 44px, inputs under 16px (iOS zooms the page on focus)
//   - Safari's bars take their colour from the theme-color meta, which must follow the theme
// Emulated phones are not real ones: these catch regressions in our code, not Safari's
// quirks. Run the manual checklist in .claude/skills/verify/SKILL.md on a device or the
// iOS Simulator for anything touching layout, motion, focus, or the header.
//
// The header is the same on every page, so its tests open /about: without a graphics card,
// Home's 3D room adds half a minute to a test that never looks at it.
import { expect, gotoPage, test } from './support.js'

test.skip(({ isMobile }) => !isMobile, 'Phone projects only')

test('tapping a menu link navigates and closes the menu', async ({ page }) => {
  await gotoPage(page, '/about')
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.tap()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  const links = page.locator('#site-links')
  await expect(links).toHaveClass(/menu-open/)

  await links.getByRole('link', { name: 'Blog' }).tap()
  await expect(page).toHaveURL(/\/blog$/)
  await expect(page.locator('h1')).toBeVisible()
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
})

test('Escape closes the menu and returns focus to the Menu button', async ({ page }) => {
  await gotoPage(page, '/projects')
  const menu = page.getByRole('button', { name: 'Menu' })
  await menu.click()
  await expect(menu).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(menu).toHaveAttribute('aria-expanded', 'false')
  // Wait past the menu's one-frame focus hand-off, which used to steal focus back.
  await page.waitForTimeout(100)
  await expect(menu).toBeFocused()
})

test('header controls are at least 44px tap targets', async ({ page }) => {
  await gotoPage(page, '/about')
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('.site-bar a, .site-bar button')]
      .filter((element) => element.offsetParent !== null)
      .map((element) => ({ element, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 44 || box.height < 44)
      .map(({ element, box }) => `${element.getAttribute('aria-label') || element.textContent.trim()} ${Math.round(box.width)}x${Math.round(box.height)}`),
  )
  expect(small).toEqual([])
})

// axe's own target-size rule doesn't cover this: it passes a 14px button with space around it.
// Navigating away mid-load cancels the studio's blob textures in WebKit. Give each
// page its own context so real texture errors and CSP violations still fail that page.
for (const path of ['/', '/room', '/projects', '/blog', '/about', '/contact']) {
  test(`every button on ${path} is at least 24px (WCAG 2.5.8)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' }) // sizes only, so don't wait for the room to swing
    await gotoPage(page, path)
    await page.waitForLoadState('load')
    const small = await page.evaluate(() =>
      [...document.querySelectorAll('button, [role="button"]')]
        .filter((element) => element.checkVisibility?.() ?? element.offsetParent !== null)
        .filter((element) => !element.closest('[aria-hidden="true"], [inert]'))
        .map((element) => ({ element, box: element.getBoundingClientRect() }))
        .filter(({ box }) => box.width > 0 && (box.width < 24 || box.height < 24))
        .map(({ element, box }) => `${element.getAttribute('aria-label') || element.textContent.trim().slice(0, 30)} ${Math.round(box.width)}x${Math.round(box.height)}`),
    )
    expect(small, `${path}: buttons under 24px`).toEqual([])
  })
}

test('form fields are at least 16px so iOS does not zoom on focus', async ({ page }) => {
  await gotoPage(page, '/contact')
  const sizes = await page.locator('input:not([type="hidden"]):not([tabindex="-1"]), textarea, select').evaluateAll((fields) =>
    fields
      .filter((field) => field.offsetParent !== null)
      .map((field) => ({ name: field.name, size: parseFloat(getComputedStyle(field).fontSize) })),
  )
  expect(sizes.length).toBeGreaterThan(0)
  for (const { name, size } of sizes) expect(size, `${name} font-size`).toBeGreaterThanOrEqual(16)
})

test('the viewport covers the notch and never disables zoom', async ({ page }) => {
  await gotoPage(page, '/about')
  const viewport = await page.locator('meta[name="viewport"]').getAttribute('content')
  expect(viewport).toContain('viewport-fit=cover')
  expect(viewport).not.toMatch(/user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0)?\b/)
})

test('theme-color follows the theme so Safari bars match the page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await gotoPage(page, '/about')
  const metaMatchesPage = () =>
    page.evaluate(() => {
      const background = getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim().toLowerCase()
      const metas = [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) => meta.content.toLowerCase())
      return { background, metas, dark: document.documentElement.classList.contains('dark') }
    })

  const before = await metaMatchesPage()
  for (const content of before.metas) expect(content).toBe(before.background)

  // The toggle cycles light → system → dark; tap until the page actually changes.
  for (let taps = 0; taps < 3 && (await metaMatchesPage()).dark === before.dark; taps++) {
    await page.locator('.theme-switch').tap()
    await page.waitForTimeout(150)
  }
  expect((await metaMatchesPage()).dark).not.toBe(before.dark)
  await expect.poll(async () => {
    const after = await metaMatchesPage()
    return after.metas.every((content) => content === after.background) && after.background !== before.background
  }).toBe(true)
})
