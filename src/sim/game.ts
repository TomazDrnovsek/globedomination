// Fixed 100 ms ticks. Coordinates are theater units, independent of the projection.
export type Side = 0 | 1
export type Point = { x: number; y: number }
export const T = 10,
  END = 300 * T
export const eras = [
  { name: 'Stone Age', gun: 'Catapult', range: 1.55, move: 85, reload: 155, power: 0.34 },
  { name: 'Age of Sail', gun: 'Cannon', range: 2.1, move: 74, reload: 140, power: 0.38 },
  { name: 'Rocket Age', gun: 'Rocket', range: 2.65, move: 65, reload: 125, power: 0.42 },
  { name: 'Atomic Age', gun: 'Missile', range: 3.3, move: 56, reload: 110, power: 0.46 },
  { name: 'AI Age', gun: 'Railgun', range: 4.5, move: 46, reload: 90, power: 0.5 },
]
export const places = [
  ['Éire', -8, 53],
  ['Iberia', -6, 38],
  ['Adrar', -12, 19],
  ['Rhine', 10, 53],
  ['Carthage', 10, 36],
  ['Aïr', 6, 18],
  ['Baltic', 28, 54],
  ['Sinai', 32, 31],
  ['Darfur', 25, 16],
  ['Volga', 49, 53],
  ['Zagros', 46, 35],
  ['Saba', 44, 16],
  ['Steppe', 70, 53],
  ['Kabul', 68, 34],
  ['Indus', 69, 24],
] as const
export const points = places.map((_, i) => ({ x: Math.floor(i / 3), y: i % 3 }))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const edges = points.map((a, i) =>
  points.flatMap((b, j) =>
    dist(a, b) === 1 || (dist(a, b) < 1.5 && i !== j && (i === 7 || j === 7)) ? [j] : [],
  ),
)
export const other = (p: Side): Side => (p === 0 ? 1 : 0)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const era = (tick: number) => Math.min(4, Math.floor(tick / 600))
export const CAP = 42,
  HP = 20
export interface Site {
  owner: Side | -1
  units: number
  hp: number
  stun: number
  ruin: boolean
}
export type Move = { kind: 'move'; from: number; to: number; count: number }
export type Fire = { kind: 'fire'; from: number; target: Point; nuke: boolean }
export type Order = Move | Fire | { kind: 'block'; id: number }
interface Flight {
  id: number
  side: Side
  start: number
  end: number
  from: number
  age: number
}
export type Army = Flight & { route: number[]; count: number }
export type Shot = Flight & { target: Point; nuke: boolean }
export type Event = Point & {
  id: number
  t: number
  kind: 'hit' | 'blast' | 'fall' | 'claim' | 'block' | 'fight'
  side: Side
}
export interface Game {
  tick: number
  id: number
  sites: Site[]
  players: { move: number; fire: number; block: number; nuke: boolean }[]
  armies: Army[]
  shots: Shot[]
  events: Event[]
  result: null | Side | -1
  reason: string
}
export function game(): Game {
  return {
    tick: 0,
    id: 0,
    sites: points.map(({ x }) => ({
      owner: x === 0 ? 0 : x === 4 ? 1 : -1,
      units: x === 0 || x === 4 ? 16 : 9,
      hp: x === 0 || x === 4 ? HP : 0,
      ruin: false,
      stun: 0,
    })),
    players: [0, 1].map(() => ({ move: 0, fire: 0, block: 0, nuke: true })),
    armies: [],
    shots: [],
    events: [],
    result: null,
    reason: '',
  }
}
export function route(g: Game, side: Side, from: number, to: number) {
  if (from === to || g.sites[from]?.owner !== side || !g.sites[to]) return []
  const paths = [[from]],
    seen = new Set([from])
  for (const path of paths) {
    for (const n of edges[path.at(-1)!]) {
      if (n === to) return [...path, n]
      if (g.sites[n].owner === side && !seen.has(n)) {
        paths.push([...path, n])
        seen.add(n)
      }
    }
  }
  return []
}
export function interpolate(a: Point, b: Point, f: number) {
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }
}
export function position(m: Army, t: number) {
  const f = clamp((t - m.start) / (m.end - m.start), 0, 1) * (m.route.length - 1)
  const i = Math.min(Math.floor(f), m.route.length - 2)
  return interpolate(points[m.route[i]], points[m.route[i + 1]], f - i)
}
function event(g: Game, kind: Event['kind'], side: Side, p: Point) {
  g.events.push({ kind, side, x: p.x, y: p.y, id: ++g.id, t: g.tick })
}
export const flight = (d: number, nuke: boolean) => (nuke ? 72 : Math.round(23 + 7 * d))
export const validPoint = (p: Point) =>
  p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  p.x >= -0.55 &&
  p.x <= 4.55 &&
  p.y >= -0.55 &&
  p.y <= 2.55
export function order(g: Game, side: Side, c: Order): string {
  if (!c || g.result !== null) return 'Battle closed'
  const p = g.players[side],
    t = g.tick,
    a = era(t),
    e = eras[a]
  if (c.kind === 'block') {
    const i = g.shots.findIndex((s) => s.id === c.id && s.side !== side)
    if (i < 0 || g.shots[i].end - t > 14 || p.block > t) return 'Intercept in the final 1.4 seconds'
    event(g, 'block', side, g.shots[i].target)
    g.shots.splice(i, 1)
    p.block = t + 280
    p.fire = Math.max(t, p.fire) + 45
    return ''
  }
  if (!Number.isInteger(c.from) || g.sites[c.from]?.owner !== side) return 'Choose your own territory'
  const s = g.sites[c.from]
  if (s.stun > t) return 'Suppressed · wait for recovery'
  const data = { side, start: t, from: c.from, age: a }
  if (c.kind === 'move') {
    if (p.move > t) return 'Regrouping'
    if (!Number.isInteger(c.to) || !Number.isInteger(c.count) || c.count <= 0 || c.count >= s.units)
      return 'Leave one defender'
    const path = route(g, side, c.from, c.to)
    if (!path.length) return 'Open a connected route first'
    g.armies.push({
      ...data,
      id: ++g.id,
      end: t + (c.count === s.units - 1 ? Math.round(e.move * 0.55) : e.move) * (path.length - 1),
      route: path,
      count: c.count,
    })
    s.units -= c.count
    p.move = t + 20
    return ''
  }
  if (c.kind !== 'fire' || typeof c.nuke !== 'boolean' || !validPoint(c.target))
    return 'Aim within the battlefield'
  if (p.fire > t) return 'Reloading'
  if (s.units < 2) return 'Need two troops here'
  const d = dist(points[c.from], c.target)
  if (d < 0.18) return 'Aim farther away'
  if (c.nuke) {
    if (a < 3 || !p.nuke || s.units < 10) return 'Atomic strike needs 10 troops and an unused warhead'
    p.nuke = false
    s.units -= 9
  } else if (d > e.range + 0.00001) return 'Beyond range'
  g.shots.push({
    ...data,
    id: ++g.id,
    end: t + flight(d, c.nuke),
    target: { x: c.target.x, y: c.target.y },
    nuke: c.nuke,
  })
  p.fire = t + (c.nuke ? 220 : e.reload)
  return ''
}
export function strength(g: Game, p: Side) {
  let hp = 0,
    bases = 0,
    land = 0,
    units = 0
  for (const s of g.sites)
    if (s.owner === p) {
      hp += s.hp
      bases += Number(s.hp > 0)
      land++
      units += s.units
    }
  for (const m of g.armies) if (m.side === p) units += m.count
  return { hp, bases, land, units }
}
function explode(g: Game, shot: Shot) {
  const { side, nuke, target, age } = shot
  event(g, nuke ? 'blast' : 'hit', side, target)
  const effect = (pt: Point) => clamp((1 - dist(pt, target) / (nuke ? 1.13 : 0.52)) * 1.55, 0, 1)
  const damage = (n: number, f: number) =>
    Math.min(n, Math.round((n * (nuke ? 0.78 : eras[age].power) + 2) * f))
  const scatter: number[] = []
  g.sites.forEach((s, i) => {
    const f = effect(points[i])
    if (!f) return
    const loss = damage(s.units, f)
    s.units -= loss
    s.stun = Math.max(s.stun, g.tick + Math.round((nuke ? 68 : 32) * f))
    if (s.owner !== -1) {
      const dest = edges[i]
        .filter((j) => g.sites[j].owner === s.owner)
        .sort((u, v) => g.sites[u].units - g.sites[v].units)[0]
      if (dest !== undefined) scatter[dest] = (scatter[dest] || 0) + Math.floor(loss / 3)
    }
  })
  scatter.forEach((n, j) => (g.sites[j].units = Math.min(CAP, g.sites[j].units + n)))
  for (const m of g.armies) m.count -= damage(m.count, effect(position(m, g.tick)))
}
function arrive(g: Game, i: number, white: number, red: number) {
  const s = g.sites[i],
    p = points[i]
  if (s.owner !== -1 && s.units >= 6 && s.stun <= g.tick) {
    if (s.owner === 0) red = Math.max(0, red - 1)
    else white = Math.max(0, white - 1)
  }
  if (s.owner === 0) white += s.units
  if (s.owner === 1) red += s.units
  if (s.owner === -1) {
    const n = Math.min(white, red)
    white -= n
    red -= n
    if (white + red <= s.units) {
      s.units -= white + red
      return
    }
    if (white) white -= s.units
    else red -= s.units
  }
  const side: Side = white > red ? 0 : 1
  let left = Math.abs(white - red)
  if (white && red) event(g, 'fight', side, p)
  if (!left) {
    s.units = 0
    return
  }
  if (side !== s.owner) {
    if (s.hp) {
      const breach = era(g.tick) >= 3 ? 3 : 1
      const cost = Math.min(s.hp, left * breach)
      left -= Math.ceil(cost / breach)
      s.hp -= cost
      s.units = 0
      if (s.hp) return
      s.ruin = true
    }
    event(g, s.owner !== -1 && s.ruin ? 'fall' : 'claim', side, p)
    s.owner = side
  }
  s.units = Math.min(CAP, left)
}
function recruit(g: Game) {
  for (const p of [0, 1] as const) {
    const homes = g.sites.filter((s) => s.owner === p && s.hp)
    const pulse = Math.floor(g.tick / 40)
    const rate = era(g.tick) >= 3 ? 3 : 2
    for (const s of g.sites)
      if (s.owner === p && s.stun <= g.tick)
        s.units = Math.min(CAP, s.units + (s.hp ? rate : pulse % 2 === 0 ? 1 : 0))
    const reserve = homes[pulse % homes.length]
    if (reserve && reserve.stun <= g.tick)
      reserve.units = Math.min(CAP, reserve.units + rate * (3 - homes.length))
  }
}
export function tick(g: Game) {
  if (g.result !== null) return
  const t = ++g.tick
  while (g.events.length && g.events[0].t < t - 120) g.events.shift()
  for (const s of g.shots) if (s.end === t) explode(g, s)
  if (g.shots.length) g.shots = g.shots.filter((s) => s.end > t)
  let check = false
  if (g.armies.length) {
    const arrivals = new Map<number, [number, number]>()
    for (const m of g.armies) {
      if (!m.count) continue
      const leg = (t - m.start) / ((m.end - m.start) / (m.route.length - 1))
      if (Number.isInteger(leg) && (t === m.end || g.sites[m.route[leg]].owner !== m.side)) {
        const dest = m.route[leg]
        if (!arrivals.has(dest)) arrivals.set(dest, [0, 0])
        arrivals.get(dest)![m.side] += m.count
        m.count = 0
      }
    }
    g.armies = g.armies.filter((m) => m.count > 0)
    for (const [i, [w, r]] of arrivals) {
      arrive(g, i, w, r)
      check = true
    }
  }
  if (t % 40 === 0) recruit(g)
  if (check || t === END) {
    const a = strength(g, 0),
      b = strength(g, 1)
    if (!a.hp || !b.hp || t === END) {
      const score = a.hp - b.hp
      g.result = !score ? -1 : score > 0 ? 0 : 1
      g.reason =
        !a.hp && !b.hp
          ? 'Mutual destruction'
          : t === END && a.hp && b.hp
            ? 'Time · base integrity'
            : 'Bases destroyed'
    }
  }
}
