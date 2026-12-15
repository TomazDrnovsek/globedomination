import * as T from 'three'
import { Kit } from '../render/models'
import { random } from '../sim/bot'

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

const bark = '#674332',
  shadow = '#293846',
  trim = '#f0daae'
const leaf = [
  ['#18533c', '#337446', '#5d964a', '#88b655'],
  ['#155747', '#217655', '#419348', '#6aae56'],
  ['#295533', '#4b7638', '#6a923c', '#94b65b'],
  ['#173d3a', '#215941', '#327455', '#548659'],
]

// A forked trunk and uneven, overlapping boughs. The near trees carry an
// extra tier of growth along the same silhouette as the taller canopy.
function tree(k: Kit, pine: boolean, variant: number, near: boolean) {
  const rand = random(801 + variant * 113)
  const palette = leaf[pine ? 3 : variant % 3]
  k.drum(bark, 0, 0.26, 0, 0.091, 0.9, 0.047, 5, 0, 0.05)
  if (pine) {
    for (let i = 0; i < (near ? 4 : 3); i++) {
      const w = (0.45 - i * 0.067) * (0.82 + 0.21 * rand())
      const y = 0.32 + i * (near ? 0.245 : 0.34)
      const g = new T.CylinderGeometry(0.004, w, 0.58, 7, 1, false)
      const pos = g.attributes.position
      for (let j = 0; j < pos.count; j++) {
        const a = Math.atan2(pos.getZ(j), pos.getX(j))
        if (pos.getY(j) < 0) pos.setY(j, -0.29 + 0.065 * Math.sin(a * 3 + variant))
      }
      k.add(g, palette[i + Number(!near)], -0.02 * i, y + 0.29, 0, 0, i * 1.67)
    }
    return
  }
  const arms = near ? 4 : 3
  for (let i = 0; i < arms; i++) {
    const a = 2.4 * i + variant,
      x = 0.285 * Math.cos(a),
      z = 0.285 * Math.sin(a)
    const y = 0.67 + 0.21 * rand()
    const tip = new T.Vector3(x, y - 0.35, z)
    const limb = new T.CylinderGeometry(0.028, 0.052, tip.length(), 4, 1, true)
    limb.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(T.Object3D.DEFAULT_UP, tip.clone().normalize()),
    )
    k.add(limb, bark, x * 0.5, 0.35 + tip.y * 0.5, z * 0.5)
    k.add(
      new T.IcosahedronGeometry(0.335).scale(0.98, 1 + rand() * 0.36, 0.91),
      palette[i % 2],
      x,
      y,
      z,
      0,
      a,
      0.13,
    )
  }
  k.add(new T.IcosahedronGeometry(0.405).scale(1, 1.14, 0.94), palette[2], -0.04, 1.02, 0, 0.29, variant)
  if (near)
    for (let i = 0; i < 3; i++) {
      const a = i * 2.39
      k.add(
        new T.IcosahedronGeometry(0.194).scale(1.19, 0.85, 1),
        palette[2 + (i % 2)],
        0.24 * Math.sin(a),
        1.19 - 0.11 * i,
        0.27 * Math.cos(a),
      )
    }
}

function palm(k: Kit, variant: number) {
  k.loft(
    bark,
    0,
    0,
    [
      [-0.21, 0.084, 0.085],
      [0.35, 0.065, 0.064, 0, 0.059],
      [0.81, 0.051, 0.056, 0, 0.045],
      [1.08, 0.044, 0.04, 0, -0.055],
    ],
    6,
  )
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + variant
    const blade = new T.BufferGeometry()
    const droop = i % 2 ? 0.28 : 0.055
    blade.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        [
          0,
          0,
          0,
          -0.103,
          0.14,
          0.27,
          0.005,
          0.201,
          0.32,
          0.113,
          0.11,
          0.29,
          -0.073,
          0.04,
          0.5,
          0.066,
          0.02,
          0.53,
          0,
          -droop,
          0.69,
        ],
        3,
      ),
    )
    blade.setIndex([0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 5, 2, 5, 3, 4, 6, 5])
    k.add(blade.rotateY(a), i % 2 ? '#428044' : '#80a83c', -0.055, 1.06, 0)
  }
  for (const x of [-0.095, 0.02]) k.add(new T.IcosahedronGeometry(0.078), '#a76d29', x, 1.028, 0.051)
}

function cottage(k: Kit, variant: number) {
  const walls = ['#e3bf84', '#f0d7a4', '#d2ba92', '#c69969'][variant]
  const roof = ['#ab4126', '#4a6072', '#bb6532', '#894429'][variant]
  k.box('#786555', 0, -0.052, 0, 0.92, 0.29, 0.77)
  k.box(walls, 0, 0.32, 0, 0.88, 0.49, 0.73)
  k.loft(
    walls,
    0,
    0,
    [
      [0.556, 0.51, 0.426],
      [0.876, 0.01, 0.426],
    ],
    4,
    0.45,
  )
  for (const sign of [-1, 1]) {
    k.box(roof, sign * 0.25, 0.695, 0, 0.64, 0.076, 0.93, 0, 0, -sign * 0.624)
    k.box('#73402c', sign * 0.503, 0.5, 0, 0.04, 0.074, 0.94)
    k.box(shadow, sign * 0.245, 0.315, 0.37, 0.163, 0.189, 0.019)
    k.box('#f8cd76', sign * 0.245, 0.319, 0.381, 0.111, 0.135, 0.014)
    k.box(trim, sign * 0.245, 0.216, 0.396, 0.201, 0.032, 0.066)
    for (const z of [-0.17, 0.17]) k.box(shadow, sign * 0.443, 0.32, z, 0.018, 0.17, 0.174)
  }
  k.box('#783e2f', 0, 0.245, 0.37, 0.166, 0.345, 0.034)
  k.box('#bc9662', 0, 0.085, 0.425, 0.258, 0.065, 0.16)
  k.box(roof, 0, 0.897, 0, 0.086, 0.061, 0.975)
  k.box('#8a6253', 0.21, 0.845, -0.167, 0.133, 0.434, 0.125)
  k.box('#d0a57b', 0.21, 1.047, -0.167, 0.165, 0.062, 0.157)
  k.drum(shadow, 0, 0.677, 0.375, 0.072, 0.036, 0.072, 8, Math.PI / 2)
  // Different rooflines, attached porches, a water barrel and fenced yards.
  if (variant === 1 || variant === 3) {
    k.box('#765344', 0, 0.379, 0.512, 0.63, 0.057, 0.318, 0.24)
    for (const x of [-0.26, 0.26]) k.box(bark, x, 0.114, 0.622, 0.043, 0.468, 0.043)
    k.drum('#955c35', -0.537, 0.052, 0.247, 0.086, 0.221, 0.092, 7)
    k.drum('#443f36', -0.537, 0.12, 0.247, 0.096, 0.028, 0.096, 7)
  } else {
    for (let i = 0; i < 4; i++) k.box('#946338', -0.51 + i * 0.143, 0.047, -0.536, 0.036, 0.331, 0.038)
    k.box('#b68050', -0.29, 0.154, -0.536, 0.49, 0.038, 0.038)
  }
  if (variant % 2 === 0) {
    k.box('#774930', -0.17, 0.676, 0.171, 0.194, 0.186, 0.206)
    k.box(trim, -0.273, 0.705, 0.171, 0.017, 0.089, 0.092)
    for (const sign of [-1, 1])
      k.box(roof, -0.17, 0.806, 0.171 + sign * 0.065, 0.29, 0.036, 0.169, sign * 0.51)
  }
}

function farm(k: Kit) {
  for (let i = 0; i < 7; i++) {
    const w = 1.36 - 0.04 * Math.abs(i - 2)
    k.box(i % 2 ? '#be9246' : '#dfbb5d', 0.02 * i, -0.041, i * 0.143 - 0.43, w, 0.145, 0.145)
    k.box('#edd68a', 0.02 * i, 0.036, i * 0.143 - 0.42, w, 0.016, 0.027)
  }
  for (const x of [-0.55, 0, 0.55]) k.box(bark, x, 0.106, 0.57, 0.036, 0.253, 0.034)
  k.box('#98623f', 0, 0.163, 0.57, 1.18, 0.042, 0.034)
  for (const z of [-0.31, 0.16]) k.drum('#dda745', -0.75, 0.099, z, 0.114, 0.19, 0.114, 8, Math.PI / 2)
}

export function sculpture(type: string, variant = 0, near = false) {
  const k = new Kit()
  switch (type) {
    case 'acacia':
    case 'baobab':
      savanna(k, type === 'baobab')
      break
    case 'pine':
    case 'grove':
      tree(k, type === 'pine', variant, near)
      break
    case 'palm':
      palm(k, variant)
      break
    case 'cottage':
      cottage(k, variant)
      break
    case 'farm':
      farm(k)
      break
    default:
      throw Error('Unknown scenery ' + type)
  }
  return k.finish()
}
