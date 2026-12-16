import { Vector3 } from 'three'
import { ll, type Geography } from './geo'
import type { Surface } from '../action/surface'
import { clamp, type Point } from '../sim/game'

// Only height follows the terrain's relief. The map coordinate is fixed for the front.
export function sitePlan(anchor: Vector3, geo: Geography, surface: Surface) {
  const { lon, lat } = ll(anchor)
  const water = !geo.land(lon, lat)
  const lift = water ? 0 : surface.elevation(anchor) - 1
  return { anchor, water, lift, yaw: 0.29 * Math.sin(lon * 2.7 + lat) }
}

export type ProjectedSite = Point & { z: number; size: number; base: boolean }

export function siteBadge(p: ProjectedSite, radius: number, dockTop: number, width: number) {
  // At overview scale, keep the badge close enough to avoid the next row.
  const base = p.base
  const gap = Math.min(radius * 0.095, p.size * 0.85 + (base ? 23 : 18))
  const room = dockTop - p.y - (base ? 30 : 18)
  // Slide around the model as it approaches the command bar.
  const dy = Math.min(gap, Math.max(0, room))
  const dx = Math.sqrt(gap * gap - dy * dy)
  const left = p.x + gap + 24 > width || (p.x < width / 2 && p.x >= gap + 24)
  return { x: p.x + (left ? -dx : dx), y: p.y + dy }
}

// Spread crowded badges in screen space without changing the map or route endpoints.
export function separateBadges(sites: ProjectedSite[], badges: Point[], width: number, dockTop: number) {
  const visible = sites.map((p) => p.z >= 0.22 && p.x >= 0 && p.x <= width && p.y >= 0 && p.y < dockTop)
  for (let pass = 0; pass < 8; pass++) {
    let moved = false
    for (let i = 0; i < badges.length; i++) {
      if (!visible[i]) continue
      for (let j = 0; j < i; j++) {
        if (!visible[j]) continue
        const a = badges[i],
          b = badges[j]
        const dx = a.x - b.x,
          dy = a.y - b.y
        const spacing = (sites[i].base ? 22 : 15) + (sites[j].base ? 22 : 15)
        if (dx * dx + dy * dy >= (spacing - 0.25) ** 2) continue
        const distance = Math.hypot(dx, dy)
        const shift = (spacing - distance) / 2
        const x = distance ? (shift * dx) / distance : shift
        const y = distance ? (shift * dy) / distance : 0
        a.x = clamp(a.x + x, 20, width - 20)
        b.x = clamp(b.x - x, 20, width - 20)
        a.y = clamp(a.y + y, 20, dockTop - (sites[i].base ? 30 : 18))
        b.y = clamp(b.y - y, 20, dockTop - (sites[j].base ? 30 : 18))
        moved = true
      }
    }
    if (!moved) break
  }
}

// A coastal garrison needs room beside the building, clear of the troop badge.
// On the smallest islands the badge alone represents the garrison.
const east = new Vector3()
const up = new Vector3(0, 1, 0)
const between = new Vector3()
const flanks = [0, Math.PI, 0.78, -0.78, 2.36, -2.36, 1.57, -1.57]
export function garrison(out: Vector3, building: Vector3, size: number, geo: Geography, water: boolean) {
  east.crossVectors(up, building).normalize()
  flank: for (const turn of flanks) {
    out
      .copy(east)
      .applyAxisAngle(building, turn)
      .multiplyScalar(size * 1.68)
      .add(building)
      .normalize()
    // Avoid placing the squad across a channel on the next island.
    for (let step = 4; step > 0; step--) {
      const q = ll(between.lerpVectors(building, out, step / 4).normalize())
      if (geo.land(q.lon, q.lat) === water) continue flank
    }
    return true
  }
  return false
}
