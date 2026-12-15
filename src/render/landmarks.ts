import * as T from 'three'
import { Kit } from './models'

// Longitude, latitude, angular scale, facing, foundation and diorama tilt.
// Keep the footprint tied to its coordinates at every magnification.
export const icons: [string, number, number, number, number, number, number][] = [
  ['paris', 2.29, 48.86, 0.043, 0.33, 1.011, 0.54],
  ['giza', 31.13, 29.98, 0.042, -0.23, 1.011, 0.39],
  ['fuji', 138.73, 35.36, 0.055, 0.38, 1.01, 0.22],
  ['pagoda', 116.2, 39.9, 0.038, 0.5, 1.013, 0.55],
  ['mittens', -110.1, 36.98, 0.053, -0.22, 1.027, 0.49],
  ['gate', -122.48, 37.82, 0.044, -0.51, 1.011, 0.49],
  ['corcovado', -43.21, -22.95, 0.044, -0.22, 1.01, 0.48],
  ['uluru', 131.04, -25.34, 0.058, 0.32, 1.01, 0.28],
  ['kibo', 37.36, -3.07, 0.062, 0.27, 1.011, 0.27],
  ['baobab', 44.42, -20.25, 0.04, -0.5, 1.01, 0.36],
]
const rust = '#bd5337',
  ink = '#344253',
  sand = '#e1bb75',
  stone = '#837262',
  snow = '#fff8e9'
export function landmark(type: string) {
  const k = new Kit()
  switch (type) {
    case 'paris': {
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          k.box(ink, a * 0.247, 0.3, b * 0.247, 0.088, 0.74, 0.088, -0.42 * b, 0, 0.42 * a)
          k.box('#ad7950', a * 0.168, 0.54, b * 0.168, 0.063, 0.52, 0.063, -0.21 * b, 0, 0.21 * a)
          k.box(ink, a * 0.089, 1.08, b * 0.089, 0.048, 0.8, 0.048, -0.109 * b, 0, 0.109 * a)
        }
      for (const [h, w] of [
        [0.45, 0.52],
        [0.75, 0.34],
        [1.43, 0.16],
      ]) {
        k.box(ink, 0, h, 0, w, 0.066, w)
        k.box(sand, 0, h + 0.033, 0, w + 0.022, 0.022, w + 0.022)
      }
      for (let j = 0; j < 5; j++)
        for (const a of [-1, 1])
          k.box(
            ink,
            0,
            0.82 + 0.097 * j,
            0.12 - 0.012 * j,
            0.021,
            0.236 - 0.021 * j,
            0.022,
            0,
            0,
            a * 1.04,
          )
      k.drum(ink, 0, 1.55, 0, 0.036, 0.28, 0.009)
      break
    }
    case 'giza':
      for (const [x, z, r] of [
        [-0.43, 0.12, 0.43],
        [0.06, -0.29, 0.53],
        [0.58, 0.15, 0.35],
        [0.26, 0.51, 0.133],
        [-0.15, 0.62, 0.096],
      ]) {
        k.drum('#ac7044', x, 0.04, z, r * 1.12, 0.14, r, 4)
        k.drum(sand, x, r * 0.52 + 0.107, z, r, r * 1.04, 0.12 * r, 4)
        k.drum('#ffefac', x, r * 1.1 + 0.107, z, 0.12 * r, r * 0.12, 0, 4)
      }
      break
    case 'fuji':
    case 'kibo': {
      const flat = type === 'kibo'
      k.loft(
        flat ? '#856246' : '#495570',
        0,
        0,
        [
          [-0.2, 1.05, 0.82],
          [0.19, 0.79, 0.64],
          [0.55, 0.47, 0.45],
          [0.8, flat ? 0.42 : 0.29, flat ? 0.37 : 0.25],
        ],
        10,
      )
      k.loft(
        snow,
        0,
        0,
        [
          [0.69, flat ? 0.475 : 0.382, 0.36],
          [0.9, flat ? 0.36 : 0.265, 0.24],
          [flat ? 0.94 : 1.04, flat ? 0.34 : 0.18, 0.166],
        ],
        10,
      )
      k.drum(ink, 0, flat ? 0.95 : 1.05, 0, 0.111, 0.025, 0.123)
      if (flat)
        k.loft(
          stone,
          0.68,
          0,
          [
            [-0.09, 0.55, 0.49],
            [0.33, 0.33, 0.31],
            [0.59, 0.138, 0.093],
          ],
          8,
        )
      break
    }
    case 'pagoda':
      k.box(stone, 0, 0.08, 0, 0.87, 0.27, 0.87)
      for (let i = 0; i < 4; i++) {
        const y = 0.32 + i * 0.26,
          w = 0.59 - i * 0.063
        k.box(rust, 0, y, 0, w, 0.24, w)
        for (const s of [-1, 1]) k.box(sand, s * w * 0.3, y, w * 0.508, 0.045, 0.18, 0.018)
        k.drum(ink, 0, y + 0.151, 0, w * 1.15, 0.17, w * 0.38, 4)
        k.drum('#db9b4e', 0, y + 0.066, 0, w * 1.18, 0.03, w * 1.16, 4)
      }
      k.drum(sand, 0, 1.43, 0, 0.073, 0.41, 0.01)
      break
    case 'mittens':
    case 'uluru': {
      const mesas =
        type === 'mittens'
          ? [
              [-0.52, 0, 0.35, 0.9],
              [0.16, -0.22, 0.3, 0.78],
              [0.58, 0.13, 0.28, 0.55],
              [-0.28, 0.26, 0.106, 0.61],
            ]
          : [[0, 0, 1, 0.65]]
      for (const [x, z, w, h] of mesas) {
        k.loft(
          '#964129',
          x,
          z,
          [
            [-0.32, 1.2 * w, w * 0.65],
            [0.23 * h, 1.12 * w, w * 0.5],
            [0.55 * h, 0.8 * w, w * 0.48],
          ],
          8,
          0.65,
        )
        k.loft(
          '#cf6637',
          x,
          z,
          [
            [0.51 * h, 0.81 * w, w * 0.49],
            [0.63 * h, 0.75 * w, w * 0.46],
            [0.93 * h, 0.64 * w, w * 0.39, -0.06, 0.02],
            [h, 0.48 * w, w * 0.32, -0.06, 0.05],
          ],
          8,
          0.7,
        )
        k.loft(
          '#f5984f',
          x,
          z,
          [
            [0.95 * h, 0.61 * w, w * 0.36, -0.06, 0.035],
            [h + 0.01, 0.5 * w, w * 0.32, -0.06, 0.05],
          ],
          8,
          0.67,
        )
      }
      break
    }
    case 'gate':
      k.box(ink, 0, 0.3, 0, 2.1, 0.07, 0.29)
      for (const x of [-0.56, 0.56]) {
        k.box(stone, x, 0.09, 0, 0.22, 0.33, 0.48)
        for (const z of [-0.145, 0.145]) k.box(rust, x, 0.6, z, 0.07, 0.87, 0.064)
        for (const y of [0.5, 0.74, 0.98]) k.box(rust, x, y, 0, 0.067, 0.053, 0.29)
      }
      for (let i = -9; i <= 9; i++) {
        const x = i * 0.108,
          h = Math.abs(x) > 0.56 ? 1.01 - (Math.abs(x) - 0.56) * 1.46 : 0.42 + 1.79 * x * x
        for (const z of [-0.145, 0.145]) k.box(rust, x, (h + 0.31) / 2, z, 0.018, h - 0.31, 0.018)
        k.box(
          rust,
          x,
          h,
          0.145,
          0.16,
          0.03,
          0.027,
          0,
          0,
          Math.abs(x) > 0.56 ? -Math.sign(x) * 0.94 : Math.atan(3.55 * x),
        )
      }
      break
    case 'corcovado':
      k.loft(
        '#4c624b',
        0,
        0,
        [
          [-0.2, 0.75, 0.67],
          [0.29, 0.43, 0.45],
          [0.56, 0.26, 0.24],
          [0.61, 0.2, 0.21],
        ],
        8,
      )
      k.box(stone, 0, 0.67, 0, 0.27, 0.18, 0.26)
      k.loft(
        snow,
        0,
        0,
        [
          [0.75, 0.16, 0.12],
          [1.16, 0.104, 0.083],
          [1.29, 0.15, 0.095],
        ],
        8,
        0.68,
      )
      k.box(snow, 0, 1.245, 0, 1.02, 0.089, 0.089)
      for (const x of [-0.237, 0.237]) k.box('#e2d9be', x, 1.176, 0, 0.29, 0.089, 0.08, 0, 0, x)
      k.drum(snow, 0, 1.38, 0, 0.088, 0.177, 0.084, 7)
      break
    case 'baobab':
      for (const x of [-0.4, 0.15, 0.49]) {
        const h = x < 0 ? 0.85 : x > 0.4 ? 0.59 : 1.04
        k.drum('#a26243', x, h * 0.5, x * 0.44, 0.119, h, 0.082, 7)
        for (const j of [-1, 0, 1]) {
          k.box(stone, x + j * 0.064, h, x * 0.44, 0.045, 0.22, 0.04, 0, 0, -j * 0.76)
          k.add(
            new T.DodecahedronGeometry(0.154).scale(1, 0.56, 1),
            '#778441',
            x + j * 0.125,
            h + 0.11,
            x * 0.44,
          )
        }
      }
      break
  }
  return k.finish()
}
