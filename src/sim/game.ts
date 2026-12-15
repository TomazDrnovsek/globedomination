import { claim, captureMedals, playCard, type Card, type Claim } from './medals'
import { crossing } from './terrain'
// Fixed 100 ms ticks. Coordinates are theater units, independent of the projection.
export type Side = 0 | 1
export type Point = { x: number; y: number }
export const T = 10,
  END = 300 * T
import { meet, resolveContacts, fieldOrder, type FieldOrder, type Contact, type Report } from './contact'
import { fronts } from './fronts'
export const RANGE = 2.35,
  REGEN = 80,
  INTERCEPT = 115,
  AIR_CAP = 16
export const points = fronts[0].places.map((_, i) => ({ x: Math.floor(i / 3), y: i % 3 }))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const other = (p: Side): Side => (p === 0 ? 1 : 0)
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
export const CAP = 42,
  HP = 20
export interface Site {
  owner: Side | -1
  units: number
  hp: number
  stun: number
  ruin: boolean
  fort: number
  supplied: boolean
}
export type Move = { kind: 'move'; from: number; to: number; count: number; air?: boolean }
export type Fire = { kind: 'fire'; from: number; target: Point; nuke: boolean }
export type Order =
  Card | FieldOrder | Move | Fire | { kind: 'fort'; from: number } | { kind: 'block'; id: number }
interface Flight {
  id: number
  side: Side
  start: number
  end: number
  from: number
}
export type Army = Flight & {
  route: number[]
  count: number
  air: boolean
  arrivals: number[]
  returning?: boolean
}
export type Shot = Flight & { target: Point; nuke: boolean }
export type Event = Point & {
  id: number
  t: number
  losses?: [number, number, number]
  cover?: number
  structural?: [number, number]
  kind: 'hit' | 'blast' | 'fall' | 'claim' | 'block' | 'fight'
  side: Side
}
export interface Game {
  readonly limit: number
  front: number
  tick: number
  id: number
  sites: Site[]
  players: { points: number; move: number; fire: number; block: number; nuke: boolean }[]
  contacts: Contact[]
  reports: Report[]
  armies: Army[]
  shots: Shot[]
  claims: Claim[]
  events: Event[]
  result: null | Side | -1
  reason: string
}
// Duration is set by the match host in simulation ticks, never by client orders.
export function game(front = 0, limit = END): Game {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new RangeError('Invalid match duration')
  return {
    limit,
    front,
    tick: 0,
    id: 0,
    sites: points.map(({ x }) => ({
      owner: x === 0 ? 0 : x === 4 ? 1 : -1,
      units: x === 0 || x === 4 ? 18 : 6,
      hp: x === 0 || x === 4 ? HP : 0,
      ruin: false,
      fort: 0,
      supplied: x === 0 || x === 4,
      stun: 0,
    })),
    players: [0, 1].map(() => ({ points: 2, move: 0, fire: 0, block: 0, nuke: true })),
    contacts: [],
    reports: [],
    armies: [],
    shots: [],
    claims: [],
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
    for (const n of fronts[g.front].edges[path.at(-1)!]) {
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

export function supply(g: Game) {
  const queue: number[] = []
  g.sites.forEach((s, i) => {
    s.supplied = s.hp > 0
    if (s.supplied) queue.push(i)
  })
  for (const i of queue)
    for (const j of fronts[g.front].edges[i]) {
      const n = g.sites[j]
      if (!n.supplied && n.owner === g.sites[i].owner) {
        n.supplied = true
        queue.push(j)
      }
    }
}
export function guard(g: Game, i: number) {
  const s = g.sites[i]
  return s.owner === -1 || s.stun > g.tick || s.units < 6
    ? 0
    : fronts[g.front].terrain[i] === 'Ridge'
      ? 4
      : Math.min(3, Math.floor(s.units / 6))
}
export function travel(g: Game, path: number[], count: number, air = false) {
  let end = g.tick
  const fast = count === g.sites[path[0]].units - 1
  const owner = g.sites[path[0]].owner
  return path.slice(1).map((j, i) => {
    const terrain = fronts[g.front].terrain[j]
    end += air
      ? 85
      : Math.round(
          ((terrain === 'Ridge' ? 125 : terrain === 'Port' ? 70 : 96) +
            crossing(g.front, path[i], j).ticks) *
            (g.sites[j].owner === owner && g.sites[j].supplied
              ? 0.7
              : (fast ? 0.85 : 1) * (g.sites[j].owner !== -1 && g.sites[j].owner !== owner ? 1.28 : 1)),
        )
    return end
  })
}
export function position(m: Army, t: number) {
  let i = 0
  while (i < m.arrivals.length - 1 && t >= m.arrivals[i]) i++
  const start = i ? m.arrivals[i - 1] : m.start
  return interpolate(
    points[m.route[i]],
    points[m.route[i + 1]],
    clamp((t - start) / (m.arrivals[i] - start), 0, 1),
  )
}
export function atomicReady(g: Game, side: Side) {
  const relay = g.sites[7]
  return g.players[side].nuke && relay.owner === side && relay.supplied && relay.stun <= g.tick
}
function event(g: Game, kind: Event['kind'], side: Side, p: Point) {
  g.events.push({ kind, side, x: p.x, y: p.y, id: ++g.id, t: g.tick })
}
export const flight = (d: number, nuke: boolean) => (nuke ? 115 : Math.round(65 + 10 * d))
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
    t = g.tick
  if (c.kind === 'card') return playCard(g, side, c)
  if (c.kind === 'barrage' || c.kind === 'withdraw' || c.kind === 'deflect') {
    const issue = fieldOrder(g, side, c)
    if (!issue && c.kind === 'deflect') claim(g, side, 'block')
    return issue
  }
  if (c.kind === 'block') {
    const i = g.shots.findIndex((s) => s.id === c.id && s.side !== side)
    if (i < 0 || g.shots[i].end - t > INTERCEPT || p.block > t)
      return p.block > t ? 'Intercept recharging' : 'No incoming strike'
    claim(g, side, 'intercept')
    event(g, 'block', side, g.shots[i].target)
    g.shots.splice(i, 1)
    p.block = t + 350
    p.fire = Math.max(t, p.fire) + 65
    return ''
  }
  if (!Number.isInteger(c.from) || g.sites[c.from]?.owner !== side) return 'Choose your own territory'
  const s = g.sites[c.from]
  if (s.stun > t) return 'Suppressed · wait for recovery'
  const data = { side, start: t, from: c.from }
  if (p.points < 1) return 'Waiting for an order point'
  if (c.kind === 'fort') {
    if (!s.supplied) return 'Restore a supply line first'
    if (s.fort || s.units < 3) return 'Need 3 troops and no existing cover'
    p.points--
    s.units -= 2
    s.fort = 9
    return ''
  }
  if (c.kind === 'move') {
    if (p.move > t) return 'Regrouping'
    if (!Number.isInteger(c.to) || !Number.isInteger(c.count) || c.count <= 0 || c.count >= s.units)
      return 'Leave one defender'
    if (c.air !== undefined && typeof c.air !== 'boolean') return 'Invalid transport'
    const air = c.air ?? false
    if (air) {
      if (p.points < 2 || !s.supplied) return 'Airlift needs supply and 2 points'
      if (c.to === c.from || !g.sites[c.to] || g.sites[c.to].owner === other(side) || c.count > AIR_CAP)
        return 'Fly up to 16 to a friendly or neutral site'
    }
    const path = air ? [c.from, c.to] : route(g, side, c.from, c.to)
    if (!path.length) return 'Open a connected route first'
    const arrivals = travel(g, path, c.count, air)
    g.armies.push({
      ...data,
      id: ++g.id,
      end: arrivals.at(-1)!,
      route: path,
      arrivals,
      count: c.count,
      air,
    })
    p.points -= air ? 2 : 1
    s.units -= c.count
    p.move = t + 10
    return ''
  }
  if (c.kind !== 'fire' || typeof c.nuke !== 'boolean' || !validPoint(c.target))
    return 'Aim within the battlefield'
  if (p.fire > t) return 'Reloading'
  if (!s.supplied) return 'Cut off · reconnect to a base'
  if (s.units < 2) return 'Need two troops here'
  const d = dist(points[c.from], c.target)
  if (d < 0.18) return 'Aim farther away'
  if (c.nuke) {
    if (!atomicReady(g, side) || p.points < 2 || s.units < 10)
      return 'Need the linked relay, 2 points and 10 troops'
    p.nuke = false
    s.units -= 9
  } else if (d > RANGE + 0.00001) return 'Beyond range'
  p.points -= c.nuke ? 2 : 1
  g.shots.push({
    ...data,
    id: ++g.id,
    end: t + flight(d, c.nuke),
    target: { x: c.target.x, y: c.target.y },
    nuke: c.nuke,
  })
  p.fire = t + (c.nuke ? 340 : 230)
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
  for (const b of g.contacts) units += b.teams[p].army.count
  return { hp, bases, land, units }
}
export const blastRadius = (big: boolean) => (big ? 1.13 : 0.52)
export const intensity = (d: number, big: boolean) => clamp((1 - d / blastRadius(big)) * 1.55, 0, 1)
// Precision hits chip structures, leaving the breach to a ground force.
export function baseLoss(hp: number, distance: number, nuke: boolean) {
  if (hp < 2) return 0
  return Math.min(
    hp - 1,
    Math.round((nuke ? 7 : 3) * clamp(1.45 - (2.6 * distance) / blastRadius(nuke), 0, 1)),
  )
}
function explode(g: Game, shot: Shot) {
  const { side, nuke, target } = shot
  event(g, nuke ? 'blast' : 'hit', side, target)
  const log = g.events.at(-1)!
  const losses: [number, number, number] = [0, 0, 0]
  log.losses = losses
  log.cover = 0
  log.structural = [0, 0]
  const effect = (pt: Point) => intensity(dist(pt, target), nuke)
  const damage = (n: number, f: number) => Math.min(n, Math.round((n * (nuke ? 0.78 : 0.44) + 2) * f))
  const scatter: number[] = []
  g.sites.forEach((s, i) => {
    const f = effect(points[i])
    if (!f) return
    if (s.hp && s.owner !== -1) {
      const dent = baseLoss(s.hp, dist(points[i], target), nuke)
      s.hp -= dent
      log.structural![s.owner] += dent
    }
    const hit = damage(s.units + s.fort, f * (fronts[g.front].terrain[i] === 'Forest' ? 0.5 : 1))
    const blocked = Math.min(s.fort, hit)
    s.fort -= blocked
    const loss = hit - blocked
    losses[s.owner === -1 ? 2 : s.owner] += loss
    log.cover! += blocked
    s.units -= loss
    s.stun = Math.max(s.stun, g.tick + Math.round((nuke ? 86 : 56) * f))
    if (s.owner !== -1) {
      const dest = fronts[g.front].edges[i]
        .filter((j) => g.sites[j].owner === s.owner)
        .sort((u, v) => g.sites[u].units - g.sites[v].units)[0]
      if (dest !== undefined) scatter[dest] = (scatter[dest] || 0) + Math.floor(loss / 3)
    }
  })
  scatter.forEach((n, j) => (g.sites[j].units = Math.min(CAP, g.sites[j].units + n)))
  const strikeArmy = (m: Army, at: Point) => {
    const loss = damage(m.count, effect(at))
    m.count -= loss
    losses[m.side] += loss
  }
  for (const b of g.contacts) for (const { army: m } of b.teams) strikeArmy(m, b)
  for (const m of g.armies) if (!m.air) strikeArmy(m, position(m, g.tick))
  if (losses[other(side)] >= 10 && !losses[side]) claim(g, side, 'precision')
}
function arrive(g: Game, i: number, white: number, red: number) {
  const s = g.sites[i],
    p = points[i]
  if (s.owner !== -1) {
    const attack = Math.max(0, (s.owner === 0 ? red : white) - guard(g, i))
    const absorbed = Math.min(attack, s.fort)
    s.fort -= absorbed
    if (s.owner === 0) red = attack - absorbed
    else white = attack - absorbed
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
    const base = !!s.hp
    if (s.hp) {
      const breach = 3
      const cost = Math.min(s.hp, left * breach)
      left -= Math.ceil(cost / breach)
      s.hp -= cost
      s.units = 0
      if (s.hp) return
      s.ruin = true
    }
    event(g, base ? 'fall' : 'claim', side, p)
    s.owner = side
  }
  s.units = Math.min(CAP, left)
}
function recruit(g: Game) {
  const pulse = g.tick / 50
  for (const p of [0, 1] as const) {
    const homes = g.sites.filter((s) => s.owner === p && s.hp)
    const reserve = homes[pulse % homes.length]
    g.sites.forEach((s, i) => {
      if (s.owner !== p || s.stun > g.tick || !s.supplied) return
      const add = s.hp
        ? 2 + (s === reserve ? 2 * (3 - homes.length) : 0)
        : fronts[g.front].terrain[i] === 'Depot'
          ? 2
          : 1
      s.units = Math.min(CAP, s.units + add)
    })
  }
}
// Destruction always ends the game. At the deadline integrity takes priority over connected land.
export function lead(g: Game) {
  const a = strength(g, 0).hp,
    b = strength(g, 1).hp
  if (a !== b || !a) return a - b
  return g.sites.reduce((v, s) => v + (s.supplied ? (s.owner === 0 ? 1 : -1) : 0), 0)
}
export function tick(g: Game) {
  if (g.result !== null) return
  const t = ++g.tick
  while (g.events.length && g.events[0].t < t - 120) g.events.shift()
  for (const s of g.shots) if (s.end === t) explode(g, s)
  if (g.shots.length) g.shots = g.shots.filter((s) => s.end > t)
  meet(g)
  if (g.contacts.length || g.reports.length) resolveContacts(g)
  for (const r of g.reports) {
    if (r.at === t && r.advance !== -1 && r.scores[r.advance] > r.scores[other(r.advance)])
      claim(g, r.advance, 'advance')
  }
  let check = false
  if (g.armies.length) {
    const flights = new Set<number>()
    const arrivals = new Map<number, [number, number]>()
    for (const m of g.armies) {
      if (!m.count) continue
      const leg = m.arrivals.indexOf(t) + 1
      if (leg && (t === m.end || g.sites[m.route[leg]].owner !== m.side)) {
        const dest = m.route[leg]
        if (m.air) flights.add(dest * 2 + m.side)
        if (!arrivals.has(dest)) arrivals.set(dest, [0, 0])
        arrivals.get(dest)![m.side] += m.count
        m.count = 0
      }
    }
    g.armies = g.armies.filter((m) => m.count > 0)
    if (arrivals.size) {
      const before = g.sites.map((s) => ({ ...s }))
      for (const [i, [w, r]] of arrivals) arrive(g, i, w, r)
      check = true
      supply(g)
      captureMedals(g, before, flights)
    }
  }
  if (t % 50 === 0) recruit(g)
  if (t % REGEN === 0) for (const p of g.players) p.points = Math.min(3, p.points + 1)
  if (check || t === g.limit) {
    const a = strength(g, 0),
      b = strength(g, 1)
    if (!a.hp || !b.hp || t === g.limit) {
      const score = lead(g)
      g.result = !score ? -1 : score > 0 ? 0 : 1
      g.reason =
        !a.hp && !b.hp
          ? 'Mutual destruction'
          : t === g.limit && a.hp && b.hp
            ? a.hp === b.hp
              ? 'Time · supplied sites'
              : 'Time · base integrity'
            : 'Bases destroyed'
    }
  }
}
