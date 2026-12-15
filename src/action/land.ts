import encoded from './land.generated'
import type { V } from './rules'
const raw = atob(encoded)
const starts = new Uint32Array(raw.length / 5)
const ids = new Uint16Array(starts.length)
for (let i = 0; i < starts.length; i++) {
  const j = i * 5
  starts[i] = raw.charCodeAt(j) + 256 * raw.charCodeAt(j + 1) + 65536 * raw.charCodeAt(j + 2)
  ids[i] = raw.charCodeAt(j + 3) + 256 * raw.charCodeAt(j + 4)
}
export function continent(p: V) {
  const x = Math.floor(2048 + (Math.atan2(p[0], p[2]) * 2048) / Math.PI) % 4096
  const y = Math.min(
    2047,
    Math.floor(1024 + (Math.asin(Math.max(-1, Math.min(1, p[1]))) * 2048) / Math.PI),
  )
  const cell = y * 4096 + x
  let lo = 0,
    hi = starts.length
  while (lo + 1 < hi) {
    const mid = (lo + hi) >>> 1
    if (starts[mid] <= cell) lo = mid
    else hi = mid
  }
  return ids[lo]
}

// Reuse the movement grid, including its little offshore islands.
export function fillLandings(home: number, mask: Uint8Array) {
  for (let i = 0; i < ids.length; i++)
    mask.fill(ids[i] && ids[i] !== home ? 255 : 0, starts[i], starts[i + 1] ?? mask.length)
}
