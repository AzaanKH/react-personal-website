// One command to check a change before calling it done:
//   npm run verify            lint, unit tests, build, browser suite
//   npm run verify -- --quick lint and unit tests only (a minute, for mid-change checks)
//   npm run verify -- --changed  only the browser specs that cover the changed files, in Chromium
//   npm run verify -- --shots everything, plus the screenshot gallery
// Each step's output is also kept in test-results/verify/<step>.log.
// Every step runs even after a failure (except the browser suite, which needs the build),
// then it prints a summary and the manual checks this change calls for: the things no
// automated check here can see, picked from the files that changed.
import { spawn } from 'node:child_process'
import { createWriteStream, mkdirSync } from 'node:fs'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { applyCpuBudget } from './lib/cpuBudget.js'
import { changedFiles, defaultBase, specsFor } from './lib/changed.js'

const { values } = parseArgs({
  options: {
    quick: { type: 'boolean', default: false },
    changed: { type: 'boolean', default: false },
    shots: { type: 'boolean', default: false },
    base: { type: 'string', default: defaultBase() },
  },
})

// Half the CPUs at a lower priority, so the machine stays usable; every step inherits it.
const cpus = applyCpuBudget()
console.log(`Using ${cpus} CPUs (E2E_CPUS=<n> or E2E_CPUS=all to change)`)

const LOGS = path.resolve(import.meta.dirname, '../test-results/verify')
mkdirSync(LOGS, { recursive: true })

const files = changedFiles(values.base)
// null means every spec, [] means the change has nothing for the browser suite.
const specs = values.changed ? specsFor(files) : null
const browserArgs = [
  'playwright', 'test',
  ...(specs ?? []).map((spec) => `${spec}.spec.js`),
  ...(values.changed ? ['--project=desktop-chromium', '--project=phone-chromium'] : []),
]

const steps = [
  { name: 'Lint', command: 'npx', args: ['eslint', '.'] },
  { name: 'Unit tests', command: 'npx', args: ['vitest', 'run'] },
  ...(values.quick
    ? []
    : [
        { name: 'Build', command: 'npx', args: ['vite', 'build'] },
        ...(specs?.length === 0 ? [] : [{ name: 'Browser suite', command: 'npx', args: browserArgs, needs: 'Build' }]),
      ]),
  ...(values.shots ? [{ name: 'Screenshots', command: 'npm', args: ['run', 'shots'], needs: 'Build' }] : []),
]

// Runs a step on screen and into its log.
function run({ name, command, args }) {
  return new Promise((resolve) => {
    const log = createWriteStream(path.join(LOGS, `${name.toLowerCase().replaceAll(' ', '-')}.log`))
    const child = spawn(command, args, { stdio: ['inherit', 'pipe', 'pipe'], env: { ...process.env, FORCE_COLOR: '1' } })
    for (const [stream, screen] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
      stream.on('data', (chunk) => {
        screen.write(chunk)
        log.write(chunk)
      })
    }
    child.on('error', () => resolve(false))
    child.on('close', (code) => log.end(() => resolve(code === 0)))
  })
}

const results = []
for (const step of steps) {
  const dependency = step.needs && results.find((result) => result.name === step.needs)
  if (dependency && !dependency.ok) {
    results.push({ name: step.name, ok: false, skipped: true, seconds: 0 })
    continue
  }
  console.log(`\n━━ ${step.name} ━━ ${step.command} ${step.args.join(' ')}`)
  const started = Date.now()
  const ok = await run(step)
  results.push({ name: step.name, ok, seconds: (Date.now() - started) / 1000 })
}

// What the automated checks can't see, keyed by what changed. Each line comes from a bug
// this site has shipped or nearly shipped; details in .claude/skills/verify/SKILL.md.
const MANUAL = [
  {
    when: (file) => /^src\/.*\.(jsx|css)$|^index\.html$/.test(file),
    checks: [
      'On a phone (iOS Simulator via the Mac, or `npm run phone` on a real device): the header menu, any page you changed, light and dark.',
      'iOS Safari: tap targets dim on press and nothing keeps a focus ring after a tap; the status bar and toolbar match the page after a theme switch.',
      'Look over `npm run shots` (test-results/shots/index.html) for the pages you touched.',
    ],
  },
  {
    when: (file) => /motion|animate|transition|keyframes|studio\.css|room\.css|index\.css/i.test(file),
    checks: ['Motion changed: check it against .agents/skills/review-animations/SKILL.md, and check reduced motion (no blank frames when pages fade in iOS Safari).'],
  },
  {
    when: (file) => /^src\/(studio|components\/room)\//.test(file),
    checks: ['Room changed: on a phone, open a card, rotate a model, enter the room; the first frame after the page fade should not stall.'],
  },
  {
    when: (file) => /^netlify\/(functions|lib)\//.test(file),
    checks: ['Function changed: `netlify dev`, then request it (curl http://localhost:8888/api/...). On a deploy preview, `TEST_BASE_URL=<url> npm run test:live`.'],
  },
  {
    when: (file) => file === 'netlify.toml',
    checks: ['netlify.toml changed: check redirects and headers on the deploy preview (the local server copies Netlify, but the preview is the authority).'],
  },
  {
    when: (file) => /^src\/posts\//.test(file),
    checks: ['Post changed: read it under `netlify dev` at /blog/<slug>, and confirm drafts stay out of the build.'],
  },
  {
    when: (file) => /^src\/components\/(Navigation|DarkModeToggle|PageTransition)\.jsx$|^src\/hooks\/useDarkMode\.js$/.test(file),
    checks: ['Header or theme changed: on iOS Safari, open the menu and tap a link (it must navigate), press Escape with a keyboard, switch theme and watch both bars.'],
  },
]

const manual = [...new Set(MANUAL.filter((rule) => files.some(rule.when)).flatMap((rule) => rule.checks))]

console.log('\n━━ Summary ━━')
for (const result of results) {
  const status = result.skipped ? 'SKIP (needs the build)' : result.ok ? 'pass' : 'FAIL'
  console.log(`  ${status.padEnd(22)} ${result.name.padEnd(16)} ${result.seconds ? `${result.seconds.toFixed(0)}s` : ''}`)
}
if (results.some((result) => result.name === 'Browser suite' && !result.ok && !result.skipped)) {
  console.log('\n  Browser suite report: npx playwright show-report   (traces and failure screenshots in test-results/e2e)')
}
if (!results.every((result) => result.ok)) console.log(`\n  Full output of each step: ${path.relative(process.cwd(), LOGS)}/`)
if (values.changed) {
  console.log(`\n  Browser specs run: ${specs === null ? 'all' : specs.join(', ') || 'none, nothing they cover changed'} (Chromium only).`)
  console.log('  CI runs all of them, Safari included. Before calling the change done: npm run verify')
}
if (manual.length) {
  console.log(`\n━━ Manual checks for this change (${files.length} files changed against ${values.base}) ━━`)
  for (const line of manual) console.log(`  - ${line}`)
}
process.exit(results.every((result) => result.ok) ? 0 : 1)
