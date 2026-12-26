// Fast reopen, close mid-load, failed and truncated .glb, context lost while open. Metal GPU, no throttle.
import { start, BASE } from './lib.js'
import { readFileSync } from 'node:fs'
const s = await start({ gpu: true }), { page } = s, out = {}
const P = '/room/models/'; let mode = null
const body = f => readFileSync(process.env.SITE + '/public' + P + f)
await page.route(u => u.pathname.startsWith(P) && !u.pathname.includes('-shelf'), async r => {
  if (mode === 'fail') return r.abort('failed')
  if (mode === 'cut') { const b = body(new URL(r.request().url()).pathname.split('/').pop()); return r.fulfill({ status: 200, contentType: 'model/gltf-binary', body: b.subarray(0, b.length >> 1) }) }
  if (mode === 'slow') await new Promise(f => setTimeout(f, 900))
  return r.fallback()
})
await page.goto(BASE + '/room'); await page.locator('canvas.loaded').waitFor(); await page.waitForTimeout(1500)
const go = id => page.evaluate(h => { location.hash = h }, id), shut = async () => { await page.keyboard.press('Escape'); await page.locator('dialog').waitFor({ state: 'detached' }) }
const ready = () => page.locator('dialog [data-status=ready]').waitFor({ timeout: 15000, state: 'attached' })
const made = async () => (await page.evaluate(() => __gpu.read())).ctxMade
const state = () => page.evaluate(() => { const d = document.querySelector('dialog'); return { status: d.querySelector('[data-status]')?.dataset.status ?? null, canvases: d.querySelectorAll('canvas').length, note: d.querySelector('.room-stage-note')?.textContent ?? null, still: !!d.querySelector('.room-stage--still img,.room-photo-frame'), turn: !!d.querySelector('[aria-label="Turn left"]') } })
await go('ps4'); await ready(); await page.waitForTimeout(400); await page.screenshot({ path: `shot-${process.env.TAG}-ps4.png` }); await shut()
mode = 'slow'; await go('wii'); await page.waitForTimeout(800); await page.screenshot({ path: `shot-${process.env.TAG}-loading.png` }); await ready(); await page.waitForTimeout(300); await page.screenshot({ path: `shot-${process.env.TAG}-wii.png` }); await shut()
for (let i = 0; i < 8; i++) { await go('switch'); await page.waitForTimeout(340 + i * 90); await shut() }
out.midLoad = { made: await made() }; await go('switch'); await ready(); out.midLoad.after = await state(); await page.waitForTimeout(1200); await shut()
mode = null; for (let i = 0; i < 12; i++) { await go('ps5'); await page.waitForTimeout(i % 3 * 180); await shut() } await go('ps5'); await ready(); out.quick = { ...await state(), made: await made() }; await shut()
for (const m of ['fail', 'cut']) for (const id of ['ds', 'helmet']) { mode = m; await go(id); await page.waitForTimeout(1300); out[m + ' ' + id] = await state(); await shut(); mode = null; await go(id); await ready(); out[m + ' ' + id + ' retry'] = (await state()).status; await shut() }
for (const id of ['minions', 'xbox360']) for (const restore of [false, true]) { await go(id); await ready(); const before = await made()
  await page.evaluate(r => { const e = document.querySelector('dialog canvas').getContext('webgl2').getExtension('WEBGL_lose_context'); e.loseContext(); if (r) setTimeout(() => e.restoreContext(), 100) }, restore); await page.waitForTimeout(500); const k = `lost ${id}${restore ? ' restored' : ''}`
  out[k] = await state(); await shut(); await go(id); await ready(); await page.waitForTimeout(200); out[k + ' next'] = { status: (await state()).status, newContexts: await made() - before }; if (restore) await page.screenshot({ path: `shot-${process.env.TAG}-relit-${id}.png` }); await shut() }
out.room3d = !(await page.locator('.model-poster').count())
console.log(process.env.SITE); for (const [k, v] of Object.entries(out)) console.log(' ', k, JSON.stringify(v)); await s.stop()
