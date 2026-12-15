import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const tau = 2 * Math.PI
const trim = ['#fff5cd', '#ff313e', '#c5b794'],
  stone = '#92836b',
  rock = '#494849',
  oak = '#80442d',
  steel = '#53636a',
  coal = '#232932',
  brass = '#dc9d43'
// Multipart models are baked into one vertex-coloured buffer per archetype.
export class Kit {
  parts: T.BufferGeometry[] = []
  add(geo: T.BufferGeometry, color: string, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.rotateX(rx)
    g.rotateY(ry)
    g.rotateZ(rz)
    g.translate(x, y, z)
    g.computeVertexNormals()
    const c = new T.Color(color),
      col = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < col.length; i += 3) c.toArray(col, i)
    g.setAttribute('color', new T.BufferAttribute(col, 3))
    g.deleteAttribute('uv')
    this.parts.push(g)
  }
  box(
    c: string,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    this.add(new T.BoxGeometry(a, b, d), c, x, y, z, rx, ry, rz)
  }
  drum(
    c: string,
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    top = r,
    n = 8,
    rx = 0,
    rz = 0,
  ) {
    this.add(new T.CylinderGeometry(top, r, h, n), c, x, y, z, rx, 0, rz)
  }
  finish() {
    return mergeGeometries(this.parts)
  }
}
function soldier(k: Kit, x: number, z: number, c: string, a: number) {
  for (const f of [-1, 1]) {
    k.box(coal, x + 0.072 * f, 0.135, z + 0.044 * f, 0.098, 0.25, 0.115, 0.22 * f)
    k.box(oak, x + 0.072 * f, 0.04, z + 0.068 * f, 0.12, 0.08, 0.19)
    k.box(a ? steel : oak, x + 0.178 * f, 0.354, z, 0.074, 0.235, 0.095, -0.49 * f)
  }
  k.drum(c, x, 0.34, z, 0.15, 0.25, 0.132, 6)
  k.drum(coal, x, 0.26, z, 0.16, 0.048, 0.154, 6)
  k.drum('#d99460', x, 0.55, z, 0.108, 0.164, 0.102, 7)
  k.drum(a > 1 ? steel : rock, x, 0.64, z, 0.134, 0.127, 0.072)
  k.box(a > 2 ? '#74ecff' : coal, x, 0.56, z + 0.099, 0.155, 0.05, 0.024)
  if (a < 2) {
    k.drum(oak, x + 0.21, 0.46, z + 0.12, 0.018, 0.89, 0.018, 5)
    k.drum(a ? steel : stone, x + 0.21, 0.95, z + 0.12, 0.061, 0.17, 0, 5)
  } else {
    k.box(coal, x + 0.17, 0.394, z + 0.13, 0.076, 0.094, 0.49)
    k.drum(steel, x + 0.17, 0.391, z + 0.392, 0.031, 0.2, 0.031, 6, Math.PI / 2)
    k.box(oak, x, 0.377, z - 0.157, 0.21, 0.23, 0.112)
  }
}
function launcher(k: Kit, a: number, c: string) {
  if (a === 0) {
    for (const x of [-0.21, 0.21]) {
      k.box(oak, x, 0.29, 0, 0.066, 0.49, 0.08)
      k.box(oak, x, 0.21, -0.11, 0.066, 0.49, 0.063, -0.6)
    }
    k.box(oak, 0, 0.52, -0.09, 0.071, 0.084, 0.78, 0.85)
    k.drum(rock, 0, 0.84, -0.386, 0.12, 0.18, 0.1, 6)
  } else if (a === 1) {
    k.drum(coal, 0, 0.42, 0.14, 0.133, 0.76, 0.116, 10, 1.18)
    k.drum(brass, 0, 0.557, 0.471, 0.14, 0.08, 0.14, 10, 1.18)
    k.drum(rock, 0, 0.582, 0.535, 0.092, 0.03, 0.092, 10, 1.18)
  } else {
    k.box(steel, 0, 0.31, 0, 0.5, 0.21, 0.57)
    for (const x of [-0.126, 0.126]) {
      k.drum(a === 4 ? '#aaf4ff' : trim[0], x, 0.67, 0, 0.094, 0.68, 0.094, 8, 0.6)
      k.drum(c, x, 1.03, 0.244, 0.1, 0.2, 0, 8, 0.6)
      k.drum(coal, x, 0.42, -0.175, 0.12, 0.094, 0.095, 8, 0.6)
    }
  }
  k.box(a < 2 ? oak : rock, 0, 0.166, 0, 0.503, 0.109, 0.68)
  for (const x of [-0.274, 0.274])
    for (const z of [-0.212, 0.212]) {
      k.drum(coal, x, 0.153, z, 0.157, 0.075, 0.157, 10, 0, Math.PI / 2)
      k.drum(brass, x * 1.1, 0.153, z, 0.069, 0.086, 0.069, 8, 0, Math.PI / 2)
    }
}
function build(type: string, a: number, side: number) {
  const k = new Kit(),
    c = trim[side]
  if (type === 'plane') {
    k.drum(steel, 0, 0, 0, 0.135, 1.26, 0.072, 8, -Math.PI / 2)
    k.drum(c, 0, 0, 0.67, 0.134, 0.18, 0.018, 8, Math.PI / 2)
    k.box('#96ccc6', 0, 0.12, 0.02, 0.155, 0.095, 0.33)
    for (const f of [-1, 1]) {
      k.box(steel, 0.46 * f, 0, 0.1, 0.91, 0.06, 0.32, 0, -0.17 * f)
      k.box(c, 0.84 * f, 0.003, 0.035, 0.086, 0.068, 0.32, 0, -0.17 * f)
      k.box(rock, 0.21 * f, 0, -0.51, 0.39, 0.042, 0.17, 0, -0.3 * f)
    }
    k.box(c, 0, 0.14, -0.54, 0.044, 0.32, 0.2, -0.26)
  } else if (type === 'army') {
    for (let i = -1; i < 2; i++) soldier(k, i * 0.48, i === 0 ? 0.34 : -0.12, c, a)
    if (a >= 2) launcher(k, a, c)
  } else if (type === 'ship') {
    k.drum(oak, 0, 0.075, 0, 0.33, 0.31, 0.535, 8)
    for (const part of k.parts) part.scale(0.74, 1, 1.84)
    k.box(stone, 0, 0.234, 0, 0.56, 0.05, 1.33)
    if (a < 2) {
      for (const z of [-0.31, 0.27]) {
        k.drum(oak, 0, 0.72, z, 0.033, 1.28, 0.031)
        k.box(oak, 0, 1.14, z, 0.84, 0.042, 0.034)
        for (let i = 0; i < 5; i++)
          k.box(
            i === 2 ? c : '#f9e3b2',
            0,
            0.56 + i * 0.128,
            z + 0.116 * Math.sin(i * 0.785),
            0.76,
            0.144,
            0.048,
            0.46 * (i - 2),
          )
      }
    } else {
      k.box(steel, 0, 0.4, -0.23, 0.43, 0.34, 0.5)
      k.box(c, 0, 0.56, -0.23, 0.455, 0.079, 0.53)
      k.drum(coal, 0, 0.76, -0.28, 0.048, 0.43)
      k.box(rock, 0, 0.4, 0.43, 0.36, 0.25, 0.33)
      for (const x of [-0.1, 0.1]) k.drum(steel, x, 0.52, 0.73, 0.041, 0.5, 0.04, 6, 1.34)
    }
  } else if (type === 'ruin') {
    for (let i = 0; i < 14; i++) {
      const h = 0.12 + ((i * 61) % 17) * 0.026
      k.box(
        i % 2 ? rock : coal,
        0.54 * Math.sin(i * 2.4),
        h / 2,
        0.45 * Math.cos(i * 2.4),
        0.24,
        h,
        0.21,
        0.11 * i,
        0.6 * i,
      )
    }
  } else {
    const base = type === 'base'
    k.drum(rock, 0, -0.076, 0, 0.93, 0.201, 0.845, 10)
    k.drum(stone, 0, 0.045, 0, 0.85, 0.063, 0.825, 10)
    for (let i = 0; i < 16; i++) {
      const x = 0.734 * Math.sin((tau * i) / 16),
        z = 0.734 * Math.cos((tau * i) / 16)
      k.drum(i % 3 ? oak : rock, x, 0.18, z, 0.09, i % 3 ? 0.264 : 0.36, 0.044, 5)
    }
    for (const x of base ? [-0.385, 0.37] : [0]) {
      k.drum(a > 1 ? steel : stone, x, 0.226, -0.11, 0.31, 0.305, 0.275, 7)
      k.drum(c, x, 0.374, -0.11, 0.29, 0.085, 0.29, 7)
      k.drum(a ? (side === 1 ? '#933431' : '#364654') : oak, x, 0.567, -0.11, 0.36, 0.34, 0.034, 7)
      k.box(coal, x, 0.196, 0.171, 0.112, 0.206, 0.03)
      if (a >= 1)
        for (const z of [-0.44, 0.36]) {
          k.drum(stone, x, 0.42, z, 0.176, 0.726, 0.15, 8)
          k.drum(c, x, 0.76, z, 0.19, 0.094, 0.19, 8)
          k.drum(a > 1 ? coal : oak, x, 0.878, z, 0.222, 0.226, 0, 8)
        }
    }
    if (a >= 2) {
      for (const x of [-0.21, 0.18]) {
        k.box(steel, x, 0.698, -0.34, 0.34, 1.14, 0.36)
        for (let i = 0; i < 5; i++)
          k.box(a === 4 ? '#87efff' : brass, x, 0.66 + i * 0.132, -0.154, 0.255, 0.045, 0.02)
        k.box(rock, x, 1.273, -0.34, 0.39, 0.095, 0.395)
      }
      if (a >= 3) k.drum(coal, 0.4, 0.789, 0.07, 0.22, 1.39, 0.173, 10)
      if (a === 4) k.add(new T.OctahedronGeometry(0.245), '#76faff', 0.4, 1.81, 0.07)
    }
    if (side !== 2) {
      k.drum(coal, -0.47, 0.956, -0.25, 0.036, 1.84, 0.022)
      for (let i = 0; i < 4; i++)
        k.box(
          c,
          -0.37 + 0.18 * i,
          1.65 - i * 0.022,
          -0.25 + 0.072 * Math.sin(i * 1.7),
          0.2,
          0.414 - i * 0.021,
          0.036,
          0,
          -0.38 * Math.cos(i * 1.7),
        )
      k.drum(brass, -0.47, 1.9, -0.25, 0.061, 0.112, 0)
      if (base) {
        const l = new Kit()
        launcher(l, a, c)
        k.parts.push(l.finish().scale(0.62, 0.62, 0.62).translate(0.02, 0.12, 0.54))
      }
    }
  }
  return k.finish()
}
const up = new T.Vector3(0, 1, 0),
  mat = new T.Matrix4(),
  obj = new T.Object3D(),
  east = new T.Vector3(),
  south = new T.Vector3()
export function transform(v: T.Vector3, height: number, size: number, heading = 0, lean = 0) {
  east.crossVectors(up, v).normalize()
  south.crossVectors(east, v)
  obj.quaternion.setFromRotationMatrix(mat.makeBasis(east, v, south))
  obj.rotateY(heading)
  obj.rotateX(-lean)
  obj.position.copy(v).multiplyScalar(height)
  obj.scale.setScalar(size)
  obj.updateMatrix()
  return obj.matrix
}
export class Models {
  material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.89 })
  batches = new Map<string, T.InstancedMesh>()
  constructor(public scene: T.Scene) {}
  begin() {
    for (const m of this.batches.values()) m.count = 0
  }
  put(
    type: string,
    age: number,
    side: number,
    v: T.Vector3,
    h: number,
    size: number,
    heading = 0,
    lean = 0.33,
  ) {
    const id = type + age + side
    let m = this.batches.get(id)
    if (!m) {
      m = new T.InstancedMesh(build(type, age, side), this.material, 32)
      m.frustumCulled = false
      m.count = 0
      this.batches.set(id, m)
      this.scene.add(m)
    }
    if (m.count < 32) m.setMatrixAt(m.count++, transform(v, h, size, heading, lean))
  }
  end() {
    for (const m of this.batches.values()) {
      m.visible = m.count > 0
      if (m.count) m.instanceMatrix.needsUpdate = true
    }
  }
}
