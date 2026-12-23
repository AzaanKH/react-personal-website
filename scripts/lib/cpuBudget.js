// Keeps local test runs from taking the whole machine. Under WSL2 the Linux VM gets every
// host thread, so a run that keeps all its CPUs busy (headless WebKit drawing the Room's 3D
// scene does) pins Windows at 100%. Pinning this process to some of the CPUs caps it: what
// it starts (Playwright workers, browsers, Vitest, Vite) inherits the pin, and the VM's
// other CPUs stay idle, which costs Windows nothing. It also runs at a lower priority, so
// anything else inside WSL (an editor, a dev server) comes first.
//
// E2E_CPUS=<n> sets the number of CPUs (default: half of them, at least 2); E2E_CPUS=all
// turns the cap off. Never applied in CI. The pin needs Linux's taskset; elsewhere the run
// only starts that many workers.
import { execFileSync } from 'node:child_process'
import os from 'node:os'

const total = os.availableParallelism()

export function cpuBudget() {
  if (process.env.CI || process.env.E2E_CPUS === 'all') return total
  const asked = Number(process.env.E2E_CPUS)
  return Math.min(total, Number.isInteger(asked) && asked > 0 ? asked : Math.max(2, Math.floor(total / 2)))
}

// Returns the number of CPUs this process should use from now on, and so how many workers fit.
export function applyCpuBudget() {
  // Children inherit the pin and the priority, so only the first process in a run applies them.
  if (process.env.E2E_CPU_BUDGET_APPLIED) return Number(process.env.E2E_CPU_BUDGET_APPLIED)
  const cpus = cpuBudget()
  pin(cpus)
  process.env.E2E_CPU_BUDGET_APPLIED = String(cpus)
  return cpus
}

function pin(cpus) {
  if (cpus >= total) return
  try {
    os.setPriority(10)
  } catch {
    // Not allowed here: the CPU pin still applies.
  }
  if (process.platform !== 'linux') return
  try {
    // -a: every thread of this process, so whichever one starts a child passes the pin on.
    execFileSync('taskset', ['-a', '-p', '--cpu-list', `0-${cpus - 1}`, String(process.pid)], { stdio: 'ignore' })
  } catch {
    // No taskset, or refused: the number of workers still holds it down.
  }
}
