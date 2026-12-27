// `npm run shots`: screenshots of every page in every browser project, light and dark
// (tests/e2e/shots.spec.js), then test-results/shots/index.html, a contact sheet with one
// row per page and one column per project and theme. Builds first when dist/ is out of date.
// Extra arguments go to Playwright: `npm run shots -- --project=phone-chromium -g home`.
//
// `npm run looks`: Home and its projects in every style and sky, light and dark, in desktop
// Chromium, into test-results/looks/. All 100 take a long time without a GPU, so name what you
// changed: `npm run looks -- "home anime"`, `npm run looks -- "home .* snow"`.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { ensureBuild } from './lib/build.js'
import { applyCpuBudget } from './lib/cpuBudget.js'

const looks = process.argv[2] === '--looks'
const gallery = looks ? 'looks' : 'shots'
const DIR = path.resolve(import.meta.dirname, '../test-results', gallery)
const asked = process.argv.slice(looks ? 3 : 2)
const filtered = asked.length > 0
// A bare word after `npm run looks` is what to match; anything else is Playwright's.
const args = looks
  ? ['--grep', `${asked[0] && !asked[0].startsWith('-') ? `${asked.shift()}.*` : ''}@looks`, ...asked, ...(asked.some((arg) => arg.startsWith('--project')) ? [] : ['--project=desktop-chromium'])]
  : ['--grep', '@shots', ...asked]

applyCpuBudget()
ensureBuild()
// A full run starts clean so the sheet never mixes in shots of pages that are gone.
if (!filtered) rmSync(DIR, { recursive: true, force: true })
const run = spawnSync('npx', ['playwright', 'test', 'shots.spec.js', ...args], {
  stdio: 'inherit',
  env: { ...process.env, SHOTS: gallery },
})
if (!existsSync(DIR)) {
  console.error('No screenshots were taken.')
  process.exit(run.status || 1)
}

const projects = readdirSync(DIR, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort()
const shots = new Map()
for (const project of projects) {
  for (const file of readdirSync(path.join(DIR, project)).filter((name) => name.endsWith('.png'))) {
    const [, page, theme] = file.match(/^(.*)-(light|dark)\.png$/) ?? []
    if (!page) continue
    if (!shots.has(page)) shots.set(page, {})
    shots.get(page)[`${project}/${theme}`] = `${project}/${file}`
  }
}
const columns = projects.flatMap((project) => ['light', 'dark'].map((theme) => `${project}/${theme}`))

const escape = (value) => value.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`)
const rows = [...shots.keys()].sort().map((page) => {
  const cells = columns.map((column) => {
    const file = shots.get(page)[column]
    return `<td>${file ? `<a href="${escape(file)}"><img loading="lazy" src="${escape(file)}" alt="${escape(`${page} ${column}`)}"></a>` : ''}</td>`
  })
  return `<tr><th>${escape(page)}</th>${cells.join('')}</tr>`
})

writeFileSync(
  path.join(DIR, 'index.html'),
  `<!doctype html><meta charset="utf-8"><title>Screenshots</title>
<style>
  body { font: 14px system-ui, sans-serif; margin: 16px; background: #eee; }
  table { border-collapse: collapse; }
  th, td { padding: 6px; vertical-align: top; text-align: left; }
  thead th { position: sticky; top: 0; background: #eee; }
  img { width: 220px; max-height: 900px; object-fit: cover; object-position: top; border: 1px solid #bbb; background: #fff; }
</style>
<p>Generated ${new Date().toLocaleString()}. Click a shot for full size.</p>
<table><thead><tr><th></th>${columns.map((column) => `<th>${escape(column)}</th>`).join('')}</tr></thead>
<tbody>${rows.join('\n')}</tbody></table>`,
)
console.log(`Contact sheet: ${path.join(DIR, 'index.html')} (${shots.size} pages × ${columns.length} columns)`)
process.exit(run.status ?? 0)
