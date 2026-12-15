import { fronts } from './fronts'
import { ranges } from './ranges'

// Sample the same bilinear board projection used by the globe, including
// diagonals and unwrapped Pacific coordinates. Cache once, outside the tick.
const belts = Object.entries(ranges).map(([name, paths]) => ({
  name,
  segments: paths.flatMap(([width, height, ...p]) => {
    const edges = []
    for (let j = 2; j < p.length; j += 2) {
      const [x, y, a, b] = p.slice(j - 2, j + 2),
        cos = Math.cos(((b + y) * Math.PI) / 360)
      const dx = (a - x) * cos,
        dy = b - y
      edges.push({ x, y, dx, dy, cos, width, height })
    }
    return edges
  }),
}))
function sample(front: number, a: number, b: number) {
  const places = fronts[front].places
  let ticks = 0,
    belt = ''
  for (const { name, segments } of belts) {
    let climb = 0
    for (let i = 0; i < 24; i++) {
      const u = (i + 0.5) / 24
      const x = Math.floor(a / 3) * (1 - u) + Math.floor(b / 3) * u,
        y = (a % 3) * (1 - u) + (b % 3) * u
      const l = Math.min(3, Math.floor(x)),
        h = Math.min(1, Math.floor(y)),
        k = l * 3 + h
      const mix = (c: 1 | 2) =>
        (1 - x + l) * ((1 - y + h) * places[k][c] + (y - h) * places[k + 1][c]) +
        (x - l) * ((1 - y + h) * places[k + 3][c] + (y - h) * places[k + 4][c])
      const lon = mix(1),
        lat = mix(2)
      let rugged = 0
      for (const s of segments) {
        const dx = (lon - s.x) * s.cos,
          dy = lat - s.y
        if (Math.abs(dx) > Math.abs(s.dx) + s.width || Math.abs(dy) > Math.abs(s.dy) + s.width) continue
        const f = Math.max(0, Math.min(1, (dx * s.dx + dy * s.dy) / (s.dx * s.dx + s.dy * s.dy)))
        const d = Math.hypot(dx - s.dx * f, dy - s.dy * f) / s.width
        rugged = Math.max(rugged, (1 - d) * s.height)
      }
      climb += rugged
    }
    const penalty = Math.round(Math.min(42, climb * 3.4))
    if (penalty > ticks) {
      ticks = penalty
      belt = name
    }
  }
  return { ticks, belt }
}
const terrain = fronts.map((f, i) =>
  f.edges.map((edges, a) => new Map(edges.map((b) => [b, sample(i, a, b)]))),
)
export const crossing = (front: number, a: number, b: number) =>
  terrain[front][a].get(b) ?? { ticks: 0, belt: '' }
