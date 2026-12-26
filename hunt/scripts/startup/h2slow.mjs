// Contention on a slow reader (about 200 KB/s): does Netlify's edge honour urgency?
import http2 from 'node:http2'
const s = http2.connect('https://azaankhalfe.netlify.app'); const t = performance.now(); const qs = []
const go = (p, u) => new Promise(r => { const q = s.request({ ':path': p, 'accept-encoding': 'br', priority: 'u=' + u }); let n = 0; q.on('readable', () => {}); qs.push({ q, p, u, add: k => n += k }); q.on('end', () => { console.log('u' + u, p.slice(8, 20), n, 'end', performance.now() - t | 0); r() }) })
const iv = setInterval(() => { for (const x of qs) { const d = x.q.read(); if (d) x.add(d.length) } }, 100)
await Promise.all([go('/assets/BufferGeometryUtils-CU1mGZg2.js', 4), go('/assets/camera-CZICD3r2.js', 4), go('/assets/vendor-DKn_Zdoc.js', 1), go('/assets/index-CGMq0d_5.js', 1)]); clearInterval(iv); s.close()
