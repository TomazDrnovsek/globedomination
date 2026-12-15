import { planWalk, type Match, type V } from './rules'

export type Step = { x: number; y: number; fine: boolean }

// Keep the axes screen-relative. Q/E split the angle between a straight
// and diagonal input, Shift makes a short precise step on small islands.
export function direction(keys: Set<string>): Step | undefined {
  const x = Number(keys.has('d')) - Number(keys.has('a'))
  const y = Number(keys.has('w')) - Number(keys.has('s'))
  if (!x && !y) return
  const trim = ((Number(keys.has('q')) - Number(keys.has('e'))) * Math.PI) / 8
  const a = Math.atan2(y, x) + trim
  return { x: Math.cos(a), y: Math.sin(a), fine: keys.has('shift') }
}

export function steer(
  m: Match,
  unit: number,
  input: Step,
  stride: number,
  preferred: number,
  project: (x: number, y: number, distance: number) => V,
) {
  const { x, y } = input
  // Prefer the requested direction. A continuing slide can bend a little
  // past the tangent to get around a corner, without flipping back and
  // forth. Never issue a detour or a bridge for a short keyboard step.
  const forward = project(x, y, stride)
  const direct = planWalk(m, forward, unit, false, true)
  if (typeof direct !== 'string') return { at: forward, slide: 0 }
  if ((m.crew[unit].ice ?? 0) > m.turn) return direct
  for (const distance of [stride, stride * 0.5, stride * 0.25]) {
    if (distance < 0.00101) break
    const fan = preferred
      ? [0, 15, 30, 45, 60, 75, 90, 105, 120]
      : [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90]
    for (const rotation of fan) {
      if (!rotation && distance === stride) continue
      const a = (rotation * (preferred || 1) * Math.PI) / 180
      const c = Math.cos(a),
        s = Math.sin(a)
      const at = project(x * c - y * s, y * c + x * s, distance)
      if (typeof planWalk(m, at, unit, false, true) !== 'string') return { at, slide: Math.sign(a) }
    }
  }
  return direct
}
