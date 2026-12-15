import { relief } from './land.generated'
import type { V } from './rules'

const heights = atob(relief)
const degrees = 180 / Math.PI

// This continuous field also drives the density of the miniature groves.
export function cover([x, y, z]: V) {
  const wet = 0.52 + 0.23 * Math.cos(y * 13) + 0.17 * Math.sin(z * 16 + x * 9)
  const valley =
    0.2 * Math.sin(x * 52 + z * 28 + 2 * Math.cos(y * 35)) +
    0.18 * Math.cos(y * 61 + z * 34) +
    0.12 * Math.sin(z * 111 - y * 88 + x * 19)
  return wet + valley
}
export function arid(lon: number, lat: number) {
  return (lat > 14 && lat < 33 && lon > -18 && lon < 69) || (lat < -17 && lon > 117 && lon < 146)
}
export function terrain(p: V) {
  const lon = Math.atan2(p[0], p[2]) * degrees,
    lat = Math.asin(Math.max(-1, Math.min(1, p[1]))) * degrees
  const x = Math.floor((lon + 180) * 2) % 720,
    y = Math.min(359, Math.floor((lat + 90) * 2))
  const i = x + 720 * y,
    height = (heights.charCodeAt(i >> 2) >> (2 * (i & 3))) & 3
  if (height === 2) return 'Mountain'
  if (height === 1) return 'Hills'
  if (Math.abs(lat) > 67) return 'Snow'
  if (arid(lon, lat)) return 'Sand'
  return cover(p) > 0.65 ? 'Forest' : 'Plains'
}
export const pace = { Plains: 1, Forest: 1.28, Sand: 1.18, Snow: 1.36, Hills: 1.55, Mountain: 2.15 }
