// Is dist/ the build of the code that's here now? The browser suite and the screenshots test
// dist/, so a forgotten `npm run build` used to test yesterday's site and pass.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
// What a build reads. netlify.toml counts: the build checks its script hashes.
const INPUTS = ['src', 'public', 'vite', 'index.html', 'vite.config.js', 'netlify.toml', 'package-lock.json']

// The newest file or folder under `target` (a folder's time moves when a file is deleted).
function newest(target) {
  const stats = statSync(target)
  let latest = { file: target, time: stats.mtimeMs }
  if (!stats.isDirectory()) return latest
  for (const name of readdirSync(target)) {
    const found = newest(path.join(target, name))
    if (found.time > latest.time) latest = found
  }
  return latest
}

// null when dist/ is current, else why it isn't.
export function buildProblem(root = ROOT) {
  const built = path.join(root, 'dist/index.html')
  if (!existsSync(built)) return 'dist/ has no build'
  const { mtimeMs } = statSync(built)
  const latest = INPUTS.map((input) => path.join(root, input))
    .filter(existsSync)
    .map(newest)
    .reduce((a, b) => (b.time > a.time ? b : a))
  return latest.time > mtimeMs ? `dist/ is older than ${path.relative(root, latest.file)}` : null
}

export function ensureBuild() {
  const problem = buildProblem()
  if (!problem) return
  console.log(`${problem}: building`)
  const build = spawnSync('npx', ['vite', 'build'], { cwd: ROOT, stdio: 'inherit' })
  if (build.status !== 0) process.exit(build.status ?? 1)
}
