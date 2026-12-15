import { woodland } from './land.generated'
import { waterMap } from './climate'
import type { V } from './rules'

const degrees = 180 / Math.PI

const forest = atob(woodland)
function wooded(lon: number, lat: number) {
  const x = Math.floor(((lon + 180) * 640) / 360) % 640
  const y = Math.min(319, Math.floor(((lat + 90) * 320) / 180))
  const cell = x + y * 640
  return (forest.charCodeAt(cell >> 3) & (1 << (cell & 7))) !== 0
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
    height = waterMap[i]
  if (height > 102) return 'Mountain'
  if (height > 39) return 'Hills'
  if (Math.abs(lat) > 67) return 'Snow'
  if (arid(lon, lat)) return 'Sand'
  return wooded(lon, lat) ? 'Forest' : 'Plains'
}
export const pace = { Plains: 1, Forest: 1.28, Sand: 1.18, Snow: 1.36, Hills: 1.55, Mountain: 2.15 }
