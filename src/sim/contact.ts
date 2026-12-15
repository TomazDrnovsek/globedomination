// The same simulation ticks drive the board and every active road encounter.
// x runs along the road from Ivory to Crimson, z is lateral displacement.
// Positions are analytic between inputs. A lost key-up expires automatically.
import { clamp, interpolate, other, points, type Army, type Game, type Point, type Side } from './game'

export const CONTACT = 300,
  PREP = 15,
  DASH = 32,
  SPRINT = 3,
  STEP = 0.69,
  LEASE = 10,
  WIDTH = 11,
  RADIUS = 6,
  GRENADE = 64,
  MAG = 8,
  RELOAD = 14
export type Spot = { x: number; z: number }
export type FieldOrder =
  | { kind: 'withdraw'; id: number }
  | { kind: 'run'; id: number; dx: number; dz: number }
  | { kind: 'dash'; id: number; dx: number; dz: number }
  | { kind: 'burst'; id: number; z: number; h: number }
  | { kind: 'grenade'; id: number; z: number; h: number }
export type Round = Spot & {
  from: Spot
  side: Side
  start: number
  end: number
  grenade: boolean
  h: number
  blocked: boolean
  damage?: number
}
type Column = Spot & {
  army: Army
  leg: number
  back: number
  past: number
  dx: number
  dz: number
  sprint: boolean
  moved: number
  dash: number
  leave: number
  score: number
  ready: number
  rounds: number
  grenade: number
}
export interface Contact extends Point {
  id: number
  start: number
  end: number
  teams: [Column, Column]
  shots: Round[]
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
// Local scene coordinates are abstract game units. Each runner has an open
// strip of ground. The two central obstacles are shared by physics and art.
export const coverZ = [-7.8, 7.8],
  MID = 18,
  COVER_RADIUS = 2.3
export function fieldPos(c: Column, t: number): Spot {
  const time = clamp(t - c.moved, 0, c.sprint ? SPRINT : LEASE)
  const d = c.sprint ? 5.7 * (1 - (1 - time / SPRINT) ** 2) : STEP * time
  return {
    x: clamp(c.x + d * c.dx, c.army.side ? 24 : 3, c.army.side ? 33 : 12),
    z: clamp(c.z + d * c.dz, -WIDTH, WIDTH),
  }
}
export const activeBoost = (c: Column, t: number) => c.sprint && t < c.moved + SPRINT
export function obstacle(from: Spot, to: Spot) {
  const u = (MID - from.x) / (to.x - from.x)
  const z = from.z + (to.z - from.z) * u
  return coverZ.some((a) => Math.abs(a - z) < COVER_RADIUS) ? { x: MID, z } : null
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
  const pos = fieldPos(team, t)
  if (c.kind === 'burst' || c.kind === 'grenade') {
    if (
      !Number.isFinite(c.z) ||
      Math.abs(c.z) > WIDTH + 4 ||
      !Number.isFinite(c.h) ||
      c.h < 0 ||
      c.h > 6
    )
      return 'Aim inside the scene'
    if (t < b.start + PREP) return 'Get ready'
    const grenade = c.kind === 'grenade'
    if (t < (grenade ? team.grenade : team.ready)) return 'Recovering'
    const foe = fieldPos(b.teams[other(side)], t)
    const target = { x: foe.x, z: c.z }
    const hit = grenade ? null : obstacle(pos, target)
    const end =
      t + (grenade ? 13 : Math.max(2, Math.round(Math.hypot(target.x - pos.x, c.z - pos.z) * 0.14)))
    if (end > b.end) return 'Too late to land'
    b.shots.push({
      from: pos,
      side,
      start: t,
      end,
      ...(hit ?? target),
      h: grenade ? 0 : c.h,
      blocked: !!hit,
      grenade,
    })
    if (grenade) team.grenade = t + GRENADE
    else {
      team.rounds = (team.rounds + 1) % MAG
      team.ready = t + (team.rounds === 0 ? RELOAD : 3)
    }
    return ''
  }
  if (!Number.isFinite(c.dx) || !Number.isFinite(c.dz) || Math.abs(c.dx) > 1 || Math.abs(c.dz) > 1)
    return 'Invalid movement'
  if (activeBoost(team, t)) return 'Dodging'
  const d = Math.hypot(c.dx, c.dz)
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

function contest(b: Contact, t: number) {
  for (const s of b.shots) {
    if (t !== s.end) continue
    const target = fieldPos(b.teams[other(s.side)], t)
    // Swept volume along the forward axis. Strafing and height set accuracy,
    // movement in depth changes travel time and escapes a delayed grenade.
    const d = Math.hypot(s.z - target.z, Math.max(0, Math.abs(s.h - 1.6) - 0.95))
    s.damage = s.blocked
      ? 0
      : s.grenade
        ? Math.round(
            18 * clamp((RADIUS - Math.hypot(s.x - target.x, s.z - target.z)) / (RADIUS - 1.6), 0, 1),
          )
        : d < 0.46
          ? 6
          : d < 1.04
            ? 4
            : 0
    b.teams[s.side].score += s.damage
  }
  while (b.shots.length && b.shots[0].end < t - 15) b.shots.shift()
}

// Compare total damage only after the exchange. A decisive round cannot
// erase the strategic value of sending a bigger column.
export function penalty(n: number, lead: number) {
  return Math.min(Math.floor(n / 4), Math.round(n * clamp(lead / 48, 0, 1) * 0.25))
}

function legAt(m: Army, t: number) {
  let i = 0
  while (i < m.arrivals.length - 1 && m.arrivals[i] < t) i++
  return i
}
function column(m: Army, leg: number, fraction: number, t: number): Column {
  const x = m.side ? 27 : 9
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
    score: 0,
    ready: t,
    rounds: 0,
    grenade: t,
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
    shots: [],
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
