import { paintView } from './studioWindow'

// Artwork for the window, wall prints, TV and monitor, in texture coordinates.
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
  if (kind === 'skyline') {
    paintView({ rect, disc, gradient, polygon, rand }, view)
  } else if (kind === 'shade') {
    const g = c.createRadialGradient(256, 256, 0, 256, 256, 256)
    for (const t of [0, .25, .5, .75, 1]) g.addColorStop(t, `rgba(255,255,255,${(1 - t * t) ** 3})`)
    rect(0, 0, 512, 512, g)
  } else if (kind === 'stream') {
    // A miniature stream with an original landscape and chat column.
    rect(0,0,512,512,'#171526')
    rect(0,0,512,27,'#60379b')
    rect(12,40,383,348,gradient('#6ecceb','#fce6a5'))
    disc(277,131,46,'#fff5bc')
    for (let i=0;i<3;i++) {
      const y=184+i*55
      polygon([[12,y],[110,y-83],[175,y-12],[291,y-58],[395,y+6],[395,388],[12,388]],
        ['#5f8891','#5a9957','#81bc51'][i])
    }
    polygon([[148,388],[249,388],[211,273],[227,244],[205,244],[167,282]],'#ffda77')
    for (let i=0;i<19;i++) {
      const x = rand()*87+(i%2 ? 19 : 296)
      const y=230+rand()*120
      polygon([[x,y-55],[x-15,y+14],[x+15,y+14]],'#24584a')
      rect(407,48+i*23,28,8,['#ea87da','#83c7fa','#c9a1ff'][i%3])
      rect(439,48+i*23,rand()*43+23,8,'#f5efe4')
    }
    for (let i=0;i<4;i++) rect(13+i*99,410,85,76,['#ac6a98','#c38d47','#526293','#748240'][i])
  } else if (kind === 'code') {
    rect(0, 0, 512, 512, '#152036')
    rect(0, 0, 512, 35, '#35415b')
    for (let i = 0; i < 3; i++) disc(18 + 16 * i, 17, 5, ['#ff876c','#ffbf62','#8cd0bb'][i])
    rect(0, 35, 95, 477, '#202d43')
    for (let row = 0; row < 17; row++) {
      const y = 64 + row * 25
      rect(14, y, rand() * 40 + 22, 7, '#647d99')
      let x = 113 + (row % 5) * 19
      for (let j = 0; j < 2 + rand() * 4; j++) {
        const w = 14 + rand() * 68
        rect(x, y, w, 10, ['#ed8e70','#87dacf','#fcc287','#aaa2ff','#f8f6ef'][(j + row) % 5])
        x += w + 12
      }
    }
  } else if (kind === 'print') {
    rect(0, 0, 512, 512, '#fff4d8')
    disc(258, 204, 148, '#e66737')
    for (let i = 0; i < 5; i++) {
      const y = 280 + i * 43
      polygon([[0, y], [164, y - 65], [305, y + 30], [512, y - 97], [512,512],[0,512]],
        ['#cb7344','#ad4a31','#774138','#303844','#172937'][i])
    }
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
