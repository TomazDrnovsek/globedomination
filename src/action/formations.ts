import * as T from 'three'
import { unit } from '../render/geo'
import { Kit, transform } from '../render/models'
import type { Miniatures } from '../render/miniatures'
import { random } from '../sim/bot'
import { continent } from './land'
import type { Surface } from './surface'

// Rings run from buried talus up the cliff, then inward over the summit.
// Each stratum shares its fractured outline with the adjacent one.
type Ring = [height: number, width: number, depth: number, color: string]
function outcrop(
  k: Kit,
  x: number,
  z: number,
  size: number,
  seed: number,
  rings: Ring[],
  roughness = 0.05,
) {
  const rng = random(seed),
    count = 14
  const side = Array.from({ length: count }, (_, i) => {
    const a = (2 * Math.PI * (i + 0.33 * rng())) / count
    const radius = 0.82 + 0.29 * rng() + 0.13 * Math.sin(3 * a)
    return { u: Math.cos(a) * radius, v: Math.sin(a) * radius, rift: (rng() - 0.5) * roughness }
  })
  let last: number[][] = []
  for (const [h, w, d, color] of rings) {
    const row = side.map(({ u, v, rift }) => [
      size * (u * w + 0.07 * h),
      size * (h + rift * w),
      size * v * d,
    ])
    if (last.length) {
      const triangles: number[] = []
      for (let j = 0; j < count; j++) {
        const next = (j + 1) % count
        triangles.push(...last[j], ...row[j], ...row[next])
        if (w) triangles.push(...row[next], ...last[next], ...last[j])
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(triangles, 3))
      k.add(g, color, x, 0, z)
    }
    last = row
  }
}
function sculpture(type: string) {
  const k = new Kit()
  if (type === 'tepui' || type === 'mesa') {
    const lush = type === 'tepui'
    for (const [i, [x, z, s]] of [
      [0, 0, 1],
      [-0.6, 0.32, 0.49],
      [0.68, 0.22, 0.35],
    ].entries()) {
      outcrop(
        k,
        x,
        z,
        s,
        513 + i,
        [
          [-0.44, 1, 0.65, ''],
          [0.11, 0.82, 0.59, lush ? '#597542' : '#b26840'],
          [0.29, 0.6, 0.44, lush ? '#75574a' : '#aa4932'],
          [0.34, 0.57, 0.42, '#edac68'],
          [0.61, 0.54, 0.39, lush ? '#814838' : '#bd5135'],
          [0.69, 0.49, 0.35, lush ? '#657737' : '#ec9652'],
          [0.7, 0, 0, lush ? '#98ac4f' : '#ffc27a'],
        ],
        0.165,
      )
    }
  } else if (type === 'caldera') {
    outcrop(
      k,
      0,
      0,
      1,
      909,
      [
        [-0.44, 1, 1, ''],
        [0.08, 0.88, 0.79, '#697d45'],
        [0.25, 0.62, 0.58, '#805846'],
        [0.64, 0.33, 0.31, '#633f3a'],
        [0.68, 0.26, 0.23, '#f19555'],
        [0.49, 0.19, 0.16, '#a63620'],
        [0.51, 0, 0, '#ffb32b'],
      ],
      0.32,
    )
  } else if (type === 'karst') {
    for (const [i, [x, z, s]] of [
      [-0.62, 0.1, 0.79],
      [-0.26, -0.32, 1.14],
      [0.16, 0.19, 0.94],
      [0.56, -0.1, 0.68],
      [0.73, 0.29, 0.45],
      [-0.39, 0.38, 0.53],
    ].entries()) {
      outcrop(
        k,
        x,
        z,
        s,
        271 + i,
        [
          [-0.39, 0.38, 0.39, ''],
          [0.12, 0.33, 0.32, '#42764b'],
          [0.36, 0.21, 0.23, '#6a7563'],
          [0.71, 0.15, 0.19, '#9b9e83'],
          [0.83, 0.13, 0.14, '#43814b'],
          [0.89, 0, 0, '#8eac45'],
        ],
        0.48,
      )
    }
  } else if (type === 'acacia') {
    for (const [x, z, s] of [
      [-0.4, -0.23, 1],
      [0.55, 0.18, 0.72],
    ]) {
      k.drum('#704328', x, 0.26 * s, z, 0.09 * s, 0.67 * s, 0.047 * s, 5)
      for (let i = 0; i < 4; i++) {
        const a = i * 2.4,
          dx = Math.sin(a) * s,
          dz = Math.cos(a) * s
        k.add(
          new T.CylinderGeometry(0.026 * s, 0.047 * s, 0.55 * s, 5).rotateX(0.72).rotateY(a),
          '#633c28',
          x + 0.18 * dx,
          0.61 * s,
          z + 0.18 * dz,
        )
        k.add(
          new T.DodecahedronGeometry(s).scale(0.39, 0.17, 0.35),
          i % 2 ? '#92a733' : '#688534',
          x + 0.34 * dx,
          (0.79 + i * 0.044) * s,
          z + 0.34 * dz,
        )
      }
    }
  }
  return k.finish()
}

type Site = [longitude: number, latitude: number, scale: number, heading: number]
const sites: Record<string, Site[]> = {
  // Guiana highlands, Chapada Diamantina and the Congolese sandstone plateau
  tepui: [
    [-61, 5.2, 0.051, 0.23],
    [-64, 5.7, 0.029, -0.31],
    [-41.5, -12.6, 0.041, 0.88],
    [15, -4, 0.034, 0.15],
  ],
  // Canyonlands, Tassili, Ennedi, Wadi Rum, the Kimberley, the Gobi
  mesa: [
    [-113, 36, 0.043, 0.15],
    [8.6, 25, 0.052, -0.32],
    [22, 17.4, 0.039, 0.41],
    [35.5, 29.4, 0.029, 0.21],
    [126, -17.5, 0.04, 0.32],
    [103.7, 44, 0.048, -0.24],
  ],
  // Volcanic arcs including the Cascades, Central America, the Andes and Java
  caldera: [
    [-122, 46.2, 0.042, -0.2],
    [-90.9, 14.6, 0.036, 0.47],
    [-78.45, -0.68, 0.047, 0.18],
    [-71.9, -39.4, 0.037, 0.53],
    [-19.7, 64, 0.041, 0.15],
    [29.24, -1.5, 0.038, 0.83],
    [112.95, -7.95, 0.036, 0.26],
    [160.6, 56, 0.042, 0.51],
    [175.6, -39.2, 0.031, 0.2],
  ],
  // Guilin, northern Laos, Madagascar's tsingy, and the Dinaric Alps
  karst: [
    [110.3, 25.1, 0.049, 0.4],
    [102.4, 19, 0.042, -0.64],
    [44.8, -18.5, 0.028, 0.94],
    [16.4, 44, 0.029, -0.38],
  ],
  acacia: [
    [35, -2, 0.033, 0.05],
    [32, -6, 0.023, 0.82],
    [26, -16, 0.031, 0.17],
    [20, -19.8, 0.026, -0.4],
    [36, 9, 0.028, 0.16],
    [12, 9.3, 0.031, 0.81],
    [-4, 12, 0.028, 0.52],
    [29, -24, 0.023, 0.25],
  ],
}

export function formations(minis: Miniatures, surface: Surface) {
  const clear: T.Vector3[] = []
  for (const [type, spots] of Object.entries(sites)) {
    const items: T.Matrix4[] = []
    for (const [lon, lat, size, heading] of spots) {
      const v = unit(lon, lat)
      if (!continent(v.toArray())) continue
      const ground = surface.elevation(v)
      items.push(transform(v, ground - size * 0.045, size, heading).clone())
      clear.push(v)
    }
    const mesh = new T.InstancedMesh(sculpture(type), minis.solid, items.length)
    mesh.name = type
    mesh.frustumCulled = false
    minis.packs.push({ mesh, items, radius: 0.085, near: false })
    minis.group.add(mesh)
  }
  // Leave room for the new silhouettes in the orbital layer.
  const center = new T.Vector3()
  for (const p of minis.packs) {
    if (p.near || !['grove', 'pine', 'rock', 'hamlet', 'shade', 'palm'].includes(p.mesh.name)) continue
    p.items = p.items.filter((m) => {
      center.setFromMatrixPosition(m).normalize()
      return !clear.some((point) => point.distanceToSquared(center) < 0.00165)
    })
  }
}
