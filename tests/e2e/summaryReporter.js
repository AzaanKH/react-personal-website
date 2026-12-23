// In CI, writes each job's slowest, flaky and failed tests to the run's summary page, and
// marks each flaky test with an annotation that `npm run health` counts. Quiet elsewhere.
import { appendFileSync } from 'node:fs'

const SLOWEST = 8
const seconds = (ms) => `${Math.round(ms / 1000)}s`
const cell = (value) => value.replace(/\|/g, '\\|')

export default class SummaryReporter {
  onBegin(config, suite) {
    this.suite = suite
  }

  onEnd() {
    if (!process.env.GITHUB_STEP_SUMMARY) return
    const tests = this.suite
      .allTests()
      .filter((test) => test.results.length && test.outcome() !== 'skipped')
      .map((test) => ({
        name: test.titlePath().slice(1).filter(Boolean).join(' › '),
        outcome: test.outcome(),
        time: Math.max(...test.results.map((result) => result.duration)),
      }))
      .sort((a, b) => b.time - a.time)
    const flaky = tests.filter((test) => test.outcome === 'flaky')
    const failed = tests.filter((test) => test.outcome === 'unexpected')

    // Annotations end at a line break, and "%" starts an escape.
    for (const test of flaky) console.log(`::warning title=Flaky test::${test.name.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`)

    const list = (title, found) => (found.length ? [`**${title}**`, '', ...found.map((test) => `- ${test.name}`), ''] : [])
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        `### ${tests.length} browser tests, ${failed.length} failed, ${flaky.length} passed only on a retry`,
        '',
        ...list('Failed', failed),
        ...list('Passed only on a retry', flaky),
        '| Slowest | Time |',
        '|---|---|',
        ...tests.slice(0, SLOWEST).map((test) => `| ${cell(test.name)} | ${seconds(test.time)} |`),
        '',
        '',
      ].join('\n'),
    )
  }

  printsToStdio() {
    return false
  }
}
