import * as T from 'three'
import { ll, unit } from '../render/geo'
import { icons } from '../render/landmarks'
import type { Miniatures } from '../render/miniatures'
import { transform } from '../render/models'
import { random } from '../sim/bot'
import { continent } from './land'
import type { Surface } from './surface'

// The detail map stores rivers above neutral gray and borders below it.
// Leave room for the crown so clusters do not bridge narrow channels.
export function nearRiver(map: T.DataTexture, lon: number, lat: number, margin: 1 | 4) {
  const { width, height, data } = map.image
  if (!data) return false
  const x = Math.floor(((lon + 180) * width) / 360)
  const y = Math.floor(((lat + 90) * height) / 180)
  for (let dy = -margin; dy <= margin; dy += margin) {
    for (let dx = -margin; dx <= margin; dx += margin) {
      if (data[(y + dy) * width + ((x + dx + width) % width)] > 146) return true
    }
  }
  return false
}

// NASA MODIS IGBP land-cover classes averaged into 640 × 320 bins.
// Keep this display layer independent of the authoritative movement rules.
export async function loadCanopy() {
  const file = await fetch(new URL('./canopy.bin', import.meta.url))
  if (!file.ok) throw Error('Missing local forest atlas')
  const data = await new Response(file.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (data.byteLength !== 640 * 320) throw Error('Incomplete forest atlas')
  return new Canopy(new Uint8Array(data))
}
export class Canopy {
  constructor(private data: Uint8Array) {}
  density(lon: number, lat: number) {
    const x = ((lon + 180) * 640) / 360 - 0.5,
      y = T.MathUtils.clamp(((lat + 90) * 320) / 180 - 0.5, 0, 319)
    const a = Math.floor(x),
      b = Math.floor(y)
    const i = (a + 640) % 640,
      j = (i + 1) % 640
    const row = (n: number) => this.data[n * 640 + i] * (1 - x + a) + this.data[n * 640 + j] * (x - a)
    return T.MathUtils.lerp(row(b), row(Math.min(319, b + 1)), y - b) / 32
  }

  // Draw five-tree crowns in the same batches used by the original globe.
  // Jitter equal-area sites so longitudes don't bunch up around the poles.
  groves(minis: Miniatures, surface: Surface, river: T.DataTexture) {
    const rng = random(53789)
    const stands = minis.packs.filter((p) => !p.near && ['pine', 'grove'].includes(p.mesh.name))
    const pine = stands.filter((p) => p.mesh.name === 'pine'),
      grove = stands.filter((p) => p.mesh.name === 'grove')
    for (const p of stands) p.items.length = 0
    const avoid = icons.map(([, x, y]) => unit(x, y))
    for (const p of minis.packs)
      if (p.mesh.name === 'hamlet')
        for (const m of p.items) avoid.push(new T.Vector3().setFromMatrixPosition(m).normalize())
    const v = new T.Vector3(),
      east = new T.Vector3(),
      north = new T.Vector3()
    const shadows: T.Matrix4[] = []
    for (let i = 0; i < 23700; i++) {
      const lat = (Math.asin(((i + 0.5) * 2) / 23700 - 1) * 180) / Math.PI
      if (Math.abs(lat) > 70) continue
      const origin = unit(((i * 137.507764) % 360) - 180, lat)
      east.crossVectors(T.Object3D.DEFAULT_UP, origin).normalize()
      north.crossVectors(origin, east)
      origin
        .addScaledVector(east, (rng() - 0.5) * 0.021)
        .addScaledVector(north, (rng() - 0.5) * 0.021)
        .normalize()
      const ll0 = ll(origin)
      const density = this.density(ll0.lon, ll0.lat)
      if (density < 0.05 || rng() > Math.sqrt(density)) continue
      const phase = rng() * 6.28
      const count = 1 + Math.floor(density * (1.55 + rng() * 0.95))
      for (let j = 0; j < count; j++) {
        const d = Math.sqrt(j) * 0.018,
          theta = j * 2.4 + phase
        v.copy(origin)
          .addScaledVector(east, Math.sin(theta) * d)
          .addScaledVector(north, Math.cos(theta) * d)
          .normalize()
        const { lon, lat } = ll(v)
        if (this.density(lon, lat) < 0.08 || !continent(v.toArray())) continue
        if (nearRiver(river, lon, lat, 4)) continue
        if (avoid.some((p) => p.distanceToSquared(v) < 0.00125)) continue
        const level = surface.elevation(v)
        if (level < 1.005 || level > 1.031) continue
        const size = 0.011 + rng() * 0.01 + density * 0.002
        const batches = Math.abs(lat) > 44 ? pine : grove
        const batch = batches[Math.floor(rng() * batches.length)]
        batch.items.push(transform(v, level - size * 0.055, size, 6.28 * rng()).clone())
        const shade = v
          .clone()
          .addScaledVector(east, size * 0.27)
          .addScaledVector(north, -size * 0.2)
          .normalize()
        shadows.push(
          transform(shade, level + 0.0002, size)
            .clone()
            .scale(new T.Vector3(1.05, 1, 0.69)),
        )
      }
    }
    const shade = minis.packs.find((p) => !p.near && p.mesh.name === 'shade')!
    shade.items = shadows
    for (const pack of [...stands, shade]) {
      const mesh = pack.mesh
      if (pack.items.length > mesh.instanceMatrix.count)
        mesh.instanceMatrix = new T.InstancedBufferAttribute(
          new Float32Array(pack.items.length * 16),
          16,
        )
      mesh.count = 0
    }
  }
}
