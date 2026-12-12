// The inspection targets stay put. All seasonal accessories join the existing
// wall and foreground batches, so they lift out of the way in close-ups.
import { CylinderGeometry } from 'three'

export const studios = {
  // wall, plaster, trim, floor, chair, rug, lamp, linen
  original: ['#edb385','#f7cca2','#ac5c39','#da8b53','#403239','#ce492d','#ffc762','#fff2cd'],
  winter: ['#658791','#75999c','#754337','#be7957','#3b3040','#a82f39','#ffb54c','#ffefc6'],
  spring: ['#91bb91','#f6d7b0','#9b6345','#de9c61','#493133','#86ac64','#f68b83','#fff2ce'],
  summer: ['#6bc2be','#ffdeaa','#ac5e38','#e4a061','#2a3943','#158d94','#ffb22c','#fff7dc'],
  fall: ['#cd7334','#9d5034','#673329','#c07340','#312634','#28534d','#ffab36','#ffecbb'],
}

export function studioFloor(season, { box, ball, add, cylinder }, setWall) {
  const [,,trim,,,,gold,linen] = studios[season]
  setWall('base')
  if (season === 'winter') {
    for (let i=0;i<5;i++) {
      const x = -1.11+i*.62
      for (const a of [0,Math.PI/2]) box(x,.096,1.49,.34,.01,.045,linen,0,a)
      box(x,.097,1.49,.125,.01,.125,linen,0,.785)
    }
  }
  if (season === 'summer') {
    for (let i=0;i<4;i++) box(.33,.091,1.42+i*.16,3.9,.008,.068,linen)
  }
  setWall('foreground')
  // A seasonal still life beside the ottoman.
  if (season === 'winter') {
    cylinder(2.97,.24,.24,.29,.21,.46,trim)
    for (let j=0; j<3; j++) {
      setWall('foreground')
      const radius = .62-.114*j
      const y = .38+.44*j
      cylinder(2.97,y+.51,.24,.018,radius,1.02,['#164538','#1c624a','#2e7654'][j])
      setWall('ornaments')
      for (let i=0;i<9;i++) {
        const a = i*.698+j
        ball(2.97+Math.cos(a)*radius*.84,y+.17,.24+Math.sin(a)*radius*.84,
          .058,.058,.058,i%2 ? '#ffcc52' : '#f65242',0,0,true)
      }
    }
    setWall('ornaments')
    ball(2.97,2.33,.24,.115,.115,.115,'#ffdc75',0,0,true)
    for (const [x,z,c] of [[3,.94,linen],[2.54,.62,'#bf342d']]) {
      box(x,.2,z,.41,.38,.41,c,.03)
      box(x,.21,z,.09,.4,.42,gold)
      box(x,.21,z,.42,.41,.09,gold)
    }
  } else if (season === 'summer') {
    // Broad arching fronds on a potted palm.
    cylinder(3,.3,.05,.4,.28,.59,linen)
    cylinder(3,.56,.05,.42,.42,.084,trim)
    cylinder(3,1.19,.05,.081,.12,1.33,'#966135')
    for (let i=0;i<10;i++) {
      const a=i*2.4
      const tilt=i%2 ? -.38 : .53
      ball(3+.38*Math.cos(a),1.93+tilt*.48,.05-.38*Math.sin(a),.57,.084,.19,
        ['#10745a','#68a447','#33894d'][i%3],tilt,a)
    }
  } else {
    // A flowering or copper-leaf maple in a ceramic pot.
    const spring = season === 'spring'
    const colors = spring ? ['#fd86a7','#ffb3bc','#fdd5c8'] : ['#b4381d','#ef6514','#ffab26']
    cylinder(3,.28,.01,.37,.27,.54,linen)
    cylinder(3,.54,.01,.39,.39,.08,trim)
    cylinder(3,.98,.01,.06,.108,1.02,trim)
    for (let i=0;i<8;i++) {
      const a=i*2.4
      const y=1.4+i*.1
      add(new CylinderGeometry(.028,.05,.64,8).rotateZ(-.74),3+.2*Math.cos(a),y-.25,.01-.2*Math.sin(a),trim,a)
      for (let j=0;j<5;j++) {
        ball(3+.4*Math.cos(a)+.16*Math.sin(j*2.51),y+.09*(j%2),.01-.4*Math.sin(a)+.16*Math.cos(j*2.51),
          .216,.178,.2,colors[(i+j)%3])
      }
    }
    if (!spring) {
      for (const [x,z,r] of [[3,.99,.29],[2.61,.68,.19],[3.04,1.48,.15]]) {
        const y = r*.84
        for (let i=0;i<8;i++) {
          const a=i*Math.PI/4
          ball(x+r*.52*Math.cos(a),y,z+r*.52*Math.sin(a),r*.55,r*.81,r*.55,r>.16 ? '#ff7816' : linen)
        }
        cylinder(x,r*1.74,z,r*.09,r*.17,r*.53,'#48572e')
      }
    }
  }
}
