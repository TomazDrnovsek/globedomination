import { fieldPos, onHalf, airTime, WIDTH, SPRINT, cover } from './contact'
import { fronts } from './fronts'
import {
  type Game,
  type Side,
  type Point,
  RANGE,
  INTERCEPT,
  atomicReady,
  guard as bonus,
  travel,
  order,
  points,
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
export function bot(side: Side, style: Style, seed: number, persona = seed % 3, fieldOnly = false) {
  const rng = random(seed),
    trait = personas[persona],
    dir = side ? -1 : 1,
    wing = rng() < 0.5 ? 0 : 2
  const guard = style === 'turtle',
    raid = style === 'rush',
    flank = style === 'flank',
    art = style === 'artillery',
    all = style === 'all-in'
  let next = 32 + Math.floor(rng() * 31),
    last = -1
  // Mirror the iteration order, including tie breaks and the association of noise with sites.
  const ids = points.map((_, i) => (side ? 12 - 3 * Math.floor(i / 3) + (i % 3) : i))
  return (g: Game) => {
    const t = g.tick,
      p = g.players[side],
      sites = g.sites
    if (g.result !== null || t < next) return
    next = t + Math.floor(trait.reaction * (0.7 + rng() * 0.75))
    const { edges, terrain } = fronts[g.front]
    const incoming = g.shots.find((s) => s.side !== side && s.end - t <= INTERCEPT && s.id !== last)
    if (incoming && p.block <= t) {
      last = incoming.id
      if (rng() < trait.block + (incoming.nuke ? 0.3 : 0))
        return void order(g, side, { kind: 'block', id: incoming.id })
    }
    for (const b of g.contacts) {
      const me = b.teams[side],
        foe = b.teams[1 - side]
      if (me.leave || t < b.start + trait.reaction) continue
      if (me.army.count * 3 < foe.army.count && sites[me.back].owner === side && rng() < 0.76) {
        return void order(g, side, { kind: 'withdraw', id: b.id })
      }
      const at = fieldPos(me, t)
      const incoming = b.volleys.find(
        (v) => v.side !== side && v.end > t && t - v.start >= trait.reaction - 3,
      )
      if (
        incoming &&
        me.dash <= t &&
        Math.hypot(incoming.x - at.x, incoming.z - at.z) < 12 &&
        rng() < 0.56
      ) {
        const dz = at.z > 6 ? -1 : at.z < -6 ? 1 : at.z > incoming.z ? 1 : -1
        return void order(g, side, { kind: 'dash', id: b.id, dx: rng() - 0.5, dz })
      }
      if (t >= me.fire && b.end - t >= 6 && rng() < 0.81) {
        const lift = rng()
        const predict = t + Math.floor(airTime(at, fieldPos(foe, t), lift) * rng())
        const aim = fieldPos(foe, predict)
        const x = onHalf(aim.x + (rng() - 0.5) * trait.error * 75, side === 0 ? 1 : 0)
        const z = clamp(aim.z + (rng() - 0.5) * trait.error * 75, -WIDTH, WIDTH)
        if (t + airTime(at, { x, z }, lift) <= b.end)
          return void order(g, side, { kind: 'lob', id: b.id, x, z, lift })
      }
      if ((!me.sprint || me.moved + SPRINT <= t) && rng() < (cover(at) ? 0.32 : 0.75)) {
        const defensive = me.army.count < foe.army.count || rng() < 0.35
        const dx = clamp(((side ? 100 : 0) + (side ? -1 : 1) * (defensive ? 16 : 37) - at.x) / 8, -1, 1)
        const dz = clamp(((rng() < 0.5 ? -1 : 1) * (defensive ? 11 : 17) - at.z) / 8, -1, 1)
        return void order(g, side, { kind: 'run', id: b.id, dx, dz })
      }
    }
    if (fieldOnly || !p.points) return
    const own = ids.filter((i) => sites[i].owner === side && sites[i].stun <= t)
    const inbound = Array(15).fill(0),
      foes = Array(15).fill(0)
    for (const m of g.armies) (m.side === side ? inbound : foes)[m.route.at(-1)!] += m.count
    const exposed = own.find(
      (i) =>
        foes[i] > sites[i].units + inbound[i] - 2 &&
        foes[i] > 0 &&
        sites[i].hp &&
        sites[i].supplied &&
        !sites[i].fort &&
        sites[i].units >= 3,
    )
    if (
      exposed !== undefined &&
      (guard || (!all && rng() < 0.35)) &&
      foes[exposed] < sites[exposed].units + inbound[exposed] + 11
    ) {
      order(g, side, { kind: 'fort', from: exposed })
      return
    }
    const save = atomicReady(g, side) && p.points < 2 && p.fire <= t + 65 && !all
    if (save) return
    if (p.fire <= t && t > 130 && g.armies.filter((m) => m.side === side).length < 4) {
      let score = art ? 16 : all ? 36 : raid ? 30 : 24,
        from = -1,
        target: Point = points[0],
        nuke = false
      const atomic = p.points >= 2 && atomicReady(g, side)
      function aim(at: Point, value: number, moving = false) {
        for (const i of own) {
          const d = dist(points[i], at),
            s = sites[i]
          const big = atomic && !moving && s.units >= 10 && value > 26
          if (d < 0.3 || !s.supplied || (!big && d > RANGE) || s.units < 2) continue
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
          if (support || sites[i].hp || art || sites[i].units > 32)
            aim(
              points[i],
              (sites[i].units + sites[i].fort) * (terrain[i] === 'Forest' ? 0.5 : 1) +
                (support ? 14 : 0) +
                (sites[i].hp ? 1 : 0),
            )
        }
      for (const m of g.armies)
        if (m.side !== side && !m.air && m.end - t > 42) {
          const at = position(m, t + flight(1.3, false) + Math.floor(rng() * 9) - 4)
          if (own.some((i) => dist(points[i], at) < 0.39)) continue
          aim(at, m.count * (art ? 1.8 : 1.13), true)
        }
      if (from >= 0) {
        const miss = trait.error * (0.3 + rng() * 1.7),
          theta = rng() * Math.PI * 2
        if (
          !order(g, side, {
            kind: 'fire',
            from,
            nuke,
            target: { x: target.x + Math.sin(theta) * miss, y: target.y + Math.cos(theta) * miss },
          })
        )
          return
      }
    }
    if (p.move > t) return
    if (p.points === 2 && (t < 70 || (t > 820 && rng() < 0.08))) {
      const i = own.find((i) => sites[i].units > 15 && sites[i].supplied && !foes[i])
      const j = ids.find(
        (j) =>
          sites[j].owner === -1 &&
          points[j].x === 2 &&
          !foes[j] &&
          !inbound[j] &&
          (flank ? points[j].y === wing : art ? j === 7 : terrain[j] === 'Depot'),
      )
      if (
        i !== undefined &&
        j !== undefined &&
        !route(g, side, i, j).length &&
        (t > 820 || rng() < 0.22)
      ) {
        if (
          !order(g, side, {
            kind: 'move',
            air: true,
            from: i,
            to: j,
            count: Math.min(16, sites[i].units - 1),
          })
        )
          return
      }
    }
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
        const arrival = travel(g, path, n).at(-1)!
        if (arrival > g.limit) continue
        const steps = (arrival - t) / 110
        let value = 0
        if (friend) {
          value =
            pressure > 0 ? (dest.hp ? 30 : 13) + Math.min(pressure, 14) + (guard ? 12 : 0) : 7 + dx * 3
        } else {
          if (dest.owner === -1 && inbound[j] > dest.units) continue
          const defense = dest.units + dest.fort + bonus(g, j) - inbound[j]
          value =
            13 +
            dx * 6 +
            (dest.hp ? 17 : 0) +
            (dest.owner === -1 ? 6 : 0) -
            clamp(defense, -3, 26) * 0.46
          if (terrain[j] === 'Depot') value += 6
          if (j === 7 && p.nuke) value += 4
          if (!dest.supplied && dest.owner !== -1) value -= 5
          if (guard && defense > n && t < 0.8 * g.limit) value -= 11
          if (art && dest.stun > t) value += 12
          if (raid && a.y === 1) value += 5
          if (dest.hp && dest.hp + defense <= n) value += 18
        }
        value +=
          Math.min(n, 42) * 0.73 -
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
