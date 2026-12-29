// Draw directly onto the window texture when the weather or daylight changes.
// The monitor keeps its own wallpaper. No animation loop runs while idle.
// `glow` paints only the city's lights, every one of them on, over black. What stands in front of
// them is black too.
export function paintView({ rect, disc, gradient, polygon, rand, halo }, { season, sky, night, painted, glow }) {
  const lit = glow ? halo : rect
  if (glow) {
    const [box, circle, shape] = [rect, disc, polygon]
    rect = (x, y, w, h) => box(x, y, w, h, '#000')
    disc = (x, y, r) => circle(x, y, r, '#000')
    polygon = points => shape(points, '#000')
  }
  const wet = sky === 'rain'
  const gray = sky !== 'clear'
  const summer = season === 'summer'
  const winter = season === 'winter'
  const hills = {
    winter: ['#accce2','#7398be','#426893'],
    spring: ['#96c8ac','#64998a','#2c756c'],
    summer: ['#87ced2','#469fae','#2d7790'],
    fall: ['#db9561','#b86743','#834756'],
  }[season]
  let top = { summer:'#38b9ec', spring:'#7bcadf', fall:'#ff9864', winter:'#83b1da' }[season]
  if (gray) top = wet ? '#6d819c' : '#a7bfd3'
  const towers = painted === 'anime' && !gray
  if (towers) top = season === 'fall' ? '#ff7d5c' : '#1f7fe0'
  rect(0,0,512,512,gradient(night ? '#161938' : top,night ? '#af7098' : gray ? '#edf7fc' : '#ffefb4'))
  if (night) {
    if (!gray) for (let i=0;i<100;i++) disc(rand()*512,rand()*250,rand()*2,'#e6edff')
    disc(365,108,35,'#fff0c7')
  } else if (!gray && !towers) {
    disc(352,141,62,'#fff7c2')
  }
  if (towers) cumulus()
  else for (let i=0;i<(gray ? 18 : 5);i++) {
    const x=rand()*580-34, y=45+rand()*124
    for (let j=0;j<4;j++) disc(x+j*31,y,16+rand()*22,night ? '#aebce118' : '#fffded55')
  }
  // Rainier and the foothills above Elliott Bay.
  polygon([[0,348],[194,221],[286,173],[327,171],[374,206],[512,263],[512,420],[0,420]],hills[0])
  polygon([[202,217],[286,173],[327,171],[374,206],[415,225],[341,207],[354,227],[304,206],[285,224],[283,202]],'#fff9ed')
  for (let i=1;i<3;i++) {
    const y=218+i*50
    polygon([[0,y-83],[71,y-56],[208,y+8],[308,y-25],[402,y-41],[512,y-6],[512,400],[0,400]],hills[i])
  }
  rect(0,356,512,156,gradient('#acdbe9',summer ? '#078fb2' : '#5889aa'))
  for (let i=0;i<90;i++) rect(rand()*512,358+rand()*154,rand()*71,3,'#ffffff58')
  const ink = winter ? '#273858' : '#2c314c'
  for (let i=0;i<19;i++) {
    const x=i*17-8, y=243+rand()*95+x*.17
    rect(x,y,30,385-y, i%2 ? ink : '#494861')
    if (sky === 'snow') rect(x,y,30,6,'#fff')
    for (let j=0;j<6 && y+10+j*16<380;j++) if (rand()>.36 || glow) lit(x+5,y+6+j*16,9,5,'#ffcd75')
  }
  // Leave the landmark and boat clear of the two vertical mullions.
  polygon([[204,399],[237,165],[225,333],[225,399]],ink)
  polygon([[275,399],[238,165],[255,399]],ink)
  rect(236,79,5,311,ink)
  polygon([[178,173],[211,155],[267,155],[299,173],[256,190],[218,190]],ink)
  lit(201,175,75,6,'#ffca6e')
  if (summer) {
    polygon([[54,430],[102,430],[102,336]],'#fffce1')
    polygon([[109,362],[143,430],[109,430]],'#ff734b')
    polygon([[46,437],[147,437],[131,452],[63,452]],ink)
  } else {
    for (let i=0;i<14;i++) {
      const x=rand()*212+316, y=195+rand()*190
      for (let j=0;j<4;j++) {
        const w=26+j*8, h=y+j*54
        const color = winter ? '#1f5462' : season === 'fall' ? '#c94d1d' : '#396b4a'
        polygon([[x,h],[x-w,h+111],[x+w,h+111]],color)
        if (sky==='snow') polygon([[x,h],[x-w*.49,h+55],[x,h+39],[x+w*.49,h+55]],'#e9f6ff')
      }
    }
  }
  if (glow) return
  if (night) rect(0,0,512,512,gradient('#211c5700','#211c5799'))
  if (sky === 'mist') rect(0,0,512,512,'#dcebf89c')
  if (sky === 'snow' || wet) {
    for (let i=0;i<154;i++) {
      const x=rand()*512, y=rand()*512
      if (wet) polygon([[x,y],[x+2,y],[x-6,y+31],[x-8,y+31]],'#e9fbff91')
      else disc(x,y,rand()*4+1,'#ffffffcf')
    }
  }

  // The anime look's sky: tall summer clouds, lit on one side and flat underneath.
  function cumulus() {
    const [shade, body, light] = night ? ['#3a3f78','#5a5f9e','#8f93cc'] : ['#9dc3ee','#dcecfb','#ffffff']
    for (const [x,y,wide,tall] of [[70,250,105,150],[430,262,130,190],[265,150,62,38]]) {
      for (const [color,dx,dy,size] of [[shade,0,8,1],[body,-5,-2,.93],[light,-13,-11,.74]]) {
        for (let i=0;i<26;i++) {
          const up = (i%13)/12
          const lean = Math.sin(i*2.4)*(1-up*.62)
          disc(x+dx+lean*wide, y+dy-up*tall, (24+15*Math.cos(i*1.7))*size*(1-up*.3)*(wide/110), color)
        }
      }
    }
  }
}
