import { available, redeem, earn, earlyCard, cardPlayed } from './honors'
import { dry, flooded, gust, tide } from './climate'
import { rim } from './craters'
export { rim } from './craters'
import { arrivalHeading, detour, timedRoute, type March } from './march'
import { continent } from './land'
// The same compact, serializable match runs locally and in a Workers room.
// Positions are outward unit vectors. Distances are arcs on a unit planet.
export type V = [number, number, number]
export type Grunt = {
  at: V
  hp: number
  heading?: number
  ice?: number
  sting?: number
  guard?: boolean
}
export type Pit = {
  at: V
  r: number
  deep: boolean
  through: boolean
  tool?: number
  phase?: number
  depth?: number
}
export type Command = {
  turn: number
  unit: number
  kind: 'hop' | 'fire' | 'pass' | 'card'
  card?: number
  ferry?: boolean
  airlift?: boolean
  at?: V
  tool?: number
  loft?: number
  bearing?: number
  power?: number
}
export type Play = {
  kind: Command['kind']
  from: V
  to: V
  unit: number
  tool: number
  ferry?: boolean
  airlift?: boolean
  march?: March
  flight?: Flight
  exit?: V
  emergence?: V
  loft: number
  earned?: number[]
  opened: boolean
  at: number
  damage: number[]
  points: V[]
  bonus?: string
  pickup?: { hp: number; items: number[] }
}
export type Match = {
  seed: number
  turn: number
  begins: number
  until: number
  crew: Grunt[]
  drops: { at: V; item: number }[]
  traps: V[]
  holes: Pit[]
  claims: {
    who: number
    id: number
    used: boolean
    early?: boolean
    earnedTurn?: number
    usedTurn?: number
  }[]
  extraMove: number
  shots: number
  sea: number
  spent: number
  moved: number
  boats: number[]
  airlifts: number[]
  ammo: number[][]
  result: number
  last?: Play
}
export const tools = [
  {
    name: 'Rocket',
    desc: 'Heavy push · overcharge for orbit',
    reach: 1.64,
    r: 0.138,
    power: 60,
    kick: 0.29,
    depth: false,
  },
  {
    name: 'Cluster bomb',
    desc: 'Three impacts across a line',
    reach: 1.95,
    r: 0.127,
    power: 46,
    kick: 0.14,
    depth: false,
  },
  {
    name: 'Bunker buster',
    desc: 'Drill a crater twice to tunnel',
    reach: 2.35,
    r: 0.172,
    power: 40,
    kick: 0.2,
    depth: true,
  },
  {
    name: 'Skip grenade',
    desc: 'Bounces past the target',
    reach: 1.24,
    r: 0.12,
    power: 44,
    kick: 0.28,
    depth: false,
  },
  {
    name: 'Cryo grenade',
    desc: 'Stops movement for one round',
    reach: 1.06,
    r: 0.164,
    power: 34,
    kick: 0.09,
    depth: false,
  },
  {
    name: 'Vacuum bomb',
    desc: 'Pulls troops together',
    reach: 2.1,
    r: 0.15,
    power: 38,
    kick: -0.38,
    depth: false,
  },
  {
    name: 'Mine layer',
    desc: 'Leaves a live trap by the rim',
    reach: 1.73,
    r: 0.123,
    power: 33,
    kick: 0.23,
    depth: false,
  },
  {
    name: 'Fire flask',
    desc: 'Burns for two more rounds',
    reach: 1.14,
    r: 0.145,
    power: 34,
    kick: 0.13,
    depth: false,
  },
  {
    name: 'EMP burst',
    desc: 'Chains to nearby troops',
    reach: 1.86,
    r: 0.134,
    power: 38,
    kick: 0.15,
    depth: false,
  },
  {
    name: 'Ricochet disc',
    desc: 'Bounces back toward you',
    reach: 1.52,
    r: 0.161,
    power: 46,
    kick: 0.19,
    depth: false,
  },
  {
    name: 'Shield drone',
    desc: 'Shield your shooter after impact',
    reach: 1.8,
    r: 0.128,
    power: 32,
    kick: 0.16,
    depth: false,
  },
  {
    name: 'Repair drone',
    desc: 'Steal half the damage as health',
    reach: 1.7,
    r: 0.121,
    power: 44,
    kick: 0.2,
    depth: false,
  },
  {
    name: 'Meteor shower',
    desc: 'Four space rocks rain down together',
    reach: Math.PI,
    r: 0.157,
    power: 38,
    kick: 0.23,
    depth: false,
  },
  {
    name: 'Heavy mortar',
    desc: 'Heavy hit · ignores wind',
    reach: 2.23,
    r: 0.187,
    power: 56,
    kick: 0.08,
    depth: true,
  },
  {
    name: 'Gravity mine',
    desc: 'Shove toward nearest crater',
    reach: 1.84,
    r: 0.145,
    power: 48,
    kick: 0.41,
    depth: false,
  },
  {
    name: 'Bomb run',
    desc: 'Three blasts in a triangle',
    reach: 2.15,
    r: 0.143,
    power: 50,
    kick: 0.25,
    depth: false,
  },
  {
    name: 'Big Boretha',
    desc: 'Punch a tunnel straight through the planet',
    reach: 1.98,
    r: 0.21,
    power: 56,
    kick: 0.32,
    depth: true,
  },
  {
    name: 'Salvo',
    desc: 'Two aftershocks along the flight path',
    reach: 2.45,
    r: 0.174,
    power: 55,
    kick: 0.22,
    depth: false,
  },
  {
    name: 'Shockwave',
    desc: 'Knock troops into others',
    reach: 1.96,
    r: 0.181,
    power: 54,
    kick: 0.73,
    depth: false,
  },
  {
    name: 'Orbital nuke',
    desc: 'Massive crater · overcharge for orbit',
    reach: Math.PI,
    r: 0.325,
    power: 78,
    kick: 0.42,
    depth: true,
  },
]
export const TURN = 45000,
  HOP = 0.72
export const FERRY_RANGE = 1.65
// A cap of 90 degrees from departure covers half of a spherical world.
export const AIR_RANGE = Math.PI / 2
export const DROP_MS = 3650
export const unlocked = (turn: number) => Math.min(20, 10 + 2 * Math.floor(turn / 2))
export const role = ['Scout', 'Mechanic', 'Heavy']
export const hopRange = (i: number) => (i % 3 === 0 ? 0.9 : HOP)
export const moveRange = (m: Match, i: number) => hopRange(i) * (1 + m.extraMove)
export function wind(m: Match) {
  return Math.round((rand(m.seed + 17331 * m.turn)() - 0.5) * 8)
}
export const reach = (tool: number, loft = 45) => tools[tool].reach * Math.sin((loft * Math.PI) / 90)
// The client submits only the dial readings for a shot. The server derives the
// arc from the active soldier's local north and east, including at the poles.
export function bearingTo(a: V, b: V) {
  const north = tangent(a, [0, 1, 0]),
    east = cross(north, a)
  return ((Math.atan2(dot(east, b), dot(north, b)) * 180) / Math.PI + 360) % 360
}
export function shot(a: V, tool: number, bearing: number, loft: number, power: number) {
  const theta = (bearing * Math.PI) / 180,
    north = tangent(a, [0, 1, 0])
  const dir = add(scale(north, Math.cos(theta)), scale(cross(north, a), Math.sin(theta)))
  return towards(a, dir, reach(tool, loft) * power)
}
export const walkMs = (a: V, b: V, ferry = false) => timedRoute([a, b], ferry).ms
export function delivery(id: number) {
  if ([3, 4, 7, 9, 16].includes(id)) return 'Throw'
  if ([0, 2, 17, 19].includes(id)) return 'Rocket'
  if ([10, 11, 15].includes(id)) return 'Drone'
  if ([6, 14, 18].includes(id)) return 'Deploy'
  return 'Shell'
}
export type Flight = {
  gust?: number
  acceleration?: number
  dir: V
  distance: number
  drift: number
  height: number
  duration: number
}
// Preserve the full signed sweep. Interpolating endpoints would take the short
// route around the globe, losing every completed orbit.
export function flight(
  m: Match,
  i: number,
  tool: number,
  bearing: number,
  loft: number,
  power: number,
): Flight {
  const a = m.crew[i].at
  const dir = tangent(a, shot(a, tool, bearing, 45, 0.2))
  const boost = tool === 0 || tool === 19 ? Math.max(0, (power - 0.85) / 0.15) ** 2 : 0
  const extra = boost * ((tool === 19 ? 18 : 13) + rand(m.seed + 7919 * m.turn + 393)() * 2)
  const distance = reach(tool, loft) * power + extra
  const mode = delivery(tool)
  const speed = { Rocket: 1150, Throw: 1490, Shell: 1320, Drone: 1820, Deploy: 1550 }[mode]
  const arc = { Rocket: 0.72, Throw: 1.45, Shell: tool === 13 ? 1.6 : 1, Drone: 0.5, Deploy: 1.18 }[mode]
  const crosswind = tool === 13 ? 0 : gust(m, a, dir, distance)
  const drift = tool === 13 ? 0 : (wind(m) * 0.019 * Math.min(distance, 1.8) * loft) / 45 + crosswind
  return {
    dir,
    distance,
    drift,
    gust: crosswind,
    height: Math.min(0.48, arc * distance * 0.25 * Math.tan((loft * Math.PI) / 180)),
    acceleration: mode === 'Rocket' ? 0.55 : mode === 'Throw' ? -0.13 : 0,
    duration: speed + Math.round(220 * power + extra * 290),
  }
}
export function trace(a: V, f: Flight, u: number): V {
  const p = towards(a, f.dir, f.distance * u)
  return norm(add(p, scale(cross(a, f.dir), f.drift * u * u)))
}
// Change the travel clock, keeping preview, replay and the authoritative endpoint identical.
export function flightPoint(a: V, f: Flight, t: number, start: number) {
  const u = t * (1 - (f.acceleration ?? 0) * (1 - t))
  return scale(trace(a, f, u), 1.012 + (start - 1.012) * (1 - u) + 4 * f.height * u * (1 - u))
}
export const bounceMs = (p: Play) => (!p.exit && (p.tool === 3 || p.tool === 9) ? 540 : 0)
export const dropMs = (p: Play) => (!p.exit && delivery(p.tool) === 'Drone' ? 760 : 0)
export const impactMs = (p: Play) =>
  (p.flight?.duration ?? 1360) + (p.exit ? 1770 : bounceMs(p) + dropMs(p))
export function landing(m: Match, i: number, aim: V, tool: number, loft = 45) {
  const a = m.crew[i].at,
    d = angle(a, aim)

  const dir = norm(cross(a, tangent(a, aim)))
  const shift = tool === 13 ? 0 : (wind(m) * 0.019 * Math.min(d, 1.8) * loft) / 45
  const p = towards(a, aim, Math.max(0.001, Math.min(reach(tool, loft), d)))
  const end = norm(
    add(
      p,
      scale(
        dir,
        shift + (tool === 13 ? 0 : gust(m, a, tangent(a, aim), Math.min(reach(tool, loft), d))),
      ),
    ),
  )
  return end
}
export const names = ['Wolf', 'Hawk', 'Bear', 'Lynx', 'Kite', 'Bull']
export const squad = ['Cobalt', 'Coral']
export const side = (i: number) => Math.floor(i / 3)
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const scale = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s]
export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const norm = (a: V) => scale(a, 1 / (Math.sqrt(dot(a, a)) || 1))
export const angle = (a: V, b: V) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))))
export const antipode = (a: V) => scale(a, -1)
function cross(a: V, b: V): V {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}
function tangent(a: V, b: V) {
  const v = add(b, scale(a, -dot(a, b)))
  return norm(dot(v, v) < 1e-10 ? cross(a, Math.abs(a[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0]) : v)
}
export function towards(a: V, b: V, d: number): V {
  return add(scale(a, Math.cos(d)), scale(tangent(a, b), Math.sin(d)))
}
export function place(lon: number, lat: number): V {
  const x = (lon * Math.PI) / 180,
    y = (lat * Math.PI) / 180
  return [Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y)]
}
function rand(seed: number) {
  let s = seed | 0
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
// Each pair straddles a different region. Flip ends, then shuffle the squads.
const closePairs = [
  [
    [-110, 36, -89, 37],
    [-65, -12, -47, -13],
  ],
  [
    [7, 48, 32, 49],
    [11, 16, 29, 17],
  ],
  [
    [94, 46, 118, 47],
    [129, -24, 148, -25],
  ],
]
const regions = [
  [
    [-111, 51, -51, -9],
    [-97, 35, -66, -30],
    [-124, 54, -62, 3],
  ],
  [
    [9, 53, 24, -19],
    [-5, 41, 38, 5],
    [33, 50, 5, 12],
  ],
  [
    [99, 46, 137, -26],
    [116, 36, 122, -22],
    [77, 21, 145, -31],
  ],
]
export function match(seed: number, now: number): Match {
  const rng = rand(seed),
    crew: Grunt[] = []
  const close = Math.floor(rng() * 3)
  for (const [j, region] of regions.entries()) {
    const [x, y, a, b] =
      j === close ? closePairs[j][Math.floor(rng() * 2)] : region[Math.floor(rng() * region.length)]
    const i = ((j - close + 3) % 3) + (rng() < 0.5 ? 0 : 3)
    crew[i] = { at: place(x, y), hp: 100, heading: j === close ? 90 : 180 }
    crew[(i + 3) % 6] = { at: place(a, b), hp: 100, heading: j === close ? 270 : 0 }
  }
  return {
    seed,
    turn: 0,
    begins: now,
    until: now + TURN,
    crew,
    drops: crew.map((u, i) => ({
      at: supplySite(u.at, crew[(i + 3) % 6].at),
      item: 4 + Math.floor(rng() * 4),
    })),
    traps: [],
    holes: [],
    claims: [],
    extraMove: 0,
    shots: 0,
    sea: 0,
    spent: 0,
    moved: -1,
    boats: [1, 1],
    airlifts: [1, 1],
    ammo: [0, 1].map(() => tools.map((_, i) => (i < 4 ? -1 : i < 12 ? 2 : 1))),
    result: -2,
  }
}
function supplySite(a: V, b: V) {
  for (const d of [0.33, 0.24, 0.17, 0.1]) {
    for (let i = 0; i < 12; i++) {
      const p = shot(a, 0, (bearingTo(a, b) + i * 30) % 360, 45, d / reach(0))
      if (angle(p, b) > 0.14 && !pathProblem([], a, p, false)) return p
    }
  }
  return a
}
export function inside(h: Pit, p: V, margin = 0) {
  const d = dot(p, h.at)
  if (d < Math.cos(1.31 * h.r + margin)) return false
  return d > Math.cos(rim(h, (bearingTo(h.at, p) * Math.PI) / 180) + margin)
}
export function pitAt(m: Match, p: V) {
  return m.holes.find((h) => inside(h, p))
}
function pathProblem(holes: Pit[], a: V, b: V, ferry: boolean, sea = 0) {
  if (!dry(b, sea)) return ferry ? 'Choose land to disembark' : 'Water · choose a landing craft'
  if (ferry && continent(a) === continent(b)) return 'Choose a different landmass'
  const range = angle(a, b)
  let water = false
  for (let d = 0; d < range; d += 0.001) {
    const p = towards(a, b, d)
    if (holes.some((h) => inside(h, p))) return 'Walk around the crater'
    if (!dry(p, sea)) {
      if (!ferry) return 'Water · choose a landing craft'
      water = true
    }
  }
  if (ferry && !water) return 'Choose a route across water'
  return ''
}
export function boatReady(m: Match) {
  return m.turn >= 2 && m.boats[m.turn % 2] > 0
}
function unavailable(m: Match, i: number) {
  if (!m.crew[i]?.hp || side(i) !== m.turn % 2) return 'Choose your squad'
  if (m.moved !== -1 && i !== m.moved) return 'Finish with the squad that moved'
}
// Overflight ignores route obstacles. Only the drop zone interacts with
// terrain, pickups and traps. The descent spends time on the active clock.
export function planAirlift(m: Match, p: V, i: number): March | string {
  const reason = unavailable(m, i)
  if (reason) return reason
  const from = m.crew[i].at
  const length = angle(from, p)
  if (!m.airlifts[m.turn % 2]) return 'Airlift used'
  if (m.spent >= moveRange(m, i)) return 'Movement spent'
  if ((m.crew[i].ice ?? 0) > m.turn) return 'Frozen · fire from here'
  if (flooded(from, m.sea)) return 'Boats stay on water'
  if (length < 0.001) return 'Choose a destination'
  if (length > AIR_RANGE) return 'Outside airlift range'
  if (!dry(p, m.sea) || pitAt(m, p)) return 'Airlift needs solid land'
  if (m.crew.some((u, j) => i !== j && u.hp && dot(u.at, p) > 0.997)) return 'Space occupied'
  return { path: [from, p], length, times: [0, DROP_MS], ms: DROP_MS, bridge: false }
}
export function planWalk(m: Match, p: V, i: number, ferry = false, directOnly = false): March | string {
  const reason = unavailable(m, i)
  if (reason) return reason
  const from = m.crew[i].at,
    range = angle(from, p),
    budget = (ferry ? FERRY_RANGE : moveRange(m, i)) - m.spent
  if (range < 0.001) return 'Choose a destination'
  if ((m.crew[i].ice ?? 0) > m.turn) return 'Frozen · fire from here'
  if (ferry && (!boatReady(m) || m.spent >= moveRange(m, i))) return 'Landing craft unavailable'
  if (range > budget + 1e-6) return 'Outside movement range'
  if (pitAt(m, p)) return 'Choose land beyond the crater'
  if (m.crew.some((u, j) => j !== i && u.hp && dot(u.at, p) > 0.997 && dot(u.at, p) > dot(u.at, from)))
    return 'Space occupied'
  if (flooded(from, m.sea)) {
    if (ferry) return 'Already afloat'
    for (let d = 0; d < range; d += 0.001) {
      const q = towards(from, p, d)
      if (!flooded(q, m.sea)) return 'Boats stay on water'
      if (pitAt(m, q)) return 'Sail around the crater'
    }
    if (!flooded(p, m.sea)) return 'Boats stay on water'
    return timedRoute([from, p], true)
  }
  const problem = pathProblem(m.holes, from, p, ferry, m.sea)
  if (!problem) return timedRoute([from, p], ferry)
  if (directOnly || ferry || problem !== 'Walk around the crater') return problem
  const route = detour(from, p, m.holes, budget, m.sea)
  if (route) return timedRoute(route)
  // A temporary span rescues a pocket cut off by a rim. It never substitutes
  // for a ferry, grants extra range or allows a squad to stop over a hole.
  return pathProblem([], from, p, false, m.sea) || timedRoute([from, p], false, true)
}
export function check(m: Match, p: V, i: number, tool: number, loft = 45, ferry = false) {
  if (tool === -1) {
    const plan = planWalk(m, p, i, ferry)
    return typeof plan === 'string' ? plan : ''
  }
  const reason = unavailable(m, i)
  if (reason) return reason
  if (!available(m, m.turn % 2, tool)) return 'Locked'
  if (!tools[tool] || !m.ammo[m.turn % 2][tool]) return 'Empty'
  if (angle(m.crew[i].at, p) > reach(tool, loft) + 1e-6) return 'Out of reach · move closer or switch'
  return ''
}
export function marks(from: V, to: V, tool: number) {
  if (tool === 12) return [0, 90, 180, 270].map((b) => shot(to, 0, b, 45, 0.166 / reach(0)))
  if (tool === 17) return [to, towards(to, from, 0.27), towards(to, from, 0.54)]
  if (tool === 3) return [to, towards(from, to, angle(from, to) + 0.355)]
  if (tool === 9) return [to, towards(to, from, 0.36)]
  if (tool === 16) return [to, antipode(to)]
  if (tool === 15) {
    const v = towards(to, from, 0.26)
    const dir = norm(cross(to, tangent(to, from)))
    return [to, towards(v, dir, 0.19), towards(v, antipode(dir), 0.19)]
  }
  if (tool !== 1) return [to]
  const lateral = norm(cross(to, tangent(to, from)))
  return [to, towards(to, lateral, 0.217), towards(to, lateral, -0.217)]
}
// Match the angular footprint used by travel and the visible chipped lip.
// Only sample the two outlines in the ambiguous band between the bounds.
function touches(a: Pit, b: Pit) {
  const d = angle(a.at, b.at)
  if (d > 1.36 * (a.r + b.r)) return false
  if (d < a.r + b.r) return true
  const small = a.r < b.r ? a : b
  const large = a.r < b.r ? b : a
  for (let i = 0; i < 64; i++) {
    const r = rim(small, (i * Math.PI) / 32)
    const p = shot(small.at, 0, (i * 360) / 64, 45, r / reach(0))
    if (inside(large, p, 0.07 * (a.r + b.r))) return true
  }
  return false
}

// Resolve a blast into one basin before collision, relocation or rendering.
// Absorb both ends of a tunnel together, preserving its original axis.
export function carve(m: Match, p: V, tool: number) {
  const spec = tools[tool],
    prev = pitAt(m, p)
  if (prev?.through) return false
  const rng = rand(m.seed + 893 * m.turn + 32321 * m.holes.length)
  const r = spec.r * (0.88 + 0.24 * rng())
  const opens = tool === 16 || !!(spec.depth && prev?.deep)
  const basin: Pit = {
    at: p,
    r,
    tool,
    deep: spec.depth,
    through: tool === 16,
    phase: rng() * Math.PI * 2,
    depth: r * (spec.depth ? 1.46 : 0.55 + spec.power / 260),
  }
  const rest = m.holes.slice()
  // Fold the directly hit crater first, then rescan as the rim grows.
  if (prev) rest.unshift(...rest.splice(rest.indexOf(prev), 1))
  for (;;) {
    const index = rest.findIndex(
      (h) => touches(basin, h) || (basin.through && touches({ ...basin, at: antipode(basin.at) }, h)),
    )
    if (index < 0) break
    const [old] = rest.splice(index, 1)
    if (old.through) {
      const pair = rest.findIndex((h) => h.through && dot(h.at, old.at) < -0.99999999)
      if (pair >= 0) rest.splice(pair, 1)
    }
    const a = basin.r,
      b = old.r
    const other = basin.through && dot(basin.at, old.at) < 0 ? antipode(old.at) : old.at
    const distance = angle(basin.at, other)
    if (!basin.through) {
      if (old.through || old === prev) basin.at = other
      else basin.at = norm(add(scale(basin.at, a * a), scale(other, b * b)))
    }
    if (!basin.through && (old === prev || old.through || b > a)) {
      basin.phase = old.phase
      basin.tool = old.tool
    }
    const wide = Math.max(a, b),
      narrow = Math.min(a, b)
    // Offset hits widen the bowl more. Direct hits mostly deepen it.
    // Taper growth so a single repeatedly hit site cannot eat the globe.
    const overlap = Math.min(1, distance / (a + b))
    const gain = narrow * (0.225 + 0.365 * overlap)
    basin.r = wide + gain * Math.max(0, 1 - (wide / 0.47) ** 3)
    const low = old.depth ?? 0.13,
      high = basin.depth!
    basin.depth =
      Math.max(low, high) +
      Math.min(low, high) * (0.64 - 0.31 * overlap) * Math.max(0, 1 - Math.max(low, high) / 0.65)
    basin.deep ||= old.deep
    basin.through ||= old.through || opens
  }
  if (rest.length + (basin.through ? 2 : 1) > 96) return false
  if (basin.through) rest.unshift({ ...basin, at: antipode(basin.at) })
  rest.unshift(basin)
  m.holes = rest
  return opens
}
function hit(m: Match, play: Play) {
  const tool = play.tool,
    w = tools[tool],
    entry = pitAt(m, play.to)
  if (entry?.through) {
    play.emergence = antipode(entry.at)
    const rng = rand(m.seed + m.turn * 37813)
    const sweep = entry.r * 1.35 + 0.04 + rng() * 0.09
    play.exit = shot(
      play.emergence,
      0,
      bearingTo(entry.at, play.from) + rng() * 64 - 32,
      45,
      sweep / reach(0),
    )
  }
  const strikes = marks(play.from, play.exit ?? play.to, tool)
  if (play.emergence) strikes.push(play.emergence)
  if (tool === 8) {
    for (let bounce = 0; bounce < 2; bounce++) {
      const near = m.crew.find(
        (u) =>
          u.hp && strikes.every((p) => angle(u.at, p) > 0.24) && angle(u.at, strikes.at(-1)!) < 0.73,
      )
      if (near) strikes.push(near.at)
    }
  }
  play.points = strikes
  const hitTrap = m.traps.filter((p) => strikes.some((v) => angle(p, v) < 0.36))
  m.traps = m.traps.filter((t) => !hitTrap.includes(t))
  if (hitTrap.length) {
    strikes.push(...hitTrap)
    play.bonus = 'Chain reaction!'
  }
  // The other end of the bore and an exit flash are not additional blasts.
  const blasts = tool === 16 ? [strikes[0]] : strikes
  for (const p of blasts) {
    if (p !== play.emergence) play.opened = carve(m, p, tool) || play.opened
  }
  m.drops = m.drops.filter((d) => !pitAt(m, d.at))
  if (tool === 6) m.traps.push(towards(play.exit ?? play.to, play.from, 0.215))
  let stolen = 0
  const radius = (tool === 5 ? 0.58 : w.r * 1.72) + (play.exit ? 0.24 : 0)
  for (const [i, u] of m.crew.entries()) {
    if (!u.hp) continue
    let nearest = strikes[0]
    for (const p of strikes) if (dot(p, u.at) > dot(nearest, u.at)) nearest = p
    const dist = angle(nearest, u.at)
    const pit = pitAt(m, u.at)
    if (dist > radius && !pit) continue
    const strength = Math.max(0, 1 - (dist / radius) ** 1.55)
    let damage = Math.round(strength * (w.power + (play.exit ? 35 : 0)))
    if (hitTrap.some((t) => angle(t, u.at) < 0.36)) damage += 36
    if (damage && u.guard) {
      damage = Math.floor(damage * 0.35)
      u.guard = false
      play.bonus = 'Shield saved the day!'
    }
    if (damage && tool === 4) u.ice = m.turn + 3
    if (damage && tool === 7) u.sting = m.turn + 5
    if (side(i) !== side(play.unit)) stolen += Math.min(damage, u.hp)
    const away = dist < 0.001 ? antipode(play.from) : u.at
    const travel = w.kick * strength * (i % 3 === 2 ? 0.68 : 1)
    let next = towards(nearest, away, Math.max(0.04, dist + travel))
    if (tool === 14 && strength > 0) {
      const dest = m.holes
        .filter((h) => h.at !== nearest)
        .sort((a, b) => angle(a.at, u.at) - angle(b.at, u.at))[0]
      if (dest) next = towards(u.at, dest.at, Math.min(angle(u.at, dest.at), travel))
    }
    if (tool === 18 && damage) {
      for (const other of m.crew)
        if (other !== u && other.hp && angle(next, other.at) < 0.32) {
          other.hp = Math.max(0, other.hp - 32)
          play.bonus = 'Squad collision'
        }
    }
    // A direct hit launches a trooper clear. Landing inside an open shaft is fatal.
    const sink = pitAt(m, next)
    if (sink?.through || (pit?.through && dist > radius)) u.hp = 0
    else {
      u.hp = Math.max(0, u.hp - damage)
      // A squad thrown into water pulls up on the last reachable shore.
      u.at = safeShore(m, u.at, next)
      if ((!m.sea && !continent(u.at)) || pitAt(m, u.at)) u.hp = 0
    }
    play.damage[i] = damage
  }
  const shooter = m.crew[play.unit]
  if (shooter.hp && tool === 10) shooter.guard = true
  if (shooter.hp && tool === 11 && m.turn < 20)
    shooter.hp = Math.min(100, shooter.hp + Math.floor(stolen / 2))
}
function safeShore(m: Match, old: V, p: V) {
  const land = continent(old)
  const boat = flooded(old, m.sea)
  const valid = (v: V) =>
    (boat ? flooded(v, m.sea) : continent(v) === land && !flooded(v, m.sea)) && !pitAt(m, v)
  if (valid(p)) return p
  const d = angle(old, p)
  for (let t = 0.008; t < d; t += 0.008) {
    const v = towards(p, old, t)
    if (valid(v)) return v
  }
  if (valid(old)) return old
  for (let r = 0.015; r < 0.8; r += 0.015)
    for (let j = 0; j < 36; j++) {
      const v = shot(old, 0, j * 10, 45, r / reach(0))
      if (valid(v)) return v
    }
  return old
}
export function apply(m: Match, team: number, c: Command, now: number) {
  const loft = c?.loft ?? 45
  if (
    m.result !== -2 ||
    m.turn % 2 !== team ||
    !c ||
    c.turn !== m.turn ||
    now < m.begins ||
    !Number.isFinite(loft) ||
    loft < 5 ||
    loft > 89
  )
    return false
  const i = c.unit
  if (!Number.isInteger(i)) return false
  const from = m.crew[i]?.at
  if (!from || !m.crew[i].hp || side(i) !== team) return false
  if (
    c.airlift !== undefined &&
    (c.kind !== 'hop' || typeof c.airlift !== 'boolean' || (c.airlift && c.ferry))
  )
    return false
  if (c.kind === 'card') return now < m.until && Number.isInteger(c.card) && redeem(m, i, c.card!)
  const initial = m.crew.map((g) => ({ ...g }))
  const tool = c.kind === 'hop' ? -1 : c.tool
  let march: March | undefined
  let to = from
  if (c.kind !== 'pass') {
    if (now >= m.until || tool === undefined || !Number.isInteger(tool)) return false
    if (c.kind === 'fire') {
      const { bearing, power } = c
      if (
        c.at !== undefined ||
        !tools[tool] ||
        typeof bearing !== 'number' ||
        typeof power !== 'number' ||
        !(bearing >= 0 && bearing < 360 && power >= 0.05 && power <= 1)
      )
        return false
      to = shot(from, tool, bearing, loft, power)
    } else if (c.kind === 'hop') {
      if (
        !Array.isArray(c.at) ||
        c.at.length !== 3 ||
        !c.at.every(Number.isFinite) ||
        Math.abs(dot(c.at, c.at) - 1) > 0.0001
      )
        return false
      to = norm(c.at)
    } else return false
    if (c.ferry !== undefined && (typeof c.ferry !== 'boolean' || c.kind !== 'hop')) return false
    if (c.kind === 'hop') {
      const plan = c.airlift ? planAirlift(m, to, i) : planWalk(m, to, i, c.ferry)
      if (typeof plan === 'string' || now + plan.ms > m.until) return false
      march = plan
    } else if (check(m, to, i, tool, loft)) return false
  }
  const play: Play = {
    kind: c.kind,
    unit: i,
    from,
    to,
    tool: c.kind === 'fire' ? tool! : -1,
    loft,
    opened: false,
    at: now,
    points: [],
    damage: Array(6).fill(0),
  }
  m.last = play
  if (march) {
    play.march = march
    const u = m.crew[i]
    u.at = play.to
    m.moved = i
    if (c.airlift) {
      m.airlifts[team]--
      play.airlift = true
      m.spent = moveRange(m, i)
    } else if (c.ferry) {
      m.boats[team]--
      play.ferry = true
      m.spent = moveRange(m, i)
    } else {
      u.heading = arrivalHeading(march)
      m.spent += march.length
    }
    m.begins = Math.min(m.until, now + march.ms)
    m.drops = m.drops.filter((d) => {
      if (angle(d.at, u.at) > (i % 3 === 1 ? 0.32 : 0.185)) return true
      const hp = u.hp
      play.pickup ??= { hp: 0, items: [] }
      if (m.turn < 20) u.hp = Math.min(100, u.hp + 22)
      m.ammo[team][d.item]++
      play.pickup.hp += u.hp - hp
      play.pickup.items.push(d.item)
      return false
    })
    earn(m, play, initial, flooded(from, m.sea))
    const contacts = c.airlift ? [to] : march.path
    const trapped = m.traps.find((t) => contacts.some((p) => angle(t, p) < 0.215))
    if (!trapped) return true
    m.traps = m.traps.filter((t) => t !== trapped)
    play.bonus = 'Trap! Turn lost'
    play.damage[i] = Math.min(36, u.hp)
    u.hp -= play.damage[i]
  }
  const before = m.crew.map((u) => u.hp)
  if (c.kind === 'fire') {
    if (m.ammo[team][play.tool] > 0) m.ammo[team][play.tool]--
    const bonus = earlyCard(m, team, play.tool)
    if (bonus) bonus.early = false
    m.crew[i].heading = c.bearing
    play.flight = flight(m, i, play.tool, c.bearing!, loft, c.power!)
    play.to = trace(from, play.flight, 1)
    hit(m, play)
    m.shots++
    earn(m, play, initial, false)
  }
  m.turn++
  m.extraMove = 0
  m.sea = tide(m.turn, m.shots)
  m.moved = -1
  m.spent = 0
  // Sudden death bounds the number of cuts and prevents endless passing.
  for (const [j, g] of m.crew.entries())
    if (side(j) === m.turn % 2 && (g.sting ?? 0) > m.turn) g.hp = Math.max(0, g.hp - 9)
  if (m.turn >= 21) for (const u of m.crew) u.hp = Math.max(0, u.hp - 10)
  play.damage = before.map(
    (hp, i) => Math.max(0, hp - m.crew[i].hp) + (play.kind === 'hop' ? play.damage[i] : 0),
  )
  const a = m.crew.slice(0, 3).some((u) => u.hp),
    b = m.crew.slice(3).some((u) => u.hp)
  m.result = a ? (b ? -2 : 0) : b ? 1 : -1
  m.begins =
    now +
    (c.kind === 'pass'
      ? 650
      : c.kind === 'hop'
        ? march!.ms + 650
        : impactMs(play) + (play.tool === 19 ? 2900 : 1220))
  m.until = m.begins + TURN
  return true
}
export function choose(m: Match) {
  if (m.moved >= 0) return m.moved
  const allies = m.crew.map((_, i) => i).filter((i) => side(i) === m.turn % 2 && m.crew[i].hp)
  return allies[Math.floor(m.turn / 2) % allies.length]
}
export function expire(m: Match, now: number) {
  if (m.result === -2 && now >= m.until)
    return apply(m, m.turn % 2, { turn: m.turn, kind: 'pass', unit: choose(m) }, now)
  return false
}
export function robot(m: Match): Command {
  const rng = rand(m.seed + 7919 * m.turn),
    unit = choose(m),
    from = m.crew[unit].at
  const foes = m.crew
    .filter((u, i) => u.hp && side(i) !== m.turn % 2)
    .sort((a, b) => angle(a.at, from) - angle(b.at, from))
  const dest = foes[0].at,
    d = angle(from, dest)
  const order = { turn: m.turn, unit }
  const prize = m.claims.find(
    (c) => c.who === m.turn % 2 && !c.used && (c.id !== 2 || !m.crew[unit].guard),
  )
  if (prize && !cardPlayed(m)) return { ...order, kind: 'card', card: prize.id }
  if (m.moved < 0 && d > 1.06) {
    const hop = towards(from, dest, Math.min(0.83, d - 0.7))
    if (!check(m, hop, unit, -1)) return { ...order, kind: 'hop', at: hop }
    if (boatReady(m)) {
      for (let step = Math.min(d - 0.27, 1.58); step > 0.2; step -= 0.08) {
        const at = towards(from, dest, step)
        if (!check(m, at, unit, -1, 45, true)) return { ...order, kind: 'hop', at, ferry: true }
      }
    }
    if (m.airlifts[m.turn % 2] && m.until - m.begins > DROP_MS + 2000) {
      for (let step = Math.min(d - 0.46, AIR_RANGE - 0.01); step > 0.3; step -= 0.1) {
        const at = towards(from, dest, step)
        if (typeof planAirlift(m, at, unit) !== 'string')
          return { ...order, kind: 'hop', at, airlift: true }
      }
    }
  }
  const pool = tools
    .map((_, i) => i)
    .filter((i) => available(m, m.turn % 2, i) && m.ammo[m.turn % 2][i] && tools[i].reach >= d)
  const tool = pool.length && rng() < 0.78 ? pool[Math.floor(rng() * pool.length)] : d < 1.04 ? 0 : 2
  const at = towards(from, dest, Math.min(tools[tool].reach, Math.max(0.22, d + (rng() - 0.5) * 0.49)))
  return {
    ...order,
    kind: 'fire',
    bearing: bearingTo(from, at) % 360,
    power: Math.max(0.05, Math.min(1, angle(from, at) / reach(tool))),
    loft: 45,
    tool,
  }
}
