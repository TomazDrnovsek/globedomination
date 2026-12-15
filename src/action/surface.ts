import * as T from 'three'

// Partition displaced triangles in Cartesian cells. Aim pans move several feet
// every frame. Raycasting the whole globe for every foot stalls input.
export class Surface {
  private bins = new Map<number, number[]>()
  private vertices: T.BufferAttribute
  private key(x: number, y: number, z: number) {
    return x * 4096 + y * 64 + z
  }
  constructor(geometry: T.BufferGeometry) {
    const attrs = geometry.attributes
    const pos = (this.vertices = attrs.position.clone() as T.BufferAttribute)
    const v = new T.Vector3(),
      box = new T.Box3()
    for (let i = 0; i < pos.count; i += 3) {
      box.makeEmpty()
      for (let j = i; j < i + 3; j++) {
        const lift = attrs.lift.getX(j)
        v.fromBufferAttribute(pos, j).multiplyScalar(1 + lift)
        pos.setXYZ(j, v.x, v.y, v.z)
        box.expandByPoint(v)
      }
      const lo = box.min.multiplyScalar(24).floor(),
        hi = box.max.multiplyScalar(24).floor()
      for (let x = lo.x; x <= hi.x; x++)
        for (let y = lo.y; y <= hi.y; y++)
          for (let z = lo.z; z <= hi.z; z++) {
            const k = this.key(x, y, z)
            let bin = this.bins.get(k)
            if (!bin) this.bins.set(k, (bin = []))
            bin.push(i)
          }
    }
  }
  elevation(v: T.Vector3, normal?: T.Vector3) {
    const ray = new T.Ray(v.clone().multiplyScalar(1.14), v.clone().negate())
    const a = new T.Vector3(),
      b = new T.Vector3(),
      c = new T.Vector3(),
      hit = new T.Vector3()
    const lo = v.clone().multiplyScalar(23.95),
      hi = v.clone().multiplyScalar(26.1)
    const min = lo.clone().min(hi).floor(),
      max = lo.max(hi).floor()
    // More than one face can lie along a radius at an overhang. Anchor
    // scenery and footsteps on the outermost contact, independent of bin order.
    let radius = 0
    for (let x = min.x; x <= max.x; x++)
      for (let y = min.y; y <= max.y; y++)
        for (let z = min.z; z <= max.z; z++) {
          const bin = this.bins.get(this.key(x, y, z))
          if (!bin) continue
          for (const i of bin) {
            a.fromBufferAttribute(this.vertices, i)
            b.fromBufferAttribute(this.vertices, i + 1)
            c.fromBufferAttribute(this.vertices, i + 2)
            if (ray.intersectTriangle(a, b, c, false, hit)) {
              if (hit.lengthSq() <= radius * radius) continue
              radius = hit.length()
              if (normal) {
                T.Triangle.getNormal(a, b, c, normal)
                if (normal.dot(v) < 0) normal.negate()
              }
            }
          }
        }
    if (radius) return radius
    normal?.copy(v)
    return 1.01
  }
}
