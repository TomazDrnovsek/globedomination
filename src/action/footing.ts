import type { DataTexture, Vector3 } from 'three'
import { nearRiver } from './canopy'
import { cell, ll, type Geography } from '../render/geo'
import { flooded } from './climate'
import { continent } from './land'
import { pitAt, type Match } from './rules'

// Fit the visual formation around its authoritative centre. Never move a game
// piece to solve a rendering overlap. Use the same rule in both camera views.
export function squadFooting(center: Vector3, m: Match, geo: Geography, rivers: DataTexture) {
  const home = continent(center.toArray())
  const occupied: { point: Vector3; radius: number }[] = []
  return (point: Vector3, radius: number) => {
    const span = point.distanceTo(center)
    // Signed coast distance is in half texels. It's a preference, so narrow
    // peninsulas and little islands can still support a compact formation.
    const shore = Math.max(1, radius * 970)
    let score = Infinity
    const best = center.clone()
    let room = 1
    function consider(p: Vector3) {
      const a = p.toArray()
      const island = continent(a)
      if (!island || (home && home !== island) || flooded(a, m.sea) || pitAt(m, a)) return
      const { lon, lat } = ll(p)
      const clearance = geo.grid[cell(lon, lat)] - 127.5
      let cost = p.distanceToSquared(point) / (span * span + 1e-10)
      cost += 2 * Math.max(0, 1 - clearance / shore) ** 2
      // Rivers remain passable in the simulation. Prefer a bank when drawing
      // the formation, especially where a wide vehicle straddles the channel.
      if (nearRiver(rivers, lon, lat, radius > 0.01 ? 4 : 1)) cost += 0.82
      for (const other of occupied) {
        const overlap = 1 - p.distanceTo(other.point) / (other.radius + radius)
        if (overlap > 0) cost += 40 * overlap * overlap
      }
      if (cost < score) {
        best.copy(p)
        score = cost
        room = Math.max(0.7, Math.min(1, clearance / shore))
      }
    }
    consider(point)
    if (score > 0) {
      const candidate = point.clone()
      // Rotate along the shore first. Fold inward only when the outer
      // arc is obstructed, keeping individual feet out of the same slot.
      for (const scale of [1, 0.72, 0.44, 0.2]) {
        if ((1 - scale) ** 2 > score) break
        for (let k = 0; k < 16; k++) {
          const turn = ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI) / 8
          candidate.lerpVectors(center, point, scale).normalize().applyAxisAngle(center, turn)
          if (candidate.distanceToSquared(point) < score * span * span) consider(candidate)
        }
      }
      point.copy(best)
    }
    occupied.push({ point, radius })
    return room
  }
}
