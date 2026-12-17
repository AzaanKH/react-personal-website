// Puts the production build on your network so a real phone can open it:
//   npm run phone                 build, then serve on 0.0.0.0:4173
//   npm run phone -- --no-build   serve the existing dist/
// Functions are proxied to the live site (PHONE_API to change it), so the phone sees real
// Steam, weather, reading and finisher data without local keys. The contact form posts to
// the live site too, whose same-origin check rejects it: don't test sending from here.
//
// To debug what the phone shows: Safari on a Mac (Develop menu > your iPhone) for iOS,
// chrome://inspect on a desktop Chrome for Android.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { createDistServer, lanAddresses } from './serve-dist.js'

const { values } = parseArgs({
  options: {
    build: { type: 'boolean', default: true },
    port: { type: 'string', default: '4173' },
  },
  allowNegative: true,
})

if (values.build) {
  const build = spawnSync('npx', ['vite', 'build'], { stdio: 'inherit' })
  if (build.status !== 0) process.exit(build.status ?? 1)
}

const api = process.env.PHONE_API ?? 'https://azaankhalfe.netlify.app'
const port = Number(values.port)

const isWsl = (() => {
  try {
    return /microsoft/i.test(readFileSync('/proc/version', 'utf8'))
  } catch {
    return false
  }
})()

createDistServer({ api }).listen(port, '0.0.0.0', () => {
  console.log(`\nProduction build on port ${port} (functions proxied to ${api})`)
  console.log(`  this machine: http://localhost:${port}`)
  for (const address of lanAddresses()) console.log(`  on the network: http://${address}:${port}`)
  if (isWsl) {
    console.log(`
WSL: a phone can't reach WSL's own address unless WSL shares the Windows network.
  Either set networkingMode=mirrored under [wsl2] in %UserProfile%\\.wslconfig and run
  \`wsl --shutdown\`, then use the Windows PC's Wi-Fi IP (ipconfig) with port ${port};
  or forward the port from an admin PowerShell:
    netsh interface portproxy add v4tov4 listenport=${port} listenaddress=0.0.0.0 connectport=${port} connectaddress=<WSL IP above>
  Windows Firewall must allow inbound TCP ${port} on private networks either way.`)
  }
  console.log('\nThe phone and this computer must be on the same Wi-Fi. Ctrl+C to stop.')
})
