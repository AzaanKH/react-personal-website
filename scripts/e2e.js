// `npm run test:e2e`: the browser suite, on a build of the code that's here now. Builds only
// when dist/ is out of date. Arguments go to Playwright:
//   npm run test:e2e -- room.spec.js -g "deep link" --project=desktop-chromium
import { spawnSync } from 'node:child_process'
import { applyCpuBudget } from './lib/cpuBudget.js'
import { ensureBuild } from './lib/build.js'

applyCpuBudget()
ensureBuild()
const run = spawnSync('npx', ['playwright', 'test', ...process.argv.slice(2)], { stdio: 'inherit' })
process.exit(run.status ?? 1)
