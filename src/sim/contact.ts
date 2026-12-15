import { clamp, interpolate, other, points, type Army, type Game, type Point, type Side } from './game'

import profiles from './profiles.json'

export const CONTACT = 300,
  PREP = 20,
  RELOAD = 26,
  GUARD = 16
type Surface = 'coast' | 'ridge' | 'land'
export function surface(front: number, a: number, b: number, f: number): Surface {
  const sections: Record<string, string | undefined> = profiles[front]
  const section = sections[Math.min(a, b) + '-' + Math.max(a, b)]
  const sample = section?.[Math.round((a < b ? f : 1 - f) * 256)]
  return sample === '~' ? 'coast' : sample === '^' ? 'ridge' : 'land'
}
export const duration = (s: Surface) => (s === 'coast' ? 34 : s === 'ridge' ? 30 : 23)
export type FieldOrder =
  | { kind: 'withdraw'; id: number }
  | { kind: 'barrage'; id: number }
  | { kind: 'deflect'; id: number; shot: number }

export interface Round {
  id: number
  side: Side
  start: number
  end: number
  blocked: number
}
export function battery(t: number) {
  return { ready: t + PREP, guard: 0, ammo: 2, reload: 0, score: 0 }
}
type Column = ReturnType<typeof battery> & {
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
  terrain: Surface
  rounds: Round[]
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

  if (t < b.start + PREP) return 'Get ready'
  if (c.kind === 'barrage') {
    if (t < team.ready || !team.ammo) return 'Reloading'
    const end = t + duration(b.terrain)
    if (end > b.end) return 'Too late to reach them'
    if (team.ammo === 2) team.reload = t + RELOAD
    team.ammo--
    team.ready = t + 8
    b.rounds.push({ id: ++g.id, side, start: t, end, blocked: 0 })
    return ''
  }
  if (c.kind !== 'deflect') return 'Unknown action'
  const r = b.rounds.find((r) => r.id === c.shot && r.side !== side)
  if (!r || r.blocked || t >= r.end) return 'Already gone'
  if (team.guard > t) return 'Shield recharging'
  r.blocked = t
  team.guard = t + GUARD
  return ''
}

function contest(b: Contact, t: number) {
  for (const c of b.teams)
    if (c.reload && t >= c.reload) {
      c.ammo++
      c.reload = c.ammo === 2 ? 0 : t + RELOAD
    }
  for (const r of b.rounds) if (!r.blocked && t === r.end) b.teams[r.side].score++
  // Retain impacts briefly so a snapshot may skip a tick without losing the FX.
  while (b.rounds.length && t - (b.rounds[0].blocked || b.rounds[0].end) > 13) b.rounds.shift()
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
    ...battery(t),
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
    terrain: surface(g.front, u.back, v.back, fraction),
    rounds: [],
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
