import * as T from 'three'
import { Kit, transform } from '../render/models'

// Each fabric panel bows outward between reinforced seams. The canopy and
// its suspension lines are one batched mesh, reused by both teams.
function canopy(team: number) {
  const k = new Kit()
  const cord = '#f2e7c2'
  const color = team ? '#f54428' : '#12aceb'
  const trim = team ? '#ac2421' : '#155398'
  const n = 16
  const mesh = (i: number, row: number) => {
    const a = (i * 2 * Math.PI) / n
    const belly = i % 1 ? 1 : 0
    const r = [0.085, 0.51, 0.89, 1.08, 1.025][row] + belly * [0.0, 0.025, 0.048, 0.045, 0.025][row]
    const y = [3.36, 3.3, 3.09, 2.77, 2.51][row] + belly * [0, 0.035, 0.048, 0.024, 0.094][row]
    return new T.Vector3(r * Math.cos(a), y, r * Math.sin(a))
  }
  for (let i = 0; i < n; i++) {
    for (let row = 0; row < 4; row++) {
      const points = [
        mesh(i, row),
        mesh(i + 0.5, row),
        mesh(i + 1, row),
        mesh(i, row + 1),
        mesh(i + 0.5, row + 1),
        mesh(i + 1, row + 1),
      ]
      const face = new T.BufferGeometry().setFromPoints(points)
      face.setIndex([0, 1, 3, 1, 4, 3, 1, 2, 4, 2, 5, 4])
      k.add(face, row === 3 ? trim : i % 4 < 2 ? '#fff1cc' : color, 0, 0, 0)
    }
    const a = mesh(i, 4),
      b = new T.Vector3(a.x * 0.5, 0.15, a.z * 0.5)
    const line = new T.CylinderGeometry(0.009, 0.011, a.distanceTo(b), 4)
    line.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), a.clone().sub(b).normalize()),
    )
    k.add(line, cord, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  }
  k.drum(trim, 0, 3.36, 0, 0.088, 0.016)
  k.box('#273339', 0, 0.01, 0, 1.7, 0.08, 1.5)
  for (const z of [-0.67, 0.67]) k.box('#ffb242', 0, 0.055, z, 1.7, 0.04, 0.06)
  const result = new T.Mesh(
    k.finish(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  result.visible = false
  return result
}
export class Parachute {
  private fabric = [canopy(0), canopy(1)]
  constructor(scene: T.Scene) {
    scene.add(...this.fabric)
  }
  hide() {
    for (const mesh of this.fabric) mesh.visible = false
  }
  deploy(
    point: T.Vector3,
    height: number,
    size: number,
    heading: number,
    team: number,
    t: number,
    still: boolean,
  ) {
    const mesh = this.fabric[team]
    const open = still ? 1 : T.MathUtils.smoothstep(t, 0.19, 0.32)
    const fold = still ? 1 : 1 - T.MathUtils.smoothstep(t, 0.9, 0.995)
    if (open * fold < 0.005) return
    mesh.visible = true
    transform(point, height, size, heading).decompose(mesh.position, mesh.quaternion, mesh.scale)
    mesh.scale.multiplyScalar(fold)
    mesh.scale.x *= open
    mesh.scale.z *= open
    mesh.scale.y *= 0.64 + 0.36 * open
    if (!still) mesh.rotateZ((0.08 * Math.sin(16 * t) + 0.06 * Math.sin(9 * t)) * fold)
  }
}
