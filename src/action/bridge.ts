import * as T from 'three'
import { Kit } from '../render/models'
import type { March } from './march'
import type { Surface } from './surface'

export const arch = (u: number) => 0.045 * Math.sin(Math.PI * u)

// An arched deck follows the route on the sphere. Its panels share a single
// draw call and are repositioned only when a new crossing starts.
export function makeBridge() {
  const k = new Kit()
  k.box('#304552', 0, -0.003, 0, 1, 0.005, 1.04)
  k.box('#7e9290', 0, 0, 0, 0.91, 0.002, 0.96)
  for (const s of [-1, 1]) {
    k.box('#192832', s * 0.44, 0.001, 0, 0.11, 0.004, 1.04)
    k.box('#ffc45b', s * 0.44, 0.003, 0, 0.085, 0.002, 0.71)
  }
  const span = new T.InstancedMesh(k.finish(), new T.MeshLambertMaterial({ vertexColors: true }), 96)
  span.frustumCulled = false
  span.visible = false
  return span
}
export function layBridge(mesh: T.InstancedMesh, march: March, surface: Surface) {
  const matrix = new T.Matrix4(),
    up = new T.Vector3(),
    forward = new T.Vector3(),
    side = new T.Vector3()
  const points = march.path.map((p, i) => {
    const v = new T.Vector3(...p)
    return v.multiplyScalar(surface.elevation(v) + arch(i / (march.path.length - 1)))
  })
  mesh.count = points.length - 1
  for (let i = 0; i < mesh.count; i++) {
    const a = points[i],
      b = points[i + 1]
    forward.subVectors(b, a).normalize()
    side.crossVectors(a, forward).normalize()
    up.crossVectors(forward, side).normalize()
    matrix.makeBasis(side, up, forward).scale(new T.Vector3(0.076, 1, a.distanceTo(b)))
    matrix.setPosition(a.clone().lerp(b, 0.5))
    mesh.setMatrixAt(i, matrix)
  }
  mesh.instanceMatrix.needsUpdate = true
}
