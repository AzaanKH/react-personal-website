// README and the agent docs (CLAUDE.md, AGENTS.md, the area guides, the verify skill) name files and npm scripts that
// agents then go looking for, and they go stale when code moves without them. This fails
// when a named file or script no longer exists, so the doc is fixed in the same change.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RULES = readdirSync(path.join(ROOT, '.claude/rules')).map((file) => `.claude/rules/${file}`)
const DOCS = ['README.md', 'CLAUDE.md', 'AGENTS.md', '.claude/skills/verify/SKILL.md', ...RULES]
// Where a bare file name (`Navigation.jsx`) or a src-relative path (`lib/sun.js`) may live.
const SEARCH_ROOTS = ['src', 'netlify', 'vite', 'tests', 'scripts', 'public', '.github', '.claude']

function filesUnder(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === 'node_modules' ? [] : filesUnder(full)
    return [path.relative(ROOT, full).split(path.sep).join('/')]
  })
}

const KNOWN_FILES = SEARCH_ROOTS.flatMap((dir) => filesUnder(path.join(ROOT, dir)))

// `src/lib/sun.js`, `lib/sun.js`, `Navigation.jsx`, `netlify.toml`. Skips placeholders
// (<slug>), globs, URLs and build output, which don't exist in a checkout.
const PATH_TOKEN = /`([\w./-]+\.(?:js|jsx|mjs|json|css|html|toml|md|mdx|yml|yaml|glb|pdf))`/g
const SKIP = /^(\/|dist\/|node_modules\/|test-results\/|playwright-report\/|https?:)|[<>*{}]/

function resolves(token) {
  if (existsSync(path.join(ROOT, token))) return true
  return KNOWN_FILES.some((file) => file === token || file.endsWith(`/${token}`))
}

const docs = DOCS.filter((doc) => existsSync(path.join(ROOT, doc)))
const scripts = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).scripts

describe.each(docs)('%s', (doc) => {
  const text = readFileSync(path.join(ROOT, doc), 'utf8')

  it('names only files that exist', () => {
    const tokens = [...new Set([...text.matchAll(PATH_TOKEN)].map((match) => match[1]))]
    const missing = tokens.filter((token) => !SKIP.test(token) && !resolves(token))
    expect(missing, `${doc} names files that are gone; update the doc`).toEqual([])
  })

  it('names only npm scripts that exist', () => {
    const named = [...new Set([...text.matchAll(/npm run ([\w:-]+)/g)].map((match) => match[1]))]
    expect(named.filter((name) => !scripts[name]), `${doc} names npm scripts package.json doesn't have`).toEqual([])
  })
})
