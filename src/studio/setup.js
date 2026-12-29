import { BoxGeometry, ExtrudeGeometry, Shape, TorusGeometry } from 'three'
import { objectsOnWall } from '../data/room'
import { projectScreens } from './framing'
import { titles } from './shelfLayout'
import { studioFloor } from './studioDecor'

const wallMounted = ['start-sit', 'paxos'].map(slug => ({ slug, ...projectScreens[slug] }))
const ivory = '#fff4dc'
const ash = '#e1d1bf'
const dark = '#282532'
const walnut = '#754536'
const green = '#9dbc36'

// Left wall has three high windows. The bookcase below faces along +X.
// The rear wall breaks at the TV alcove, with a short cutaway of the eaves.
export function buildSetup(parts, setWall, palette, season) {
  const { box, panel, ball, plant, add } = parts
  const [wall, plaster, trim, , , accent, pop] = palette
  setWall('left')
  box(-4.14,2.6,.05,.22,5.24,6.53,wall,.045)
  box(-4.14,5.23,.05,.27,.11,6.57,trim,.03)
  box(-4.14,2.59,3.26,.27,5.24,.14,trim,.03)
  box(-4, .14,.02,.14,.24,6.41,ivory)
  // Keep the sill above the plant and keepsakes, including their hover lift.
  const sill = 3.27
  const bottom = sill + .08
  const top = 4.91
  const center = (bottom + top) / 2
  const height = top - bottom
  box(-4,center,.02,.12,height+.1,5.81,trim,.025)
  panel('window',-3.92,center,.02,5.65,height-.02,Math.PI/2)
  for (const z of [-2.81,-.94,.98,2.85]) box(-3.86,center,z,.14,height+.1,.12,ivory,.015)
  for (const y of [bottom,top]) box(-3.85,y,.02,.18,.1,5.82,ivory,.015)
  for (let i=0;i<4;i++) box(-3.79,top-.1-i*.067,.02,.13,.048,5.74,ash,.013)
  box(-3.82,sill,.02,.45,.105,5.99,ivory,.02)
  setWall('back')
  box(-1.85,2.6,-3.2,4.8,5.24,.21,plaster,.035)
  box(-1.85,5.23,-3.2,4.82,.11,.27,trim,.028)
  box(-1.85,.14,-3.04,4.8,.24,.14,ivory)
  // The underside and exposed edge of the sloping ceiling.
  const slope = -.36
  const beam = (z,depth,color) => add(new BoxGeometry(4.04,.16,depth).rotateZ(slope),2.36,4.52,z,color)
  beam(-2.81,1.01,ivory)
  beam(-2.27,.12,trim)
  box(2.36,1.9,-3.2,3.79,3.83,.2,ivory)
  const gable = new Shape()
  gable.moveTo(0,0)
  gable.lineTo(0,1.41)
  gable.lineTo(3.74,0)
  add(new ExtrudeGeometry(gable, { depth: .2, bevelEnabled: false }),.48,3.8,-3.3,ivory)
  box(.48,2.57,-2.68,.14,5.14,1.11,ivory,.019)
  box(4.18,1.91,-2.68,.14,3.82,1.11,ivory,.019)
  for (let i=0;i<28;i++) {
    const x = -3.9+i*.158
    const y = 5.04-.32*Math.sin(Math.PI*i/27)
    if (season === 'spring') {
      ball(x,y,-2.95,.17,.12,.14,i%3 ? '#478645' : green,i)
      if (!(i%3)) ball(x,y-.14,-2.93,.11,.14,.1,'#ffa8c9')
    } else {
      box(x,y,-2.95,.17,.022,.018,walnut)
      if (!(i%2)) ball(x,y-.072,-2.95,.065,.079,.065,'#ffe69a',0,0,true)
    }
  }
  setWall('media')
  box(2.33,.1,-2.57,3.68,.18,1.04,ivory,.018)
  box(2.33,.52,-2.98,3.6,.87,.15,ash)
  box(2.33,1,-2.56,3.76,.17,1.16,ivory,.019)
  box(2.33,1.12,-2.47,1.76,.08,.48,dark,.04)
  box(2.33,1.26,-2.55,.38,.27,.19,dark)
  setWall('tv')
  box(2.33,2.26,-2.56,3.3,1.92,.13,dark,.047)
  panel('game',2.33,2.26,-2.48,3.16,1.76)
  ball(3.84,1.338,-2.48,.021,.021,.021,'#ff5546',0,0,true)
  setWall('consoles')
  cabinet(parts, setWall)
  setWall('shelves')
  bookcase(parts, setWall)
  wallScreens(parts, setWall)
  setWall('desk')
  workstation(parts, pop, setWall)
  setWall('chair')
  officeChair(parts)
  setWall('foreground')
  if (season && season !== 'original') studioFloor(season, parts, setWall)
  else plant(3,.02,.16,.97,accent)
}

function bookcase({ box, ball, cylinder, plant, shade }, setWall) {
  box(0,1.12,-.34,4.06,2.22,.11,'#ba9d83')
  for (const x of [-2,2]) box(x,1.11,0,.09,2.2,.78,ivory,.018)
  for (const y of [.12,1.02,2.18]) box(0,y,0,4.12,.11,.82,ivory,.019)
  box(0,1.6,0,.08,1.06,.78,ivory,.014)
  box(-.47,.57,0,.054,.8,.74,ivory,.012)
  for (const { item, x, y, width, height } of titles) {
    setWall(item.id)
    const color = item.spine?.bg ?? (item.trilogy ? dark : '#423744')
    box(x,y,item.book ? .02 : .26,width,height,item.book ? .6 : .12,color,.012)
  }
  setWall('shelves')
  shade(.53,1.078,.08,1.08,.8)
  shade(1.47,1.078,.07,1,.79)
  // Small built-in silhouettes stay available while the detailed models load.
  setWall('cap')
  ball(.53,1.33,.03,.37,.25,.32,'#192942')
  ball(.53,1.12,.29,.36,.04,.25,green)
  ball(.53,1.58,.03,.035,.027,.035,green)
  box(.53,1.34,.35,.19,.09,.016,ivory,.012)
  setWall('helmet')
  box(1.47,1.14,.026,.84,.1,.62,dark,.026)
  box(1.47,1.56,.04,.73,.71,.59,'#47472c',.142)
  box(1.47,1.61,.334,.678,.389,.141,dark,.063)
  box(1.47,1.61,.39,.62,.287,.114,'#e89426',.068)
  box(1.41,1.684,.448,.32,.023,.015,'#ffdc79')
  box(1.47,1.405,.393,.223,.144,.084,'#666343',.023)
  setWall('shelves')
  plant(-1.7,2.24,0,.42,'#c46440')
  shade(.12,2.241,.03,3.5,.78,.38)
  cylinder(1.8,2.45,0,.16,.129,.44,'#c35636')
  for (let i=-1;i<=1;i++) cylinder(1.8+i*.067,2.66,0,.019,.019,.38+i*.081,walnut)
}

// Two of the projects' screens, on the tall side of the wall above the desk.
function wallScreens({ box, screen }, setWall) {
  for (const { slug, x, y, width, height } of wallMounted) {
    setWall('screen-' + slug)
    box(x,y,-3,width+.11,height+.11,.1,'#221d29',.035)
    screen(slug)
  }
}

// The two panels share a central post. Bring their outer edges forward to
// echo the shallow V in the photos, leaving space below for the desk mat.
function workstation({ box, add, cylinder, ball, screen, shade }, pop, setWall) {
  const center = -1.76
  shade(center,.03,-2,5.41,3.6)
  box(center,1.41,-2.03,4.14,.144,1.91,walnut,.045)
  box(center,1.364,-1.084,4.08,.048,.033,'#4a2926')
  for (const x of [-3.69,.17]) {
    for (const z of [-2.79,-1.25]) box(x,.68,z,.079,1.35,.079,'#858488',.014)
    box(x,.065,-2.02,.083,.083,1.64,'#858488',.013)
  }
  box(center,1.5,-2.54,.57,.058,.45,dark,.018)
  cylinder(center,1.99,-2.63,.054,.054,.98,dark)
  for (const side of [-1,1]) {
    const x=center+.96*side, a=-side*.29
    add(new BoxGeometry(1.09,.107,.126).rotateZ(.44*side),center+.457*side,2.217,-2.57,dark)
    box(x,2.49,-2.464,.15,.15,.39,dark,.032)
    const slug=side<0 ? 'draft-assistant' : 'devenv-mcp'
    setWall('screen-' + slug)
    box(x,2.52,-2.25,1.97,1.14,.087,dark,.035,a)
    screen(slug)
    setWall('desk')
  }
  box(center,1.496,-1.738,3.92,.023,1.236,'#3d3032',.011)
  setWall('keyboard')
  // RGB backplate and dark keycaps.
  box(-1.94,1.545,-1.978,1.54,.073,.444,dark,.019)
  for (let i=0;i<15;i++) {
    const x=-2.63+i*.099
    box(x,1.588,-1.978,.1,.01,.401,['#b473ff','#dd85fb','#ff90b6','#ffcb82'][Math.floor(i/4)],0,0,true)
    for (let j=0;j<4;j++) {
      if (j===3 && i>2 && i<9) continue
      box(x,1.608,-2.126+.098*j,.082,.044,.077,dark)
    }
  }
  box(-2.087,1.608,-1.832,.56,.044,.077,dark)
  setWall('desk')
  ball(-.94,1.568,-1.559,.109,.074,.169,ivory)
  box(-.94,1.638,-1.606,.021,.018,.056,dark)
  // The MacBook. Its lid is a group of its own, so it can turn on the hinge (macbook.js).
  box(-1.94,1.527,-1.4,1.02,.04,.64,'#b9b4b6',.018)
  box(-1.94,1.548,-1.5,.88,.004,.3,'#26242b')
  for (let j=0;j<4;j++) for (let i=0;i<13;i++) box(-1.94+(i-6)*.066,1.553,-1.612+j*.074,.054,.008,.058,'#403d47')
  box(-1.94,1.549,-1.2,.36,.004,.17,'#a8a3a6')
  setWall('lid')
  box(0,.014,.32,1.02,.03,.64,'#c9c4c6',.013)
  box(0,-.001,.325,.995,.004,.625,'#0b0a10')
  for (const [x,z,r,c] of [[-.33,.17,.08,dark],[.03,.3,.058,'#c65494'],[.33,.44,.088,'#348fb7']]) {
    cylinder(x,.03,z,r+.012,r+.012,.006,ivory)
    cylinder(x,.034,z,r,r,.006,c)
    box(x,.039,z,.062,.005,.017,ivory,0,-.3)
  }
  setWall('controller')
  box(-3.18,1.617,-1.86,.51,.149,.25,dark,.073)
  for (const side of [-1,1]) {
    const x=-3.18+.215*side
    box(x,1.601,-1.814,.166,.167,.379,ivory,.077,.29*side)
    ball(x,1.693,-1.867,.037,.019,.037,dark)
    cylinder(-3.18+.085*side,1.7,-1.784,.05,.039,.053,dark)
  }
  setWall('desk')
  box(-.46,1.543,-1.482,.53,.067,.547,'#f5c326',.028,.15)
  box(-.483,1.594,-1.445,.18,.047,.53,dark,.019,-.26)
  for (let j=0;j<4;j++) box(-.483+.025*(j-1),1.62,-1.554+j*.089,.101,.01,.028,ash,0,-.26)
  cylinder(.043,1.873,-1.422,.139,.146,.777,ivory)
  cylinder(.043,2.276,-1.422,.114,.136,.069,ivory)
  cylinder(.043,2.35,-1.422,.115,.121,.118,dark)
  add(new TorusGeometry(.069,.019,8,16),.09,2.412,-1.417,dark)
  box(.043,1.99,-1.28,.046,.071,.01,ash)
  // The headset's hook, on the end of the wall beside the TV.
  setWall('media')
  box(.48,2.42,-2.06,.13,.1,.2,'#8f8683',.021)
  setWall('pc')
  box(-3.245,.687,-2.081,.721,1.273,1.15,dark,.058)
  box(-3.245,.687,-1.499,.62,1.141,.029,'#161623',.014)
  for (const y of [.423,.932]) {
    add(new TorusGeometry(.207,.019,8,32),-3.245,y,-1.463,pop,0,true)
    ball(-3.245,y,-1.455,.06,.06,.012,'#735565')
  }
}

function officeChair({ box, ball, cylinder, shade }) {
  const x=-1.27, z=-.15
  shade(x,.096,z,2.37,2.12,.64)
  cylinder(x,.488,z,.089,.141,.607,dark)
  for (let i=0;i<5;i++) {
    const a=i*2*Math.PI/5
    box(x+.313*Math.cos(a),.285,z-.313*Math.sin(a),.668,.089,.088,dark,.027,a)
    ball(x+.59*Math.cos(a),.192,z-.59*Math.sin(a),.11,.103,.092,dark)
  }
  box(x,.873,z,1.232,.254,1.178,dark,.117)
  box(x,1.48,z+.523,1.212,1.233,.165,dark,.079)
  for (let i=-6;i<=6;i++) box(x+i*.078,1.43,z+.606,.024,.86,.019,'#484453')
  for (const side of [-1,1]) {
    box(x+.581*side,1.082,z,.069,.428,.093,dark)
    box(x+.581*side,1.273,z,.172,.114,.697,dark,.044)
  }
  // Soft throw, folded over the back of the chair.
  box(x-.068,2.083,z+.524,1.132,.156,.329,'#e9d4ac',.067)
  box(x-.068,1.828,z+.646,1.13,.607,.106,'#e9d4ac',.048)
  box(x-.068,1.888,z+.407,1.13,.446,.088,'#f4e3bf',.043)
  for (const y of [1.594,1.64]) box(x-.065,y,z+.701,1.074,.022,.011,'#c5a375')
}

function cabinet({ box }, setWall) {
  // The cabinet's bays run from left to right when facing the TV.
  box(-2.24,.48,.7,.05,.68,3.55,walnut)
  box(-2.18,.158,.7,.43,.08,3.58,ivory,.012)
  for (let i=0;i<=7;i++) box(-2.22,.48,2.45-i*.5,.14,.66,.035,ivory)
  objectsOnWall('screen').forEach(({ id }, i) => {
    setWall(id)
    const z = 2.2-i*.5
    if (id === 'switch' || id === 'ds') {
      box(-2.17,.32,z,.18,.24,.4,dark,.024)
      box(-2.07,.32,z,.02,.178,.25,'#6776b5')
      for (const sign of [-1,1]) box(-2.16,.32,z+sign*.176,.2,.25,.065,
        id==='ds' ? dark : sign===1 ? '#59ccdd' : '#ff5e56',.017)
    } else if (id === 'ps4' || id === 'wiiu') {
      for (const y of [.25,.36]) box(-2.21,y,z,.37,.09,.41,dark,.02)
      box(-2.018,.36,z,.01,.014,.32,'#73adff',0,0,true)
    } else {
      const h = id==='ps5' ? .58 : .47
      box(-2.22,.2+h/2,z,.31,h,.24,ivory,.029)
      box(-2.056,.23+h/2,z,.023,h*.7,.05,dark)
      box(-2.04,.26,z,.015,.042,.042,'#87de5b',0,0,true)
    }
  })
}
