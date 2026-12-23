// Stops a run that would test an old build (`npx playwright test` straight after an edit).
import { buildProblem } from '../../scripts/lib/build.js'

export default function globalSetup() {
  const problem = buildProblem()
  if (problem) throw new Error(`${problem}. Use \`npm run test:e2e\`, which builds first, or run \`npm run build\`.`)
}
