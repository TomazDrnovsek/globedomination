import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const tau = 2 * Math.PI
const trim = ['#fff5cd', '#ff313e', '#c5b794'],
  rock = '#494849',
  steel = '#53636a',
  coal = '#232932'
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
  joint(start: number, kind: number, phase: number) {
    for (const g of this.parts.slice(start)) g.userData.joint = [kind, phase]
  }
  finish() {
    if (this.parts.some((g) => g.userData.joint))
      for (const g of this.parts) {
        const data = new Float32Array(g.attributes.position.count * 2)
        if (g.userData.joint) for (let i = 0; i < data.length; i += 2) data.set(g.userData.joint, i)
        g.setAttribute('joint', new T.BufferAttribute(data, 2))
      }
    return mergeGeometries(this.parts)
  }
}
function soldier(k: Kit, x: number, z: number, c: string, j: number) {
  const tint = j === 0 ? '#687a73' : '#576864'
  for (const f of [-1, 1]) {
    const start = k.parts.length,
      l = x + f * 0.08
    k.box(tint, l, 0.26, z, 0.132, 0.215, 0.139)
    k.box('#424d4b', l, 0.135, z, 0.119, 0.182, 0.123)
    k.box(coal, l, 0.2, z + 0.065, 0.11, 0.08, 0.04)
    k.box('#282d2c', l, 0.05, z + 0.036, 0.132, 0.103, 0.207)
    k.box('#111a24', l, 0.015, z + 0.04, 0.137, 0.03, 0.212)
    k.joint(start, f, j)
    const arm = k.parts.length
    k.box(tint, x + 0.196 * f, 0.49, z, 0.102, 0.2, 0.13, 0.15)
    k.box(c, x + 0.196 * f, 0.524, z, 0.11, 0.05, 0.14, 0.15)
    k.box('#39494b', x + 0.196 * f, 0.396, z + 0.06, 0.106, 0.157, 0.105, -1.03)
    k.box(coal, x + 0.196 * f, 0.38, z + 0.138, 0.091, 0.092, 0.084)
    k.joint(arm, 2 * f, j)
  }
  k.drum(tint, x, 0.454, z, 0.181, 0.274, 0.197, 8)
  k.drum(coal, x, 0.346, z, 0.193, 0.06, 0.192)
  k.box('#303e40', x, 0.481, z + 0.126, 0.24, 0.209, 0.081)
  k.box(c, x, 0.536, z + 0.176, 0.143, 0.034, 0.02)
  for (const i of [-1, 0, 1]) k.box(steel, x + i * 0.084, 0.424, z + 0.178, 0.072, 0.113, 0.035)
  k.box('#334143', x, 0.486, z - 0.167, 0.264, 0.253, 0.115)
  k.box('#6a776f', x, 0.525, z - 0.23, 0.22, 0.11, 0.032)
  k.box('#2b3333', x, 0.627, z, 0.186, 0.12, 0.17)
  k.drum('#323d43', x, 0.695, z, 0.146, 0.119, 0.139, 10)
  k.box('#101e27', x, 0.703, z + 0.119, 0.237, 0.075, 0.05)
  k.box('#7abec7', x, 0.719, z + 0.146, 0.197, 0.025, 0.01)
  k.drum('#63746b', x, 0.794, z, 0.177, 0.122, 0.123, 10)
  k.drum('#283434', x, 0.748, z, 0.184, 0.029, 0.18, 10)
  k.box(c, x, 0.807, z, 0.062, 0.1, 0.286)
  for (const f of [-1, 1]) k.box(coal, x + f * 0.145, 0.702, z, 0.052, 0.109, 0.094)
}
function ship(k: Kit, c: string) {
  // Tapered hull and stepped superstructure.
  const plan = new T.Shape()
  plan.moveTo(0, 1.26)
  plan.lineTo(0.274, 0.52)
  plan.lineTo(0.279, -0.74)
  plan.lineTo(0.195, -1.04)
  plan.lineTo(-0.195, -1.04)
  plan.lineTo(-0.279, -0.74)
  plan.lineTo(-0.274, 0.52)
  plan.closePath()
  for (const [h, y, col] of [
    [0.13, 0.02, coal],
    [0.046, 0.155, c],
    [0.055, 0.202, steel],
  ] as const)
    k.add(new T.ExtrudeGeometry(plan, { depth: h, bevelEnabled: false }), col, 0, y, 0, Math.PI / 2)
  k.box('#838f90', 0, 0.268, 0.03, 0.41, 0.276, 0.96)
  k.box('#bbc6c1', 0, 0.438, 0.116, 0.374, 0.16, 0.413)
  k.box('#182a37', 0, 0.503, 0.135, 0.401, 0.066, 0.401)
  k.box(steel, 0, 0.561, 0.123, 0.427, 0.044, 0.447)
  k.drum(iron, 0, 0.745, -0.094, 0.069, 0.495, 0.032)
  k.drum('#c5d0c9', 0, 0.718, -0.324, 0.099, 0.23, 0.09)
  k.box(c, 0, 0.973, -0.094, 0.258, 0.025, 0.057)
  k.box('#86c3b9', 0, 0.785, -0.101, 0.36, 0.025, 0.051)
  k.drum('#94a19f', 0, 0.259, 0.75, 0.121, 0.121, 0.087, 8)
  for (let i = 0; i < 6; i++)
    for (const f of [-1, 1]) {
      k.box(coal, 0.225 * f, 0.231, -0.41 + i * 0.15, 0.039, 0.043, 0.071)
      k.box('#c6d1d1', 0.239 * f, 0.261, -0.58 + i * 0.2, 0.016, 0.079, 0.015)
    }
  k.box(coal, 0, 0.227, -0.727, 0.354, 0.025, 0.387)
  for (const f of [-1, 1]) k.box(c, 0.068 * f, 0.244, -0.73, 0.023, 0.008, 0.176)
  k.box(c, 0, 0.244, -0.73, 0.134, 0.008, 0.026)
}
const iron = '#465860'
function build(type: string, side: number) {
  const k = new Kit(),
    c = trim[side]
  if (type === 'plane') {
    k.drum('#8c9ea4', 0, 0, 0.108, 0.166, 1.51, 0.118, 12, Math.PI / 2)
    k.drum(steel, 0, 0, 0.997, 0.118, 0.275, 0.008, 12, Math.PI / 2)
    k.add(new T.SphereGeometry(1, 12, 7).scale(0.103, 0.111, 0.34), '#19313f', 0, 0.12, 0.476)
    k.box('#9ce1ea', 0, 0.218, 0.526, 0.061, 0.012, 0.162, -0.13)
    for (const f of [-1, 1]) {
      const wing = new T.Shape()
      wing.moveTo(0, 0.64)
      wing.lineTo(f * 0.97, -0.24)
      wing.lineTo(f * 0.93, -0.42)
      wing.lineTo(0, -0.334)
      k.add(
        new T.ExtrudeGeometry(wing, { depth: 0.054, bevelEnabled: false }),
        '#8f9da2',
        0,
        0.028,
        0,
        Math.PI / 2,
      )
      k.box(c, 0.79 * f, 0.038, -0.244, 0.113, 0.021, 0.235, 0, -0.19 * f)
      k.drum(iron, 0.141 * f, 0, -0.255, 0.115, 1.21, 0.097, 10, Math.PI / 2)
      k.drum('#20272b', 0.141 * f, 0, -0.878, 0.093, 0.132, 0.099, 10, Math.PI / 2)
      k.drum('#ffc47f', 0.141 * f, 0, -0.945, 0.065, 0.016, 0.065, 9, Math.PI / 2)
      k.box(steel, 0.32 * f, 0.012, -0.705, 0.58, 0.04, 0.239, 0, 0.34 * f)
      k.box('#36454e', 0.202 * f, 0.193, -0.682, 0.047, 0.414, 0.254, -0.49, 0, -0.32 * f)
      k.box(c, 0.255 * f, 0.359, -0.772, 0.05, 0.064, 0.26, -0.49, 0, -0.32 * f)
    }
  } else if (type === 'army' || type === 'squad') {
    soldier(k, 0, 0.351, c, 0)
    for (const f of [-1, 1]) soldier(k, 0.413 * f, -0.14, c, f)
  } else if (type === 'ship') ship(k, c)
  else if (type === 'ruin') {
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
    const base = type === 'base' || type === 'fort'
    k.box(iron, 0, -0.025, 0, 1.65, 0.145, 1.35)
    k.box('#879088', 0, 0.046, 0, 1.611, 0.037, 1.32)
    for (const f of [-1, 1]) {
      k.box(coal, 0.768 * f, 0.11, 0, 0.066, 0.162, 1.32)
      for (let j = 0; j < 5; j++) k.box(c, 0.768 * f, 0.2, j * 0.248 - 0.51, 0.069, 0.02, 0.128)
      for (let j = 0; j < 6; j++)
        k.box('#e5b752', -0.529 + 0.215 * j, 0.071, f * 0.61, 0.104, 0.015, 0.037)
    }
    k.box('#495752', -0.313, 0.24, -0.112, 0.68, 0.355, 0.933)
    k.box(iron, -0.313, 0.426, -0.112, 0.705, 0.045, 0.953)
    for (let j = 0; j < 7; j++) k.box('#96a7a5', -0.313, 0.46, j * 0.139 - 0.531, 0.697, 0.025, 0.025)
    k.box(coal, -0.313, 0.208, 0.36, 0.53, 0.27, 0.021)
    k.box(c, -0.313, 0.372, 0.374, 0.592, 0.052, 0.028)
    for (let j = 0; j < 4; j++) k.box(steel, -0.313, 0.112 + 0.055 * j, 0.376, 0.468, 0.033, 0.016)
    k.box('#596b6d', 0.347, 0.22, -0.253, 0.51, 0.31, 0.566)
    k.box(c, 0.347, 0.384, -0.253, 0.539, 0.052, 0.59)
    k.box('#172630', 0.347, 0.46, -0.253, 0.492, 0.109, 0.562)
    k.box(steel, 0.347, 0.535, -0.253, 0.57, 0.047, 0.61)
    for (let j = 0; j < 4; j++) k.box('#b5edea', 0.169 + j * 0.122, 0.463, 0.033, 0.085, 0.064, 0.014)
    const h = base ? 1.06 : 0.797
    k.drum(coal, 0.35, h - 0.27, -0.32, 0.037, 0.58, 0.025)
    const dish = k.parts.length
    k.add(
      new T.SphereGeometry(0.238, 14, 6, 0, Math.PI * 2, 0, 1.24).scale(1, 0.54, 1),
      '#d0d5c9',
      0.35,
      h,
      -0.32,
      -1.96,
    )
    k.box(c, 0.35, h, -0.16, 0.038, 0.04, 0.242, 0.4)
    k.joint(dish, 3, 0)
    if (base) {
      k.drum('#24343d', 0.344, 0.086, 0.315, 0.255, 0.036, 0.255, 14)
      for (const f of [-1, 1]) k.box(c, 0.344 + 0.076 * f, 0.108, 0.315, 0.035, 0.01, 0.217)
      k.box(c, 0.344, 0.108, 0.315, 0.153, 0.01, 0.034)
      for (const x of [-0.61, -0.3, 0]) {
        k.box('#b66a3f', x, 0.124, 0.498, 0.248, 0.112, 0.119)
        k.box('#674537', x, 0.185, 0.498, 0.065, 0.016, 0.12)
      }
    }
    if (type === 'Depot' || type === 'Port') {
      for (let j = 0; j < 3; j++) {
        const x = 0.14 + j * 0.235
        k.box(j === 1 ? '#bd6744' : '#687675', x, 0.175, 0.321, 0.205, 0.211, 0.43)
        for (let b = 0; b < 4; b++) k.box(iron, x, 0.282, 0.18 + b * 0.093, 0.2, 0.018, 0.014)
      }
    }
    if (type === 'Relay') {
      for (const x of [-0.47, -0.28])
        k.box(iron, x, 0.98, -0.161, 0.057, 1.22, 0.046, 0, 0, x < -0.3 ? -0.069 : 0.069)
      for (const y of [0.66, 1.04, 1.4]) k.box('#ffb050', -0.37, y, -0.161, 0.34, 0.06, 0.035)
      k.drum('#ff7047', -0.37, 1.61, -0.161, 0.066, 0.132)
      k.drum('#ffc86a', 0, 0.073, 0, 0.91, 0.028, 0.93, 12)
    }
    if (type === 'Ridge' || type === 'Forest') {
      for (const x of [0.18, 0.51]) k.drum(iron, x, 0.204, 0.31, 0.14, 0.278, 0.14, 10)
    }
    if (type === 'fort') {
      for (let j = 0; j < 12; j++) {
        const a = (j * tau) / 12
        k.box(
          j % 2 ? '#6c7779' : '#a0a795',
          1.04 * Math.sin(a),
          0.11,
          1.04 * Math.cos(a),
          0.5,
          0.28,
          0.141,
          0,
          a,
        )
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
  time = { value: 0 }
  moving = new Map<string, T.MeshStandardMaterial>()
  constructor(public scene: T.Scene) {}
  animated(type: string) {
    if (['ship', 'plane', 'ruin'].includes(type)) return this.material
    if (!this.moving.has(type)) {
      const mat = this.material.clone()
      mat.customProgramCacheKey = () => (type === 'army' ? 'march' : 'rest')
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.seconds = this.time
        shader.vertexShader =
          'uniform float seconds; attribute vec2 joint;\n' +
          shader.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `
        #include <beginnormal_vertex>
        float gait=sin(seconds*10.+joint.y*2.17+float(gl_InstanceID));
        float angle=joint.x==3.?seconds*.93:sign(joint.x)*gait*(abs(joint.x)>1.5?-.48:.63)*${type === 'army' ? '1.' : '.065'};
        mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        if(joint.x==3.)objectNormal.xz=spin*objectNormal.xz;
        else objectNormal.yz=spin*objectNormal.yz;
       `,
            )
            .replace(
              '#include <begin_vertex>',
              `
        #include <begin_vertex>
        if(joint.x==3.)transformed.xz=spin*(position.xz-vec2(.35,-.32))+vec2(.35,-.32);
        else if(joint.x!=0.){
          vec2 pivot=vec2(abs(joint.x)>1.5?.574:.33,joint.y==0.?.351:-.14);
          transformed.yz=spin*(position.yz-pivot)+pivot;
        }
       `,
            )
      }
      this.moving.set(type, mat)
    }
    return this.moving.get(type)!
  }
  begin(time: number) {
    this.time.value = time
    for (const m of this.batches.values()) m.count = 0
  }
  put(
    type: string,

    side: number,
    v: T.Vector3,
    h: number,
    size: number,
    heading = 0,
    lean = 0.33,
  ) {
    const id = type + side
    let m = this.batches.get(id)
    if (!m) {
      m = new T.InstancedMesh(build(type, side), this.animated(type), 32)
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
