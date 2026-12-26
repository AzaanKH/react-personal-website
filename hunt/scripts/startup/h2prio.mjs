// One live h2 connection: ask for the big low-urgency file first, then the vendor file; whose bytes come first?
import http2 from 'node:http2'
const s = http2.connect('https://azaankhalfe.netlify.app', { settings: { initialWindowSize: 4 << 20 } }); s.on('connect', () => s.setLocalWindowSize?.(8 << 20))
const t = performance.now(), go = (p, u) => new Promise(r => { const q = s.request({ ':path': p, 'accept-encoding': 'br', priority: 'u=' + u }); let n = 0, a; q.on('data', d => { a ??= performance.now() - t; n += d.length }); q.on('end', () => { console.log(p, 'u' + u, n, 'first', a | 0, 'end', performance.now() - t | 0); r() }) })
await Promise.all([go('/assets/BufferGeometryUtils-CU1mGZg2.js', 4), go('/assets/vendor-DKn_Zdoc.js', 1), go('/assets/index-CGMq0d_5.js', 1)]); s.close()
