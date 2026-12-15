import { profile } from './craters'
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
    k.box('#0ecf83', 0, 0.365, 0, 0.84, 0.025, 0.59)
    k.box(ink, 0, 0.396, -0.302, 0.35, 0.08, 0.04)
    for (const sign of [-1, 1]) {
      k.box('#9affcd', sign * 0.39, 0, 0, 0.065, 0.69, 0.66)
      for (const [w, h] of [
        [0.53, 0.18],
        [0.18, 0.53],
      ]) {
        k.box(white, 0, 0, sign * 0.325, w, h, 0.02)
        k.box(white, 0, sign * 0.386, 0, w, 0.012, h)
        k.box(white, sign * 0.468, 0, 0, 0.018, h * 0.8, w * 0.8)
      }
    }
  } else if (id === 12) {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.33,
        y = j === 1 ? -0.26 : 0.08,
        r = j === 1 ? 0.23 : 0.15
      k.add(new T.IcosahedronGeometry(r, 0), '#7a4332', x, y, 0)
      k.add(new T.ConeGeometry(r * 0.87, 0.59, 6), '#ff6827', x, y + 0.32, 0)
      k.add(new T.ConeGeometry(r * 0.46, 0.42, 5), '#ffe595', x, y + 0.28, r * 0.52)
    }
  } else if (id === 16) {
    for (let j = 0; j < 5; j++) k.drum(j % 2 ? ink : '#fc843e', 0, -0.32 + 0.13 * j, 0, 0.26, 0.12, 0.32)
    k.drum(steel, 0, 0.24, 0, 0.32, 0.14, 0.29)
    k.drum(gold, 0, 0.43, 0, 0.29, 0.26, 0.018)
    for (let j = 0; j < 8; j++)
      k.box(
        white,
        0.28 * Math.cos(0.785 * j),
        0.18,
        0.28 * Math.sin(0.785 * j),
        0.063,
        0.16,
        0.08,
        0,
        -0.785 * j,
      )
  } else if ([3, 4].includes(id)) {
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
export const throat = (pit: Pit) => pit.r * (pit.tool === 16 ? 0.635 : 0.43)

export function excavation(holes: Pit[], ground: (v: T.Vector3) => number = () => 1.01) {
  const groundLift: number[] = []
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
    const { phase, wall, floor } = profile(h)
    // A broad basin needs extra depth to clear the curvature at its lip.
    const floorHeight = 1 - Math.max(depth, 1 - Math.cos(1.3 * h.r) + 0.045)
    const columns = Array.from({ length: n }, (_, i) => {
      const t = (2 * Math.PI * i) / n,
        radius = rim(h, t)
      const edge = new T.Vector3(...shot(h.at, 0, (i * 360) / n, 45, radius / reach(0)))
      const surface = ground(edge)
      const tangent = edge.clone().projectOnPlane(normal).normalize()
      const lip = surface * Math.cos(radius) + 0.004 + h.r * 0.024 * (1 + Math.sin(17 * t + phase))
      const inner = h.through
        ? throat(h)
        : Math.sin(radius) * floor * (1 + 0.095 * Math.sin(5 * t - phase))
      const span = surface * Math.sin(radius)
      const point = (r: number, z: number) =>
        tangent.clone().multiplyScalar(r).addScaledVector(normal, z)
      // Tuck the outer skirt into the true hillside. Flared benches narrow
      // towards an irregular planar floor, or meet the opposite open shaft.
      const col = [
        point(span * 1.1, lip - 0.072),
        point(span * 1.035, lip),
        point(span * 0.986, lip - 0.005),
      ]
      const ledge = Math.sin(7 * t + phase) * 0.034 + 0.023 * Math.sin(17 * t + phase)
      for (const u of [0.22, 0.39, 0.61, 0.8]) {
        const r = inner + (span * 0.986 - inner) * (1 - Math.pow(u, wall) + ledge)
        col.push(point(r, T.MathUtils.lerp(lip - 0.005, floorHeight, u + ledge)))
      }
      col.push(point(inner, floorHeight), point(h.through ? inner : 0, h.through ? 0 : floorHeight))
      return col.map((p, j) => ({ p, lift: (surface - 1) * [1, 1, 1, 0.78, 0.61, 0.39, 0.2, 0, 0][j] }))
    })
    for (let i = 0; i < n; i++) {
      const left = columns[i],
        right = columns[(i + 1) % n]
      for (let j = 0; j < left.length - 1; j++) {
        const bottom = !h.through && j === 7
        const c = new T.Color(bottom ? '#513734' : palette[j])
        if (bottom) c.multiplyScalar(0.94 + 0.08 * Math.sin(phase + Math.floor(i / 8) * 5))
        if (!bottom) c.multiplyScalar(0.94 + 0.17 * Math.sin(phase + Math.floor(i / 4) * 4 + j))
        const vertices = bottom
          ? [left[j], right[j], left[j + 1]]
          : [left[j], right[j], left[j + 1], left[j + 1], right[j], right[j + 1]]
        for (const { p: v, lift } of vertices) {
          groundLift.push(lift)
          pos.push(v.x, v.y, v.z)
          colors.push(c.r, c.g, c.b)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('rimLift', new T.Float32BufferAttribute(groundLift, 1))
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
