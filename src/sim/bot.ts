import {
  type Game,
  type Side,
  type Point,
  era,
  eras,
  order,
  points,
  edges,
  dist,
  position,
  flight,
  clamp,
  route,
} from './game'
export const styles = ['rush', 'turtle', 'artillery', 'flank', 'all-in'] as const
export type Style = (typeof styles)[number]
export const personas = [
  { name: 'Kestrel', reaction: 7, error: 0.21, block: 0.56 },
  { name: 'Bastion', reaction: 10, error: 0.17, block: 0.7 },
  { name: 'Viper', reaction: 8, error: 0.14, block: 0.5 },
]
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export function bot(side: Side, style: Style, seed: number, persona = seed % 3) {
  const rng = random(seed),
    trait = personas[persona],
    dir = side ? -1 : 1,
    wing = rng() < 0.5 ? 0 : 2
  const guard = style === 'turtle',
    raid = style === 'rush',
    flank = style === 'flank',
    art = style === 'artillery',
    all = style === 'all-in'
  let next = 8 + Math.floor(rng() * 12),
    last = -1
  // Mirror the iteration order, including tie breaks and the association of noise with sites.
  const ids = points.map((_, i) => (side ? 12 - 3 * Math.floor(i / 3) + (i % 3) : i))
  return (g: Game) => {
    const t = g.tick,
      p = g.players[side],
      sites = g.sites
    if (g.result !== null || t < next) return
    next = t + Math.floor(trait.reaction * (0.7 + rng() * 0.75))
    const e = eras[era(t)]
    const incoming = g.shots.find((s) => s.side !== side && s.end - t <= 14 && s.id !== last)
    if (incoming && p.block <= t) {
      last = incoming.id
      if (rng() < trait.block + (incoming.nuke ? 0.3 : 0))
        order(g, side, { kind: 'block', id: incoming.id })
    }
    const own = ids.filter((i) => sites[i].owner === side && sites[i].stun <= t)
    if (p.fire <= t) {
      let score = art ? 2 : 5,
        from = -1,
        target: Point = points[0],
        nuke = false
      const atomic = t >= 1800 && p.nuke
      function aim(at: Point, value: number, moving = false) {
        for (const i of own) {
          const d = dist(points[i], at),
            s = sites[i]
          const big = atomic && s.units >= 10 && value > 21
          if (d < 0.3 || (!big && d > e.range) || s.units < 2) continue
          const v = value * (0.89 + rng() * 0.22) + (big ? 5 : 0) - d
          if (v > score) {
            from = i
            target = at
            nuke = big && !moving
            score = v
          }
        }
      }
      for (const i of ids)
        if (sites[i].owner === 1 - side) {
          const support = g.armies.some((m) => m.side === side && m.route.at(-1) === i && m.end - t < 64)
          aim(points[i], sites[i].units + (support ? 10 : 0) + (sites[i].hp ? 1 : 0))
        }
      for (const m of g.armies)
        if (m.side !== side && m.end - t > 24) {
          const at = position(m, t + flight(1.3, false) + Math.floor(rng() * 9) - 4)
          if (own.some((i) => dist(points[i], at) < 0.39)) continue
          aim(at, m.count * (art ? 1.8 : 1.13), true)
        }
      if (from >= 0) {
        const miss = trait.error * (0.3 + rng() * 1.7),
          theta = rng() * Math.PI * 2
        order(g, side, {
          kind: 'fire',
          from,
          nuke,
          target: { x: target.x + Math.sin(theta) * miss, y: target.y + Math.cos(theta) * miss },
        })
      }
    }
    if (p.move > t) return
    const inbound = Array(15).fill(0),
      foes = Array(15).fill(0)
    for (const m of g.armies) (m.side === side ? inbound : foes)[m.route.at(-1)!] += m.count
    let best = 0,
      from = -1,
      to = -1,
      count = 0
    for (const i of own) {
      const s = sites[i],
        at = points[i]
      const danger = edges[i].some((j) => sites[j].owner === 1 - side)
      const keep = all
        ? 1
        : Math.max(
            1,
            (guard ? 7 : art ? 5 : raid ? 2 : 3) * (danger ? 1 : 0.5) +
              Math.max(0, foes[i] - inbound[i]) * (guard ? 1 : 0.72),
          )
      const n = Math.floor(s.units - keep)
      if (n < (all ? 10 : guard ? 12 : art ? 10 : raid ? 6 : 9)) continue
      for (const j of ids) {
        if (i === j) continue
        const dest = sites[j],
          a = points[j],
          friend = dest.owner === side
        const dx = (a.x - at.x) * dir
        const pressure = foes[j] - dest.units - inbound[j]
        if (
          friend &&
          (inbound[j] + dest.units > 26 ||
            (!edges[j].some((k) => sites[k].owner !== side) && pressure < 0))
        )
          continue
        if (friend && dx <= 0 && pressure <= 0) continue
        const path = route(g, side, i, j)
        if (!path.length) continue
        const steps = path.length - 1
        let value = 0
        if (friend) {
          value =
            pressure > 0 ? (dest.hp ? 30 : 13) + Math.min(pressure, 14) + (guard ? 12 : 0) : 7 + dx * 3
        } else {
          if (dest.owner === -1 && inbound[j] > dest.units) continue
          const defense = dest.units - inbound[j]
          value =
            13 +
            dx * 6 +
            (dest.hp ? 17 : 0) +
            (dest.owner === -1 ? 6 : 0) -
            clamp(defense, -3, 26) * 0.46
          if (guard && defense > n && t < 2400) value -= 11
          if (art && dest.stun > t) value += 12
          if (raid && a.y === 1) value += 5
          if (dest.hp && dest.hp + defense <= n) value += 18
        }
        value +=
          Math.min(n, 28) * 0.52 -
          steps * 3 +
          rng() * 7 +
          (flank ? (a.y === wing ? 12 : a.y !== 1 ? 5 : 0) : 0)
        if (value > best) {
          best = value
          from = i
          to = j
          count = n
        }
      }
    }
    if (from >= 0) order(g, side, { kind: 'move', from, to, count })
  }
}
