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
  joint(start: number, kind: number, phase: number, pivot = 0) {
    for (const g of this.parts.slice(start)) g.userData.joint = [kind, phase, pivot]
  }
  finish() {
    if (this.parts.some((g) => g.userData.joint))
      for (const g of this.parts) {
        const data = new Float32Array(g.attributes.position.count * 3)
        if (g.userData.joint) for (let i = 0; i < data.length; i += 3) data.set(g.userData.joint, i)
        g.setAttribute('joint', new T.BufferAttribute(data, 3))
      }
    return mergeGeometries(this.parts)
  }
}
function soldier(k: Kit, x: number, z: number, c: string, j: number) {
  const leader = j === 0,
    cloth = leader ? '#5c6850' : j < 0 ? '#69765b' : '#718173',
    skin = leader ? '#d59662' : j < 0 ? '#9d5a39' : '#e0ab7c',
    web = '#41493e'
  // Bent knees and staggered elbow poses, with independent pivots for the gait.
  for (const f of [-1, 1]) {
    const leg = k.parts.length,
      l = x + f * 0.073
    k.drum(cloth, l, 0.324, z + 0.022, 0.065, 0.222, 0.078, 7, -0.19)
    k.drum(web, l, 0.16, z + 0.023, 0.048, 0.193, 0.059, 7, 0.21)
    k.box('#676b51', l + f * 0.055, 0.319, z, 0.048, 0.095, 0.109)
    k.box('#39423b', l, 0.231, z + 0.083, 0.093, 0.092, 0.044)
    k.box('#352e29', l, 0.058, z + 0.026, 0.106, 0.091, 0.168)
    k.box('#1c2226', l, 0.02, z + 0.029, 0.11, 0.031, 0.18)
    k.joint(leg, f, j, z)
    const arm = k.parts.length,
      a = x + f * 0.161
    k.drum(cloth, a, 0.594, z + 0.018, 0.052, 0.171, 0.067, 7, -0.18, 0.16 * f)
    k.drum(c, a, 0.597, z + 0.019, 0.062, 0.047, 0.063, 7, -0.18, 0.16 * f)
    k.drum(cloth, a + 0.011 * f, 0.484, z + 0.098, 0.042, 0.183, 0.053, 7, -1.2)
    k.drum(skin, a + 0.011 * f, 0.464, z + 0.17, 0.041, 0.046, 0.04, 7, -1.2)
    k.box('#322e26', a + 0.012 * f, 0.457, z + 0.205, 0.078, 0.073, 0.085)
    k.joint(arm, 2 * f, j, z)
  }
  k.drum(cloth, x, 0.542, z, 0.124, 0.263, 0.151, 8, 0.097)
  k.drum('#332e24', x, 0.431, z, 0.147, 0.05, 0.148, 9)
  k.box(web, x, 0.562, z + 0.101, 0.211, 0.203, 0.074)
  k.box(c, x, 0.602, z + 0.144, 0.107, 0.026, 0.014)
  for (const f of [-1, 1]) {
    k.box('#8c865f', x + f * 0.081, 0.59, z + 0.11, 0.032, 0.17, 0.061, 0, 0, 0.117 * f)
    k.box('#586140', x + f * 0.061, 0.496, z + 0.146, 0.099, 0.094, 0.049)
    k.box('#aaa37f', x + f * 0.061, 0.519, z + 0.17, 0.096, 0.014, 0.016)
  }
  k.box('#3a4236', x, 0.544, z - 0.137, 0.223, 0.227, 0.107)
  k.drum('#97865b', x, 0.64, z - 0.183, 0.042, 0.258, 0.042, 8, 0, Math.PI / 2)
  // The field camera sees the harness, rolled kit and number tabs from behind.
  k.box('#5e6753', x, 0.532, z - 0.202, 0.19, 0.147, 0.043)
  k.box('#272f29', x, 0.542, z - 0.227, 0.188, 0.014, 0.006)
  k.box(c, x, 0.567, z - 0.228, 0.082, 0.022, 0.009)
  k.box(web, x, 0.481, z - 0.232, 0.077, 0.05, 0.024)
  for (const f of [-1, 1]) {
    k.box('#3e4538', x + f * 0.073, 0.563, z - 0.217, 0.019, 0.212, 0.021)
    k.box('#a39777', x + f * 0.073, 0.52, z - 0.231, 0.026, 0.024, 0.009)
    k.box('#515b43', x + f * 0.126, 0.513, z - 0.135, 0.044, 0.116, 0.085)
    k.box('#928669', x + f * 0.126, 0.571, z - 0.135, 0.049, 0.018, 0.088)
  }
  if (leader) {
    k.drum(coal, x - 0.092, 0.762, z - 0.172, 0.009, 0.303, 0.005, 5)
    k.box('#f8b13f', x, 0.669, z + 0.065, 0.224, 0.046, 0.118)
  }
  k.drum(skin, x, 0.688, z + 0.024, 0.06, 0.105, 0.061, 8)
  k.drum(skin, x, 0.778, z + 0.043, 0.088, 0.139, 0.111, 9)
  k.drum('#473127', x, 0.756, z - 0.023, 0.09, 0.099, 0.099, 9)
  k.box(skin, x, 0.767, z + 0.144, 0.041, 0.038, 0.033)
  k.box('#4e382a', x, 0.73, z + 0.105, 0.121, 0.043, 0.059)
  for (const f of [-1, 1]) {
    k.box('#302b26', x + 0.047 * f, 0.797, z + 0.141, 0.052, 0.015, 0.013)
    k.box('#1e2221', x + 0.047 * f, 0.781, z + 0.142, 0.023, 0.012, 0.014)
    k.drum(skin, x + 0.107 * f, 0.766, z + 0.026, 0.022, 0.053, 0.019, 6)
  }
  if (leader) {
    k.drum('#202729', x, 0.825, z + 0.038, 0.116, 0.039, 0.123, 10)
    k.add(
      new T.SphereGeometry(1, 10, 5).scale(0.139, 0.063, 0.133),
      c === '#ff313e' ? '#a22231' : '#304a54',
      x + 0.014,
      0.864,
      z + 0.025,
      0,
      0,
      -0.18,
    )
    k.box('#ffca62', x - 0.03, 0.855, z + 0.153, 0.032, 0.044, 0.014)
  } else {
    k.add(new T.SphereGeometry(0.131, 10, 5, 0, tau, 0, 1.64), cloth, x, 0.821, z + 0.032)
    k.drum(web, x, 0.819, z + 0.031, 0.144, 0.029, 0.135, 10)
    k.drum(c, x, 0.853, z + 0.032, 0.13, 0.025, 0.122, 10)
    for (const f of [-1, 1]) k.box(web, x + f * 0.116, 0.796, z + 0.01, 0.033, 0.075, 0.061)
  }
}
function carrier(k: Kit, c: string) {
  const armor = '#697660',
    glass = '#1a3641'
  k.box(coal, 0, 0.264, 0, 0.633, 0.212, 1.452)
  k.box(armor, 0, 0.425, 0, 0.801, 0.233, 1.57)
  k.box(armor, 0, 0.615, -0.189, 0.75, 0.22, 1.009)
  k.box('#83907b', 0, 0.562, 0.528, 0.718, 0.11, 0.452, 0.117)
  k.box(glass, 0, 0.691, 0.288, 0.717, 0.243, 0.04, -0.48)
  k.box(armor, 0, 0.691, 0.305, 0.034, 0.243, 0.031, -0.48)
  k.box('#98a082', 0, 0.798, -0.219, 0.786, 0.06, 1.04)
  k.drum(coal, 0, 0.844, -0.197, 0.209, 0.05, 0.211, 10)
  k.drum('#687465', 0, 0.901, -0.197, 0.192, 0.086, 0.165, 10)
  k.box(c, 0, 0.947, -0.197, 0.227, 0.015, 0.066)
  k.drum('#222e31', -0.333, 0.943, -0.633, 0.019, 0.459, 0.007, 6)
  k.box(coal, 0, 0.316, 0.817, 0.902, 0.101, 0.1)
  k.box(coal, 0, 0.311, -0.799, 0.9, 0.085, 0.066)
  k.box('#313e36', 0, 0.553, -0.746, 0.56, 0.399, 0.113)
  for (const f of [-1, 1]) {
    k.box('#52634d', f * 0.135, 0.547, -0.804, 0.248, 0.356, 0.025)
    k.box(glass, f * 0.134, 0.647, -0.823, 0.18, 0.097, 0.022)
    k.box('#c3bc97', f * 0.051, 0.536, -0.828, 0.055, 0.022, 0.026)
    k.box('#3b443b', f * 0.324, 0.422, -0.792, 0.118, 0.139, 0.04)
    k.box('#ef492e', f * 0.325, 0.45, -0.819, 0.086, 0.055, 0.021)
    k.box('#ffe499', f * 0.325, 0.391, -0.819, 0.069, 0.023, 0.02)
    k.box(c, f * 0.329, 0.694, -0.71, 0.075, 0.035, 0.02)
    for (const y of [0.404, 0.582]) k.box(steel, f * 0.249, y, -0.828, 0.062, 0.024, 0.03)
  }
  k.box('#677564', 0, 0.342, -0.882, 0.544, 0.033, 0.125)
  for (let i = 0; i < 5; i++) k.box('#373d37', 0, 0.838, -0.64 + 0.047 * i, 0.53, 0.024, 0.022)
  for (let i = 0; i < 6; i++) k.box(coal, (i - 2.5) * 0.064, 0.441, 0.79, 0.036, 0.13, 0.02)
  for (const f of [-1, 1]) {
    k.box('#ffda85', 0.295 * f, 0.477, 0.796, 0.132, 0.076, 0.031)
    k.box('#fff6c1', 0.295 * f, 0.477, 0.813, 0.086, 0.059, 0.012)
    k.box('#202a2b', f * 0.44, 0.65, 0.247, 0.067, 0.088, 0.051)
    k.box(c, f * 0.185, 0.63, 0.509, 0.081, 0.017, 0.399, 0.117)
    k.box(c, 0.405 * f, 0.484, -0.01, 0.018, 0.062, 1.399)
    for (let i = 0; i < 3; i++) {
      const z = -0.528 + i * 0.526
      k.drum('#1a2021', 0.394 * f, 0.203, z, 0.194, 0.155, 0.194, 14, 0, Math.PI / 2)
      k.drum(steel, 0.475 * f, 0.203, z, 0.119, 0.022, 0.119, 10, 0, Math.PI / 2)
      k.drum(coal, 0.49 * f, 0.203, z, 0.076, 0.022, 0.076, 8, 0, Math.PI / 2)
      k.box(glass, 0.379 * f, 0.689, z * 0.568 - 0.208, 0.014, 0.127, 0.244)
      k.box('#849075', 0.401 * f, 0.394, z, 0.036, 0.069, 0.421)
    }
  }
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
export function build(type: string, side: number) {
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
  } else if (type === 'squad' || type === 'pair') {
    soldier(k, 0, 0.48, c, 0)
    soldier(k, -0.58, -0.28, c, -1)
    if (type === 'squad') soldier(k, 0.58, -0.28, c, 1)
  } else if (type === 'army') {
    soldier(k, -0.38, 0.82, c, 0)
    soldier(k, 0.34, 0.6, c, -1)
    soldier(k, 0.62, -0.17, c, 1)
    const start = k.parts.length
    carrier(k, c)
    for (const p of k.parts.slice(start)) p.scale(0.91, 0.91, 0.91).translate(-0.28, 0, -0.56)
  } else if (type === 'leader' || type === 'scout' || type === 'guard') {
    soldier(k, 0, 0, c, type === 'leader' ? 0 : type === 'scout' ? 1 : -1)
  } else if (type === 'carrier') {
    carrier(k, c)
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
    const field = ['leader', 'guard', 'scout', 'squad', 'pair'].includes(type)
    if (['ship', 'plane', 'ruin', 'carrier'].includes(type)) return this.material
    if (!this.moving.has(type)) {
      const mat = this.material.clone()
      mat.customProgramCacheKey = () => (field ? 'field' : type === 'army' ? 'march' : 'rest')
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.seconds = this.time
        shader.vertexShader =
          (field ? 'attribute float stride;' : '') +
          'uniform float seconds; attribute vec3 joint;\n' +
          shader.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `
        #include <beginnormal_vertex>
        float gait=sin(seconds*10.+joint.y*2.17+float(gl_InstanceID));
        float angle=joint.x==3.?seconds*.93:sign(joint.x)*gait*(abs(joint.x)>1.5?-.34:.49)*${field ? 'stride' : type === 'army' ? '1.' : '.065'};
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
          vec2 pivot=vec2(abs(joint.x)>1.5?.65:.434,joint.z);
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
    walking = false,
  ) {
    this.place(type, side, transform(v, h, size, heading, lean), walking)
  }
  place(type: string, side: number, matrix: T.Matrix4, walking = false) {
    const id = type + side
    let m = this.batches.get(id)
    if (!m) {
      m = new T.InstancedMesh(build(type, side), this.animated(type), 32)
      if (['leader', 'guard', 'scout', 'squad', 'pair'].includes(type))
        m.geometry.setAttribute('stride', new T.InstancedBufferAttribute(new Float32Array(32), 1))
      m.frustumCulled = false
      m.count = 0
      this.batches.set(id, m)
      this.scene.add(m)
    }
    if (m.count >= 32) return
    const stride = m.geometry.getAttribute('stride')
    if (stride) {
      stride.setX(m.count, walking ? 1 : 0.065)
      stride.needsUpdate = true
    }
    m.setMatrixAt(m.count++, matrix)
  }
  end() {
    for (const m of this.batches.values()) {
      m.visible = m.count > 0
      if (m.count) m.instanceMatrix.needsUpdate = true
    }
  }
}
