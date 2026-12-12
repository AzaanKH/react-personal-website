// Small, simplified illustrations for the left display in the desk close-up.
// Draw at the monitor's aspect ratio so type stays legible in perspective.
export function projectScreen(project) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 360
  const ctx = canvas.getContext('2d')
  const { slug, name } = project
  function box(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  function label(text, x, y, size, color = '#fffbf5') {
    ctx.font = `bold ${size}px sans-serif`
    ctx.fillStyle = color
    ctx.fillText(text, x, y, 572)
  }

  const gold = '#ffcc79', green = '#85e5bf', violet = '#bab2ff', coral = '#ff946f'
  const gradient = ctx.createLinearGradient(0, 0, 580, 360)
  gradient.addColorStop(0, '#384469')
  gradient.addColorStop(1, '#17152c')
  box(0, 0, 640, 360, gradient)
  if (slug === 'notchrouter') {
    drawNotch()
  } else if (slug === 'devenv-mcp') {
    box(16, 16, 608, 328, '#122130', 20)
    ;[coral, gold, green].forEach((color,i) => box(40+i*34, 39, 20, 20, color, 10))
    label('> port_list()', 44, 130, 54, green)
    label('3000    node', 44, 198, 50)
    label('DevEnv MCP', 44, 286, 58, gold)
  } else if (slug === 'draft-assistant') {
    label('Draft Assistant', 30, 77, 65)
    const picks = [violet, coral, green, green, gold, violet, coral, green, gold, violet]
    picks.forEach((color,i) => box(30+(i%5)*118, 110+Math.floor(i/5)*82, 104, 70, color, 11))
    label('Pick 2.06', 35, 326, 46, gold)
  } else if (slug === 'start-sit') {
    box(0, 0, 640, 360, '#143d32')
    label('Start / Sit', 31, 80, 71, green)
    label('Williams', 34, 146, 43)
    label('18.7', 482, 146, 43)
    box(34, 165, 535, 29, green, 14)
    label('Cook', 34, 256, 43)
    label('15.6', 482, 256, 43)
    box(34, 275, 446, 29, gold, 14)
  } else if (slug === 'paxos') {
    label('Paxos', 34, 89, 76)
    box(34, 147, 308, 108, '#2e5963', 54)
    box(403, 147, 208, 108, '#4d4353', 54)
    for (const x of [57, 155, 253, 426, 522]) box(x, 168, 66, 66, x < 340 ? green : coral, 33)
    for (let y=114; y<314; y+=39) box(370, y, 6, 21, gold)
    label('Quorum', 78, 319, 48, green)
  } else {
    label(name, 32, 197, 60)
  }
  return canvas

  function drawNotch() {
    const sky = ctx.createLinearGradient(0, 0, 0, 360)
    sky.addColorStop(0, '#5165b5')
    sky.addColorStop(1, '#e68170')
    box(0, 0, 640, 360, sky)
    box(57, -40, 526, 210, '#100f19', 52)
    box(99, 51, 52, 52, gold, 26)
    label('Needs review', 180, 98, 51)
    label(name, 38, 282, 66)
  }
}
