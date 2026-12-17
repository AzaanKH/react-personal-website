// Serves the built site (dist/) the way Netlify does, for the browser suite and for
// checking a build on a phone:
//   - a static file wins: /about serves about.html, /blog/<slug> blog/<slug>.html
//   - then netlify.toml's [[redirects]] in order (200 rewrites, 301s)
//   - then dist/404.html with a 404
//   - every response gets netlify.toml's [[headers]], so the real Content-Security-Policy
//     applies (vite preview and `netlify dev` with Vite don't test the built page's CSP)
// Functions (/api/*, /.netlify/functions/*) answer from tests/e2e/fixtures/api.js, or are
// proxied to a deployed site with --api=<url>.
//
//   node scripts/serve-dist.js [--port 4173] [--host 127.0.0.1] [--api fixtures|<url>]
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { fixtureResponse } from '../tests/e2e/fixtures/api.js'
import { matchesPattern, readNetlifyToml } from './lib/netlifyToml.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const DIST = path.join(ROOT, 'dist')

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.glb': 'model/gltf-binary',
  '.wasm': 'application/wasm',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.pdf': 'application/pdf',
}

const isFile = (file) => file.startsWith(DIST) && existsSync(file) && statSync(file).isFile()

// Netlify's lookup for a path: the file itself, then <path>.html, then <path>/index.html.
function staticFile(pathname) {
  const base = path.join(DIST, decodeURIComponent(pathname))
  for (const candidate of [base, `${base}.html`, path.join(base, 'index.html')]) {
    if (isFile(candidate)) return candidate
  }
  return null
}

export function createDistServer({ api = 'fixtures', log = () => {} } = {}) {
  if (!existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/ has no build. Run `npm run build` first.')
  }
  const { redirects, headers } = readNetlifyToml(path.join(ROOT, 'netlify.toml'))

  const headersFor = (pathname) =>
    Object.assign({}, ...headers.filter((rule) => matchesPattern(rule.for, pathname)).map((rule) => rule.values))

  async function answerFunction(req, res, url) {
    if (api === 'fixtures') {
      const { status, body } = fixtureResponse(req.method, url)
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify(body))
    }
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const upstream = await fetch(new URL(url.pathname + url.search, api), {
      method: req.method,
      headers: { 'content-type': req.headers['content-type'] ?? 'application/json' },
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
    })
    res.writeHead(upstream.status, {
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
      'Cache-Control': 'no-store',
    })
    res.end(Buffer.from(await upstream.arrayBuffer()))
  }

  function send(res, status, file, pathname) {
    const body = readFileSync(file)
    res.writeHead(status, {
      ...headersFor(pathname),
      'Content-Type': TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': body.length,
    })
    res.end(body)
  }

  return createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const pathname = url.pathname.replace(/\/+$/, '') || '/'
    try {
      if (pathname.startsWith('/api/') || pathname.startsWith('/.netlify/functions/')) {
        log(`${req.method} ${url.pathname}${url.search} -> function (${api})`)
        return await answerFunction(req, res, url)
      }
      const file = staticFile(pathname)
      if (file) return send(res, 200, file, pathname)
      for (const rule of redirects) {
        if (!matchesPattern(rule.from, pathname)) continue
        const status = rule.status ?? 301
        if (status === 200) return send(res, 200, path.join(DIST, rule.to), pathname)
        res.writeHead(status, { ...headersFor(pathname), Location: rule.to })
        return res.end()
      }
      log(`${req.method} ${url.pathname} -> 404`)
      return send(res, 404, path.join(DIST, '404.html'), pathname)
    } catch (error) {
      log(`${req.method} ${url.pathname} -> 500 ${error.message}`)
      res.writeHead(500, { 'Content-Type': 'text/plain' })
      res.end(String(error))
    }
  })
}

export function lanAddresses() {
  return Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => net.address)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { values } = parseArgs({
    options: {
      port: { type: 'string', default: '4173' },
      host: { type: 'string', default: '127.0.0.1' },
      api: { type: 'string', default: 'fixtures' },
      quiet: { type: 'boolean', default: false },
    },
  })
  const server = createDistServer({ api: values.api, log: values.quiet ? () => {} : (line) => console.log(line) })
  server.listen(Number(values.port), values.host, () => {
    console.log(`Serving dist/ with netlify.toml headers and rewrites (functions: ${values.api})`)
    console.log(`  http://localhost:${values.port}`)
    if (values.host === '0.0.0.0') {
      for (const address of lanAddresses()) console.log(`  http://${address}:${values.port}`)
    }
  })
}
