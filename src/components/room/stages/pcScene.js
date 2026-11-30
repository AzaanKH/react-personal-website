// Azaan's PC, built from boxes and cylinders: a generic mid-tower with the parts from the
// card (CPU and cooler, GPU, four RAM sticks, an NVMe drive, PSU). setExplode(0..1)
// slides each part out along its own direction, so the card can pull it apart.
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'

const mat = (color, extra = {}) => new MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...extra })

const M = {
  case: mat('#1d2029'),
  glass: mat('#7fb2ff', { transparent: true, opacity: 0.12, roughness: 0.1 }),
  board: mat('#262932'),
  gpu: mat('#2f333d'),
  fan: mat('#14161c'),
  ram: mat('#3a3f4c'),
  ramLed: mat('#f2a65a', { emissive: '#f2a65a', emissiveIntensity: 0.9 }),
  cooler: mat('#b9b3a8'),
  nvme: mat('#0d1220'),
  label: mat('#e9e6e0'),
  psu: mat('#17191f'),
  led: mat('#7ee0a1', { emissive: '#7ee0a1', emissiveIntensity: 1.2 }),
}

function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material)
  mesh.position.set(x, y, z)
  return mesh
}

function fan(radius, depth, material, x, y, z, axis = 'z') {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, depth, 28), material)
  if (axis === 'z') mesh.rotation.x = Math.PI / 2
  if (axis === 'x') mesh.rotation.z = Math.PI / 2
  mesh.position.set(x, y, z)
  return mesh
}

// Each part: a group plus the direction it moves when exploded.
function part(children, direction) {
  const group = new Group()
  for (const child of children) group.add(child)
  return { group, home: new Vector3(), direction: new Vector3(...direction) }
}

export function buildPc() {
  const root = new Group()
  // Tower: 1 wide (x), 2 tall (y), 2 deep (z). The glass side faces +x.
  const shell = part([
    box(0.06, 2, 2, M.case, -0.5, 0, 0),
    box(1, 0.06, 2, M.case, 0, 0.97, 0),
    box(1, 0.06, 2, M.case, 0, -0.97, 0),
    box(1, 2, 0.06, M.case, 0, 0, -0.97),
    box(1, 2, 0.06, M.case, 0, 0, 0.97),
    box(0.04, 0.04, 0.3, M.led, 0.02, 0.75, 1.0),
  ], [0, 0, 0])
  const glass = part([box(0.02, 1.9, 1.9, M.glass, 0.5, 0, 0)], [1.4, 0, 0])
  const board = part([box(0.04, 1.4, 1.2, M.board, -0.42, 0.2, -0.1)], [-0.3, 0, 0])
  const cpu = part([
    box(0.16, 0.34, 0.34, M.cooler, -0.3, 0.45, -0.1),
    fan(0.17, 0.08, M.fan, -0.18, 0.45, -0.1, 'x'),
  ], [0.9, 0.5, 0])
  const ram = part(
    [0, 1, 2, 3].map((i) => box(0.18, 0.5, 0.03, M.ram, -0.32, 0.42, 0.2 + i * 0.07)).concat(
      [0, 1, 2, 3].map((i) => box(0.02, 0.5, 0.03, M.ramLed, -0.22, 0.42, 0.2 + i * 0.07)),
    ),
    [0.8, 0.9, 0.6],
  )
  const gpu = part([
    box(0.32, 0.16, 1.1, M.gpu, -0.22, -0.18, 0.05),
    fan(0.16, 0.04, M.fan, -0.22, -0.27, -0.22, 'y'),
    fan(0.16, 0.04, M.fan, -0.22, -0.27, 0.32, 'y'),
  ], [1.1, -0.2, 0.3])
  const nvme = part([
    box(0.02, 0.06, 0.3, M.nvme, -0.39, 0.02, 0.28),
    box(0.021, 0.04, 0.12, M.label, -0.38, 0.02, 0.24),
  ], [0.9, 0.2, 0.9])
  const psu = part([box(0.9, 0.36, 0.7, M.psu, 0, -0.74, -0.55)], [0, -0.7, -0.6])
  const parts = [shell, glass, board, cpu, ram, gpu, nvme, psu]
  for (const p of parts) {
    p.home.copy(p.group.position)
    root.add(p.group)
  }
  root.scale.setScalar(0.62)

  return {
    group: root,
    setExplode(amount) {
      for (const p of parts) p.group.position.copy(p.home).addScaledVector(p.direction, amount * 0.9)
    },
  }
}
