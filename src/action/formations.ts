import * as T from 'three'
import { cell, ll, unit, type Geography } from '../render/geo'
import { icons, landmark } from '../render/landmarks'
import { transform } from '../render/models'
import { miniature, type Miniatures } from '../render/miniatures'
import { random } from '../sim/bot'
import { nearRiver, type Canopy } from './canopy'
import { sculpture } from './sculptures'
import { arid } from './terrain'
import type { Surface } from './surface'

// Bin footprints in Cartesian space. A crown, roof, or terrace reserves the
// same ground across the date line, at the poles and at every level of detail.
export class GroundPlan {
  private bins = new Map<number, { v: T.Vector3; r: number }[]>()
  reserve(v: T.Vector3, r: number) {
    const xmin = Math.floor((v.x - r) * 40),
      xmax = Math.floor((v.x + r) * 40)
    const ymin = Math.floor((v.y - r) * 40),
      ymax = Math.floor((v.y + r) * 40)
    const zmin = Math.floor((v.z - r) * 40),
      zmax = Math.floor((v.z + r) * 40)
    const keys: number[] = []
    for (let i = xmin; i <= xmax; i++)
      for (let j = ymin; j <= ymax; j++)
        for (let k = zmin; k <= zmax; k++) {
          const index = i * 16384 + j * 128 + k
          const here = this.bins.get(index)
          if (here?.some((p) => v.distanceToSquared(p.v) < (r + p.r) ** 2)) return false
          keys.push(index)
        }
    const item = { v, r }
    for (const index of keys) {
      const bin = this.bins.get(index)
      if (bin) bin.push(item)
      else this.bins.set(index, [item])
    }
    return true
  }
}

const trees = [
  [35, -2, 0.019],
  [32, -6, 0.021],
  [26, -16, 0.024],
  [20, -19.8, 0.021],
  [36, 9, 0.022],
  [12, 9.3, 0.019],
  [-4, 12, 0.022],
  [29, -24, 0.023],
]
const palms = [
  [21, 22],
  [-4, 22],
  [11, 30],
  [33, 16],
]
const built = new Set([
  'paris',
  'giza',
  'pagoda',
  'gate',
  'corcovado',
  'liberty',
  'chichen',
  'stonehenge',
  'taj',
  'opera',
])
const up = T.Object3D.DEFAULT_UP
function offset(origin: T.Vector3, east: number, north: number) {
  const x = new T.Vector3().crossVectors(up, origin).normalize()
  const y = new T.Vector3().crossVectors(origin, x)
  return origin.clone().addScaledVector(x, east).addScaledVector(y, north).normalize()
}

export function formations(
  minis: Miniatures,
  surface: Surface,
  canopy: Canopy,
  geo: Geography,
  river: T.DataTexture,
) {
  const plan = new GroundPlan()
  const rng = random(53789)
  const batches = new Map<string, { name: string; variant: number; near: boolean; items: T.Matrix4[] }>()
  function batch(name: string, variant: number, near: boolean) {
    const key = name + '-' + variant + '-' + near
    let row = batches.get(key)
    if (!row) {
      row = { name, variant, near, items: [] }
      batches.set(key, row)
    }
    return row.items
  }

  const normal = new T.Vector3()
  function place(name: string, v: T.Vector3, size: number, heading: number, variant = 0, near = false) {
    const { lon, lat } = ll(v)
    const building = name === 'cottage' || name === 'farm'
    const forest = name === 'grove' || name === 'pine'
    // Overlapping canopy is natural. Keep trunks apart and leave space around walls.
    const radius =
      (forest ? (near ? 0.26 : 0.17) : building ? 0.77 : name === 'palm' ? 0.54 : 1.02) * size
    const coast = geo.grid[cell(lon, lat)]
    if (
      coast < 130 + (forest ? size * 0.41 : radius) * 1800 ||
      nearRiver(river, lon, lat, size > 0.009 ? 4 : 1)
    )
      return false
    const height = surface.elevation(v, normal)
    if (height < 1.005 || height > (building ? 1.019 : 1.027)) return false
    if (normal.dot(v) < (building ? 0.996 : name === 'pine' ? 0.81 : 0.91)) return false
    if (!plan.reserve(v, radius)) return false
    const m = transform(v, height, size, heading).clone()
    // Turn the field with the slope. Buildings stay upright on extended footings.
    const q = new T.Quaternion().setFromUnitVectors(v, normal)
    if (name === 'farm')
      m.premultiply(new T.Matrix4().makeRotationFromQuaternion(q)).setPosition(
        v.clone().multiplyScalar(height),
      )
    batch(name, variant, near).push(m)
    // Align the contact shadow with the actual supporting facet.
    const shadow = transform(v, height + 0.00013, size, heading).clone()
    const center = v.clone().multiplyScalar(height + 0.00013)
    shadow.premultiply(new T.Matrix4().makeRotationFromQuaternion(q)).setPosition(center)
    shadow.scale(new T.Vector3(building ? 0.88 : 0.63, 1, building ? 0.68 : 0.49))
    if (forest && !near) {
      // Omit the smallest fifth from orbit. Keep each shadow paired with its tree.
      const scale = size < 0.0107 ? 0 : 1.1
      minis.orbitScale.set(m, scale)
      minis.orbitScale.set(shadow, scale)
    }
    batch('shade', 0, near).push(shadow)
    return true
  }

  // Landmarks own the foreground. An inland anchor just behind the shore
  // keeps coastal monuments on foundations rather than on the sea.
  for (const [name, lon, lat, size, heading] of icons) {
    if (!built.has(name)) continue
    let v = unit(lon, lat)
    if (name === 'corcovado') v = unit(-43.34, -22.79)
    else if (name !== 'gate' && name !== 'liberty' && name !== 'opera') {
      for (let j = 0; j < 20; j++) {
        const { lon: x, lat: y } = ll(v)
        const height = surface.elevation(v, normal)
        if (geo.grid[cell(x, y)] >= 134 && height > 1.006 && normal.dot(v) > 0.982) break
        v = offset(
          unit(lon, lat),
          0.0029 * Math.sqrt(j + 1) * Math.cos(2.4 * j),
          0.0029 * Math.sqrt(j + 1) * Math.sin(2.4 * j),
        )
      }
    }
    const scale = size * (name === 'stonehenge' ? 0.56 : 0.71)
    const base = surface.elevation(v)
    plan.reserve(v, scale * 0.93)
    batch(name, 0, false).push(transform(v, base - scale * 0.019, scale, heading).clone())
  }
  function stand(type: string, lon: number, lat: number, size: number) {
    const center = unit(lon, lat)
    for (let i = 0; i < 32; i++) {
      const d = Math.sqrt(i) * 0.005
      const p = offset(center, d * Math.sin(i * 2.4), d * Math.cos(i * 2.4))
      if (place(type, p, size, rng() * 6)) return
    }
  }
  for (const [lon, lat, size] of trees) stand('acacia', lon, lat, size)
  stand('baobab', 44.42, -20.25, 0.014)
  for (const [lon, lat] of palms) stand('palm', lon, lat, 0.019)
  // Small, sheltered palm stands along warm shorelines and oasis margins.
  for (let i = 0; i < 9200; i++) {
    const v = sample(i, 9200),
      { lon, lat } = ll(v)
    if (Math.abs(lat) > 29 || !geo.land(lon, lat) || geo.grid[cell(lon, lat)] > 154) continue
    for (let j = 0; j < 4; j++)
      place(
        'palm',
        offset(v, 0.006 * j, 0.005 * Math.sin(j * 3.1)),
        0.007 + rng() * 0.005,
        2.4 * j,
        0,
        true,
      )
  }

  // Equal-area seeds. A farm follows its own hamlet's orientation, and lanes
  // are left open along the valley axis. Every building gets its own footing.
  function sample(i: number, n: number) {
    const lat = (Math.asin(((i + 0.5) * 2) / n - 1) * 180) / Math.PI
    return offset(
      unit(((i * 137.507764) % 360) - 180, lat),
      (rng() - 0.5) * 0.021,
      (rng() - 0.5) * 0.021,
    )
  }
  for (let i = 0; i < 4200; i++) {
    const v = sample(i, 4200),
      { lon, lat } = ll(v)
    if (Math.abs(lat) > 59 || !geo.land(lon, lat) || canopy.density(lon, lat) > 0.58) continue
    if (arid(lon, lat)) continue
    if (rng() > 0.41) continue
    surface.elevation(v, normal)
    const tangent = new T.Vector3().crossVectors(up, v).normalize()
    const north = new T.Vector3().crossVectors(v, tangent)
    const yaw = Math.atan2(-normal.dot(tangent), normal.dot(north)) + (rng() - 0.5) * 0.55
    const size = 0.016 + rng() * 0.008
    const variant = Math.abs(lat) > 45 ? 1 : lon > 40 ? 2 : i % 4
    if (!place('cottage', v, size, yaw, variant)) continue
    for (const [x, y, s] of [
      [1.46, 0.17, 0.77],
      [-0.19, 1.5, 0.76],
      [1.26, 1.42, 0.82],
      [-1.6, 0.18, 0.77],
    ]) {
      const p = offset(
        v,
        (x * Math.cos(yaw) - y * Math.sin(yaw)) * size,
        (x * Math.sin(yaw) + y * Math.cos(yaw)) * size,
      )
      const farm = y > 1
      place(farm ? 'farm' : 'cottage', p, size * s, yaw, farm ? 0 : (variant + 1) % 4)
      // A few more houses follow the same street at close range.
      place(
        'cottage',
        offset(p, Math.sin(yaw) * size, -Math.cos(yaw) * size),
        0.005 + rng() * 0.003,
        yaw,
        variant,
        true,
      )
    }
  }

  // Follow regional tree cover with uneven, elongated stands and openings.
  // The understory is seeded from those same stands, never a second scatter.
  for (let i = 0; i < 21500; i++) {
    const center = sample(i, 21500),
      { lon, lat } = ll(center)
    if (Math.abs(lat) > 70) continue
    const density = canopy.density(lon, lat)
    if (density < 0.055 || rng() > Math.sqrt(density)) continue
    const phi = rng() * Math.PI,
      c = Math.cos(phi),
      s = Math.sin(phi)
    const pine = Math.abs(lat) > 44 + (rng() - 0.5) * 7
    const group = pine ? 'pine' : 'grove'
    const count = 2 + Math.floor(density * (2 + 3 * rng()))
    const variant = Math.abs(lat) < 24 ? 1 : i % 3
    for (let j = 0; j < count; j++) {
      const d = Math.sqrt(j) * (0.014 + rng() * 0.005)
      const a = j * 2.4 + rng() * 0.57
      const x = d * Math.cos(a),
        y = d * Math.sin(a) * 0.67
      const v = offset(center, x * c - y * s, x * s + y * c)
      const loc = ll(v)
      if (canopy.density(loc.lon, loc.lat) < 0.054) continue
      const size = 0.012 + 0.006 * rng() + 0.002 * density
      const direction = rng() * 6.28
      for (let k = 0; k < 4; k++) {
        const heading = direction + k * 2.4
        const reach = Math.sqrt(k) * size * 0.5
        const trunk = offset(v, reach * Math.sin(heading), reach * Math.cos(heading))
        const type = rng() < 0.8 ? variant : (variant + 1) % 3
        if (!place(group, trunk, size * (k ? 0.59 + 0.35 * rng() : 1), heading, type)) continue
        for (let l = 0; l < 3; l++) {
          const r = 0.0045 + 0.0027 * rng(),
            angle = l * 2.3 + heading
          place(
            group,
            offset(trunk, r * Math.sin(angle), r * Math.cos(angle)),
            0.004 + 0.005 * rng(),
            angle,
            type,
            true,
          )
        }
      }
    }
  }

  for (const { name, variant, near, items } of batches.values()) {
    const monument = built.has(name)
    const geo = monument
      ? landmark(name, true)
      : name === 'shade'
        ? miniature('shade', 0)
        : sculpture(name, variant, near)
    const material = monument
      ? minis.monuments
      : name === 'shade'
        ? near
          ? minis.localShade
          : minis.shade
        : near
          ? minis.regionalMat
          : minis.solid
    const mesh = new T.InstancedMesh(geo, material, items.length)
    mesh.name = name
    mesh.frustumCulled = false
    mesh.count = 0
    minis.packs.push({ mesh, items, radius: monument ? 0.085 : near ? 0.019 : 0.05, near })
    ;(near ? minis.local : minis.group).add(mesh)
  }
}
