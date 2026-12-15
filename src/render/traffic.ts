import { CatmullRomCurve3, Matrix4, Vector3 } from 'three'
import { rad, unit } from './geo'
import type { Models } from './models'
import type { Effects } from './fx'

// Project ellipses from the local tangent plane, then sample by arc length so
// the vehicles keep moving at cruising speed through turns and at high latitudes.
function circuit(
  lon: number,
  lat: number,
  width: number,
  height: number,
  tilt: number,
  start: number,
  reverse = false,
) {
  const center = unit(lon, lat)
  const east = unit(lon + 90, 0).applyAxisAngle(center, tilt * rad)
  const north = new Vector3().crossVectors(center, east)
  const points = Array.from({ length: 32 }, (_, i) => {
    const angle = start * rad + ((reverse ? -1 : 1) * i * Math.PI) / 16
    return center
      .clone()
      .addScaledVector(east, Math.tan(width * rad) * Math.cos(angle))
      .addScaledVector(north, Math.tan(height * rad) * Math.sin(angle))
      .normalize()
  })
  const path = new CatmullRomCurve3(points, true)
  path.arcLengthDivisions = 512
  return { path, length: path.getLength() }
}

const flightRadius = 1.119
export const traffic = [
  { type: 'ship', side: 0, size: 0.073, speed: 1.55 * rad, ...circuit(-33, 41, 11, 10, 10, -90) },
  { type: 'ship', side: 1, size: 0.07, speed: 1.34 * rad, ...circuit(-15.5, -6, 10.5, 7, 0, 122) },
  { type: 'ship', side: 0, size: 0.06, speed: 1.72 * rad, ...circuit(-44, 17, 10, 8, 10, 160, true) },
  { type: 'plane', side: 1, size: 0.067, speed: 8.5 * rad, ...circuit(-15, 43, 32, 19, -20, 214) },
] as const

type Route = (typeof traffic)[number]
const up = new Vector3(),
  forward = new Vector3(),
  lateral = new Vector3()
const point = new Vector3(),
  ahead = new Vector3(),
  behind = new Vector3(),
  roll = new Matrix4()

function sample(r: Route, distance: number, out: Vector3) {
  const lap = distance / r.length
  return r.path.getPointAt(lap - Math.floor(lap), out).normalize()
}

// Both models point along local +Z. Use the same curve for position, facing and wake.
export function trafficPose(r: Route, seconds: number, scale: number, out: Matrix4) {
  const distance = seconds * r.speed
  const size = r.size * scale
  sample(r, distance, up)
  sample(r, distance + 0.001, ahead)
  sample(r, distance - 0.001, behind)
  lateral.crossVectors(up, forward.subVectors(ahead, behind)).normalize()
  forward.crossVectors(lateral, up)
  out.makeBasis(lateral, up, forward)
  if (r.type === 'plane') {
    // Smooth the bank across waypoints by measuring the bend over a wider arc.
    sample(r, distance + 0.12, ahead)
    sample(r, distance - 0.12, behind)
    const bend = lateral.dot(ahead.add(behind))
    out.multiply(roll.makeRotationZ(-0.56 * Math.tanh(24 * bend)))
  }
  return out
    .scale(point.setScalar(size))
    .setPosition(up.multiplyScalar(r.type === 'plane' ? flightRadius : 1 + 0.035 * size))
}

const pose = new Matrix4()

export function drawTraffic(
  models: Models,
  fx: Effects,
  seconds: number,
  scale: number,
  reduced: boolean,
) {
  for (const r of traffic) {
    trafficPose(r, reduced ? 0 : seconds, scale, pose)
    models.place(r.type, r.side, pose)
    if (reduced) continue
    const size = r.size * scale
    const distance = seconds * r.speed
    forward.setFromMatrixColumn(pose, 2).normalize()
    if (r.type === 'plane') {
      lateral.setFromMatrixColumn(pose, 0).normalize()
      for (let i = 0; i < 44; i++) {
        const age = i / 44
        sample(r, distance - age * size * 4, up)
          .multiplyScalar(flightRadius)
          .addScaledVector(forward, -size * 0.94)
          .setLength(flightRadius)
        for (let sign = -1; sign <= 1; sign += 2) {
          point.copy(up).addScaledVector(lateral, size * sign * 0.14)
          fx.haze.add(point, size * (0.16 + age * 0.36), 0xd9faff, (1 - age) ** 2 * 0.41)
        }
      }
      continue
    }
    // Foam parts at the bow and runs down both sides of the hull.
    for (let i = 0; i < 28; i++) {
      const z = 1.24 - i * 0.08
      const beam = Math.min(0.275, (1.26 - z) * 0.38, 0.21 + (1 + z) * 0.27)
      for (let sign = -1; sign <= 1; sign += 2) {
        point
          .set(sign * beam, 0, z)
          .applyMatrix4(pose)
          .setLength(1.001)
        fx.haze.add(point, size * 0.2, 0xbaf5ff, 0.39 - i * 0.01)
      }
    }
    // Leave straight aft, then follow the previous course through turns.
    for (let i = 0; i < 44; i++) {
      const age = i / 44
      const d = distance - age * size * 2.15
      sample(r, d, up)
      sample(r, d + 0.001, ahead)
      lateral.crossVectors(up, ahead).normalize()
      behind.crossVectors(lateral, up).lerp(forward, (1 - age) ** 3)
      up.addScaledVector(behind, -size).setLength(1.001)
      const fade = (1 - age) ** 2
      fx.haze.add(up, size * (0.45 + age * 0.7), 0x8feaff, fade * 0.29)
      for (let sign = -1; sign <= 1; sign += 2) {
        const ripple = Math.sin(age * 56 - seconds * 5 + sign)
        const width = 0.22 + age * 0.58 + ripple * 0.023
        point
          .copy(up)
          .addScaledVector(lateral, size * sign * width)
          .setLength(1.001)
        fx.haze.add(point, size * (0.19 + age * 0.25), 0xd9faff, fade * (0.63 + ripple * 0.18))
      }
    }
  }
}
