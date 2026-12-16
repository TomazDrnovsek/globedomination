import { dry } from './climate'
import { add, angle, bearingTo, inside, norm, scale, towards, type V, type Pit } from './rules'
import { pace, terrain } from './terrain'

export type March = {
  path: V[]
  length: number
  // Cumulative times along the route, sampled more often than its corners.
  times: number[]
  ms: number
  bridge: boolean
}

// Local north changes along a great circle. Reverse the last leg at the destination.
export function arrivalHeading({ path }: March) {
  return (bearingTo(path.at(-1)!, path.at(-2)!) + 180) % 360
}

export function timedRoute(path: V[], ferry = false, bridge = false): March {
  let length = 0,
    time = 0
  const times = [0],
    samples = [path[0]]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      d = angle(a, b)
    length += d
    const n = Math.max(1, Math.ceil(d / 0.016))
    for (let j = 1; j <= n; j++) {
      const cost = ferry
        ? 5200
        : bridge
          ? 28500
          : 14900 * pace[terrain(towards(a, b, (d * (j - 0.5)) / n))]
      time += (cost * d) / n
      samples.push(j === n ? b : towards(a, b, (d * j) / n))
      times.push(time)
    }
  }
  const ms = Math.max(180, Math.round(time))
  for (let j = 1; j < times.length; j++) times[j] = (ms * times[j]) / (time || 1)
  return { path: samples, length, times, ms, bridge }
}
export function positionAt(route: March, elapsed: number) {
  const { path, times } = route
  let i = 1
  while (i < path.length - 1 && times[i] < elapsed) i++
  const u = Math.max(0, Math.min(1, (elapsed - times[i - 1]) / (times[i] - times[i - 1] || 1)))
  const a = path[i - 1],
    b = path[i]
  return { p: towards(a, b, u * angle(a, b)), from: a, to: b, index: i }
}

// Search only when the direct walk intersects a crater. Work in a local
// spherical grid and validate the great-circle segments, including shortcuts.
export function detour(a: V, b: V, holes: Pit[], budget: number, level = 0): V[] | undefined {
  const span = angle(a, b)
  const step = Math.min(0.026, Math.max(0.009, span / 18))
  const side = norm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]])
  const local = holes.filter((h) => angle(a, h.at) < budget + 1.31 * h.r)
  const blocked = (p: V) => !dry(p, level) || local.some((h) => inside(h, p))
  const clear = (p: V, q: V) => {
    const d = angle(p, q)
    for (let t = 0.001; t < d; t += 0.001) if (blocked(towards(p, q, t))) return false
    return true
  }
  type Node = { x: number; y: number; p: V; cost: number; estimate: number; prev?: Node }
  const queue: Node[] = [{ x: 0, y: 0, p: a, cost: 0, estimate: span }]
  const best = new Map<number, number>([[0, 0]])
  // Bound work per order even in a sealed pocket or a full late-game map.
  for (let iter = 0; queue.length && iter < 850; iter++) {
    let first = 0
    for (let j = 1; j < queue.length; j++) if (queue[j].estimate < queue[first].estimate) first = j
    const cur = queue[first]
    queue[first] = queue[queue.length - 1]
    queue.pop()
    if (cur.cost > best.get(cur.x * 512 + cur.y)!) continue
    if (angle(cur.p, b) < step * 1.6 && clear(cur.p, b)) {
      const path = [b]
      for (let node: Node | undefined = cur; node; node = node.prev) path.push(node.p)
      path.reverse()
      const compact = [a]
      for (let j = 0; j < path.length - 1;) {
        let k = path.length - 1
        while (k > j + 1 && !clear(path[j], path[k])) k--
        compact.push(path[k])
        j = k
      }
      return compact
    }
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const x = cur.x + dx,
          y = cur.y + dy,
          key = x * 512 + y
        if ((best.get(key) ?? Infinity) <= cur.cost) continue
        const p = add(
          scale(towards(a, b, x * step), Math.cos(y * step)),
          scale(side, Math.sin(y * step)),
        )
        const cost = cur.cost + angle(cur.p, p),
          estimate = cost + angle(p, b)
        if (
          estimate > budget + 1e-6 ||
          cost >= (best.get(key) ?? Infinity) - 1e-7 ||
          blocked(p) ||
          !clear(cur.p, p)
        )
          continue
        best.set(key, cost)
        queue.push({ x, y, p, cost, estimate, prev: cur })
      }
  }
}
