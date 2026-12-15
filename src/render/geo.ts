import { Vector3 } from 'three'
import { clamp, points, type Point } from '../sim/game'
import { fronts } from '../sim/fronts'
export let places = fronts[0].places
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
export function setFront(index: number) {
  places = fronts[index].places
  points.forEach((p, i) => sphere(p, anchors[i]))
}
export function board(lon: number, lat: number) {
  lon += 360 * Math.round((places[7][1] - lon) / 360)
  let near = Infinity,
    index = 0
  places.forEach((a, i) => {
    const d = (a[1] - lon) ** 2 + (a[2] - lat) ** 2
    if (d < near) {
      near = d
      index = i
    }
  })
  const p = { ...points[index] }
  for (let i = 0; i < 10; i++) {
    const q = geo(p),
      a = geo({ ...p, x: p.x + 0.001 }),
      b = geo({ ...p, y: p.y + 0.001 })
    if (Math.abs(lon - q.lon) + Math.abs(lat - q.lat) < 1e-8) break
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
  constructor(public grid: Uint8Array) {}
  pick(lon: number, lat: number) {
    const k = cell(lon, lat)
    if (this.grid[k] < 128) return -1
    const x = (((k % W) + 0.5) * 360) / W - 180,
      y = ((Math.floor(k / W) + 0.5) * 180) / H - 90
    const p = board(x, y),
      u = Math.round(p.x),
      v = Math.round(p.y)
    if (u < 0 || u > 4 || v < 0 || v > 2 || Math.hypot(u - p.x, v - p.y) > 0.41) return -1
    const a = places[u * 3 + v]
    return a && Math.abs(a[2] - lat) < 10 && Math.abs(((a[1] - lon + 540) % 360) - 180) < 11
      ? u * 3 + v
      : -1
  }
  // A water crossing must extend beyond the immediate shoreline.
  openWater(lon: number, lat: number) {
    return this.grid[cell(lon, lat)] < 115
  }
  land(lon: number, lat: number) {
    return this.grid[cell(lon, lat)] >= 128
  }
}
