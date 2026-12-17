// One command to check a change before calling it done:
//   npm run verify            lint, unit tests, build, browser suite
//   npm run verify -- --quick lint and unit tests only (seconds, for mid-change checks)
//   npm run verify -- --shots everything, plus the screenshot gallery
// Every step runs even after a failure (except the browser suite, which needs the build),
// then it prints a summary and the manual checks this change calls for: the things no
// automated check here can see, picked from the files that changed.
import { spawnSync } from 'node:child_process'
import { parseArgs } from 'node:util'
import { applyCpuBudget } from './lib/cpuBudget.js'

const { values } = parseArgs({
  options: {
    quick: { type: 'boolean', default: false },
    shots: { type: 'boolean', default: false },
    base: { type: 'string', default: 'main' },
  },
})

// Half the CPUs at a lower priority, so the machine stays usable; every step inherits it.
const cpus = applyCpuBudget()
console.log(`Using ${cpus} CPUs (E2E_CPUS=<n> or E2E_CPUS=all to change)`)

const steps = [
  { name: 'Lint', command: 'npx', args: ['eslint', '.'] },
  { name: 'Unit tests', command: 'npx', args: ['vitest', 'run'] },
  ...(values.quick
    ? []
    : [
        { name: 'Build', command: 'npx', args: ['vite', 'build'] },
        { name: 'Browser suite', command: 'npx', args: ['playwright', 'test'], needs: 'Build' },
      ]),
  ...(values.shots ? [{ name: 'Screenshots', command: 'npm', args: ['run', 'shots'], needs: 'Build' }] : []),
]

const results = []
for (const step of steps) {
  const dependency = step.needs && results.find((result) => result.name === step.needs)
  if (dependency && !dependency.ok) {
    results.push({ name: step.name, ok: false, skipped: true, seconds: 0 })
    continue
  }
  console.log(`\n━━ ${step.name} ━━ ${step.command} ${step.args.join(' ')}`)
  const started = Date.now()
  const run = spawnSync(step.command, step.args, { stdio: 'inherit', env: { ...process.env, FORCE_COLOR: '1' } })
  results.push({ name: step.name, ok: run.status === 0, seconds: (Date.now() - started) / 1000 })
}

// Files changed on this branch plus uncommitted and untracked ones.
function changedFiles() {
  const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout?.split('\n').filter(Boolean) ?? []
  const base = git('merge-base', 'HEAD', values.base)[0]
  return [
    ...new Set([
      ...(base ? git('diff', '--name-only', base, 'HEAD') : []),
      ...git('diff', '--name-only', 'HEAD'),
      ...git('ls-files', '--others', '--exclude-standard'),
    ]),
  ]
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
    checks: ['Motion changed: run the review-animations skill, and check reduced motion (no blank frames when pages fade in iOS Safari).'],
  },
  {
    when: (file) => /^src\/(studio|components\/room)\//.test(file),
    checks: ['Room changed: on a phone, open a card, rotate a model, enter the room; the first frame after the page fade should not stall.'],
  },
  {
    when: (file) => /^netlify\/(functions|lib)\//.test(file),
    checks: ['Function changed: `netlify dev`, then request it (curl http://localhost:8888/api/...). For Steam, `npm run test:live` against a deploy preview.'],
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

const files = changedFiles()
const manual = [...new Set(MANUAL.filter((rule) => files.some(rule.when)).flatMap((rule) => rule.checks))]

console.log('\n━━ Summary ━━')
for (const result of results) {
  const status = result.skipped ? 'SKIP (needs the build)' : result.ok ? 'pass' : 'FAIL'
  console.log(`  ${status.padEnd(22)} ${result.name.padEnd(16)} ${result.seconds ? `${result.seconds.toFixed(0)}s` : ''}`)
}
if (results.some((result) => result.name === 'Browser suite' && !result.ok && !result.skipped)) {
  console.log('\n  Browser suite report: npx playwright show-report   (traces and failure screenshots in test-results/e2e)')
}
if (manual.length) {
  console.log(`\n━━ Manual checks for this change (${files.length} files changed against ${values.base}) ━━`)
  for (const line of manual) console.log(`  - ${line}`)
}
process.exit(results.every((result) => result.ok) ? 0 : 1)
