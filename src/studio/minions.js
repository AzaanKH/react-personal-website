import { Color, BufferAttribute, CatmullRomCurve3, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The three plush toys share a base plane and face +Z. Bake the little details
// into one mesh so the whole set costs one draw call in the room.
export function plushies(detail = 18) {
  const yellow = '#ffcf37', denim = '#4272ae', black = '#20202b', silver = '#c1c0bd', cream = '#fff4db'
  const parts = []
  function piece(geometry, color, x = 0, y = 0, z = 0) {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry
    shape.translate(x, y, z)
    const colors = new Float32Array(shape.attributes.position.count * 3)
    const rgb = new Color(color)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    shape.setAttribute('color', new BufferAttribute(colors, 3))
    parts.push(shape)
  }
  function puff(x, y, z, w, h, d, color, tilt = 0) {
    piece(new SphereGeometry(1, detail, Math.round(detail * 2 / 3)).scale(w, h, d).rotateZ(tilt), color, x, y, z)
  }
  function stitch(points, radius, color) {
    const path = new CatmullRomCurve3(points.map(point => new Vector3(...point)))
    piece(new TubeGeometry(path, 12, radius, 6), color)
  }
  function goggles(x, y, z, r, rim, sleepy = false) {
    for (const side of [-1, 1]) {
      const cx = x + side * r * 1.04
      const pupil = cx - side * r * .18
      puff(cx, y, z, r, r, .042, cream)
      piece(new TorusGeometry(r, r * .19, Math.round(detail / 2), detail + 10), rim, cx, y, z + .02)
      puff(pupil, y, z + .042, r * .4, r * .43, .012, '#42291f')
      puff(pupil, y, z + .05, r * .27, r * .3, .009, black)
      puff(pupil - .012, y + .014, z + .059, .01, .01, .005, '#ffffff')
      if (sleepy) puff(cx, y + .049, z + .06, .093, .051, .014, yellow)
    }
  }

  function doll(x, w, h, sleepy) {
    const eye = h - .32
    const z = w * .84
    piece(new RoundedBoxGeometry(w * 2, h - .13, z * 2, 5, z), yellow, x, (h + .13) / 2, 0)
    piece(new RoundedBoxGeometry(w * 2 + .014, .44, z * 2 + .01, 4, .19), denim, x, .331, 0)
    piece(new RoundedBoxGeometry(w * 2 + .018, .09, z * 2 + .01, 3, .04), black, x, eye, -.015)
    for (const side of [-1, 1]) {
      const edge = x + side * w
      const wrist = edge + side * .107
      stitch([[edge, .618, .015], [wrist, .45, .045], [wrist, .256, .118]], .048, yellow)
      puff(wrist, .236, .13, .072, .105, .076, black, side * .16)
      puff(x + side * w * .5, .13, .11, .108, .135, .114, denim)
      puff(x + side * w * .5, .085, .217, .112, .088, .153, black)
      stitch([[edge, .631, 0], [x + side * w * .82, .584, z * .77], [x + side * w * .58, .518, z]], .035, denim)
      puff(x + side * w * .58, .52, z + .03, .028, .028, .015, black)
    }
    piece(new RoundedBoxGeometry(w * .83, .127, .02, 2, .01), '#345a91', x, .38, z + .007)
    puff(x, .385, z + .02, .043, .043, .007, black)
    goggles(x, eye, z, sleepy ? .108 : .14, silver, sleepy)
    if (!sleepy) stitch([[x - .067, eye - .211, z], [x, eye - .239, z], [x + .072, eye - .205, z]], .012, black)
  }
  doll(-.8, .246, 1.18, true)
  doll(.035, .327, 1.08, false)

  // The little brown bear sits on the center plush’s fluffy white headband.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    puff(.035 + Math.cos(a) * .174, 1.081, Math.sin(a) * .14, .119, .069, .122, cream)
  }
  const brown = '#98562e'
  puff(.035, 1.194, 0, .202, .145, .144, brown)
  for (const side of [-1, 1]) {
    puff(.035 + side * .15, 1.273, .004, .054, .052, .056, brown)
    puff(.035 + side * .074, 1.207, .135, .016, .02, .014, black)
  }
  puff(.035, 1.169, .139, .024, .017, .015, black)

  // Flower keychain, propped against the other two.
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    puff(.86 + .231 * Math.cos(angle), .38 + .231 * Math.sin(angle), 0, .151, .141, .13, '#fff8ea')
  }
  puff(.86, .38, .061, .234, .236, .171, yellow)
  goggles(.86, .427, .207, .092, black)
  puff(.86, .283, .219, .019, .033, .016, black)

  const mesh = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: .95 }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
