import * as T from 'three'
import { unit } from '../render/geo'
import { transform } from '../render/models'
import type { Miniatures } from '../render/miniatures'
import { sculpture } from './sculptures'
import { continent } from './land'
import type { Surface } from './surface'

type Site = [longitude: number, latitude: number, scale: number, heading: number]
const sites: Record<string, Site[]> = {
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
    const mesh = new T.InstancedMesh(sculpture(type)!, minis.packs[0].mesh.material, items.length)
    mesh.name = type
    mesh.frustumCulled = false
    minis.packs.push({ mesh, items, radius: 0.085, near: false })
    minis.group.add(mesh)
  }
  // Leave room for the new silhouettes in the orbital layer.
  const center = new T.Vector3()
  for (const p of minis.packs) {
    if (!p.near && p.mesh.name === 'rock') {
      p.mesh.geometry.dispose()
      p.mesh.geometry = sculpture('rock')!
      p.mesh.material = minis.packs[0].mesh.material
    }
    if (p.near || !['grove', 'pine', 'rock', 'hamlet', 'shade', 'palm'].includes(p.mesh.name)) continue
    p.items = p.items.filter((m) => {
      center.setFromMatrixPosition(m).normalize()
      return !clear.some((point) => point.distanceToSquared(center) < 0.00165)
    })
  }
}
