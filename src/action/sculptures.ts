import * as T from 'three'
import { Kit } from '../render/models'
import { random } from '../sim/bot'

// Nested strata share a radial spine. Cut a small set of deep gullies
// through the whole flank, then break each contour into distinct facets.
type Layer = [y: number, width: number, depth: number, color: string, drift?: number]
const tau = Math.PI * 2
function massif(
  k: Kit,
  x: number,
  z: number,
  scale: number,
  seed: number,
  layers: Layer[],
  rough = 0.16,
  sides = 22,
) {
  const rand = random(seed)
  const spine = Array.from({ length: sides }, (_, i) => {
    const a = (tau * (i + 0.33 * rand())) / sides
    const fold =
      0.34 * Math.sin((4 + (seed % 4)) * a + seed) + 0.34 * Math.sin(3 * a) + 0.61 * (rand() - 0.5)
    return { u: Math.cos(a), v: Math.sin(a), fold, cut: rand() - 0.5 }
  })
  let last: number[][] = []
  for (const [y, w, d, color, dx = 0] of layers) {
    const row = spine.map(({ u, v, fold, cut }) => {
      const r = 1 + rough * fold + 0.058 * (rand() - 0.5)
      const h = y + Math.min(0.45, w) * rough * (0.6 * cut + 0.31 * fold + 0.22 * (rand() - 0.5))
      // Rake upper slopes northward. Interrupt the snowline with gullies,
      // keeping adjacent rings on the same spine so slopes never split.
      const channel = seed === 92 && y === 0.73 ? 0.095 * cut : 0
      return [
        scale * (dx + (w + channel) * u * r),
        scale * (h - channel),
        scale * ((d + channel) * v * r - 0.3 * Math.max(0, h)),
      ]
    })
    if (last.length) {
      const triangles: number[] = []
      for (let j = 0; j < sides; j++) {
        const next = (j + 1) % sides
        triangles.push(...last[j], ...row[j], ...last[next])
        if (w) triangles.push(...last[next], ...row[j], ...row[next])
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(triangles, 3))
      k.add(g, color, x, 0, z)
    }
    last = row
  }
}

function volcano(k: Kit, type: string) {
  const ice = type !== 'caldera',
    broad = type === 'kibo'
  const top = broad ? 0.32 : ice ? 0.16 : 0.26
  massif(
    k,
    0,
    0,
    1,
    92,
    [
      [-0.4, 1.16, 0.94, ''],
      [0.047, 1, 0.84, '#5d7543'],
      [0.13, 0.79, 0.69, '#566542'],
      [0.25, 0.67, 0.58, ice ? '#59606a' : '#704e40'],
      [0.43, 0.52, 0.475, ice ? '#696476' : '#985d47'],
      [0.59, top + 0.109, top + 0.12, ice ? '#635d67' : '#543d3c'],
      [0.73, top + 0.047, top + 0.056, ice ? '#bdc9dc' : '#734035'],
      [0.83, top, top, ice ? '#fffaf3' : '#ec7136'],
      [0.805, top * 0.71, top * 0.69, ice ? '#e1ebff' : '#ffb03d'],
      [0.69, top * 0.56, top * 0.52, ice ? '#657689' : '#842821'],
      [0.676, 0, 0, ice ? '#9eb6c4' : '#ff6e1d'],
    ],
    broad ? 0.25 : 0.19,
    32,
  )
  if (broad) massif(k, 0.65, 0.17, 0.5, 301, spire, 0.34)
}

const spire: Layer[] = [
  [-0.33, 0.54, 0.42, ''],
  [0.13, 0.49, 0.35, '#776553'],
  [0.32, 0.32, 0.28, '#82675b'],
  [0.51, 0.243, 0.22, '#977866', -0.04],
  [0.91, 0.145, 0.16, '#7f6a66', -0.06],
  [1.01, 0.108, 0.13, '#b89981', -0.05],
  [1.065, 0.079, 0.094, '#d7e4f2', -0.034],
  [1.12, 0, 0, '#ffffff', -0.07],
]
function towers(k: Kit, karst: boolean) {
  if (!karst) {
    for (const [i, x] of [-0.47, 0, 0.47].entries())
      massif(k, x, (i - 1) * 0.134, [0.84, 1.22, 1][i], 71 + i, spire, 0.38)
    return
  }
  for (const [i, [x, z, s]] of [
    [-0.62, 0.1, 0.79],
    [-0.26, -0.32, 1.14],
    [0.16, 0.19, 0.94],
    [0.56, -0.1, 0.68],
    [0.73, 0.29, 0.45],
    [-0.39, 0.38, 0.53],
  ].entries()) {
    massif(
      k,
      x,
      z,
      s,
      271 + i,
      [
        [-0.39, 0.38, 0.39, ''],
        [0.12, 0.34, 0.32, '#42764b'],
        [0.24, 0.26, 0.25, '#567949'],
        [0.36, 0.21, 0.23, '#6a7563', 0.018],
        [0.68, 0.17, 0.19, '#9b9e83', 0.032],
        [0.73, 0.15, 0.18, '#c8b699', 0.045],
        [0.82, 0.14, 0.15, '#397748', 0.048],
        [0.89, 0.08, 0.105, '#648d46', 0.036],
        [0.91, 0, 0, '#9cb947', 0.022],
      ],
      0.38,
      15,
    )
  }
}

function sandstone(k: Kit, type: string) {
  if (type === 'uluru') {
    massif(
      k,
      0,
      0,
      1,
      744,
      [
        [-0.23, 1.2, 0.72, ''],
        [0.06, 1.09, 0.61, '#bf7237'],
        [0.15, 0.99, 0.53, '#984226'],
        [0.31, 0.92, 0.49, '#b94425', -0.022],
        [0.43, 0.78, 0.42, '#d1502b', -0.07],
        [0.5, 0.63, 0.36, '#de6331', -0.1],
        [0.57, 0.46, 0.29, '#e57639', -0.24],
        [0.61, 0, 0, '#ef8a40', -0.35],
      ],
      0.134,
      38,
    )
  } else if (type === 'table') {
    massif(
      k,
      0,
      0,
      1,
      234,
      [
        [-0.27, 1.1, 0.69, ''],
        [0.11, 0.98, 0.58, '#687d45'],
        [0.23, 0.81, 0.48, '#89745a'],
        [0.34, 0.78, 0.44, '#987450'],
        [0.39, 0.71, 0.39, '#654e42'],
        [0.59, 0.66, 0.36, '#a08667'],
        [0.63, 0.62, 0.34, '#d1af82'],
        [0.65, 0.53, 0.27, '#879550'],
        [0.665, 0, 0, '#9fa65b'],
      ],
      0.21,
      28,
    )
  } else {
    for (const [i, [x, z, s]] of [
      [-0.55, 0.16, 1],
      [0.25, -0.28, 0.88],
      [0.69, 0.2, 0.57],
    ].entries()) {
      massif(
        k,
        x,
        z,
        s,
        72 + i,
        [
          [-0.25, 0.61, 0.45, ''],
          [0.11, 0.5, 0.34, '#c6753b'],
          [0.28, 0.36, 0.25, '#b85631'],
          [0.39, 0.23, 0.17, '#853b24'],
          [0.7, 0.2, 0.13, '#b04b2b'],
          [0.77, 0.16, 0.12, '#dc6832'],
          [0.84, 0.135, 0.108, '#a1462b'],
          [0.88, 0.113, 0.095, '#e48945'],
          [0.92, 0, 0, '#f8aa68'],
        ],
        0.31,
        16,
      )
      massif(
        k,
        x + 0.29 * s,
        z,
        0.55 * s,
        98 + i,
        [
          [-0.21, 0.24, 0.25, ''],
          [0.26, 0.21, 0.18, '#aa4a2d'],
          [0.86, 0.091, 0.11, '#cc5e36'],
          [0.97, 0, 0, '#ed924b'],
        ],
        0.3,
        9,
      )
    }
  }
}

// A single, tapered sandstone arch swept through both buttresses.
function arch(k: Kit) {
  const rows = [
    [-0.5, -0.29, 0.29],
    [-0.48, 0.21, 0.227],
    [-0.47, 0.53, 0.139],
    [-0.39, 0.78, 0.163],
    [-0.22, 0.91, 0.142],
    [0, 0.94, 0.13],
    [0.23, 0.875, 0.149],
    [0.39, 0.72, 0.155],
    [0.45, 0.49, 0.132],
    [0.48, 0.19, 0.19],
    [0.5, -0.31, 0.27],
  ]
  const rand = random(627)
  let last: number[][] = []
  for (const [i, [x, y, r]] of rows.entries()) {
    const a = rows[Math.max(0, i - 1)],
      b = rows[Math.min(rows.length - 1, i + 1)]
    const theta = Math.atan2(b[1] - a[1], b[0] - a[0])
    const ring = Array.from({ length: 12 }, (_, j) => {
      const t = (j * tau) / 12,
        w = r * (0.84 + 0.3 * rand())
      return [
        x - Math.sin(theta) * w * Math.cos(t),
        y + Math.cos(theta) * w * Math.cos(t),
        -0.39 * y + Math.sin(t) * w,
      ]
    })
    if (i) {
      const vertices: number[] = []
      for (let j = 0; j < 12; j++) {
        const n = (j + 1) % 12
        vertices.push(...last[j], ...last[n], ...ring[n], ...last[j], ...ring[n], ...ring[j])
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      k.add(
        g,
        ['#b74a2d', '#c3582c', '#a03e23', '#e07946', '#f28b50'][Math.min(i - 1, rows.length - 1 - i)],
        0,
        0,
        0,
      )
    }
    last = ring
  }
}

function savanna(k: Kit, baobab: boolean) {
  const rand = random(721)
  const trees = baobab
    ? [
        [-0.5, -0.33, 1],
        [0.11, 0.07, 0.83],
        [0.57, 0.29, 0.61],
      ]
    : [
        [-0.39, -0.23, 1],
        [0.55, 0.18, 0.72],
      ]
  for (const [x, z, s] of trees) {
    const w = baobab ? 0.13 : 0.052,
      h = baobab ? 0.87 : 0.5
    k.loft(
      '#804931',
      x,
      z,
      [
        [-0.21 * s, 2 * w * s, 1.9 * w * s],
        [0.09 * s, w * 1.35 * s, w * 1.31 * s],
        [h * s * 0.68, s * w, s * w, 0, w * 0.45 * s],
        [h * s, s * w * 0.77, s * w * 0.76],
      ],
      8,
    )
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4
      const spread = baobab ? 0.165 : 0.369
      const trunk = new T.Vector3(x, h * 0.87 * s, z)
      const tip = new T.Vector3(
        x + s * Math.sin(a) * spread,
        (h + 0.32 + rand() * 0.16) * s,
        z + s * Math.cos(a) * spread,
      )
      const joint = trunk.clone().lerp(tip, 0.55)
      joint.y -= 0.064 * s
      for (const [base, end] of [
        [trunk, joint],
        [joint, tip],
      ]) {
        const branch = new T.CylinderGeometry(0.019 * s, 0.038 * s, base.distanceTo(end) + 0.019 * s, 6)
        const midpoint = base.clone().lerp(end, 0.5)
        branch.applyQuaternion(
          new T.Quaternion().setFromUnitVectors(
            T.Object3D.DEFAULT_UP,
            end.clone().sub(base).normalize(),
          ),
        )
        k.add(branch, '#784931', ...midpoint.toArray())
      }
      const radius = s * (baobab ? 0.145 : 0.303)
      for (let j = 0; j < 3; j++) {
        k.add(
          new T.DodecahedronGeometry(radius * (1 - 0.23 * j)).scale(1, 0.46, 0.91),
          ['#476232', '#728733', '#a3ac41'][j],
          tip.x + radius * 0.28 * j,
          tip.y + 0.22 * radius * j,
          tip.z,
        )
      }
    }
  }
}

export function sculpture(type: string) {
  const k = new Kit()
  switch (type) {
    case 'fuji':
    case 'kibo':
    case 'caldera':
      volcano(k, type)
      break
    case 'karst':
    case 'torres':
      towers(k, type === 'karst')
      break
    case 'uluru':
    case 'mittens':
    case 'table':
      sandstone(k, type)
      break
    case 'arches':
      arch(k)
      break
    case 'baobab':
    case 'acacia':
      savanna(k, type === 'baobab')
      break
    case 'rock':
      for (const [i, [x, z, s]] of [
        [-0.52, -0.18, 0.68],
        [0.12, 0.13, 0.86],
        [0.6, -0.18, 0.55],
        [0.31, -0.42, 0.28],
        [-0.65, 0.3, 0.22],
      ].entries())
        massif(
          k,
          x,
          z,
          s,
          76 + i,
          [
            [-0.24, 0.74, 0.52, ''],
            [0.11, 0.61, 0.41, '#b67346'],
            [0.26, 0.51, 0.31, '#964528'],
            [0.37, 0.35, 0.27, '#c46532', 0.098],
            [0.46, 0, 0, '#e9964c', 0.16],
          ],
          0.39,
          11,
        )
      break
    default:
      return
  }
  return k.finish()
}
