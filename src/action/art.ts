import * as T from 'three'
import { Kit } from '../render/models'
import { rim, shot, reach, type Pit } from './rules'
const ink = '#17232d',
  steel = '#677580',
  white = '#f9efd6',
  gold = '#ffd04c'
const stripes = [
  '#ff663c',
  '#ffd047',
  '#e69e4c',
  '#60c8b3',
  '#73d8ff',
  '#b98beb',
  '#e96743',
  '#ff7634',
  '#55c6e8',
  '#ddd488',
  '#5ee0d2',
  '#89d99b',
  '#c4a0ed',
  '#f6bc53',
  '#927fd5',
  '#e7a056',
  '#ff9568',
  '#fff0bc',
  '#7dc0db',
  '#ffc132',
]
// Distinct, team-independent inventory silhouettes, also used in flight.
export function cargo(id: number) {
  const k = new Kit(),
    band = stripes[id] ?? gold
  if (id === 20) {
    k.box(ink, 0, 0, 0, 0.92, 0.72, 0.56)
    k.box('#0ecf83', 0, 0, 0, 0.86, 0.65, 0.63)
    k.box(ink, 0, 0.41, 0, 0.36, 0.15, 0.13)
    for (const sign of [-1, 1]) {
      k.box('#9affcd', sign * 0.39, 0, 0, 0.065, 0.69, 0.66)
      for (const [w, h] of [
        [0.53, 0.18],
        [0.18, 0.53],
      ]) {
        k.box(white, 0, 0, sign * 0.325, w, h, 0.02)
        k.box(white, 0, sign * 0.367, 0, w, 0.02, h)
      }
    }
  } else if ([3, 4, 16].includes(id)) {
    k.loft(
      ink,
      0,
      0,
      [
        [-0.45, 0.17, 0.17],
        [-0.32, 0.32, 0.32],
        [0.09, 0.33, 0.33],
        [0.27, 0.2, 0.2],
      ],
      12,
    )
    for (let j = 0; j < 10; j++) {
      const a = (j * Math.PI) / 5
      for (const y of [-0.22, -0.015, 0.15]) {
        const r = y === 0.15 ? 0.264 : 0.31
        k.box(
          y === -0.015 ? band : id === 4 ? '#428bb2' : '#647068',
          Math.sin(a) * r,
          y,
          Math.cos(a) * r,
          0.178,
          0.157,
          0.075,
          0,
          a,
        )
      }
    }
    k.drum(steel, 0, 0.31, 0, 0.16, 0.17, 0.13)
    k.box(white, 0.07, 0.415, 0, 0.42, 0.07, 0.16)
    k.box(white, 0.32, 0.24, 0, 0.08, 0.42, 0.14, 0, 0, 0.38)
    k.add(new T.TorusGeometry(0.117, 0.023, 6, 16), gold, -0.2, 0.35, 0.08)
  } else if (id === 7) {
    k.loft('#b64325', 0, 0, [
      [-0.45, 0.21, 0.21],
      [-0.38, 0.26, 0.26],
      [0.12, 0.26, 0.26],
      [0.26, 0.105, 0.105],
      [0.46, 0.105, 0.105],
    ])
    k.drum(band, 0, -0.065, 0, 0.267, 0.218)
    k.drum(ink, 0, 0.418, 0, 0.125, 0.11)
    k.box(white, 0.167, 0.43, 0, 0.33, 0.1, 0.09, 0, 0, -0.45)
  } else if (id === 9) {
    k.drum(ink, 0, 0, 0, 0.51, 0.19, 0.51, 16, 0, 0.35)
    k.drum(gold, 0, 0, 0, 0.54, 0.088, 0.54, 16, 0, 0.35)
    k.add(new T.TorusGeometry(0.3, 0.067, 6, 18), steel, -0.04, 0.098, 0, Math.PI / 2, 0, 0.35)
  } else if ([10, 11, 15].includes(id)) {
    k.box(steel, 0, 0, 0, 0.4, 0.55, 0.31)
    k.box(band, 0, 0, 0.165, 0.22, 0.33, 0.06)
    for (const f of [-1, 1]) {
      k.box(ink, f * 0.32, 0, 0, 0.34, 0.1, 0.12)
      for (const j of [-1, 1]) {
        k.drum(steel, f * 0.39, j * 0.22, 0, 0.185, 0.12, 0.185, 12, Math.PI / 2)
        k.drum(ink, f * 0.39, j * 0.22, 0.066, 0.136, 0.04, 0.136, 12, Math.PI / 2)
        k.box(band, f * 0.39, j * 0.22, 0.091, 0.22, 0.04, 0.01, 0, 0, j * 0.63)
      }
    }
  } else if ([6, 14, 18].includes(id)) {
    k.drum(ink, 0, -0.085, 0, 0.49, 0.21, 0.43, 12)
    k.drum(steel, 0, 0.06, 0, 0.42, 0.13, 0.31, 12)
    k.drum(band, 0, 0.16, 0, 0.28, 0.09, 0.19, 12)
    for (let n = 0; n < 10; n++)
      k.box(
        band,
        0.45 * Math.sin(n * 0.628),
        -0.08,
        0.45 * Math.cos(n * 0.628),
        0.07,
        0.105,
        0.07,
        0,
        n * 0.628,
      )
  } else {
    const count = id === 1 || id === 17 ? 3 : 1
    for (let j = 0; j < count; j++) {
      const start = k.parts.length
      const r =
        id === 19 ? 0.31 : id === 2 ? 0.143 : [3, 4, 5, 7, 9, 13, 16].includes(id) ? 0.244 : 0.183
      k.drum(ink, 0, -0.31, 0, r * 0.91, 0.15, r, 12)
      k.drum(id % 2 ? steel : '#849288', 0, -0.025, 0, r, 0.51, r, 12)
      k.drum(band, 0, 0.166, 0, r * 1.04, 0.112, r * 1.04, 12)
      k.drum(white, 0, 0.325, 0, r, 0.202, r * (id === 2 ? 0.42 : 0.7), 12)
      k.drum(id === 19 ? ink : band, 0, 0.475, 0, r * (id === 2 ? 0.42 : 0.7), 0.1, 0.033, 12)
      k.drum(white, 0, -0.156, 0, r * 1.03, 0.04, r * 1.03, 12)
      if (r < 0.2 || id === 19)
        for (const f of [-1, 1])
          k.box(band, f * (r + 0.046), -0.32, 0, 0.119, 0.292, 0.068, 0, 0, 0.28 * f)
      if (id === 19)
        for (let f = 0; f < 3; f++)
          k.box(
            ink,
            0.104 * Math.sin(f * 2.094),
            0.104 * Math.cos(f * 2.094) - 0.032,
            0.3,
            0.091,
            0.11,
            0.042,
            0,
            0,
            -f * 2.094,
          )
      for (const g of k.parts.slice(start)) {
        if (count === 3) g.scale(0.6, 0.68, 0.6).translate((j - 1) * 0.34, j === 1 ? 0.135 : -0.1, 0)
      }
    }
  }
  return new T.Mesh(
    k.finish(),
    id === 20
      ? new T.MeshBasicMaterial({ vertexColors: true })
      : new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }),
  )
}
// Ragged opening, broken rock ledges and narrowing strata. The inner
// bore converges to the same circular throat on both hemispheres.
export function excavation(holes: Pit[]) {
  const pos: number[] = [],
    colors: number[] = []
  const palette = [
    '#bd9560',
    '#765443',
    '#432f2b',
    '#875540',
    '#5a3931',
    '#36272a',
    '#1f1b22',
    '#211a1b',
  ]
  for (const h of holes) {
    const n = 96,
      normal = new T.Vector3(...h.at),
      depth = h.depth ?? 0.13
    const bands = [1.09, 1, 0.95, 0.8, 0.68, 0.5, 0.34, 0.22, h.through ? 0.22 : 0]
    const levels = [
      0,
      0.012,
      -0.004,
      -depth * 0.2,
      -depth * 0.36,
      -depth * 0.54,
      -depth * 0.77,
      -depth * 0.94,
      h.through ? -1 : -depth,
    ]
    const rings = bands.map((r, j) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i * Math.PI * 2) / n
        const rustle = Math.sin(i * 37.27 + (h.phase ?? 0) * 9 + j * 2.7)
        const edge = rim(h, t)
        const radius = j === 8 ? r * h.r : edge * r * (1 + rustle * (j > 1 ? 0.046 : 0.014))
        const offset = new T.Vector3(...shot(h.at, 0, (i * 360) / n, 45, radius / reach(0)))
        const y = levels[j] + (j === 8 ? 0 : j === 0 ? 0.003 : 0.012 + rustle * h.r * 0.045)
        return offset.addScaledVector(normal, y)
      }),
    )
    for (let j = 0; j < bands.length - 1; j++)
      for (let i = 0; i < n; i++) {
        const b = (i + 1) % n,
          top = rings[j],
          low = rings[j + 1]
        const c = new T.Color(palette[j]).multiplyScalar(0.84 + 0.23 * Math.sin(i * 18 + j))
        for (const v of [top[i], top[b], low[i], low[i], top[b], low[b]]) {
          pos.push(v.x, v.y, v.z)
          colors.push(c.r, c.g, c.b)
        }
      }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
