// h2 + brotli-5 static server with an app-level link model: RTT delay, one shared token bucket,
// and either RFC 9218 urgency ordering (prio) or fair round robin (fair).
import http2 from 'node:http2'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'
const HERE = import.meta.dirname
const { readNetlifyToml, matchesPattern } = await import(HERE + '/repo/scripts/lib/netlifyToml.js')
const { fixtureResponse } = await import(HERE + '/repo/tests/e2e/fixtures/api.js')
const T = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.woff2':'font/woff2','.glb':'model/gltf-binary','.mp4':'video/mp4' }
export async function start({ dist = HERE + '/repo/dist', port = 0, rtt = 0, kbps = 0, prio = true, fault } = {}) {
  const { headers } = readNetlifyToml(path.join(dist, '../netlify.toml'))
  const cache = new Map(), log = [], q = []
  let t0 = Date.now(), seen = new WeakSet(), timer = null, last = 0, credit = 0
  const pump = () => {
    const now = performance.now(); credit = Math.min(credit + (now - last) * kbps / 8, 6000 * Math.max(1, kbps / 1600)); last = now
    while (q.length && credit > 0) {
      let i = 0; if (prio) for (let k = 1; k < q.length; k++) if (q[k].u < q[i].u) i = k
      const j = q.splice(i, 1)[0]; if (j.s.destroyed) continue
      const n = Math.min(1400, j.b.length - j.o); j.s.write(j.b.subarray(j.o, j.o + n)); j.o += n; credit -= n
      if (j.o >= j.b.length) { j.s.end(); j.l.end = Date.now() - t0 } else prio ? q.unshift(j) : q.push(j)
    }
    if (!q.length) { clearInterval(timer); timer = null }
  }
  const srv = http2.createSecureServer({ key: fs.readFileSync(HERE + '/key.pem'), cert: fs.readFileSync(HERE + '/cert.pem') })
  srv.on('sessionError', () => {}); srv.on('stream', (s, h) => {
    s.on('error', () => {})
    const u = new URL(h[':path'], 'https://x'), p = u.pathname; const first = !seen.has(s.session); seen.add(s.session)
    const urg = Number(/u=(\d)/.exec(h.priority ?? '')?.[1] ?? 3)
    const l = { p, u: urg, at: Date.now() - t0 }; log.push(l)
    setTimeout(async () => {
      if (s.destroyed) return
      const f = fault?.(p); if (f === 'stall') return; if (f === 'fail') return s.close(2)
      if (f > 0) await new Promise(r => setTimeout(r, f))
      const hd = Object.assign({}, ...headers.filter(r => matchesPattern(r.for, p)).map(r => r.values)); for (const k in hd) { hd[k.toLowerCase()] = hd[k]; if (k !== k.toLowerCase()) delete hd[k] }
      let body, st = 200, type
      if (p.startsWith('/api/')) { const r = fixtureResponse(h[':method'], u); body = zlib.gzipSync(JSON.stringify(r.body)); st = r.status; type = 'application/json'; hd['content-encoding'] = 'gzip' }
      else {
        const file = [p, p + '.html', p + '/index.html'].map(x => path.join(dist, x)).find(x => fs.existsSync(x) && fs.statSync(x).isFile()) ?? (st = 404, dist + '/404.html')
        type = T[path.extname(file)] ?? 'application/octet-stream'
        if (!cache.has(file)) { const raw = fs.readFileSync(file); cache.set(file, /text|json|svg|gltf/.test(type) ? [zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }), 'br'] : [raw]) }
        const [b, enc] = cache.get(file); body = b; if (enc) hd['content-encoding'] = enc
      }
      l.bytes = body.length; if (s.destroyed) return
      s.respond({ ':status': st, 'content-type': type, 'content-length': body.length, ...hd })
      if (!kbps) { s.end(body); l.end = Date.now() - t0; return }
      q.push({ s, b: body, o: 0, u: urg, l }); if (!timer) { last = performance.now(); timer = setInterval(pump, 4) }
    }, first ? rtt * 3 : rtt)
  })
  await new Promise(r => srv.listen(port, '127.0.0.1', r))
  return { url: 'https://localhost:' + srv.address().port, log, reset() { log.length = 0; t0 = Date.now(); q.length = 0 }, close: () => srv.close() }
}
