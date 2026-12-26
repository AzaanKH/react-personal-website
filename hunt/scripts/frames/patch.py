import re
p='copy/src/studio/lookRenderer.js'; s=open(p).read()
s=s.replace("""    render(camera, width, near, inside) {
      if (look === 'clay') return renderer.render(scene, camera)
""","""    // Only what moves by itself: the backdrop, over the room as last drawn.
    breathe() {
      if (!settled || look === 'clay' || look === 'pixel' || built[look].step) return false
      const { page, uniforms } = kit
      const now = performance.now()
      const passed = Math.min(.25, (now - last) / 1000)
      last = now
      pace = T.MathUtils.clamp(pace + (moving ? passed : -passed) / .7, 0, 1)
      clock += passed * pace
      uniforms.time.value = Math.floor(clock * 12) / 12
      page.material = material()
      renderer.setRenderTarget(null)
      renderer.render(page, kit.camera)
      return true
    },
    render(camera, width, near, inside) {
      if (look === 'clay') return renderer.render(scene, camera)
""",1)
open(p,'w').write(s)
p='copy/src/studio/camera.js'; s=open(p).read()
s=s.replace("""    idleLast = now
    draw()
  }""","""    idleLast = now
    if (!VARIANT.includes('b') || !looks.breathe()) draw()
  }""",1)
s=s.replace("""  function idle(now) {
    const rate = looks.lively
""","""  function idle(now) {
    const rate = looks.lively
    if (VARIANT.includes('t') && rate && rate < 60 && looks.scenic) {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => { if (idleFrame) idleFrame = requestAnimationFrame(idle) }, 1000 / rate - 12)
      idleFrame = 1
      if (flying || peekFrame || screenFrame) return
      idleLast = now
      if (!VARIANT.includes('b') || !looks.breathe()) draw()
      return
    }
""",1)
s=s.replace("export function mountRoom","const VARIANT = new URLSearchParams(location.search).get('v') ?? ''\nlet idleTimer\nexport function mountRoom",1)
# timing probe
s=s.replace("  looks.set(look)\n  illuminate()\n  attach()","  looks.set(look)\n  illuminate()\n  attach()\n  window.__room = { draw, renderer, looks, current, target, get size() { return [width, height, renderer.domElement.width, renderer.domElement.height] } }",1)
open(p,'w').write(s)
