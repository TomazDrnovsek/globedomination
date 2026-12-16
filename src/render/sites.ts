import { Vector3, type DataTexture } from 'three'
import { nearRiver } from '../action/canopy'
import type { Surface } from '../action/surface'
import { cell, ll, type Geography } from './geo'

// Choose a fixed direction from the pin once per front. Check along that
// direction too, since zooming brings the model closer to its pin.
export function sitePlan(anchor: Vector3, geo: Geography, detail: DataTexture, surface: Surface) {
  const { lon, lat } = ll(anchor)
  const water = !geo.land(lon, lat)
  const north = new Vector3(0, 1, 0).projectOnPlane(anchor).normalize()
  const direction = north.clone(),
    point = new Vector3(),
    normal = new Vector3()
  let reach = 0,
    best = -Infinity
  for (let i = -10; i <= 10; i++) {
    const turn = i * 0.203
    const ray = north.clone().applyAxisAngle(anchor, turn)
    let score = -Math.abs(turn) * 1.65
    for (let step = 1; step <= 44; step++) {
      const offset = step * 0.002
      point.copy(anchor).addScaledVector(ray, offset).normalize()
      const q = ll(point)
      if (geo.land(q.lon, q.lat) === water) break
      if (step % 4) continue
      // Prefer room above the label, broad shores and shallow slopes.
      const coast = Math.abs(geo.grid[cell(q.lon, q.lat)] - 127.5)
      score += Math.min(1, coast / 40)
      if (!water) {
        surface.elevation(point, normal)
        if (nearRiver(detail, q.lon, q.lat, 4)) score -= 0.6
        score -= Math.min(1.2, (1 - normal.dot(point)) * 16)
      }
      const quality = score + Math.min(step, 28) * 0.34
      if (quality > best) {
        best = quality
        direction.copy(ray)
        reach = offset
      }
    }
  }
  return { water, direction, reach, yaw: 0.29 * Math.sin(lon * 2.7 + lat) }
}

// A coastal garrison needs room beside the building, clear of the troop badge.
// On the smallest islands the badge alone represents the garrison.
const east = new Vector3()
const up = new Vector3(0, 1, 0)
const between = new Vector3()
const flanks = [0, Math.PI, 0.78, -0.78, 2.36, -2.36, 1.57, -1.57]
export function garrison(
  out: Vector3,
  building: Vector3,
  pin: Vector3,
  size: number,
  geo: Geography,
  water: boolean,
) {
  east.crossVectors(up, building).normalize()
  flank: for (const turn of flanks) {
    out
      .copy(east)
      .applyAxisAngle(building, turn)
      .multiplyScalar(size * 1.68)
      .add(building)
      .normalize()
    if (out.distanceToSquared(pin) < (size * 1.17) ** 2) continue
    // Avoid placing the squad across a channel on the next island.
    for (let step = 4; step > 0; step--) {
      const q = ll(between.lerpVectors(building, out, step / 4).normalize())
      if (geo.land(q.lon, q.lat) === water) continue flank
    }
    return true
  }
  return false
}
