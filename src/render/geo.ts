import { Vector3 } from 'three'
import { places, clamp, points, type Point } from '../sim/game'
export const rad = Math.PI / 180
export function unit(lon: number, lat: number, v = new Vector3()) {
  const a = lon * rad,
    b = lat * rad
  return v.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b))
}
export function ll(v: Vector3) {
  return { lon: Math.atan2(v.x, v.z) / rad, lat: Math.asin(clamp(v.y, -1, 1)) / rad }
}
// Bilinear projection lets a shot land anywhere, including in the sea between islands.
export function geo({ x, y }: Point) {
  const i = clamp(Math.floor(x), 0, 3),
    j = clamp(Math.floor(y), 0, 1),
    k = 3 * i + j
  function at(c: 1 | 2) {
    const u = x - i,
      v = y - j
    return (
      (1 - u) * ((1 - v) * places[k][c] + v * places[k + 1][c]) +
      u * ((1 - v) * places[k + 3][c] + v * places[k + 4][c])
    )
  }
  return { lon: at(1), lat: at(2) }
}
export function sphere(p: Point, out?: Vector3) {
  const q = geo(p)
  return unit(q.lon, q.lat, out)
}
export const anchors = points.map((p) => sphere(p))
export function board(lon: number, lat: number) {
  const p = { x: (lon + 9) / 19.5, y: (53 - lat) / 18 }
  for (let i = 0; i < 5; i++) {
    const q = geo(p),
      a = geo({ ...p, x: p.x + 0.001 }),
      b = geo({ ...p, y: p.y + 0.001 })
    const dx = lon - q.lon,
      dy = lat - q.lat,
      A = a.lon - q.lon,
      B = a.lat - q.lat,
      C = b.lon - q.lon,
      D = b.lat - q.lat
    const det = A * D - B * C
    if (Math.abs(det) < 0.000001) break
    p.x += (0.001 * (D * dx - C * dy)) / det
    p.y += (0.001 * (A * dy - B * dx)) / det
  }
  return p
}
export const W = 4096,
  H = 2048
export function cell(lon: number, lat: number) {
  return (
    clamp(Math.floor(((lat + 90) / 180) * H), 0, H - 1) * W +
    (((Math.floor(((lon + 180) / 360) * W) % W) + W) % W)
  )
}
export class Geography {
  cells = new Uint8Array(W * H)
  constructor(public grid: Uint8Array) {
    for (let y = H * 0.5; y < H * 0.87; y++)
      for (let x = 1740; x < 3080; x++) {
        const k = y * W + x
        if (grid[k] < 128) continue
        const lon = ((x + 0.5) * 360) / W - 180,
          lat = ((y + 0.5) * 180) / H - 90
        let near = 8.5
        for (let j = 0; j < places.length; j++) {
          const d = Math.hypot((places[j][1] - lon) * Math.cos(lat * rad), places[j][2] - lat)
          if (d < near) {
            this.cells[k] = j + 1
            near = d
          }
        }
      }
  }
  pick(lon: number, lat: number) {
    return this.cells[cell(lon, lat)] - 1
  }
  land(lon: number, lat: number) {
    return this.grid[cell(lon, lat)] >= 128
  }
}
