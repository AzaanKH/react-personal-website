// `npm run ios`: the checks only iPhone Safari can answer, in the iOS Simulator. Needs a Mac with
// Xcode and an iOS 26 simulator (lib/iosSafari.js says why not 27), so it's mostly for the "iOS
// Safari" workflow on GitHub: gh workflow run ios.yml --ref <branch>. Builds first when dist/ is
// out of date, and serves it the way the browser suite does.
//
// Each check is a bug this site has shipped or nearly shipped (.claude/skills/verify/SKILL.md).
// Playwright's WebKit is Safari's engine without the phone: no Safari bars, no notch, and taps
// that behave like clicks. What this can't do: rotate the phone, swipe from the edge, or see the
// page zoom when a field is tapped (it stays at 1 here even with text small enough to zoom).
//
//   npm run ios -- --only menu,theme     some of the checks
//   npm run ios -- --device "iPhone 17"  a simulator by name or id
//
// Screenshots of the whole screen, bars included, go to test-results/ios/index.html.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { pageIds, routes } from '../src/lib/routes.js'
import { ensureBuild } from './lib/build.js'
import { openSafari, pickPhone, screenshot, simctl, sleep } from './lib/iosSafari.js'
import { createDistServer } from './serve-dist.js'

const { values } = parseArgs({ options: { only: { type: 'string' }, device: { type: 'string' } } })
const DIR = path.resolve(import.meta.dirname, '../test-results/ios')
const PORT = 4274
const SITE = `http://127.0.0.1:${PORT}`

if (process.platform !== 'darwin') {
  console.error('The iOS Simulator needs a Mac with Xcode. From here: gh workflow run ios.yml --ref <branch>')
  process.exit(2)
}

const fail = (message) => { throw new Error(message) }
const shots = []
let safari
let phone

function shoot(name) {
  const file = `${String(shots.length + 1).padStart(2, '0')}-${name}.png`
  shots.push(file)
  return screenshot(phone.udid, path.join(DIR, file))
}

// Opens a page and waits for React to have replaced the prerendered HTML.
async function visit(url) {
  await safari.open(SITE + url)
  await safari.until(`${url} starts`, "return document.readyState === 'complete' && !document.querySelector('.theme-switch')?.disabled")
}

const roomDrawn = (page) => safari.until(`${page} draws the 3D room`, "return Boolean(document.querySelector('.model-view canvas.loaded'))", 60_000)

// Safari colours its bars from the page. Reads both ends of the screen against the colour they
// should have, well apart from the other theme's.
async function barsMatch(name, when) {
  const wanted = await safari.run(`
    const color = document.querySelector('meta[name="theme-color"]').content
    return [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))`)
  const pixel = shoot(name)
  for (const [bar, y] of [['status bar', 0.012], ['bottom edge', 0.996]]) {
    const shown = pixel(0.02, y)
    if (shown.some((value, i) => Math.abs(value - wanted[i]) > 30)) fail(`${when}, the ${bar} is rgb(${shown}) and the page rgb(${wanted})`)
  }
}

const CHECKS = {
  pages: ['Every page fits the phone, with its title clear of the header', async () => {
    for (const id of pageIds) {
      await visit(routes[id].path)
      if (id === 'home' || id === 'room') await roomDrawn(routes[id].label)
      const { titles, sideways, top, header } = await safari.run(`
        const title = document.querySelector('h1').getBoundingClientRect()
        return {
          titles: document.querySelectorAll('h1').length,
          sideways: document.documentElement.scrollWidth - innerWidth,
          top: title.top,
          header: document.querySelector('.site-header').getBoundingClientRect().bottom,
        }`)
      shoot(id)
      if (titles !== 1) fail(`${id} has ${titles} h1s`)
      if (sideways > 1) fail(`${id} scrolls sideways by ${sideways}px`)
      if (top < header - 1) fail(`${id}'s title starts at ${Math.round(top)}px, under the header, which ends at ${Math.round(header)}px`)
    }
  }],

  menu: ['A tapped menu link opens its page, closes the menu and leaves no focus ring', async () => {
    await visit('/about')
    await safari.tap('.site-menu')
    await safari.until('the menu opens', "return Boolean(document.querySelector('#site-links.menu-open'))")
    await sleep(400)
    shoot('menu')
    await safari.tap('#site-links a[href="/blog"]')
    await safari.until('Blog opens', "return location.pathname === '/blog' && !document.querySelector('.menu-open')")
    await sleep(800)
    shoot('menu-to-blog')
    const ring = await safari.run(`
      const focused = document.querySelector('a:focus-visible, button:focus-visible')
      return focused && getComputedStyle(focused).outlineStyle !== 'none' ? focused.outerHTML.slice(0, 90) : null`)
    if (ring) fail(`a focus ring stayed on ${ring}`)
  }],

  theme: ['Safari’s bars follow the theme button, and dim with an open card', async () => {
    await visit('/about')
    const dark = () => safari.run("return document.documentElement.classList.contains('dark')")
    const before = await dark()
    await barsMatch('theme-before', 'Before the switch')
    await safari.tap('.theme-switch')
    await safari.until('the theme changes', `return document.documentElement.classList.contains('dark') === ${!before} && !document.documentElement.classList.contains('theme-wiping')`)
    await sleep(700)
    await barsMatch('theme-after', 'After the switch')
    await visit('/room#ddia')
    await safari.until('the card opens', "return Boolean(document.querySelector('dialog[open]'))")
    await sleep(1500)
    await barsMatch('theme-card', 'With a card open')
    await safari.run('localStorage.clear()')
  }],

  room: ['The Room turns under a finger, and the next page starts at its top', async () => {
    await visit('/room')
    await roomDrawn('Room')
    await sleep(2500)
    const label = "document.querySelector('.model-view').getBoundingClientRect()"
    const [x, y] = await safari.run(`const box = ${label}; return [Math.round(box.x + box.width * 0.7), Math.round(box.y + box.height * 0.8)]`)
    const where = "return [...document.querySelectorAll('.wall-label')].map((label) => Math.round(label.getBoundingClientRect().x)).join()"
    const before = await safari.run(where)
    await safari.drag([x, y], [x - 120, y])
    await sleep(900)
    shoot('room-turned')
    if (await safari.run(where) === before) fail('dragging the room didn’t turn it')
    await safari.tap('.site-menu')
    await safari.until('the menu opens', "return Boolean(document.querySelector('#site-links.menu-open'))")
    await sleep(400)
    await safari.tap('#site-links a[href="/projects"]')
    await safari.until('Projects opens under the header', `
      const title = document.querySelector('h1')?.getBoundingClientRect()
      return location.pathname === '/projects' && title.top >= document.querySelector('.site-header').getBoundingClientRect().bottom - 1`)
    await sleep(800)
    shoot('room-to-projects')
    await safari.back()
    await safari.until('Back returns to the Room', "return location.pathname === '/room' && Boolean(document.querySelector('.model-view'))")
  }],

  motion: ['With Reduce Motion on, a page change never shows a blank page', async () => {
    simctl('spawn', phone.udid, 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', 'true')
    try {
      await visit('/about')
      await safari.until('Safari reduces motion', "return matchMedia('(prefers-reduced-motion: reduce)').matches")
      // Every frame: is there a title, and can it be seen?
      await safari.run(`
        window.blank = 0
        window.longest = 0
        const look = () => {
          let seen = 1
          for (let element = document.querySelector('h1'); element; element = element.parentElement) seen *= getComputedStyle(element).opacity
          blank = document.querySelector('h1') && seen > 0.5 ? 0 : blank + 1
          longest = Math.max(longest, blank)
          requestAnimationFrame(look)
        }
        look()`)
      await safari.tap('.site-menu')
      await safari.until('the menu opens', "return Boolean(document.querySelector('#site-links.menu-open'))")
      await safari.tap('#site-links a[href="/blog"]')
      await safari.until('Blog opens', "return location.pathname === '/blog'")
      await sleep(1000)
      shoot('reduced-motion')
      const frames = await safari.run('return longest')
      if (frames > 3) fail(`the title was missing for ${frames} frames in a row`)
    } finally {
      simctl('spawn', phone.udid, 'defaults', 'write', 'com.apple.Accessibility', 'ReduceMotionEnabled', '-bool', String(motionWas))
    }
  }],
}

const names = values.only ? values.only.split(',').map((name) => name.trim()) : Object.keys(CHECKS)
const unknown = names.filter((name) => !CHECKS[name])
if (unknown.length) {
  console.error(`No check named ${unknown.join(', ')}. Checks: ${Object.keys(CHECKS).join(', ')}`)
  process.exit(2)
}

phone = pickPhone(values.device)
if (!phone) {
  console.error(`No iPhone simulator${values.device ? ` called ${values.device}` : ''} that safaridriver can open. It can't open iOS 27's (scripts/lib/iosSafari.js says why).\nOn GitHub instead: gh workflow run ios.yml --ref <branch>`)
  process.exit(2)
}
ensureBuild()
rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })

const wasOn = phone.state === 'Booted'
if (!wasOn) simctl('boot', phone.udid)
simctl('bootstatus', phone.udid)
// Put back afterwards: this may be a simulator you use.
const motionWas = (() => {
  try {
    return simctl('spawn', phone.udid, 'defaults', 'read', 'com.apple.Accessibility', 'ReduceMotionEnabled').trim() === '1'
  } catch {
    return false
  }
})()
const lookWas = simctl('ui', phone.udid, 'appearance').trim()
const server = createDistServer()
await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve))

const results = []
try {
  simctl('ui', phone.udid, 'appearance', 'light')
  safari = await openSafari(phone.udid)
  console.log(`${phone.name}, iOS ${phone.ios}, Safari ${safari.version}\n`)
  // A slow Mac loses the first WebGL context after the phone starts, and the page rightly shows
  // its still picture. Later pages draw, so that one isn't a check.
  await visit('/room')
  await roomDrawn('The warm-up').catch(() => {})
  for (const name of names) {
    const [title, check] = CHECKS[name]
    const started = Date.now()
    let problem = null
    try {
      await check()
    } catch (error) {
      problem = error.message
      try { shoot(`${name}-failed`) } catch { /* The simulator is gone; the message above says why. */ }
    }
    results.push({ name, title, problem })
    console.log(`  ${problem ? 'FAIL' : 'pass'}  ${name.padEnd(7)} ${title} (${((Date.now() - started) / 1000).toFixed(0)}s)${problem ? `\n        ${problem}` : ''}`)
  }
} finally {
  await safari?.close()
  server.close()
  if (['light', 'dark'].includes(lookWas)) simctl('ui', phone.udid, 'appearance', lookWas)
  if (!wasOn) simctl('shutdown', phone.udid)
}

const escape = (value) => value.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
writeFileSync(path.join(DIR, 'index.html'), `<!doctype html><meta charset="utf-8"><title>iOS Safari</title>
<style>body{font:15px system-ui;margin:24px}main{display:flex;flex-wrap:wrap;gap:20px}img{height:620px;border:1px solid #ccc;border-radius:28px;display:block}.bad{color:#b00020}</style>
<h1>${escape(`${phone.name}, iOS ${phone.ios}`)}</h1>
<ul>${results.map(({ title, problem }) => `<li${problem ? ' class="bad"' : ''}>${problem ? 'FAIL' : 'pass'}: ${escape(title)}${problem ? `<br>${escape(problem)}` : ''}</li>`).join('')}</ul>
<main>${shots.map((file) => `<figure><img src="${file}" alt=""><figcaption>${file}</figcaption></figure>`).join('')}</main>`)
console.log(`\nScreenshots: ${path.relative(process.cwd(), path.join(DIR, 'index.html'))}`)
process.exit(results.some(({ problem }) => problem) ? 1 : 0)
