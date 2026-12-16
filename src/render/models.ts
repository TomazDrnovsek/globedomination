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
  // Horizontal sections [height, half width, half depth, forward offset, lateral offset].
  // Closed elliptical loft. Counterclockwise winding on the outer skin.
  loft(c: string, x: number, z: number, rows: number[][], n = 10, round = 1) {
    const xyz: number[] = [],
      indices: number[] = []
    const curve = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), round)
    for (let r = 0; r < rows.length; r++) {
      const [y, a, b, d = 0, l = 0] = rows[r]
      for (let j = 0; j < n; j++) {
        const angle = ((j + 0.5) * tau) / n
        xyz.push(x + l + a * curve(Math.cos(angle)), y, z + d + b * curve(Math.sin(angle)))
        const i = r * n + j,
          next = r * n + ((j + 1) % n)
        if (r) indices.push(i - n, i, next, next, next - n, i - n)
      }
    }
    const last = (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1, last, last + i + 1, last + i)
    const shape = new T.BufferGeometry()
    shape.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    shape.setIndex(indices)
    this.add(shape, c, 0, 0, 0)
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
// Uniform and equipment are drawn in a one-unit standing frame. Local +Z
// is forward. Boot soles meet y=0, hip pivots sit at .434 and shoulders at .65.
function soldier(k: Kit, x: number, z: number, c: string, j: number) {
  const leader = j === 0,
    scout = j > 0
  const red = c === '#ff313e'
  const cloth = red
    ? leader
      ? '#9b3328'
      : scout
        ? '#ad5942'
        : '#853d32'
    : leader
      ? '#336676'
      : scout
        ? '#577e85'
        : '#3c6475'
  const web = leader ? '#372c2a' : '#57453a',
    seam = '#25232a',
    khaki = leader ? '#d29651' : '#bb9260'
  const skin = leader ? '#c98658' : scout ? '#c08b68' : '#85543d'
  const accent = leader ? '#e6a544' : c,
    glass = '#132531'
  // A continuous tapered waist, rib cage, shoulder line and collar.
  k.loft(
    cloth,
    x,
    z,
    [
      [0.375, 0.097, 0.068, -0.018],
      [0.429, 0.103, 0.08, -0.012],
      [0.483, 0.094, 0.069],
      [0.568, 0.114, 0.081, 0.013],
      [0.639, 0.129, 0.077, 0.022],
      [0.673, 0.094, 0.068, 0.025],
      [0.69, 0.06, 0.055, 0.033],
    ],
    12,
    0.69,
  )
  k.loft(
    web,
    x,
    z,
    [
      [0.455, 0.1, 0.085],
      [0.491, 0.115, 0.1],
      [0.609, 0.132, 0.104, 0.019],
      [0.654, 0.111, 0.091, 0.022],
      [0.663, 0.087, 0.073, 0.02],
    ],
    10,
    0.53,
  )
  k.loft(
    seam,
    x,
    z,
    [
      [0.412, 0.108, 0.088, -0.006],
      [0.452, 0.111, 0.087, -0.003],
    ],
    10,
    0.52,
  )
  k.box('#9b9b80', x, 0.434, z + 0.086, 0.052, 0.034, 0.01)
  for (const f of [-1, 1]) {
    const leg = k.parts.length,
      l = x + f * 0.062
    k.loft(
      cloth,
      l,
      z,
      [
        [0.199, 0.045, 0.045, 0.046],
        [0.232, 0.057, 0.061, 0.041],
        [0.257, 0.052, 0.062, 0.032],
        [0.315, 0.064, 0.067, 0.017],
        [0.385, 0.066, 0.071, -0.014],
        [0.428, 0.053, 0.063, -0.017, -f * 0.009],
      ],
      8,
      0.77,
    )
    k.loft(
      web,
      l + f * 0.046,
      z,
      [
        [0.286, 0.028, 0.052, 0.008],
        [0.3, 0.032, 0.066, 0.008],
        [0.36, 0.031, 0.061],
        [0.374, 0.026, 0.057],
      ],
      8,
      0.5,
    )
    k.box(khaki, l + f * 0.075, 0.351, z + 0.004, 0.011, 0.014, 0.08)
    k.loft(
      '#343b37',
      l,
      z + 0.076,
      [
        [0.182, 0.035, 0.02, 0.017],
        [0.22, 0.053, 0.029, 0.022],
        [0.257, 0.045, 0.021, 0.017],
      ],
      8,
      0.72,
    )
    k.loft(
      '#676f5c',
      l,
      z + 0.09,
      [
        [0.197, 0.028, 0.013, 0.024],
        [0.221, 0.042, 0.016, 0.027],
        [0.249, 0.03, 0.01, 0.024],
      ],
      7,
    )
    k.joint(leg, f, j, z)
    const calf = k.parts.length
    k.loft(
      cloth,
      l,
      z,
      [
        [0.073, 0.038, 0.043, -0.043],
        [0.121, 0.048, 0.045, -0.024],
        [0.158, 0.052, 0.055],
        [0.203, 0.049, 0.049, 0.035],
        [0.227, 0.047, 0.045, 0.038],
      ],
      8,
      0.73,
    )
    k.loft(
      '#493e33',
      l,
      z,
      [
        [0.016, 0.052, 0.091, -0.003],
        [0.048, 0.053, 0.09, -0.004],
        [0.065, 0.047, 0.076, -0.016],
        [0.089, 0.046, 0.054, -0.031],
        [0.13, 0.052, 0.05, -0.023],
      ],
      8,
      0.59,
    )
    k.loft(
      '#202529',
      l,
      z,
      [
        [0.001, 0.051, 0.089, -0.002],
        [0.021, 0.056, 0.095, -0.002],
        [0.028, 0.051, 0.09, -0.002],
      ],
      8,
      0.54,
    )
    k.box('#605441', l, 0.091, z + 0.019, 0.072, 0.022, 0.018, -0.3)
    k.joint(calf, 4 * f, j, z)
    const arm = k.parts.length
    // Sleeve narrows toward the elbow. Both forearms converge on a single
    // carry pose, with the off hand farther forward.
    const a = x + f * 0.139
    k.loft(
      cloth,
      a,
      z,
      [
        [0.488, 0.041, 0.046, 0.022, f * 0.037],
        [0.535, 0.05, 0.058, 0.024, f * 0.032],
        [0.556, 0.046, 0.056, 0.019, f * 0.022],
        [0.62, 0.061, 0.06, 0.014, f * 0.014],
        [0.652, 0.058, 0.058, 0.018],
        [0.676, 0.042, 0.045, 0.019, -f * 0.01],
      ],
      9,
    )
    k.loft(
      c,
      a,
      z,
      [
        [0.565, 0.056, 0.06, 0.018, f * 0.022],
        [0.594, 0.061, 0.063, 0.017, f * 0.018],
      ],
      9,
    )
    k.loft(
      web,
      a,
      z,
      [
        [0.608, 0.063, 0.063, 0.016, f * 0.016],
        [0.642, 0.066, 0.071, 0.016, f * 0.007],
        [0.669, 0.056, 0.055, 0.018],
        [0.68, 0.04, 0.039, 0.018, -f * 0.008],
      ],
      8,
      0.68,
    )
    k.box(khaki, a + f * 0.069, 0.643, z + 0.014, 0.008, 0.027, 0.049, 0, 0, 0.24 * f)
    const wrist = f < 0 ? 0.21 : 0.164
    k.loft(
      cloth,
      a,
      z,
      [
        [0.465, 0.038, 0.036, 0.048, f * 0.031],
        [0.492, 0.054, 0.072, 0.071, f * 0.016],
        [0.53, 0.048, 0.077, wrist - 0.069, -f * 0.026],
        [0.564, 0.035, 0.046, wrist, -f * 0.079],
      ],
      8,
      0.78,
    )
    k.loft(
      seam,
      a,
      z,
      [
        [0.528, 0.04, 0.045, wrist - 0.017, -f * 0.063],
        [0.566, 0.044, 0.048, wrist, -f * 0.082],
        [0.594, 0.036, 0.04, wrist + 0.008, -f * 0.093],
      ],
      8,
      0.75,
    )
    k.joint(arm, 2 * f, j, z)
    for (const sign of [-1, 1])
      k.box(
        khaki,
        x + f * 0.077,
        0.604,
        z + sign * 0.09 + 0.016,
        0.035,
        0.166,
        0.024,
        sign * 0.08,
        0,
        -f * 0.145,
      )
    k.box('#4c5643', x + f * 0.066, 0.5, z + 0.105, 0.086, 0.084, 0.047)
    k.box('#858365', x + f * 0.066, 0.53, z + 0.13, 0.088, 0.024, 0.016)
    k.box(web, x + f * 0.12, 0.441, z - 0.022, 0.049, 0.077, 0.067)
    k.box('#898463', x + f * 0.12, 0.468, z - 0.023, 0.052, 0.023, 0.072)
  }
  // Faceted signal pack, compression webbing, top roll and team tabs.
  k.loft(
    '#303c35',
    x,
    z - 0.127,
    [
      [0.435, 0.078, 0.042],
      [0.466, 0.1, 0.057],
      [0.608, 0.111, 0.059, 0.011],
      [0.653, 0.093, 0.05, 0.012],
      [0.66, 0.079, 0.043, 0.012],
    ],
    10,
    0.43,
  )
  k.loft(
    cloth,
    x,
    z - 0.181,
    [
      [0.457, 0.065, 0.022],
      [0.47, 0.085, 0.027],
      [0.571, 0.086, 0.032, 0.004],
      [0.602, 0.073, 0.022, 0.009],
    ],
    8,
    0.43,
  )
  k.drum(khaki, x, 0.635, z - 0.159, 0.041, 0.251, 0.041, 10, 0, Math.PI / 2)
  for (const f of [-1, 1]) {
    k.drum(seam, x + f * 0.072, 0.635, z - 0.159, 0.043, 0.022, 0.043, 10, 0, Math.PI / 2)
    k.box(web, x + f * 0.073, 0.537, z - 0.209, 0.021, 0.162, 0.014, -0.05)
    k.box('#b3b193', x + f * 0.073, 0.527, z - 0.218, 0.025, 0.02, 0.007)
    k.drum('#687055', x + f * 0.104, 0.519, z - 0.147, 0.029, 0.107, 0.033, 7)
    k.drum(seam, x + f * 0.104, 0.581, z - 0.147, 0.021, 0.025, 0.019, 7)
  }
  for (const y of [0.476, 0.498, 0.565]) k.box('#333b30', x, y, z - 0.211, 0.111, 0.011, 0.01)
  k.box(seam, x, 0.543, z - 0.216, 0.103, 0.041, 0.012)
  k.box(c, x, 0.543, z - 0.224, 0.077, 0.022, 0.008)
  if (leader) {
    k.drum(coal, x - 0.105, 0.747, z - 0.131, 0.006, 0.35, 0.003, 6, 0, 0.09)
    k.drum(khaki, x - 0.121, 0.899, z - 0.131, 0.007, 0.018, 0.006, 6)
  }
  k.loft(skin, x, z, [
    [0.641, 0.05, 0.047, 0.02],
    [0.741, 0.054, 0.05, 0.046],
  ])
  k.loft(
    accent,
    x,
    z,
    [
      [0.651, 0.092, 0.078, 0.037],
      [0.674, 0.107, 0.091, 0.033],
      [0.694, 0.091, 0.076, 0.031],
      [0.708, 0.079, 0.066, 0.035],
    ],
    10,
    0.74,
  )
  k.loft(
    skin,
    x,
    z,
    [
      [0.693, 0.043, 0.047, 0.069],
      [0.722, 0.067, 0.069, 0.056],
      [0.762, 0.078, 0.082, 0.049],
      [0.817, 0.079, 0.082, 0.045],
      [0.857, 0.062, 0.065, 0.039],
    ],
    12,
    0.79,
  )
  k.loft(
    '#443127',
    x,
    z,
    [
      [0.717, 0.063, 0.046, 0.008],
      [0.739, 0.076, 0.057, 0.008],
      [0.808, 0.084, 0.078, 0.022],
      [0.84, 0.073, 0.071, 0.038],
    ],
    10,
  )
  k.loft(
    leader ? '#47342a' : '#303e39',
    x,
    z,
    [
      [0.691, 0.043, 0.038, 0.083],
      [0.721, 0.069, 0.055, 0.076],
      [0.755, 0.077, 0.048, 0.091],
    ],
    10,
    0.77,
  )
  k.box(skin, x, 0.759, z + 0.135, 0.025, 0.03, 0.023, -0.18)
  k.box(glass, x, 0.792, z + 0.125, 0.145, 0.039, 0.024)
  for (const f of [-1, 1]) {
    k.box('#385566', x + f * 0.037, 0.794, z + 0.139, 0.058, 0.028, 0.013, 0, f * 0.19)
    k.box('#8bb8b7', x + f * 0.034, 0.803, z + 0.147, 0.036, 0.005, 0.004, 0, 0.19 * f)
    k.drum(seam, x + 0.08 * f, 0.77, z + 0.04, 0.047, 0.034, 0.046, 10, 0, Math.PI / 2)
    k.drum(web, x + 0.098 * f, 0.77, z + 0.04, 0.037, 0.014, 0.034, 8, 0, Math.PI / 2)
    k.box(khaki, x + 0.09 * f, 0.809, z + 0.039, 0.014, 0.063, 0.018)
  }
  k.box(coal, x + 0.087, 0.739, z + 0.094, 0.009, 0.01, 0.11, 0.25)
  k.box(seam, x + 0.084, 0.725, z + 0.145, 0.026, 0.021, 0.032)
  if (leader) {
    k.drum('#191f24', x, 0.828, z + 0.043, 0.098, 0.039, 0.102, 12)
    k.loft(
      c === '#ff313e' ? '#9e1d2c' : '#284551',
      x,
      z,
      [
        [0.833, 0.108, 0.105, 0.038],
        [0.859, 0.119, 0.113, 0.034, 0.017],
        [0.881, 0.105, 0.097, 0.038, 0.02],
        [0.9, 0.063, 0.061, 0.044, -0.008],
      ],
      12,
    )
    k.box('#ffce67', x - 0.025, 0.853, z + 0.146, 0.028, 0.036, 0.012)
  } else {
    k.loft(
      cloth,
      x,
      z,
      [
        [0.806, 0.107, 0.121, 0.043],
        [0.827, 0.112, 0.127, 0.039],
        [0.871, 0.101, 0.109, 0.039],
        [0.903, 0.075, 0.078, 0.042],
        [0.918, 0.041, 0.05, 0.041],
      ],
      12,
    )
    k.drum(web, x, 0.817, z + 0.038, 0.121, 0.021, 0.121, 12)
    k.drum(c, x, 0.852, z + 0.039, 0.115, 0.018, 0.111, 12)
    k.box('#303b37', x, 0.85, z + 0.156, 0.053, 0.046, 0.029)
    k.box('#3e4840', x, 0.862, z - 0.069, 0.085, 0.049, 0.036)
  }
  // Stylized two-handed field projector, visually linked to the trajectory.
  const tool = k.parts.length
  k.box('#202a2d', x + 0.019, 0.587, z + 0.219, 0.104, 0.095, 0.244, 0.21)
  k.box('#525f5c', x + 0.018, 0.622, z + 0.308, 0.114, 0.111, 0.15, -0.35)
  k.box(c, x + 0.017, 0.631, z + 0.326, 0.12, 0.034, 0.093, -0.35)
  k.drum('#27343b', x + 0.018, 0.662, z + 0.398, 0.061, 0.115, 0.063, 8, 1.22)
  k.drum('#ffba58', x + 0.018, 0.679, z + 0.448, 0.047, 0.021, 0.046, 8, 1.22)
  k.joint(tool, 2, j, z)
}
// Twin caissons, an octagonal landing apron and an offset navigation tower
// distinguish floating outposts at every zoom, including after fortification.
function offshore(k: Kit, c: string, base: boolean, fort: boolean) {
  for (const f of [-1, 1]) {
    k.loft(
      '#213340',
      f * 0.55,
      0,
      [
        [-0.22, 0.13, 0.86],
        [-0.086, 0.2, 1.02],
        [0.052, 0.2, 1.05],
        [0.107, 0.145, 0.956],
      ],
      8,
      0.42,
    )
    k.loft(
      '#cc622f',
      f * 0.55,
      0,
      [
        [-0.027, 0.206, 1.057],
        [0.035, 0.206, 1.057],
      ],
      8,
      0.42,
    )
    k.box('#b3cad0', 0.55 * f, 0.106, 0, 0.307, 0.037, 1.906)
    for (let i = 0; i < 5; i++) {
      k.drum(iron, f * 0.536, 0.169, i * 0.369 - 0.739, 0.062, 0.157, 0.062, 8)
      k.box(c, 0.719 * f, 0.047, i * 0.314 - 0.628, 0.087, 0.078, 0.147)
    }
  }
  k.loft(
    '#42575f',
    0,
    0,
    [
      [0.146, 0.754, 0.902],
      [0.242, 0.91, 0.959],
      [0.286, 0.891, 0.947],
    ],
    8,
    0.61,
  )
  k.loft(
    '#96adb1',
    0,
    0,
    [
      [0.28, 0.898, 0.943],
      [0.31, 0.895, 0.943],
    ],
    8,
    0.61,
  )
  k.drum('#1a3444', 0, 0.324, 0.318, 0.52, 0.034, 0.52, 12)
  k.drum(c, 0, 0.348, 0.318, 0.465, 0.023, 0.465, 12)
  k.drum('#284653', 0, 0.366, 0.318, 0.417, 0.023, 0.417, 12)
  k.box(c, 0, 0.39, 0.318, 0.202, 0.019, 0.059)
  for (const f of [-1, 1]) {
    k.box(c, 0.112 * f, 0.39, 0.318, 0.061, 0.019, 0.31)
    for (let i = 0; i < 5; i++)
      k.box('#ffb344', f * 0.711, 0.324, i * 0.213 - 0.41, 0.061, 0.034, 0.128, 0, 0.32)
    if (fort) {
      k.box('#526272', 0.661 * f, 0.471, 0, 0.12, 0.333, 1.09)
      k.box(c, 0.66 * f, 0.646, 0, 0.128, 0.033, 1.12)
    }
  }
  k.loft(
    iron,
    0,
    -0.415,
    [
      [0.294, 0.529, 0.368],
      [0.637, 0.386, 0.267],
    ],
    8,
    0.52,
  )
  k.box('#b7c8ca', 0, 0.661, -0.398, 0.949, 0.067, 0.538)
  k.box('#162e3e', 0, 0.768, -0.398, 0.884, 0.164, 0.475)
  for (let i = 0; i < 6; i++) k.box('#76b9cb', -0.352 + i * 0.14, 0.774, -0.156, 0.098, 0.091, 0.012)
  k.box(c, 0, 0.86, -0.398, 0.919, 0.037, 0.522)
  k.box('#546e7a', 0, 0.898, -0.398, 0.98, 0.054, 0.562)
  if (base) {
    k.drum(iron, 0.204, 1.127, -0.413, 0.046, 0.452, 0.026)
    k.drum('#ff9c4a', 0.204, 1.38, -0.413, 0.055, 0.092, 0.032)
    k.box('#dbe3da', 0.204, 1.26, -0.413, 0.394, 0.071, 0.055)
    k.add(new T.IcosahedronGeometry(0.176, 1), '#e1ebdf', -0.197, 1.056, -0.417)
  }
}
function carrier(k: Kit, c: string) {
  const armor = '#697660',
    glass = '#1a3641'
  k.box(coal, 0, 0.264, 0, 0.633, 0.212, 1.452)
  k.loft(
    armor,
    0,
    0,
    [
      [0.307, 0.347, 0.735],
      [0.371, 0.429, 0.812],
      [0.5, 0.429, 0.812],
      [0.544, 0.385, 0.775],
    ],
    12,
    0.34,
  )
  k.loft(
    armor,
    0,
    -0.189,
    [
      [0.51, 0.396, 0.537],
      [0.592, 0.391, 0.531],
      [0.794, 0.35, 0.487],
    ],
    12,
    0.29,
  )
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
  for (const f of [-1, 1]) {
    k.box('#2c373e', f * 0.174, 0.699, -0.72, 0.218, 0.088, 0.035)
    for (let i = 0; i < 5; i++) k.box(steel, f * 0.174, 0.665 + 0.016 * i, -0.746, 0.207, 0.007, 0.024)
    for (let i = 0; i < 4; i++) {
      k.box('#87917b', f * 0.329, 0.377 + i * 0.101, -0.778, 0.106, 0.019, 0.042)
      k.box('#949c82', f * 0.39, 0.864, -0.543 + i * 0.249, 0.022, 0.123, 0.032)
    }
    k.box(steel, f * 0.39, 0.927, -0.17, 0.029, 0.028, 0.818)
    k.box('#232e31', f * 0.338, 0.956, 0.203, 0.096, 0.076, 0.087)
    k.box('#ffcc85', f * 0.338, 0.956, 0.251, 0.078, 0.051, 0.019)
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
      for (let j = 0; j < 12; j++) {
        const a = (tau * j) / 12
        k.box(
          '#293034',
          f * 0.398,
          0.203 + 0.192 * Math.cos(a),
          z + 0.192 * Math.sin(a),
          0.16,
          0.024,
          0.059,
          a,
        )
        if (!(j % 2))
          k.drum(
            '#9a9e85',
            f * 0.494,
            0.203 + 0.092 * Math.cos(a),
            z + 0.092 * Math.sin(a),
            0.012,
            0.024,
            0.012,
            6,
            0,
            Math.PI / 2,
          )
      }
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
// Terraced foundations extend below the tangent plane on sloping terrain.
function foundation(k: Kit, surface?: string) {
  k.loft(
    '#665c4d',
    0,
    0,
    [
      [-0.38, 0.99, 0.84],
      [-0.04, 0.91, 0.76],
      [0.04, 0.84, 0.69],
    ],
    12,
    0.44,
  )
  if (!surface) return
  k.loft(
    surface,
    0,
    0,
    [
      [0.035, 0.85, 0.7],
      [0.08, 0.82, 0.67],
    ],
    12,
    0.44,
  )
}

export const headquarters = ['station', 'command', 'hangars']
function headquartersModel(k: Kit, type: string, c: string) {
  foundation(k, '#788883')
  const glass = '#17394c',
    light = '#9bfbfa'
  // Paired approach lights and runway markings tie all three HQs together.
  for (const f of [-1, 1]) {
    k.box(coal, f * 0.72, 0.113, 0, 0.074, 0.11, 0.93)
    k.box(c, f * 0.72, 0.18, 0, 0.076, 0.035, 0.92)
    k.drum('#ffbe50', f * 0.72, 0.2, 0.44, 0.047, 0.07)
    for (let i = 0; i < 3; i++) k.box('#ffdc80', f * (0.19 + 0.15 * i), 0.084, 0.56, 0.091, 0.012, 0.045)
  }
  if (type === 'station') {
    // Faceted observatory and two banks of photovoltaic panels.
    k.drum(iron, -0.2, 0.23, -0.08, 0.46, 0.3, 0.4, 12)
    k.drum(glass, -0.2, 0.41, -0.08, 0.41, 0.13, 0.41, 12)
    k.drum(c, -0.2, 0.51, -0.08, 0.46, 0.09, 0.46, 12)
    k.add(new T.IcosahedronGeometry(0.389, 1), '#d0edf3', -0.2, 0.524, -0.08)
    for (let j = 0; j < 3; j++) {
      const z = j * 0.32 - 0.36
      k.box(coal, 0.47, 0.165, z, 0.27, 0.15, 0.13)
      k.box(light, 0.47, 0.26, z, 0.345, 0.056, 0.274, 0.25)
      for (const f of [-1, 1]) k.box('#204473', 0.47 + f * 0.08, 0.289, z, 0.146, 0.029, 0.245, 0.25)
    }
    k.box(iron, -0.2, 0.16, 0.385, 0.31, 0.16, 0.18)
    k.box(c, -0.2, 0.26, 0.385, 0.33, 0.06, 0.19)
  } else if (type === 'command') {
    // Stepped control tower with wraparound glazing and an illuminated mast.
    k.loft(
      iron,
      0,
      -0.17,
      [
        [0.07, 0.59, 0.36],
        [0.35, 0.49, 0.33],
        [0.57, 0.32, 0.28],
      ],
      8,
      0.3,
    )
    k.loft(
      glass,
      0,
      -0.17,
      [
        [0.56, 0.36, 0.29],
        [0.76, 0.49, 0.35],
      ],
      8,
      0.32,
    )
    k.box(c, 0, 0.79, -0.17, 0.95, 0.083, 0.67)
    // The landing mark remains legible from straight overhead.
    k.drum(coal, -0.11, 0.85, -0.17, 0.27, 0.055, 0.27, 12)
    for (const f of [-1, 1]) k.box(c, -0.11 + f * 0.08, 0.883, -0.17, 0.05, 0.014, 0.27)
    k.box(c, -0.11, 0.884, -0.17, 0.17, 0.014, 0.05)
    for (const x of [-0.26, 0, 0.26]) k.box(light, x, 0.688, 0.14, 0.181, 0.079, 0.031, 0.32)
    k.drum(coal, 0.19, 1.08, -0.2, 0.032, 0.47, 0.021)
    k.drum('#ff8c43', 0.19, 1.32, -0.2, 0.044, 0.085)
    for (const f of [-1, 1]) {
      k.box(steel, f * 0.432, 0.2, 0.296, 0.389, 0.262, 0.376)
      k.box(c, f * 0.432, 0.345, 0.296, 0.42, 0.055, 0.4)
      k.box(glass, f * 0.432, 0.192, 0.49, 0.272, 0.17, 0.025)
      for (let vent = 0; vent < 3; vent++)
        k.box(steel, f * 0.432, 0.375, 0.21 + vent * 0.075, 0.23, 0.024, 0.044)
    }
    for (let i = 0; i < 4; i++)
      k.box('#b5b39a', 0, 0.104 + i * 0.036, 0.45 - i * 0.084, 0.31, 0.055, 0.091)
  } else {
    for (const f of [-1, 1]) {
      const x = f * 0.337
      k.box(iron, x, 0.221, -0.13, 0.592, 0.31, 0.764)
      k.drum(c, x, 0.37, -0.13, 0.312, 0.8, 0.312, 12, Math.PI / 2)
      k.drum(steel, x, 0.37, -0.13, 0.32, 0.17, 0.32, 12, Math.PI / 2)
      k.box(coal, x, 0.26, 0.278, 0.51, 0.35, 0.035)
      for (let j = 0; j < 4; j++) k.box('#627b81', x, 0.154 + j * 0.07, 0.301, 0.453, 0.051, 0.019)
      k.box(light, x, 0.415, 0.307, 0.36, 0.031, 0.023)
      k.box(coal, x, 0.086, 0.422, 0.53, 0.013, 0.236)
      k.box('#ffcb58', x, 0.095, 0.422, 0.038, 0.009, 0.202)
    }
  }
}

export function build(type: string, side: number) {
  const k = new Kit(),
    c = trim[side]
  if (type.startsWith('sea')) offshore(k, c, type.includes('Base'), type.endsWith('Fort'))
  else if (headquarters.includes(type)) headquartersModel(k, type, c)
  else if (type === 'plane') {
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
    if (type !== 'base') foundation(k)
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
    if (type === 'Depot') {
      for (const x of [0.17, 0.52]) {
        k.drum('#cabb91', x, 0.31, 0.315, 0.162, 0.46, 0.162, 10)
        k.drum('#bf622d', x, 0.475, 0.315, 0.168, 0.072, 0.168, 10)
        k.drum('#ffce72', x, 0.584, 0.315, 0.17, 0.098, 0.048, 10)
      }
    }
    if (type === 'Port') {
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
    if (type === 'Forest') {
      for (const f of [-1, 1])
        k.box('#325743', -0.312 + f * 0.175, 0.57, -0.112, 0.44, 0.064, 1.01, 0, 0, -f * 0.48)
      for (const z of [0.16, 0.34, 0.52])
        k.drum('#ad7642', 0.37, 0.172, z, 0.089, 0.51, 0.089, 7, 0, Math.PI / 2)
    }
    if (type === 'Ridge') {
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
    if (
      headquarters.includes(type) ||
      type.startsWith('sea') ||
      ['ship', 'plane', 'ruin', 'carrier'].includes(type)
    )
      return this.material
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
        float pace=${field ? 'stride' : type === 'army' ? '1.' : '.065'};
        float swing=gait*sign(joint.x);
        float thigh=swing*.54*pace;
        float knee=abs(joint.x)==4. ? min(0.,-.7*cos(seconds*10.+joint.y*2.17+float(gl_InstanceID))*sign(joint.x))*pace : 0.;
        float angle=joint.x==3.?seconds*.93:abs(joint.x)==2.?gait*.092*pace:thigh+knee;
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
          vec2 pivot=vec2(abs(joint.x)==2.?.65:.434,joint.z);
          if(abs(joint.x)==4.){
            vec2 bend=vec2(.222,joint.z+.043);
            mat2 leg=mat2(cos(thigh),sin(thigh),-sin(thigh),cos(thigh));
            transformed.yz=spin*(position.yz-bend)+leg*(bend-pivot)+pivot;
          }else transformed.yz=spin*(position.yz-pivot)+pivot;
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
