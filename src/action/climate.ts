import { continent } from './land'
import { place, dot, type Match, type V } from './rules'
import { relief } from './land.generated'

// The same linearly sampled height texture determines water in the shader
// and in the room. Map texel centres and wrap across the date line.
function decodeHeight(encoded: string) {
  const packed = atob(encoded),
    out = new Uint8Array(720 * 360)
  let cell = 0
  for (let i = 0; i < packed.length; i++) {
    const value = packed.charCodeAt(i)
    if (value !== 255) out[cell++] = value
    else {
      const n = packed.charCodeAt(++i)
      out.fill(packed.charCodeAt(++i), cell, cell + n)
      cell += n
    }
  }
  if (cell !== out.length) throw Error('Incomplete Action elevation grid')
  return out
}
export const waterMap = decodeHeight(relief)
export function flooded(p: V, level: number) {
  if (!level) return false
  if (!continent(p)) return true
  const x = (Math.atan2(p[0], p[2]) * 360) / Math.PI + 359.5
  const y = Math.max(
    0,
    Math.min(359, (Math.asin(Math.max(-1, Math.min(1, p[1]))) * 360) / Math.PI + 179.5),
  )
  const i = Math.floor(x),
    j = Math.floor(y),
    f = x - i
  const row = (k: number) =>
    waterMap[720 * k + ((i + 720) % 720)] * (1 - f) + waterMap[720 * k + ((i + 721) % 720)] * f
  return row(j) * (1 - y + j) + row(Math.min(359, j + 1)) * (y - j) < level
}
export const dry = (p: V, level: number) => continent(p) && !flooded(p, level)
export function tide(turn: number, shots: number) {
  if (shots < 16 || turn < 20) return 0
  return turn >= 26 ? 25 : turn >= 23 ? 21 : 18
}
// Each front moves between rounds, then stays fixed for both sides.
export function fronts(m: Pick<Match, 'seed' | 'turn'>) {
  const round = Math.floor(m.turn / 2)
  const offset = (m.seed % 47) - 23
  return [
    place(-81 + offset + round * 6, 20 + 16 * Math.sin(round * 0.49 + offset)),
    place(120 - offset - round * 4, -12 + 23 * Math.sin(round * 0.63 - offset)),
    place(20 + offset + round * 4, 42 + 11 * Math.cos(round * 0.71 + offset)),
    place(-76 + offset - round * 3, -18 + 12 * Math.sin(round * 0.42)),
  ]
}
export function localWeather(m: Match, p: V) {
  const i = fronts(m).findIndex((v, j) => dot(v, p) > (j < 2 ? 0.946 : 0.926))
  return i < 0 ? '' : i < 2 ? 'Hurricane' : 'Fog'
}
export function gust(m: Match, from: V, dir: V, distance: number) {
  const [a, b] = fronts(m)
  let force = 0
  // Integrate exposure along the unperturbed arc in bounded steps.
  const length = Math.min(Math.PI * 2, distance)
  const n = Math.max(1, Math.ceil(length / 0.09))
  for (let i = 0; i < n; i++) {
    const t = (length * (i + 0.5)) / n
    const c = Math.cos(t),
      s = Math.sin(t)
    const exposure = (v: V) => Math.max(0, (dot(v, from) * c + dot(v, dir) * s - 0.946) / 0.054)
    force += ((exposure(a) - exposure(b)) * length) / n
  }
  return 0.32 * force
}
