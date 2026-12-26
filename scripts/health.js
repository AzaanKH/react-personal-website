// `npm run health`: every known weak spot of this project, checked where a script can and
// listed where only a person can. When something bites, add a check here, so it's known
// before it bites again.
//   npm run health                      everything (reads the network, changes nothing)
//   npm run health -- --only live,deps  some groups: machine, project, deps, live, ci, manual
//   TEST_BASE_URL=<url> npm run test:live   the live group against a deploy preview or netlify dev
// "FAIL" is broken now and makes the exit code 1; "warn" is worth fixing before it is.
import { execFile, execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { gzipSync } from 'node:zlib'
import { buildProblem } from './lib/build.js'
import { BASE_URL, LIVE_CHECKS } from './lib/liveChecks.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const execFileAsync = promisify(execFile)
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8')

// A failing command still has output worth reading (npm audit, npm outdated).
async function output(command, ...args) {
  try {
    return (await execFileAsync(command, args, { cwd: ROOT, maxBuffer: 32 * 1024 * 1024 })).stdout.trim()
  } catch (error) {
    if (error.stdout) return error.stdout.trim()
    throw new Error(error.code === 'ENOENT' ? `${command} is not installed` : (error.stderr || error.message).trim().split('\n')[0], { cause: error })
  }
}

class Warning extends Error {}
const warn = (message) => {
  throw new Warning(message)
}
const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`

const machine = [
  {
    name: 'Node version',
    why: 'Netlify and CI use the version in .nvmrc.',
    fix: 'nvm use',
    run: () => {
      const wanted = read('.nvmrc').trim()
      if (process.versions.node.split('.')[0] !== wanted) warn(`running ${process.versions.node}, .nvmrc says ${wanted}`)
      return process.versions.node
    },
  },
  {
    name: 'Free memory',
    why: 'WSL kills processes, or itself, when the browser suite runs out.',
    fix: 'Close other sessions and dev servers, or raise memory= in %UserProfile%\\.wslconfig.',
    run: () => {
      // os.freemem() leaves out the file cache, which Linux gives back when asked.
      const available = existsSync('/proc/meminfo') ? Number(readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)[1]) * 1024 : os.freemem()
      const gigabytes = (available / 1024 ** 3).toFixed(1)
      if (available < 2 * 1024 ** 3) warn(`${gigabytes} GB available, and the browser suite needs about 2`)
      return `${gigabytes} GB available`
    },
  },
  {
    name: 'Safari engine',
    why: 'Without its system libraries the browser suite skips both WebKit projects here (CI still runs them).',
    fix: 'sudo npx playwright install-deps webkit',
    run: () => {
      if (process.platform !== 'linux') return
      if (!execFileSync('ldconfig', ['-p'], { encoding: 'utf8' }).includes('libgtk-4.so.1')) warn('system libraries are missing')
    },
  },
  {
    name: 'Local keys',
    why: '`netlify dev` answers 503 for a function whose variable is missing, and the page shows its fallback.',
    fix: 'Copy the missing names from .env.example into .env.',
    run: () => {
      if (!existsSync(path.join(ROOT, '.env'))) warn('no .env')
      const names = (text) => [...text.matchAll(/^([A-Z][A-Z0-9_]*)=(.*)$/gm)]
      const set = new Set(names(read('.env')).filter(([, , value]) => value.trim()).map(([, name]) => name))
      const missing = names(read('.env.example')).map(([, name]) => name).filter((name) => !set.has(name))
      if (missing.length) warn(`not set: ${missing.join(', ')}`)
    },
  },
]

// Gzipped, a little above what they were in 2026-12 (every page 193, three.js 155). The build has no
// limit of its own, so growth only shows here. Raise one on purpose, not to quiet it.
const BUDGETS_KB = { 'JavaScript every page loads': 210, 'three.js': 170, 'CSS': 37 }

function bundleSizes() {
  const kb = (file) => gzipSync(readFileSync(path.join(ROOT, 'dist', file))).length / 1000
  const assets = readdirSync(path.join(ROOT, 'dist/assets')).map((file) => `assets/${file}`)
  const page = read('dist/index.html')
  const first = [...page.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)].map((match) => match[1])
  const three = assets.filter((file) => file.endsWith('.js') && !first.includes(file) && readFileSync(path.join(ROOT, 'dist', file), 'utf8').includes('WebGLRenderer'))
  const sum = (files) => Math.round(files.reduce((total, file) => total + kb(file), 0))
  return {
    'JavaScript every page loads': sum(first),
    'three.js': Math.round(Math.max(0, ...three.map(kb))),
    'CSS': sum(assets.filter((file) => file.endsWith('.css'))),
  }
}

const project = [
  {
    name: 'Build is current',
    why: '`npm run phone -- --no-build` and serve:dist show whatever dist/ holds.',
    fix: 'npm run build',
    run: () => {
      const problem = buildProblem()
      if (problem) warn(problem)
    },
  },
  {
    name: 'Download size',
    why: 'three.js and the first load are what a phone waits for.',
    fix: 'Find what grew: npm run build lists every chunk.',
    run: () => {
      if (!existsSync(path.join(ROOT, 'dist/index.html'))) warn('no build to measure')
      const sizes = bundleSizes()
      const over = Object.entries(sizes).filter(([name, size]) => size > BUDGETS_KB[name])
      if (over.length) warn(over.map(([name, size]) => `${name}: ${size} KB, budget ${BUDGETS_KB[name]}`).join('; '))
      return Object.entries(sizes).map(([name, size]) => `${name} ${size} KB`).join(', ')
    },
  },
  {
    name: 'Local main',
    why: 'New branches and comparisons start from an old copy of the site.',
    fix: 'git fetch origin main:main',
    run: async () => {
      const behind = Number(await output('git', 'rev-list', '--count', 'main..origin/main'))
      if (behind) warn(`${plural(behind, 'commit')} behind origin/main (as of the last fetch)`)
    },
  },
  {
    name: 'Finished branches and worktrees',
    why: 'Old checkouts hold old code that is easy to edit or serve by mistake.',
    fix: 'Look first, then `git branch -d <name>` and `git worktree remove <path>`.',
    run: async () => {
      const lines = async (...args) => (await output('git', ...args)).split('\n').map((line) => line.trim()).filter(Boolean)
      const merged = (await lines('branch', '--merged', 'origin/main', '--format=%(refname:short)')).filter((name) => name !== 'main')
      const current = await output('git', 'branch', '--show-current')
      const done = merged.filter((name) => name !== current)
      const worktrees = (await lines('worktree', 'list')).length - 1
      if (done.length > 5 || worktrees > 1) warn(`${plural(done.length, 'merged branch').replace(/branchs$/, 'branches')}, ${plural(worktrees, 'extra worktree')}`)
    },
  },
]

async function audit(...args) {
  const { vulnerabilities, error } = JSON.parse(await output('npm', 'audit', '--json', ...args))
  if (!vulnerabilities) throw new Error(error?.summary ?? 'npm audit gave no answer')
  return Object.values(vulnerabilities).filter(({ severity }) => ['high', 'critical'].includes(severity)).map(({ name }) => name)
}

const deps = [
  {
    name: 'Vulnerable packages, shipped',
    why: 'These reach visitors or the functions.',
    fix: 'npm audit fix, then npm run verify',
    run: async () => {
      const found = await audit('--omit=dev')
      if (found.length) throw new Error(`high or critical: ${found.join(', ')}`)
    },
  },
  {
    name: 'Vulnerable packages, tooling',
    why: 'These run on this machine and in CI only.',
    fix: 'npm audit fix, then npm run check',
    run: async () => {
      const found = await audit()
      if (found.length) warn(`high or critical: ${found.join(', ')}`)
    },
  },
  {
    name: 'Major updates waiting',
    why: 'Skipping several majors makes the next upgrade the hard one.',
    fix: 'One at a time, each with npm run verify. three.js changes how every look is drawn.',
    run: async () => {
      if (!existsSync(path.join(ROOT, 'node_modules'))) return 'not checked, nothing is installed'
      const outdated = JSON.parse((await output('npm', 'outdated', '--json')) || '{}')
      const majors = Object.entries(outdated)
        // Before 1.0, the second number is the breaking one.
        .filter(([, { current, latest }]) => current && (current.startsWith('0.') ? /^0\.\d+/ : /^\d+/).exec(current)[0] !== (current.startsWith('0.') ? /^\d+\.\d+/ : /^\d+/).exec(latest)[0])
        .map(([name, { current, latest }]) => `${name} ${current} → ${latest}`)
      if (majors.length) warn(majors.join(', '))
    },
  },
]

const live = LIVE_CHECKS

const CI_RUNS = 30
const CI_JOBS_FROM = 5
const SLOW_JOB_MINUTES = 12
const gh = async (...args) => JSON.parse(await output('gh', ...args))

// Jobs of the last few green runs on main and pull requests.
let recentJobs
const jobs = () => (recentJobs ??= (async () => {
  const runs = await gh('run', 'list', '--workflow', 'ci.yml', '--status', 'success', '--limit', String(CI_JOBS_FROM), '--json', 'databaseId')
  return (await Promise.all(runs.map(({ databaseId }) => gh('run', 'view', String(databaseId), '--json', 'jobs')))).flatMap((run) => run.jobs)
})())

const ci = [
  {
    name: 'CI on main',
    why: 'Netlify deploys main whatever CI says.',
    fix: 'gh run view --web',
    run: async () => {
      const runs = await gh('run', 'list', '--workflow', 'ci.yml', '--branch', 'main', '--limit', '5', '--json', 'conclusion,status')
      const [last] = runs.filter(({ status }) => status === 'completed')
      if (last && last.conclusion !== 'success') throw new Error(`the last finished run: ${last.conclusion}`)
    },
  },
  {
    name: 'CI failure rate',
    why: 'Failures that go away on a rerun teach everyone to ignore red.',
    fix: 'Open the failed runs: a real bug, or a test that waits for a slow frame?',
    run: async () => {
      const runs = await gh('run', 'list', '--workflow', 'ci.yml', '--limit', String(CI_RUNS), '--json', 'conclusion')
      const failed = runs.filter(({ conclusion }) => conclusion === 'failure').length
      const summary = `${failed} of the last ${runs.length} runs failed`
      if (failed / runs.length > 0.1) warn(summary)
      return summary
    },
  },
  {
    name: 'Tests that only passed on a retry',
    why: 'Each one hides behind a green run until it fails twice.',
    fix: 'Repeat it: npm run test:e2e -- -g "<name>" --repeat-each=10',
    run: async () => {
      const notes = await Promise.all((await jobs()).map(({ databaseId }) => gh('api', `repos/{owner}/{repo}/check-runs/${databaseId}/annotations`)))
      const flaky = [...new Set(notes.flat().filter(({ title }) => title === 'Flaky test').map(({ message }) => message))]
      if (flaky.length) warn(flaky.join('; '))
      return `none marked in the last ${CI_JOBS_FROM} green runs (tests/e2e/summaryReporter.js marks them)`
    },
  },
  {
    name: 'Slowest CI job',
    why: 'The browser suite decides how long a pull request waits.',
    fix: "Each run's summary page lists its slowest tests. Take off Home and the Room what doesn't need the 3D.",
    run: async () => {
      const [slowest] = (await jobs())
        .map(({ name, startedAt, completedAt }) => ({ name, minutes: Math.round((new Date(completedAt) - new Date(startedAt)) / 60_000) }))
        .sort((a, b) => b.minutes - a.minutes)
      const summary = `${slowest.name}: ${slowest.minutes} min`
      if (slowest.minutes > SLOW_JOB_MINUTES) warn(summary)
      return summary
    },
  },
]

// Weak spots no script here can see. Steps are in .claude/skills/verify/SKILL.md.
const MANUAL = [
  ['iOS Safari', 'Taps, focus rings, the status bar on a theme switch, fades, leaving the Room. WebKit on Linux behaves differently, so run the iOS Safari workflow on GitHub, and use the iOS Simulator or npm run phone for the rest.'],
  ['Frame rate on a real phone', 'The browser suite draws the 3D on the CPU, so it says nothing about smoothness. Open Home, enter the Room, switch styles.'],
  ['The five styles', 'Tests check that they load, not that they look right: npm run looks.'],
  ['Contact email delivery', 'Send yourself one message from the live form after changing a Resend key or address.'],
  ['Hardcover token', 'The live check says when it has expired, not when it will. Its expiry date is on hardcover.app/account/api.'],
]

const GROUPS = { machine, project, deps, live, ci }

const { values } = parseArgs({ options: { only: { type: 'string', default: [...Object.keys(GROUPS), 'manual'].join(',') } } })
const chosen = values.only.split(',').map((name) => name.trim())
const unknown = chosen.filter((name) => name !== 'manual' && !GROUPS[name])
if (unknown.length) {
  console.error(`No group named ${unknown.join(', ')}. Groups: ${Object.keys(GROUPS).join(', ')}, manual`)
  process.exit(2)
}

async function check({ run }) {
  try {
    return { status: 'ok', detail: (await run()) ?? '' }
  } catch (error) {
    return { status: error instanceof Warning ? 'warn' : 'FAIL', detail: error.cause?.message ? `${error.message} (${error.cause.message})` : error.message }
  }
}

const counts = { ok: 0, warn: 0, FAIL: 0 }
for (const [group, checks] of Object.entries(GROUPS)) {
  if (!chosen.includes(group)) continue
  console.log(`\n━━ ${group}${group === 'live' ? ` (${BASE_URL})` : ''} ━━`)
  // Together: they mostly wait for the network.
  const results = await Promise.all(checks.map(check))
  for (const [index, { status, detail }] of results.entries()) {
    const { name, why, fix } = checks[index]
    counts[status] += 1
    console.log(`  ${status.padEnd(5)} ${name}${detail ? `: ${detail}` : ''}`)
    if (status !== 'ok') console.log(`        why  ${why}\n        fix  ${fix}`)
  }
}
if (chosen.includes('manual')) {
  console.log('\n━━ manual: known, and only a person can check ━━')
  for (const [name, what] of MANUAL) console.log(`  -     ${name}: ${what}`)
}
console.log(`\n${counts.ok} ok, ${counts.warn} to look at, ${counts.FAIL} failing`)
process.exitCode = counts.FAIL ? 1 : 0
