// What a change touches: the files that differ from a base branch, and the browser specs that
// cover them (`npm run verify -- --changed`).
import { spawnSync } from 'node:child_process'

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout?.split('\n').filter(Boolean) ?? []

// origin/main, because a local main is only as new as its last pull.
export const defaultBase = () => (git('rev-parse', '--verify', '--quiet', 'origin/main').length ? 'origin/main' : 'main')

// Files changed on this branch plus uncommitted and untracked ones.
export function changedFiles(base) {
  const [start] = git('merge-base', 'HEAD', base)
  return [
    ...new Set([
      ...(start ? git('diff', '--name-only', start, 'HEAD') : []),
      ...git('diff', '--name-only', 'HEAD'),
      ...git('ls-files', '--others', '--exclude-standard'),
    ]),
  ]
}

// First match wins. A file no rule names runs every spec, so a new area is never skipped.
export const SPEC_RULES = [
  // Nothing the browser suite loads: it answers functions from fixtures.
  [/^(tests\/unit|\.claude|\.github|\.agents|netlify)\/|\.md$|^scripts\/(add|e2e|health|ios|phone|shots|verify)\.js$|^scripts\/lib\/(build|catalog|changed|cpuBudget|iosSafari|liveChecks)\.js$/, []],
  [/^tests\/e2e\/(shots\.spec|globalSetup|summaryReporter)\.js$/, []],
  [/^src\/(posts|components\/blog|assets\/blog)\/|^src\/pages\/Blog|^src\/lib\/(posts|postMeta)\.js$/, ['a11y', 'layout', 'pages']],
  [/^src\/pages\/(About|Contact)Page\.jsx$|^src\/lib\/contact/, ['a11y', 'layout', 'mobile', 'pages']],
  [/^src\/(components\/projects\/|pages\/ProjectsPage\.jsx$|data\/projects\.js$)/, ['a11y', 'layout', 'pages', 'projects']],
  [/^src\/lib\/(sleeper|fantasySeason|nflPlayers)\.js$|^src\/hooks\/useSleeper|^src\/components\/interests\/Fantasy/, ['football', 'room']],
  [/^src\/(studio|components\/room|components\/interests)\/|^src\/data\/(room\.js|interests\.json|status\.json)$/, ['a11y', 'football', 'layout', 'projects', 'room']],
]

// Spec names for these files, or null for all of them.
export function specsFor(files) {
  const specs = new Set()
  for (const file of files) {
    const own = file.match(/^tests\/e2e\/(\w+)\.spec\.js$/)?.[1]
    const rule = SPEC_RULES.find(([pattern]) => pattern.test(file))
    if (rule) rule[1].forEach((spec) => specs.add(spec))
    else if (own) specs.add(own)
    else return null
  }
  return [...specs].sort()
}
