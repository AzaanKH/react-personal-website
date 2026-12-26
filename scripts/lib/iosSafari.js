// Drives Safari in the iOS Simulator: `xcrun simctl` for the phone, and `safaridriver` (Apple's
// own, part of macOS) for the page. Used by scripts/ios.js. Needs a Mac with Xcode.
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, rmSync } from 'node:fs'

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

// The iPhone to use: the one asked for, else one that's already on, else a plain "iPhone <n>",
// on the newest iOS that safaridriver can open. Xcode 27 mounts simulators where macOS doesn't
// let safaridriver read, and it then finds "no session hosts" (seen on macOS 26.6 and 27.0, with
// Safari 27.2 and 27.0): https://github.com/joyvuu-dave/comeals-monorepo/issues/330
export function pickPhone(wanted) {
  const { devices } = JSON.parse(simctl('list', 'devices', 'available', '-j'))
  const { runtimes } = JSON.parse(simctl('list', 'runtimes', '-j'))
  const closed = new Set(runtimes.filter(({ bundlePath }) => bundlePath?.includes('/com.apple.security.cryptexd/')).map(({ identifier }) => identifier))
  const phones = Object.entries(devices)
    .filter(([runtime]) => !closed.has(runtime))
    .flatMap(([runtime, list]) => list.map((phone) => ({ ...phone, ios: runtime.match(/iOS-([\d-]+)$/)?.[1].replaceAll('-', '.') })))
    .filter((phone) => phone.ios && phone.name.startsWith('iPhone') && (!wanted || phone.name === wanted || phone.udid === wanted))
    .sort((a, b) => b.ios.localeCompare(a.ios, 'en', { numeric: true }))
  return phones.find((phone) => phone.state === 'Booted')
    ?? phones.find((phone) => phone.ios === phones[0].ios && /^iPhone \d+$/.test(phone.name))
    ?? phones[0]
}

// The whole screen, Safari's bars included, and a way to read a pixel by its share of the width
// and height. sips (part of macOS) turns the PNG into a bitmap, which needs no decoder.
export function screenshot(udid, file) {
  simctl('io', udid, 'screenshot', file)
  const bitmap = `${file}.bmp`
  execFileSync('sips', ['-s', 'format', 'bmp', file, '--out', bitmap], { stdio: 'ignore' })
  const data = readFileSync(bitmap)
  rmSync(bitmap)
  const [start, width, height, bits] = [data.readUInt32LE(10), data.readInt32LE(18), data.readInt32LE(22), data.readUInt16LE(28)]
  const row = Math.ceil((width * bits) / 32) * 4
  return (x, y) => {
    const line = Math.min(Math.abs(height) - 1, Math.floor(y * Math.abs(height)))
    // Bottom row first, unless the height is negative. Blue, green, red.
    const at = start + (height > 0 ? height - 1 - line : line) * row + Math.floor(x * width) * (bits / 8)
    return [data[at + 2], data[at + 1], data[at]]
  }
}

const ELEMENT = 'element-6066-11e4-a52e-4f735466cecf'

export async function openSafari(udid, { port = 4444 } = {}) {
  const driver = spawn('safaridriver', ['-p', String(port)], { stdio: 'ignore' })
  const stop = () => driver.kill()

  async function ask(method, path, body, timeout = 60_000) {
    const response = await fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      body: body && JSON.stringify(body),
      headers: { 'content-type': 'application/json' },
      signal: AbortSignal.timeout(timeout),
    })
    const { value } = await response.json()
    if (value?.error) throw new Error(`${value.error}: ${value.message}`)
    return value
  }

  // A phone that has only just started can take a few tries.
  let session
  for (let tries = 1; !session; tries++) {
    try {
      session = await ask('POST', '/session', {
        capabilities: {
          alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceUDID': udid },
        },
      }, 90_000)
    } catch (error) {
      const off = /remote automation/i.test(error.message)
      if (tries === 15 || off) {
        stop()
        throw new Error(`Safari didn't start: ${error.message}${off ? '\nTurn it on once: sudo safaridriver --enable' : ''}`, { cause: error })
      }
      await sleep(3000)
    }
  }
  const base = `/session/${session.sessionId}`
  const run = (script, ...args) => ask('POST', `${base}/execute/sync`, { script, args })

  async function until(what, script, timeout = 15_000) {
    const end = Date.now() + timeout
    let last
    do {
      last = await run(script).catch((error) => error.message)
      if (last === true) return
      await sleep(150)
    } while (Date.now() < end)
    throw new Error(`${what}: not within ${timeout / 1000}s${last ? ` (${JSON.stringify(last)})` : ''}`)
  }

  const touch = (...actions) => ask('POST', `${base}/actions`, { actions: [{ type: 'pointer', id: 'finger', parameters: { pointerType: 'touch' }, actions }] })

  return {
    version: session.capabilities.browserVersion,
    run,
    until,
    open: (url) => ask('POST', `${base}/url`, { url }),
    back: () => ask('POST', `${base}/back`, {}),
    async tap(selector) {
      const element = await ask('POST', `${base}/element`, { using: 'css selector', value: selector })
      await touch(
        { type: 'pointerMove', duration: 0, origin: { [ELEMENT]: element[ELEMENT] }, x: 0, y: 0 },
        { type: 'pointerDown', button: 0 },
        { type: 'pause', duration: 50 },
        { type: 'pointerUp', button: 0 },
      )
      await ask('DELETE', `${base}/actions`)
    },
    async drag([x, y], [toX, toY]) {
      await touch(
        { type: 'pointerMove', duration: 0, x, y },
        { type: 'pointerDown', button: 0 },
        { type: 'pointerMove', duration: 400, x: toX, y: toY },
        { type: 'pointerUp', button: 0 },
      )
      await ask('DELETE', `${base}/actions`)
    },
    async close() {
      await ask('DELETE', base, undefined, 10_000).catch(() => {})
      stop()
    },
  }
}
