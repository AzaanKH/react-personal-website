import { paintView } from './studioWindow'

// Artwork for the window and the TV, in texture coordinates.
export function paint(kind, view) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  let seed = 717
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function disc(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function polygon(points, color) {
    c.fillStyle = color
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.fill()
  }
  function gradient(top, bottom) {
    const g = c.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, top)
    g.addColorStop(1, bottom)
    return g
  }
  // A light, and the glow around it.
  function halo(x, y, w, h, color) {
    c.shadowColor = color
    c.shadowBlur = 40
    for (let i = 0; i < 3; i++) rect(x, y, w, h, color)
    c.shadowColor = 'transparent'
  }
  if (kind === 'skyline') {
    paintView({ rect, disc, gradient, polygon, rand, halo }, view)
  } else if (kind === 'shade') {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    for (const t of [0, .25, .5, .75, 1]) g.addColorStop(t, `rgba(255,255,255,${(1 - t * t) ** 3})`)
    rect(0, 0, 512, 512, g)
  } else if (kind === 'game') {
    rect(0, 0, 512, 512, gradient('#281443','#b23981'))
    const pixels = ['00100000100','00010001000','00111111100','01101110110','11111111111','10111111101','10100000101','00011011000']
    pixels.forEach((row, y) => [...row].forEach((v, x) => {
      if (v === '1') rect(91 + x * 30, 120 + y * 30, 30, 30, '#faff93')
    }))
    for (let i = 0; i < 5; i++) rect(0, 394 + i * 27, 512, 4, '#ff7adf')
  } else {
    rect(0,0,512,512,gradient('#fc9275','#fff9b8'))
    disc(351,156,82,'#fff8d0')
    for (let i = 0; i < 3; i++) {
      const y = 225 + i * 44
      polygon([[0, y], [127, y - 69], [202, y - 43], [300, y + 14], [452,y-48], [512,y-6], [512,512], [0,512]],
        ['#f59468','#ca6c68','#944f6a'][i])
    }
    for (let i = 0; i < 30; i++) {
      const x = rand() * 512
      const y = 280 + rand() * 175
      rect(x, y, 45, 280, i < 15 ? '#764565' : '#42335b')
      for (let j = 0; j < 10; j++) if (rand() > .4) rect(x+6, y+9+j*18, 20, 6, '#ffc577')
    }
    const ink = '#382e4a'
    polygon([[147,510],[176,182],[193,510]],ink)
    polygon([[154,510],[177,288],[213,510]],ink)
    rect(172, 74, 5, 128, ink)
    polygon([[115,168],[152,150],[198,150],[237,168],[190,188],[158,188]],ink)
    rect(142,171,65,6,'#ffc684')
  }
  return canvas
}
