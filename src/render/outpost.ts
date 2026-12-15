import * as T from 'three'
import { Kit } from './models'
import { random } from '../sim/bot'
import { coverZ, COVER_RADIUS, MID } from '../sim/contact'

const paint = ['#467887', '#c53e2b'],
  pale = ['#efdfb2', '#ffb15e']
const ink = '#30282a',
  iron = '#46454a',
  light = '#bac2bd',
  oak = '#935339',
  cream = '#efcf94'

// Original oversized coat, tapered silhouette and bright team panels. All
// proportions here are local to the close-up camera, independent of the map.
export function runner(side: number) {
  const k = new Kit(),
    coat = paint[side],
    tab = pale[side],
    skin = '#e3a06b'
  for (const f of [-1, 1]) {
    const x = 0.282 * f,
      leg = k.parts.length
    k.loft(
      '#3b3839',
      x,
      0,
      [
        [0.25, 0.126, 0.14, 0.08],
        [0.63, 0.163, 0.16, 0.03],
        [0.96, 0.171, 0.194, 0.07],
        [1.35, 0.227, 0.229, -0.05, -f * 0.048],
      ],
      9,
      0.61,
    )
    k.loft(
      '#48312a',
      x,
      0,
      [
        [0, 0.165, 0.271, 0.112],
        [0.12, 0.166, 0.28, 0.112],
        [0.23, 0.143, 0.17],
        [0.62, 0.178, 0.168],
        [0.69, 0.184, 0.174],
      ],
      9,
      0.55,
    )
    k.box('#241f23', x, 0.048, 0.095, 0.34, 0.1, 0.567)
    for (const y of [0.36, 0.54]) k.box('#765445', x, y, 0, 0.341, 0.074, 0.326)
    k.joint(leg, f, 0, 0)
  }
  k.loft(
    coat,
    0,
    0,
    [
      [1.17, 0.43, 0.239],
      [1.27, 0.447, 0.272],
      [1.49, 0.38, 0.249],
      [1.76, 0.46, 0.31, 0.06],
      [2.12, 0.578, 0.336, 0.093],
      [2.25, 0.491, 0.303, 0.104],
      [2.34, 0.27, 0.189, 0.075],
    ],
    12,
    0.7,
  )
  k.loft(
    ink,
    0,
    0,
    [
      [1.27, 0.468, 0.282],
      [1.43, 0.457, 0.275],
    ],
    10,
    0.51,
  )
  k.box('#cb9854', 0, 1.35, 0.293, 0.177, 0.127, 0.046)
  k.box(ink, -0.02, 1.855, 0.396, 0.161, 1.18, 0.071, -0.19, 0, -0.8)
  for (let i = 0; i < 5; i++)
    k.box('#daa150', -0.25 + i * 0.12, 1.62 + i * 0.115, 0.441, 0.08, 0.137, 0.075, 0, 0, 0.71)
  k.box('#644338', 0, 1.92, -0.39, 0.69, 0.76, 0.283)
  k.drum('#302e33', -0.29, 2.351, -0.395, 0.044, 0.76, 0.033, 6)
  k.loft(
    skin,
    0,
    0.08,
    [
      [2.1, 0.138, 0.17],
      [2.46, 0.17, 0.16, 0.015],
      [2.49, 0.167, 0.193, 0.083],
      [2.54, 0.224, 0.233, 0.102],
      [2.76, 0.254, 0.253, 0.061],
      [2.94, 0.229, 0.215, 0.012],
      [3.04, 0.159, 0.124],
    ],
    10,
    0.6,
  )
  k.loft(
    tab,
    0,
    0.09,
    [
      [2.21, 0.273, 0.242],
      [2.315, 0.286, 0.28],
      [2.403, 0.212, 0.211],
    ],
    9,
    0.48,
  )
  k.box('#6a3728', 0, 2.557, 0.405, 0.159, 0.026, 0.032)
  k.box('#d58257', 0, 2.665, 0.418, 0.101, 0.104, 0.099, 0.23)
  for (const f of [-1, 1]) {
    k.box('#352930', 0.107 * f, 2.761, 0.38, 0.193, 0.124, 0.086, 0, 0.31 * f, 0.08 * f)
    k.box('#283e46', 0.107 * f, 2.765, 0.416, 0.145, 0.081, 0.044, 0, 0.31 * f, 0.08 * f)
    k.box('#e4c995', 0.107 * f, 2.79, 0.44, 0.121, 0.011, 0.009, 0, 0.31 * f)
    k.drum('#43332b', 0.26 * f, 2.75, 0.088, 0.137, 0.083, 0.15, 9, 0, Math.PI / 2)
  }
  k.loft(
    coat,
    0,
    0.091,
    [
      [2.814, 0.303, 0.28],
      [2.91, 0.307, 0.302],
      [3.047, 0.236, 0.241],
      [3.1, 0.126, 0.145],
    ],
    12,
  )
  k.box(ink, 0, 2.838, 0.386, 0.524, 0.043, 0.245, 0.097)
  k.box(tab, 0, 2.949, 0.37, 0.09, 0.121, 0.028)
  for (const f of [-1, 1]) {
    const x = f * 0.538
    k.loft(
      coat,
      x,
      0.137,
      [
        [1.73, 0.19, 0.199, 0.206],
        [1.97, 0.231, 0.215, 0.074],
        [2.172, 0.224, 0.21],
        [2.255, 0.118, 0.123],
      ],
      9,
    )
    k.drum(tab, x, 1.815, 0.319, 0.208, 0.089, 0.215)
    k.drum(skin, x * 0.814, 1.756, 0.532, 0.153, 0.564, 0.174, 8, 1.24, 0)
    k.drum('#67432f', x * 0.716, 1.872, 0.777, 0.155, 0.249, 0.181, 8, 1.32)
    k.box(ink, x * 0.58, 1.9, 0.881, 0.224, 0.282, 0.274, -0.11)
  }
  k.box('#343034', 0, 1.951, 0.868, 0.449, 0.44, 0.943)
  k.drum(coat, 0, 1.98, 1.119, 0.278, 0.48, 0.251, 10, Math.PI / 2)
  k.drum(iron, 0, 1.98, 1.373, 0.224, 0.09, 0.214, 10, Math.PI / 2)
  k.drum('#ff9c36', 0, 1.98, 1.426, 0.154, 0.021, 0.154, 10, Math.PI / 2)
  return k.finish()
}

// +Z is toward the camera. The two gloves, cast shell, seams, enamel
// stripes and inset panel lights move on a single damped view rig.
export function viewRig(side: number) {
  const k = new Kit(),
    base = paint[side],
    trim = pale[side]
  k.drum('#393941', 0, 0, -0.16, 0.19, 1.18, 0.167, 12, Math.PI / 2)
  for (let i = 0; i < 5; i++)
    k.drum(i === 3 ? trim : iron, 0, 0, -0.74 + i * 0.052, 0.2, 0.034, 0.197, 12, Math.PI / 2)
  k.drum(base, 0, 0, -0.259, 0.216, 0.397, 0.227, 12, Math.PI / 2)
  for (const z of [-0.407, -0.348]) k.drum(trim, 0, 0, z, 0.224, 0.025, 0.225, 12, Math.PI / 2)
  k.drum('#252832', 0, 0, 0.225, 0.257, 0.548, 0.265, 12, Math.PI / 2)
  k.drum(base, 0, 0, 0.237, 0.272, 0.439, 0.271, 12, Math.PI / 2)
  k.drum(iron, 0, 0, 0.5, 0.246, 0.059, 0.236, 12, Math.PI / 2)
  k.drum('#212129', 0, 0, 0.532, 0.193, 0.034, 0.194, 10, Math.PI / 2)
  k.box('#27292d', 0, 0.236, 0.168, 0.182, 0.087, 0.602)
  k.box(iron, 0, 0.291, 0.331, 0.164, 0.071, 0.157)
  for (const f of [-1, 1]) {
    k.box('#f9ad55', f * 0.055, 0.319, 0.409, 0.022, 0.035, 0.01)
    k.box(iron, 0.259 * f, 0.027, 0.206, 0.055, 0.188, 0.407)
    for (let j = 0; j < 4; j++)
      k.box(j === 3 ? trim : ink, 0.289 * f, 0.045, j * 0.077 + 0.074, 0.013, 0.105, 0.038, 0.34)
    for (let j = 0; j < 3; j++)
      k.drum(light, 0.18 * f, 0.199, 0.042 + j * 0.16, 0.016, 0.03, 0.016, 7, 0, -0.78 * f)
  }
  for (let i = 0; i < 4; i++) k.box('#ffc470', -0.079 + i * 0.053, 0.065, 0.556, 0.035, 0.055, 0.008)
  k.drum('#855035', -0.199, -0.322, -0.057, 0.168, 0.689, 0.143, 10, 0.88, 0.66)
  k.drum('#3b2b2c', -0.301, -0.405, 0.076, 0.186, 0.113, 0.191, 10, 0.88, 0.66)
  k.drum(base, -0.49, -0.557, 0.275, 0.211, 0.548, 0.252, 10, 0.88, 0.66)
  for (let i = 0; i < 4; i++)
    k.box('#57372d', -0.223, -0.104, -0.347 + i * 0.067, 0.124, 0.222, 0.064, 0, -0.08, -0.14)
  k.drum(ink, 0.031, -0.287, 0.33, 0.13, 0.257, 0.135)
  k.drum('#663d29', 0.176, -0.352, 0.477, 0.178, 0.432, 0.158, 9, 1.16, -0.6)
  k.drum(base, 0.344, -0.44, 0.752, 0.236, 0.579, 0.203, 10, 1.16, -0.6)
  return k.finish()
}

function shed(k: Kit, x: number, z: number, side: number, y: number) {
  const p = paint[side],
    roof = '#42393a'
  const f = x < 0 ? 1 : -1
  k.box('#905f40', x, y / 2, z, 7, y, 10)
  for (let i = 0; i < 17; i++)
    k.box(
      i % 3 ? p : side ? '#a84832' : '#476877',
      x + f * 3.53,
      y / 2,
      z + i * 0.588 - 4.7,
      0.12,
      y,
      0.57,
    )
  for (const a of [-1, 1]) {
    k.box(roof, x, y + 0.94, z + a * 2.7, 8, 0.29, 5.92, -a * -0.4)
    k.box(cream, x + 3.99 * f, y + 0.898, z + a * 2.72, 0.133, 0.288, 5.9, a * 0.4)
    k.box(cream, x + 3.66 * f, y * 0.5, z + a * 4.86, 0.24, y, 0.197)
    for (let j = 0; j < 3; j++) {
      k.box(ink, x + 3.63 * f, y - 0.97, z + a * (1.9 + j * 0.899), 0.187, 1.18, 0.863)
      k.box(
        j === 0 ? '#fac06a' : '#72818a',
        x + 3.74 * f,
        y - 0.91,
        z + a * (1.9 + j * 0.899),
        0.065,
        0.975,
        0.76,
      )
    }
  }
  k.box(p, x, y + 0.47, z, 6.99, 1, 6.7)
  k.box(p, x, y + 1.23, z, 6.99, 0.61, 3.54)
  k.box(ink, x + 3.68 * f, 1.85, z, 0.206, 3.7, 4.84)
  for (let j = 0; j < 11; j++)
    k.box(j % 3 ? '#5c5952' : '#544f49', x + 3.807 * f, j * 0.301 + 0.17, z, 0.07, 0.29, 4.58)
  k.box(roof, x + 4.121 * f, 3.86, z, 1.51, 0.125, 5.6)
  k.box(cream, x + 4.876 * f, 3.818, z, 0.073, 0.151, 5.603)
  for (const a of [-1, 1]) k.box('#ffa454', x + 3.87 * f, 3.46, z + a * 2.64, 0.173, 0.213, 0.346)
}
export function scenery(seed: number, sea: boolean, dry: boolean, high: boolean) {
  const k = new Kit(),
    rng = random(seed)
  for (const z of coverZ) {
    if (sea) {
      k.box(z > 0 ? paint[0] : paint[1], MID, 1.68, z, 2.38, 3.36, 2 * COVER_RADIUS)
      for (let i = 0; i <= 14; i++) k.box(iron, MID, 1.59, z - 2.25 + i * 0.32, 2.46, 3.215, 0.065)
      for (const f of [-1, 1]) {
        k.box('#ebd1a2', MID, 1.69, z + 2.24 * f, 2.52, 3.38, 0.096)
        for (let j = 0; j < 3; j++) k.box(ink, MID, j * 1.6 + 0.1, z, 2.56, 0.082, 4.58)
      }
    } else {
      const color = dry ? '#a54f2e' : high ? '#555665' : '#715648'
      const rise = z > 0 ? 1.18 : 0.85
      k.loft(
        color,
        MID,
        z,
        [
          [-0.2, 1.7, 2.43],
          [0.56, 1.865, 2.33],
          [2.6, 1.599, 2.26, 0.152],
          [3.79 * rise, 1.16, 1.63, 0.22, 0.21],
          [4.12 * rise, 0.893, 0.85, 0.23, 0.33],
        ],
        7,
        0.57,
      )
      k.loft(
        dry ? '#d48853' : '#9a8064',
        MID + 0.23,
        z + 0.18,
        [
          [3.71 * rise, 1.17, 1.69],
          [4.045 * rise, 0.752, 1.12, -0.12],
          [4.26 * rise, 0.481, 0.686, -0.19],
        ],
        7,
        0.51,
      )
      for (let j = 0; j < 4; j++) {
        const h = 0.8 + rng() * 2.2,
          a = MID - 2.12 + 1.39 * j
        k.loft(
          j % 2 ? '#82634c' : color,
          a,
          z + Math.sign(z) * (1.3 + rng()),
          [
            [-0.2, 1.57, 1.68],
            [h * 0.46, 1.12, 1.43],
            [h, 0.65, 0.69, 0.34, 0.19],
            [h + 0.26, 0.33, 0.32, 0.41, 0.19],
          ],
          6,
          0.7,
        )
      }
      for (let i = 0; i < 12; i++) {
        const a = rng() * Math.PI * 2
        k.add(
          new T.DodecahedronGeometry(0.16 + rng() * 0.622),
          color,
          MID + Math.cos(a) * 1.71,
          0.053,
          z + Math.sin(a) * 1.72,
        )
      }
    }
  }
  for (const side of [0, 1]) {
    const f = side ? 1 : -1,
      x = MID + f * 25
    if (sea) {
      // A ship's offset island, cantilevered bridge, davits and signal mast.
      // Keep the horizon open instead of filling the sight line with a wall.
      const z = -f * 8
      const steel = '#627482',
        hull = '#8b9b9f'
      k.loft(
        steel,
        x,
        z,
        [
          [0, 5.6, 6.1],
          [0.25, 5.6, 6.1],
          [0.36, 5.42, 5.96],
          [3.6, 4.91, 5.42],
          [3.72, 4.93, 5.47],
        ],
        12,
        0.34,
      )
      k.loft(
        hull,
        x,
        z,
        [
          [3.71, 4.95, 5.42],
          [4.1, 4.94, 5.41],
          [4.24, 4.46, 4.7],
          [7.3, 4.29, 4.49],
        ],
        12,
        0.33,
      )
      for (const y of [3.8, 7.2, 9.1]) {
        k.loft(
          ink,
          x,
          z,
          [
            [y, 5, 5.34],
            [y + 0.21, 5, 5.34],
          ],
          12,
          0.36,
        )
        k.loft(
          light,
          x,
          z,
          [
            [y + 0.21, 5.04, 5.36],
            [y + 0.28, 5.04, 5.36],
          ],
          12,
          0.36,
        )
      }
      for (const i of [-1, 1]) {
        k.box(steel, x, 8.2, z + i * 4.68, 6.46, 1.77, 0.27)
        k.box(ink, x, 8.2, z + i * 4.84, 5.37, 0.93, 0.12)
        for (let j = 0; j < 5; j++)
          k.box('#456579', x + j * 1.03 - 2.06, 8.2, z + i * 4.9, 0.95, 0.83, 0.08)
      }
      k.box(steel, x, 8.2, z, 7.7, 1.85, 9.44)
      for (let i = -4; i <= 4; i++) {
        k.box('#293445', x - f * 3.93, 8.3, z + i * 0.967, 0.23, 1.043, 0.97, 0, 0, 0.19 * f)
        k.box('#56859a', x - f * 4.09, 8.3, z + i * 0.967, 0.06, 0.85, 0.85, 0, 0, 0.19 * f)
        k.box('#8ab4c4', x - f * 4.105, 8.62, z + i * 0.967, 0.09, 0.09, 0.85, 0, 0, 0.19 * f)
        k.box(iron, x - f * 4.71, 2.52, z + i * 0.934, 0.56, 0.63, 0.625)
        for (let j = 0; j < 4; j++)
          k.box(light, x - f * 5.037, 2.33 + j * 0.125, z + i * 0.934, 0.16, 0.052, 0.628)
        k.box(ink, x - f * 4.98, 3.55, z + i * 0.965, 0.29, 0.26, 0.24, 0, 0, -0.7 * f)
        if (i % 2 === 0) k.box('#ffb655', x - f * 5.05, 3.55, z + i * 0.965, 0.19, 0.076, 0.133)
      }
      for (let j = 0; j < 3; j++) {
        k.drum(iron, x - f * 4.59, 1.72, z + f * (2.94 + j * 0.31), 0.125, 3.8, 0.125)
        k.drum(cream, x - f * 4.59, 1.74, z + f * (2.94 + j * 0.31), 0.144, 0.21, 0.144)
        k.drum(steel, x, 11.02, z + f * (j * 0.92 + 2.7), 0.55, 3.36, 0.41)
        k.drum(ink, x, 12.42, z + f * (j * 0.92 + 2.7), 0.46, 0.32, 0.46)
      }
      for (let j = 0; j < 15; j++) {
        k.box(steel, x - f * 4.33, 4.19 + j * 0.194, z - f * 1.74, 0.22, 0.076, 0.73)
        k.box(ink, x - f * 4.45, 4.38, z + f * (j * 0.5 - 3.5), 0.05, 0.91, 0.05)
      }
      for (const i of [-1, 1])
        k.box(light, x - f * 4.55, 5.55, z - f * 1.74 + i * 0.356, 0.066, 3.22, 0.066)
      k.box(light, x - f * 4.46, 4.82, z, 0.068, 0.066, 7.44)
      k.drum(hull, x, 11.6, z, 1.68, 4.52, 0.98, 9)
      k.drum(iron, x, 16, z, 0.202, 5.91, 0.132)
      for (let i = 0; i < 3; i++) {
        k.box(light, x, 13.89 + i * 1.66, z, 0.172, 0.181, 6 - i)
        for (const j of [1, -1]) k.drum(ink, x, 14.24 + i * 1.66, z + j * (2.88 - i * 0.5), 0.052, 0.81)
      }
      k.add(new T.IcosahedronGeometry(1.33, 1), '#dde4d9', x, 10.66, z - f * 3.06)
      for (let i = 0; i < 2; i++) k.box('#d56138', x + i * 1.86, 1.4, z + f * 6.28, 1.45, 0.95, 1.15)
      for (let i = 0; i < 11; i++) {
        k.box('#f5ca67', 18 + f * (i * 2.15 + 1), 0.012, f * 5.12, 1.35, 0.02, 0.124)
        k.box('#eee4cb', 18 + f * (i * 2.15 + 1), 0.012, f * 5.4, 2.14, 0.02, 0.049)
        for (const side of [-1, 1])
          k.drum('#373e47', 18 + f * (i * 2.15 + 1), 0.009, side * 3.9, 0.12, 0.02, 0.12, 7)
      }
      for (let i = 0; i < 25; i++) {
        k.drum(iron, i * 2 - 6, 0.5, f * 14, 0.083, 1.18)
        if (i % 5 === 0) k.drum('#d77342', i * 2 - 6, 0.611, f * 14, 0.364, 0.783)
      }
      for (const y of [0.49, 1.01]) k.box(light, 18, y, f * 14, 49, 0.052, 0.054)
    } else {
      shed(k, x, -f * 9, side, 7.19)
      // Mill timber, coiled bands and cut ends catch the low key light.
      if (!dry)
        for (let row = 0; row < 3; row++)
          for (let n = 0; n < 5 - row; n++) {
            const px = x - f * (1.9 + rng()),
              py = 0.354 + row * 0.63,
              pz = f * (4.55 + n * 0.742 + row * 0.37)
            k.drum('#54352c', px, py, pz, 0.37, 4.78, 0.348, 10, 0, Math.PI / 2)
            k.drum('#df9954', px - f * 2.4, py, pz, 0.283, 0.044, 0.291, 9, 0, Math.PI / 2)
            k.drum('#b87645', px - f * 2.434, py, pz, 0.147, 0.024, 0.153, 9, 0, Math.PI / 2)
          }
      shed(k, 18 - f * 3, f * 21, side, 5.782)
      const tx = x + f * 6,
        tz = f * 10
      for (const i of [-1, 1])
        for (const j of [-1, 1]) {
          k.box(oak, tx + i * 1.98, 5.8, tz + j * 1.98, 0.317, 11.6, 0.312, 0.045 * j, 0, -0.045 * i)
          k.box(ink, tx + i * 2.06, 5.25, tz, 0.172, 6, 0.177, 0.81 * j)
        }
      k.drum('#743f2c', tx, 12.77, tz, 3.31, 5.81, 3.21, 18)
      for (const y of [10.1, 11, 14.6, 15.48]) k.drum(ink, tx, y, tz, 3.339, 0.13, 3.323, 18)
      k.drum('#564950', tx, 16.33, tz, 3.61, 1.55, 0.18, 18)
      k.drum(cream, tx, 13.3, tz, 3.32, 1.223, 3.31, 18)
      for (let j = 0; j < 12; j++) k.box(iron, x + f * 6, 10 + j * 0.45, f * 6.58, 1.1, 0.078, 0.115)
      for (const j of [-1, 1]) k.box(iron, x + f * 6 + j * 0.52, 12.67, f * 6.58, 0.075, 6, 0.12)
      for (let i = 0; i < 3; i++) {
        const a = x + f * (11 + i * 5)
        k.drum('#925c4b', a, 4.7, 1 + i * 0.36, 2, 9.4, 0.872)
        for (let j = 0; j < 4; j++)
          k.drum(j % 2 ? '#ce6644' : '#eec593', a, 10 + j, 1 + i * 0.36, 0.89, 1, 0.835)
      }
      for (let i = 0; i < 7; i++) {
        const a = x - f * (i * 7)
        const z = f * (15 + 1.74 * Math.sin(i))
        k.drum('#6f4a35', a, 4.04, z, 0.138, 8.2, 0.11, 7)
        k.box(ink, a, 7.522, z, 0.113, 0.186, 2.64)
        for (const j of [-1, 1]) {
          let py = 7.6
          for (let l = 0; l < 6; l++) {
            const y = 7.6 - 0.81 * Math.sin(((l + 1) * Math.PI) / 6)
            k.box(
              ink,
              a - (f * (l + 0.5) * 7) / 6,
              (y + py) / 2,
              z + j + 0.87 * f * (Math.sin(i + 1) - Math.sin(i)),
              1.28,
              0.046,
              0.039,
              0,
              0,
              -f * Math.atan(((y - py) * 6) / 7),
            )
            py = y
          }
        }
      }
    }
  }
  if (!sea)
    for (let i = 0; i < 165; i++) {
      const x = rng() * 44 - 4,
        z = (0.8 + rng() * 10) * (rng() > 0.5 ? -1 : 1),
        size = 0.025 + rng() * 0.095
      k.add(
        new T.DodecahedronGeometry(size).scale(1.57, 0.48, 0.96),
        i % 3 ? '#8f6645' : '#deb381',
        x,
        0.006,
        z,
        0,
        rng() * 2,
      )
    }
  if (!sea)
    for (let i = 0; i < 174; i++) {
      const a = 6.283 * rng(),
        d = i < 58 ? 60 + rng() * 53 : 33 + rng() * 38,
        x = MID + Math.cos(a) * d,
        z = Math.sin(a) * d
      if (i < 58) {
        const size = 7 + 12 * rng(),
          h = (high ? 42 : 16) * rng() + 7
        k.add(
          new T.DodecahedronGeometry(1, 0).scale(size, h, size * 0.89),
          dry ? '#a45636' : high ? '#6a727f' : '#696862',
          x,
          -h * 0.19,
          z,
          0.1,
          a,
          0.16,
        )
        if (high && h > 30) k.drum('#dce5de', x, h * 0.67, z, size * 0.796, h * 0.52, 0.01, 6)
      } else if (!dry) {
        const h = 4 + rng() * 9
        k.drum(oak, x, h * 0.26, z, 0.22, h * 0.55, 0.16, 6)
        for (let j = 0; j < 3; j++)
          k.drum(
            j === 0 ? '#284438' : '#486346',
            x,
            h * (0.42 + 0.2 * j),
            z,
            h * (0.241 - j * 0.033),
            h * 0.54,
            0,
            6,
          )
      }
    }
  for (let i = 0; i < 155; i++) {
    const x = rng() * 38 - 1,
      z = (rng() * 0.5 + 0.5) * (rng() > 0.5 ? -1 : 1) * 26
    if (sea) continue
    if (!dry && i % 4)
      for (let j = 0; j < 3; j++)
        k.drum('#858143', x + j * 0.112, 0.152, z, 0.066, rng() * 0.68, 0.003, 4, 0, (j - 1) * 0.34)
    else k.add(new T.DodecahedronGeometry(rng() * 0.48), '#8f7461', x, 0, z)
  }
  return k.finish()
}
