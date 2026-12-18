import { Color, BufferAttribute, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, RingGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const black = '#20202b', silver = '#c1c0bd', cream = '#fff4db'

function plushMesh(geometry) {
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: .95 }))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// Rounded boxes have no index. Keep the geometry indexed when all parts allow it.
function mergeParts(parts) {
  if (parts.every(p => p.index)) return mergeGeometries(parts)
  return mergeGeometries(parts.map(p => p.index ? p.toNonIndexed() : p))
}

// Measure the full silhouettes, including gloves and petals. The shelf uses one
// mesh per set, while the viewer turns each toy in place so they stay apart.
function plushRow(shapes, gap, turnable) {
  let end = 0
  for (const shape of shapes) {
    shape.computeBoundingBox()
    shape.translate(end - shape.boundingBox.min.x, 0, 0)
    end = shape.boundingBox.max.x + gap
  }
  const center = (end - gap) / 2
  if (!turnable) return plushMesh(mergeParts(shapes).translate(-center, 0, 0))

  const group = new Group()
  for (const shape of shapes) {
    const mesh = plushMesh(shape)
    shape.boundingBox.getCenter(mesh.position)
    mesh.position.x -= center
    shape.center()
    group.add(mesh)
  }
  return group
}

function plushParts(detail) {
  const parts = []
  function piece(geometry, color, x = 0, y = 0, z = 0) {
    geometry.translate(x, y, z)
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    const rgb = new Color(color)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    geometry.setAttribute('color', new BufferAttribute(colors, 3))
    parts.push(geometry)
  }
  function puff(x, y, z, w, h, d, color, tilt = 0) {
    piece(new SphereGeometry(1, detail, Math.round(detail * 2 / 3)).scale(w, h, d).rotateZ(tilt), color, x, y, z)
  }
  function stitch(points, radius, color) {
    const path = new CatmullRomCurve3(points.map(point => new Vector3(...point)))
    piece(new TubeGeometry(path, 12, radius, 6), color)
  }
  function arm(edge, side, shoulder, color) {
    const wrist = edge + side * .107
    stitch([[edge, shoulder, .015], [wrist, (shoulder + .28) / 2, .045], [wrist, .256, .118]], .048, color)
    puff(wrist, .236, .13, .072, .105, .076, black, side * .16)
  }
  function finish() {
    return mergeParts(parts.splice(0))
  }
  return { piece, puff, stitch, arm, finish }
}

export function plushies({ detail = 18, turnable = false } = {}) {
  const yellow = '#ffcf37', denim = '#4272ae'
  const { piece, puff, stitch, arm, finish } = plushParts(detail)
  function goggles(y, z, r, rim, sleepy = false) {
    for (const side of [-1, 1]) {
      const cx = side * r * 1.04
      const pupil = cx - side * r * .18
      puff(cx, y, z, r, r, .042, cream)
      piece(new TorusGeometry(r, r * .19, Math.round(detail / 2), detail + 10), rim, cx, y, z + .02)
      puff(pupil, y, z + .042, r * .4, r * .43, .012, '#42291f')
      puff(pupil, y, z + .05, r * .27, r * .3, .009, black)
      puff(pupil - .012, y + .014, z + .059, .01, .01, .005, '#ffffff')
      if (sleepy) puff(cx, y + .049, z + .06, .093, .051, .014, yellow)
    }
  }

  function doll(w, h, sleepy) {
    const eye = h - .32
    const z = w * .84
    piece(new RoundedBoxGeometry(w * 2, h - .13, z * 2, 5, z), yellow, 0, (h + .13) / 2, 0)
    piece(new RoundedBoxGeometry(w * 2 + .014, .44, z * 2 + .01, 4, .19), denim, 0, .331, 0)
    piece(new RoundedBoxGeometry(w * 2 + .018, .09, z * 2 + .01, 3, .04), black, 0, eye, -.015)
    for (const side of [-1, 1]) {
      const edge = side * w
      arm(edge, side, .618, yellow)
      puff(side * w * .5, .13, .11, .108, .135, .114, denim)
      puff(side * w * .5, .085, .217, .112, .088, .153, black)
      stitch([[edge, .631, 0], [side * w * .82, .584, z * .77], [side * w * .58, .518, z]], .035, denim)
      puff(side * w * .58, .52, z + .03, .028, .028, .015, black)
    }
    piece(new RoundedBoxGeometry(w * .83, .127, .02, 2, .01), '#345a91', 0, .38, z + .007)
    puff(0, .385, z + .02, .043, .043, .007, black)
    goggles(eye, z, sleepy ? .108 : .14, silver, sleepy)
    if (!sleepy) stitch([[-.067, eye - .211, z], [0, eye - .239, z], [.072, eye - .205, z]], .012, black)
  }
  doll(.246, 1.18, true)
  const sleepy = finish()
  doll(.327, 1.08, false)

  // The little brown bear sits on the center plush’s fluffy white headband.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    puff(Math.cos(a) * .174, 1.081, Math.sin(a) * .14, .119, .069, .122, cream)
  }
  const brown = '#98562e'
  puff(0, 1.194, 0, .202, .145, .144, brown)
  for (const side of [-1, 1]) {
    puff(side * .15, 1.273, .004, .054, .052, .056, brown)
    puff(side * .074, 1.207, .135, .016, .02, .014, black)
  }
  puff(0, 1.169, .139, .024, .017, .015, black)
  const bear = finish()

  // Flower keychain.
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4
    puff(.231 * Math.cos(angle), .38 + .231 * Math.sin(angle), 0, .151, .141, .13, '#fff8ea')
  }
  puff(0, .38, .061, .234, .236, .171, yellow)
  goggles(.427, .207, .092, black)
  puff(0, .283, .219, .019, .033, .016, black)
  const flower = finish()
  return plushRow([sleepy, bear, flower], .15, turnable)
}

// The two one-eyed plushies from the photo.
export function minionDuo({ detail = 28, turnable = false } = {}) {
  const yellow = '#ffda19', orange = '#ee9120', denim = '#609fda', ink = '#273344'

  // Build the eye on a flat piece of fabric, then wrap the stitches and
  // silver trim around the side of the body and up over the rounded head.
  function sewnEye(r, eye, lens) {
    const { piece, puff, finish } = plushParts(detail)
    puff(0, 0, 0, lens + .04, lens + .04, .019, silver)
    piece(new TorusGeometry(lens + .012, .032, 8, detail + 8).scale(1, 1, .53), silver, 0, 0, .014)
    puff(0, 0, .016, lens, lens, .014, cream)
    puff(0, -.043, .03, .078, .078, .006, '#733e24')
    puff(0, -.043, .036, .041, .041, .004, black)
    puff(-.027, -.022, .04, .014, .014, .003, '#ffffff')
    const lid = new RingGeometry(0, lens - .01, detail, 8, 0, Math.PI)
    piece(lid, yellow, 0, 0, .043)
    for (const side of [-1, 1]) puff(side * (lens + .029), 0, .01, .019, .059, .013, silver)

    const patch = finish()
    const points = patch.attributes.position
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i) / r
      const y = Math.max(0, points.getY(i)) / .3
      points.setZ(i, points.getZ(i) + r * .86 * Math.sqrt(1 - x * x - y * y))
    }
    patch.computeVertexNormals()
    return patch.translate(0, eye, 0)
  }

  function toy(r, eye, small) {
    const { piece, puff, stitch, arm, finish } = plushParts(detail)
    const body = small ? orange : yellow
    const lens = small ? .144 : .225
    const bib = small ? .435 : .525
    const depth = r * .86
    function lathe(profile, color) {
      const points = profile.map(([radius, y]) => new Vector2(radius * r, y))
      piece(new LatheGeometry(points, detail).scale(1, 1, .86), color)
    }
    const dome = Array.from({ length: 10 }, (_, i) => {
      const angle = i * Math.PI / 18
      return [Math.cos(angle), eye + .3 * Math.sin(angle)]
    })
    lathe([[0, .21], [1, .39], ...dome], body)
    lathe([[0, .14], [.5, .145], [.7, .17], [.85, .207], [.95, .26], [1, .32],
      [1.02, .38], [1.02, bib - .01], [1.01, bib], [.97, bib]], denim)
    lathe([[.98, eye - .046], [1.02, eye - .044], [1.02, eye + .044], [.96, eye + .046]], black)

    // The red lens has a deep casing. The other eye has a shallow sewn rim.
    if (small) {
      const z = depth + .075
      piece(new CylinderGeometry(lens + .03, lens + .03, .18, detail).rotateX(Math.PI / 2), '#858895', 0, eye, depth - .02)
      piece(new TorusGeometry(lens, .035, 8, detail + 8), silver, 0, eye, z)
      piece(new TorusGeometry(lens - .021, .009, 6, detail + 8), '#858895', 0, eye, z + .029)
      puff(0, eye, z, lens, lens, .058, '#b61732')
      puff(-.047, eye + .046, z + .052, .034, .013, .006, '#ff9295', .52)

      // The arched patch follows the curve of the fabric.
      const patch = new PlaneGeometry(2, 1, detail, 1)
      const points = patch.attributes.position
      for (let i = 0; i < points.count; i++) {
        const angle = points.getX(i) * Math.PI / 2
        const x = .155 * Math.sin(angle)
        const y = points.getY(i) < 0 ? .467 : .584 + .148 * Math.cos(angle)
        points.setXYZ(i, x, y, depth * Math.sqrt(1 - (x / r) ** 2) + .005)
      }
      patch.computeVertexNormals()
      piece(patch, yellow)
      puff(0, .602, depth + .009, .028, .035, .006, black)
    } else {
      stitch([[-.076, .597, depth - .005], [0, .628, depth], [.076, .597, depth - .005]], .009, black)
    }

    for (const side of [-1, 1]) {
      const edge = side * r
      const button = side * r * .55
      if (small) puff(side * (lens + .029), eye, depth, .019, .059, .049, silver)
      for (const face of [-1, 1]) {
        stitch([[edge, bib + .117, 0], [side * r * .895, bib + .065, depth * face * .47],
          [button, bib - .006, depth * face * .86]], .029, denim)
      }
      const buttonZ = depth * .86 + .023
      puff(button, bib - .01, buttonZ, .03, .03, .017, ink)
      for (const diagonal of [-1, 1]) {
        puff(button, bib - .01, buttonZ + .017, .021, .0035, .003, denim, diagonal * Math.PI / 4)
      }
      const foot = side * r * .48
      const sole = .082
      puff(foot, sole + .075, .04, r * .33, .093, .109, denim)
      puff(foot, sole, .11, r * .34, .084, r * .43, black, side * .1)
      arm(edge, side, bib + .1, body)
    }
    const pocket = bib - (small ? .095 : .118)
    const front = depth * 1.02
    const w = r * .31
    stitch([[-w, pocket + .078, front - .01], [-w * .78, pocket - .052, front - .01],
      [0, pocket - .081, front], [w * .78, pocket - .052, front - .01], [w, pocket + .078, front - .01]], .006, ink)
    puff(0, pocket, front + .002, w * .59, w * .59, .01, ink)
    const emblem = small
      ? [[-.31, -.25], [-.24, .25], [0, 0], [.24, .25], [.31, -.25]]
      : [[.28, .2], [0, .39], [-.38, 0], [0, -.39], [.36, 0], [.06, 0]]
    stitch(emblem.map(([u, v]) => [u * w, pocket + v * w, front + .012]), .009, small ? yellow : denim)
    return small ? finish() : mergeParts([finish(), sewnEye(r, eye, lens)])
  }
  return plushRow([toy(.266, .891, true), toy(.422, 1.017, false)], .18, turnable)
}
