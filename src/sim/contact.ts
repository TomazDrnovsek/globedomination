// The same simulation ticks drive the board and every active road encounter.
// x runs along the road from Ivory to Crimson, z is lateral displacement.
// Positions are analytic between inputs. A lost key-up expires automatically.
import { clamp, interpolate, other, points, type Army, type Game, type Point, type Side } from './game'

export const CONTACT = 260,
  PREP = 20,
  RELOAD = 26,
  DASH = 43,
  RADIUS = 12,
  WIDTH = 18
export const SPRINT = 4,
  STEP = 0.86,
  LEASE = 12
export type Spot = { x: number; z: number }
export type FieldOrder =
  | { kind: 'withdraw'; id: number }
  | { kind: 'run'; id: number; dx: number; dz: number }
  | { kind: 'dash'; id: number; dx: number; dz: number }
  | ({ kind: 'lob'; id: number; lift: number } & Spot)
type Column = {
  army: Army
  leg: number
  back: number
  past: number
  x: number
  z: number
  dx: number
  dz: number
  sprint: boolean
  moved: number
  fire: number
  dash: number
  leave: number
}
export type Volley = {
  side: Side
  start: number
  end: number
  x: number
  z: number
  from: Spot
  lift: number
  power: number
  loss?: number
  protected?: boolean
}
export interface Contact extends Point {
  id: number
  start: number
  end: number
  teams: [Column, Column]
  volleys: Volley[]
}
export type Report = Point & {
  seq: number
  id: number
  at: number
  advance: Side | -1
  left: number[]
  fallen: number[]
}
export const onHalf = (x: number, side: Side) => (side ? clamp(x, 58, 90) : clamp(x, 10, 42))
export const power = (n: number, lift: number) =>
  1 + Math.min(4, Math.ceil(n / 9)) + Math.round(lift * 2)
export const airTime = (from: Spot, target: Spot, lift: number) =>
  5 + Math.round(0.075 * Math.hypot(target.x - from.x, target.z - from.z) + 7 * lift)
export function fieldPos(col: Column, tick: number): Spot {
  const d = clamp(tick - col.moved, 0, col.sprint ? SPRINT : LEASE) * (col.sprint ? 3.6 : STEP)
  return { x: onHalf(col.x + d * col.dx, col.army.side), z: clamp(col.z + d * col.dz, -WIDTH, WIDTH) }
}
export const moving = (c: Column, t: number) => {
  const a = fieldPos(c, t),
    b = fieldPos(c, t + 0.1)
  return a.x !== b.x || a.z !== b.z
}
export const cover = (p: Spot) => Math.hypot(Math.min(p.x, 100 - p.x) - 16, Math.abs(p.z) - 11) <= 6

export function fieldOrder(g: Game, side: Side, c: FieldOrder) {
  const b = g.contacts.find((b) => b.id === c.id)
  if (!b) return 'Contact ended'
  const team = b.teams[side],
    t = g.tick
  if (team.leave) return 'Already withdrawing'
  if (c.kind === 'withdraw') {
    if (g.sites[team.back].owner !== side) return 'Retreat route lost'
    team.leave = t + 14
    return ''
  }
  const pos = fieldPos(team, t)
  if (c.kind !== 'lob') {
    if (!Number.isFinite(c.dx) || !Number.isFinite(c.dz) || Math.abs(c.dx) > 1 || Math.abs(c.dz) > 1)
      return 'Invalid movement'
    const d = Math.hypot(c.dx, c.dz)
    if (team.sprint && t < team.moved + SPRINT) return 'Dodging'
    if (c.kind === 'dash' && (d < 0.01 || t < team.dash)) return 'Dodge recovering'
    team.x = pos.x
    team.z = pos.z
    team.sprint = c.kind === 'dash'
    team.dx = c.dx / (team.sprint ? d : Math.max(1, d))
    team.dz = c.dz / (team.sprint ? d : Math.max(1, d))
    team.moved = t
    if (team.sprint) team.dash = t + DASH
    return ''
  }
  if (t < team.fire) return 'Reloading'
  if (
    !Number.isFinite(c.lift) ||
    c.lift < 0 ||
    c.lift > 1 ||
    !Number.isFinite(c.x) ||
    !Number.isFinite(c.z) ||
    Math.abs(c.z) > WIDTH ||
    onHalf(c.x, other(side)) !== c.x
  )
    return 'Aim on the opposing side'
  const end = t + airTime(pos, c, c.lift)
  if (end > b.end) return 'Too late to land'
  b.volleys.push({
    side,
    start: t,
    end,
    x: c.x,
    z: c.z,
    from: pos,
    lift: c.lift,
    power: power(team.army.count, c.lift),
  })
  team.fire = t + RELOAD
  return ''
}

function legAt(m: Army, t: number) {
  let i = 0
  while (i < m.arrivals.length - 1 && m.arrivals[i] < t) i++
  return i
}
function column(m: Army, leg: number, fraction: number, t: number): Column {
  const x = m.side ? 75 : 25
  const duration = m.arrivals[leg] - (leg ? m.arrivals[leg - 1] : m.start)
  return {
    army: m,
    leg,
    back: m.route[leg],
    past: clamp(Math.round(fraction * duration), 1, duration - 1),
    x,
    z: 0,
    dx: 0,
    dz: 0,
    sprint: false,
    moved: t,
    fire: t + PREP,
    dash: t,
    leave: 0,
  }
}
function begin(g: Game, a: Army, i: number, b: Army, j: number, fraction: number) {
  const u = column(a, i, fraction, g.tick),
    v = column(b, j, 1 - fraction, g.tick)
  g.contacts.push({
    ...interpolate(points[u.back], points[v.back], fraction),
    id: ++g.id,
    start: g.tick,
    end: Math.min(g.limit, g.tick + CONTACT),
    teams: a.side === 0 ? [u, v] : [v, u],
    volleys: [],
  })
}
// Find the precise intersection rather than relying on army centers sharing a tick.
// A following column can reinforce an ongoing battle, never walk through it.
export function meet(g: Game) {
  if (g.armies.length < 2 && !g.contacts.length) return
  const t = g.tick
  for (let k = 0; k < g.armies.length; k++) {
    const a = g.armies[k]
    if (a.air || !a.count) continue
    const i = legAt(a, t),
      from = a.route[i],
      to = a.route[i + 1]
    const start = i ? a.arrivals[i - 1] : a.start
    const duration = a.arrivals[i] - start
    const progress = (t - start) / duration
    let blocked = false
    for (const b of g.contacts) {
      const col = b.teams[a.side]
      if (!(
        (col.back === from && b.teams[other(a.side)].back === to) ||
        (col.back === to && b.teams[other(a.side)].back === from)
      ))
        continue
      const u = points[from],
        v = points[to]
      const at = v.x !== u.x ? (b.x - u.x) / (v.x - u.x) : (b.y - u.y) / (v.y - u.y)
      if (progress + 1e-8 >= at && progress - 1 / duration <= at + 1e-8) {
        col.army.count += a.count
        a.count = 0
        blocked = true
      }
      break
    }
    if (blocked) continue
    let first = t + 1,
      match = -1,
      leg = -1
    for (let n = k + 1; n < g.armies.length; n++) {
      const b = g.armies[n]
      if (b.side === a.side || b.air || !b.count) continue
      const j = legAt(b, t)
      if (b.route[j] !== to || b.route[j + 1] !== from) continue
      const s = j ? b.arrivals[j - 1] : b.start
      const d = b.arrivals[j] - s
      const at = (duration * d + start * d + s * duration) / (duration + d)
      if (at > t - 1 && at <= t && at < first) {
        first = at
        match = n
        leg = j
      }
    }
    if (match >= 0) {
      const b = g.armies[match]
      begin(g, { ...a }, i, { ...b }, leg, (first - start) / duration)
      a.count = b.count = 0
    }
  }
}

function release(g: Game, c: Column, won: boolean) {
  const m = c.army
  if (!m.count) return
  if (won) {
    // Drop completed legs, preserve time remaining and every subsequent waypoint.
    const delta = g.tick - c.past - (c.leg ? m.arrivals[c.leg - 1] : m.start)
    m.start = g.tick - c.past
    m.route = m.route.slice(c.leg)
    m.arrivals = m.arrivals.slice(c.leg).map((a) => a + delta)
    m.end = m.arrivals.at(-1)!
    m.from = c.back
  } else {
    const far = m.route[c.leg + 1]
    const duration = m.arrivals[c.leg] - (c.leg ? m.arrivals[c.leg - 1] : m.start)
    m.route = [far, c.back]
    m.from = far
    m.start = g.tick - Math.round((duration - c.past) * 0.7)
    m.end = g.tick + Math.max(1, Math.round(c.past * 0.7))
    m.arrivals = [m.end]
    m.returning = true
  }
  g.armies.push(m)
}
export function resolveContacts(g: Game) {
  const t = g.tick
  for (let i = g.contacts.length - 1; i >= 0; i--) {
    const b = g.contacts[i]
    for (const s of b.volleys) {
      if (s.end !== t) continue
      const target = b.teams[other(s.side)]
      const at = fieldPos(target, t)
      const distance = Math.hypot(at.x - s.x, at.z - s.z)
      s.protected = cover(at)
      s.loss = Math.min(
        target.army.count,
        Math.round(s.power * (s.protected ? 0.5 : 1) * clamp((RADIUS - distance) / 9, 0, 1)),
      )
      target.army.count -= s.loss
    }
    const [a, d] = b.teams
    const retreat = (c: Column) => !!c.leave && c.leave <= t
    if (t < b.end && a.army.count && d.army.count && !retreat(a) && !retreat(d)) continue
    const value = (c: Column) => (retreat(c) ? 0 : c.army.count)
    const advance = value(a) === value(d) ? -1 : value(a) > value(d) ? 0 : 1
    g.reports.push({
      seq: ++g.id,
      id: b.id,
      x: b.x,
      y: b.y,
      at: t,
      advance,
      left: b.teams.map((c) => c.army.count),
      fallen: b.teams.map((_, side) =>
        b.volleys.reduce((n, s) => n + (s.side !== side ? s.loss || 0 : 0), 0),
      ),
    })
    release(g, a, advance === 0)
    release(g, d, advance === 1)
    g.contacts.splice(i, 1)
  }
  while (g.reports.length && g.reports[0].at < t - 50) g.reports.shift()
}
