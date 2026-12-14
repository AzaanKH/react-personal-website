import {
  CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The desk and the inspection card use the same headset, facing +Z. Keep the
// silhouette in the room and save the small controls for the close-up.
export function headset(compact = false) {
  const sides = compact ? 16 : 56
  const frame = [], pads = [], shell = [], trim = []
  const model = new Group()
  const block = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, compact ? 1 : 3, r)
  const arc = (radius, thickness) => new TorusGeometry(radius, thickness, 8, sides, Math.PI)

  // A sprung outer band, with a separate leather sling underneath it.
  frame.push(arc(.77, .044).scale(1, 1.12, 3.7).translate(0, .32, 0))
  pads.push(arc(.719, .021).scale(1, .89, 8).translate(0, .32, 0))

  for (const side of [-1, 1]) {
    const x = side * .77
    const y = -.34
    frame.push(block(.1, .266, .318, .034).translate(x, .34, 0))
    trim.push(new CylinderGeometry(.073, .063, .165, sides).translate(x, .191, 0))
    trim.push(arc(.52, .037).scale(1, .97, 1.45).rotateY(Math.PI / 2).translate(x, y, 0))
    for (const end of [-1, 1]) {
      trim.push(new CylinderGeometry(.051, .051, .09, sides).rotateX(Math.PI / 2).translate(x, y, end * .496))
    }

    // Revolve the cross sections about the ear axis. The cushions curve
    // back into the speaker opening, leaving a recessed centre.
    const cup = points => new LatheGeometry(points.map(([r, depth]) => new Vector2(r, depth)), sides)
      .rotateZ(-side * Math.PI / 2).scale(1, 1.05, 1).translate(0, y, 0)
    pads.push(cup([[0,.53],[.23,.53],[.25,.5],[.26,.385],[.3,.33],[.39,.329],[.445,.366],
      [.465,.425],[.465,.54],[.44,.59],[.37,.606],[0,.606]]))
    frame.push(cup([[0,.571],[.441,.571],[.465,.6],[.47,.659],[.46,.68],[0,.68]]))
    shell.push(cup([[0,.666],[.451,.666],[.467,.68],[.465,.775],[.448,.829],[.416,.872],
      [.34,.904],[.22,.925],[0,.939]]))
    if (compact) continue
    trim.push(cup([[.463,.663],[.47,.666],[.47,.682],[.463,.685]]))
    for (const z of [-.081, .081]) {
      trim.push(new CylinderGeometry(.026, .026, .064, 16).rotateZ(Math.PI / 2).translate(.736 * side, .312, z))
    }
    for (let i = -2; i <= 2; i++) {
      pads.push(new SphereGeometry(.011, 8, 6).translate(.896 * side, y + .295, i * .032))
    }
  }

  // Boom on the wearer's left, bending forward and towards the mouth.
  const boom = new CatmullRomCurve3([
    new Vector3(.742, -.592, .361), new Vector3(.75, -.758, .627),
    new Vector3(.595, -.861, .931), new Vector3(.209, -.783, 1.133),
  ])
  frame.push(new TubeGeometry(boom, compact ? 10 : 28, .021, 8))
  trim.push(new CylinderGeometry(.043, .043, .158, sides).rotateX(-1.01).translate(.742, -.64, .432))
  pads.push(block(.212, .115, .104, .05).rotateZ(-.28).rotateY(.38).translate(.161, -.772, 1.153))
  if (!compact) {
    frame.push(new CylinderGeometry(.06, .06, .028, sides).rotateZ(Math.PI / 2).translate(.914, -.547, 0))
    for (const y of [-.255, -.399]) frame.push(block(.058, .094, .021, .01).translate(.734, y, .46))
  }

  // Merge by finish so even the detailed version needs only four draw calls.
  function finish(shapes, color, metalness, roughness) {
    const geometry = mergeGeometries(shapes.map(shape => shape.index ? shape.toNonIndexed() : shape))
    const mesh = new Mesh(geometry, new MeshStandardMaterial({ color, metalness, roughness }))
    mesh.castShadow = mesh.receiveShadow = true
    model.add(mesh)
  }
  finish(pads, '#1d1c21', .02, .78)
  finish(frame, '#353438', .18, .47)
  finish(shell, '#525154', .28, .48)
  finish(trim, '#86848a', compact ? .24 : .63, .34)
  return model
}
