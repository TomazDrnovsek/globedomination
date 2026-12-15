// Shared, clockwise screen-space bearings. Steering changes heading, never position.
// The server advances both planes before sampling either cone.
import { clamp, interpolate, other, points, type Army, type Game, type Point, type Side } from './game'

export const CONTACT = 220,
  PREP = 20,
  DASH = 44,
  SPRINT = 7,
  LOCK = 4,
  REACH = 34,
  ANGLE = 0.69,
  EDGE = 44
export type Spot = { x: number; z: number }
export type FieldOrder =
  | { kind: 'withdraw'; id: number }
  | { kind: 'run'; id: number; dx: number; dz: number }
  | { kind: 'dash'; id: number; dx: number; dz: number }
export function pilot(side: Side, t: number) {
  const heading = side ? Math.PI : 0
  return {
    x: side ? 29 : -29,
    z: side ? -9 : 9,
    heading,
    bearing: heading,
    bank: 0,
    speed: 0,
    moved: t,
    dash: t,
    score: 0,
    strain: 0,
    lock: 0,
    tagged: -100,
    turnUntil: 0,
  }
}
type Column = ReturnType<typeof pilot> & {
  army: Army
  leg: number
  back: number
  past: number
  leave: number
}
export interface Contact extends Point {
  id: number
  start: number
  end: number
  teams: [Column, Column]
}
export type Report = Point & {
  seq: number
  id: number
  at: number
  advance: Side | -1
  left: number[]
  fallen: number[]
  scores: number[]
}

type Plane = ReturnType<typeof pilot>
export const activeBoost = (c: Plane, t: number) => t >= c.dash - DASH && t < c.dash - DASH + SPRINT
function delta(a: number, b: number) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a))
}
function fly(c: Plane, t: number) {
  const turbo = activeBoost(c, t)
  const speed = turbo ? 2.85 : 1.55
  const r = Math.hypot(c.x, c.z)
  const home = Math.atan2(-c.z, -c.x)
  if (r > EDGE - 4 && Math.abs(delta(c.heading, home)) > 1.55 && t >= c.turnUntil) {
    c.turnUntil = t + 6
    c.bearing = home
  }
  // A held hard turn gradually widens the circle. Straight flight or a
  // boost recovers maneuverability, giving the other pilot a way out.
  const limit = turbo ? 0.5 : t < c.turnUntil ? 0.38 : 0.42 - 0.245 * c.strain
  const turn = clamp(delta(c.heading, t < c.turnUntil ? home : c.bearing), -limit, limit)
  c.strain = turbo ? 0 : clamp(c.strain + (Math.abs(turn) > 0.9 * limit ? 0.084 : -0.16), 0, 1)
  c.bank = c.bank * 0.52 + turn * 1.1
  c.heading += turn
  c.speed = speed
  c.x += speed * Math.cos(c.heading)
  c.z += speed * Math.sin(c.heading)
  const scale = Math.min(1, (EDGE + 2) / Math.hypot(c.x, c.z))
  c.x *= scale
  c.z *= scale
  c.moved = t
}
// Predict only the fractional part of a tick on the client.
export function fieldPos(c: Plane, t: number) {
  const f = clamp(t - c.moved, 0, 1)
  if (!f || !c.speed) return c
  const next = { ...c }
  fly(next, c.moved + 1)
  return {
    ...c,
    x: c.x + (next.x - c.x) * f,
    z: c.z + (next.z - c.z) * f,
    heading: c.heading + (next.heading - c.heading) * f,
    bank: c.bank + (next.bank - c.bank) * f,
  }
}
export function tracking(me: Plane, foe: Plane, t: number) {
  if (activeBoost(foe, t) || t - me.tagged < 12) return false
  const dx = foe.x - me.x,
    dz = foe.z - me.z,
    d = Math.hypot(dx, dz)
  // Nose-to-nose passes cannot earn a tag. Get on the rival's tail.
  return (
    d > 2 &&
    d <= REACH &&
    dx * Math.cos(me.heading) + dz * Math.sin(me.heading) >= d * Math.cos(ANGLE) &&
    dx * Math.cos(foe.heading) + dz * Math.sin(foe.heading) > 0
  )
}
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
  if (
    !Number.isFinite(c.dx) ||
    !Number.isFinite(c.dz) ||
    Math.abs(c.dx) > 1 ||
    Math.abs(c.dz) > 1 ||
    Math.hypot(c.dx, c.dz) < 0.01
  )
    return 'Invalid steering'
  if (c.kind === 'dash') {
    if (t < b.start + PREP) return 'Get ready'
    if (t < team.dash) return 'Boost recovering'
    team.dash = t + DASH + 1
    b.teams[other(side)].lock = 0
  }
  team.bearing = Math.atan2(c.dz, c.dx)
  return ''
}

function contest(b: Contact, t: number) {
  if (t < b.start + PREP) return
  for (const team of b.teams) fly(team, t)
  for (const me of b.teams) {
    const foe = b.teams[other(me.army.side)]
    me.lock = !me.leave && tracking(me, foe, t) ? me.lock + 1 : 0
    if (me.lock >= LOCK) {
      me.lock = 0
      me.tagged = t
      me.score++
    }
  }
}

export function penalty(n: number, lead: number) {
  return Math.min(Math.floor(n / 4), Math.round(n * clamp(lead / 4, 0, 1) * 0.25))
}

function legAt(m: Army, t: number) {
  let i = 0
  while (i < m.arrivals.length - 1 && m.arrivals[i] < t) i++
  return i
}
function column(m: Army, leg: number, fraction: number, t: number): Column {
  const duration = m.arrivals[leg] - (leg ? m.arrivals[leg - 1] : m.start)
  return {
    army: m,
    leg,
    back: m.route[leg],
    past: clamp(Math.round(fraction * duration), 1, duration - 1),
    ...pilot(m.side, t),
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
    if (t > b.start) contest(b, t)
    const [a, d] = b.teams
    const retreat = (c: Column) => !!c.leave && c.leave <= t
    if (t < b.end && a.army.count && d.army.count && !retreat(a) && !retreat(d)) continue
    const diff = a.score - d.score
    const fallen = [penalty(a.army.count, -diff), penalty(d.army.count, diff)]
    a.army.count -= fallen[0]
    d.army.count -= fallen[1]
    const value = (c: Column) => (retreat(c) ? 0 : c.army.count)
    const margin = value(a) - value(d) || (value(a) > 0 ? diff : 0)
    const advance = margin === 0 ? -1 : margin > 0 ? 0 : 1
    g.reports.push({
      seq: ++g.id,
      id: b.id,
      x: b.x,
      y: b.y,
      at: t,
      advance,
      left: b.teams.map((c) => c.army.count),
      fallen,
      scores: [a.score, d.score],
    })
    release(g, a, advance === 0)
    release(g, d, advance === 1)
    g.contacts.splice(i, 1)
  }
  while (g.reports.length && g.reports[0].at < t - 50) g.reports.shift()
}
