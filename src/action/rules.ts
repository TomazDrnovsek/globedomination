// The same compact, serializable match runs locally and in a Workers room.
// Positions are outward unit vectors. Distances are arcs on a unit planet.
export type V = [number, number, number]
export type Grunt = { at: V; hp: number; ice?: number; sting?: number; guard?: boolean }
export type Pit = { at: V; r: number; deep: boolean; through: boolean }
export type Command = {
  turn: number
  unit: number
  kind: 'hop' | 'fire' | 'pass'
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
  exit?: V
  loft: number
  opened: boolean
  at: number
  damage: number[]
  points: V[]
  bonus?: string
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
  spent: number
  moved: number
  ammo: number[][]
  result: number
  last?: Play
}
export const tools = [
  {
    name: 'Haymaker',
    desc: 'Short range · huge shove',
    reach: 1.2,
    r: 0.138,
    power: 60,
    kick: 0.47,
    depth: false,
  },
  {
    name: 'Egg raid',
    desc: 'Three eggs · wide splash',
    reach: 1.95,
    r: 0.127,
    power: 46,
    kick: 0.14,
    depth: false,
  },
  {
    name: 'Core hog',
    desc: 'Drill a crater twice to tunnel',
    reach: 2.35,
    r: 0.172,
    power: 40,
    kick: 0.2,
    depth: true,
  },
  {
    name: 'Skipjack',
    desc: 'Bounces past the target',
    reach: 1.55,
    r: 0.12,
    power: 44,
    kick: 0.28,
    depth: false,
  },
  {
    name: 'Ice pop',
    desc: 'Stops movement for one round',
    reach: 1.72,
    r: 0.164,
    power: 34,
    kick: 0.09,
    depth: false,
  },
  {
    name: 'Whirlpool',
    desc: 'Pulls troops together',
    reach: 2.1,
    r: 0.15,
    power: 38,
    kick: -0.38,
    depth: false,
  },
  {
    name: 'Fizzy can',
    desc: 'Leaves a live trap by the rim',
    reach: 1.73,
    r: 0.123,
    power: 33,
    kick: 0.23,
    depth: false,
  },
  {
    name: 'Hot sauce',
    desc: 'Burns for two more rounds',
    reach: 1.9,
    r: 0.145,
    power: 34,
    kick: 0.13,
    depth: false,
  },
  {
    name: 'Volt bolt',
    desc: 'Chains to nearby troops',
    reach: 1.86,
    r: 0.134,
    power: 38,
    kick: 0.15,
    depth: false,
  },
  {
    name: 'Rebound',
    desc: 'Bounces back toward you',
    reach: 2.26,
    r: 0.161,
    power: 46,
    kick: 0.19,
    depth: false,
  },
  {
    name: 'Bodyguard',
    desc: 'Shield your shooter after impact',
    reach: 1.8,
    r: 0.128,
    power: 32,
    kick: 0.16,
    depth: false,
  },
  {
    name: 'Mosquito',
    desc: 'Steal half the damage as health',
    reach: 1.7,
    r: 0.121,
    power: 44,
    kick: 0.2,
    depth: false,
  },
  {
    name: 'Roulette',
    desc: 'Swap with the closest hit',
    reach: Math.PI,
    r: 0.157,
    power: 38,
    kick: 0.23,
    depth: false,
  },
  {
    name: 'Anchor',
    desc: 'Heavy hit · ignores wind',
    reach: 2.23,
    r: 0.187,
    power: 56,
    kick: 0.08,
    depth: true,
  },
  {
    name: 'Plunger',
    desc: 'Shove toward nearest crater',
    reach: 1.84,
    r: 0.145,
    power: 48,
    kick: 0.41,
    depth: false,
  },
  {
    name: 'Fan mail',
    desc: 'Three blasts in a triangle',
    reach: 2.15,
    r: 0.143,
    power: 50,
    kick: 0.25,
    depth: false,
  },
  {
    name: 'Aftershock',
    desc: 'Crack both sides at once',
    reach: 1.98,
    r: 0.21,
    power: 56,
    kick: 0.32,
    depth: true,
  },
  {
    name: 'Echo',
    desc: 'Two aftershocks along the flight path',
    reach: 2.45,
    r: 0.174,
    power: 55,
    kick: 0.22,
    depth: false,
  },
  {
    name: 'Pinball',
    desc: 'Knock troops into others',
    reach: 1.96,
    r: 0.181,
    power: 54,
    kick: 0.73,
    depth: false,
  },
  {
    name: 'Sun drop',
    desc: 'One per team · giant crater',
    reach: Math.PI,
    r: 0.325,
    power: 78,
    kick: 0.42,
    depth: true,
  },
]
export const TURN = 25000,
  HOP = 0.94
export const unlocked = (turn: number) => Math.min(20, 4 + 4 * Math.floor(turn / 2))
export const role = ['Scout', 'Mechanic', 'Heavy']
export const hopRange = (i: number) => (i % 3 === 0 ? 1.18 : HOP)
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
export const walkMs = (a: V, b: V) => Math.max(90, Math.round(angle(a, b) * 1550))
export function landing(m: Match, i: number, aim: V, tool: number, loft = 45) {
  const a = m.crew[i].at,
    d = angle(a, aim)

  const dir = norm(cross(a, tangent(a, aim)))
  const shift = tool === 13 ? 0 : (wind(m) * 0.019 * Math.min(d, 1.8) * loft) / 45
  const p = towards(a, aim, Math.max(0.001, Math.min(reach(tool, loft), d)))
  const end = norm(add(p, scale(dir, shift)))
  return end
}
export const names = ['Pip', 'Beans', 'Moose', 'Grit', 'Chili', 'Spud']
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
  let offset = Math.floor(rng() * 3)
  for (const region of regions) {
    const [x, y, a, b] = region[Math.floor(rng() * region.length)]
    const i = (offset % 3) + (rng() < 0.5 ? 0 : 3)
    crew[i] = { at: place(x, y), hp: 100 }
    crew[(i + 3) % 6] = { at: place(a, b), hp: 100 }
    offset++
  }
  return {
    seed,
    turn: 0,
    begins: now,
    until: now + TURN,
    crew,
    drops: crew.map((u, i) => ({
      at: towards(u.at, crew[(i + 3) % 6].at, 0.33),
      item: 4 + Math.floor(rng() * 4),
    })),
    traps: [],
    holes: [],
    spent: 0,
    moved: -1,
    ammo: [0, 1].map(() => tools.map((_, i) => (i < 4 ? -1 : i < 12 ? 2 : 1))),
    result: -2,
  }
}
export function pitAt(m: Match, p: V) {
  return m.holes.find((h) => dot(p, h.at) > Math.cos(h.r))
}
export function check(m: Match, p: V, i: number, tool: number, loft = 45) {
  if (!m.crew[i]?.hp || side(i) !== m.turn % 2) return 'Choose your squad'
  if (m.moved !== -1 && i !== m.moved) return 'Finish with the trooper who moved'
  const range = angle(m.crew[i].at, p)
  if (tool === -1) {
    if (range < 0.001) return 'Choose a destination'
    if ((m.crew[i].ice ?? 0) > m.turn) return 'Frozen · fire from here'
    if (range > hopRange(i) - m.spent + 1e-6) return 'Outside movement range'
    for (let d = 0.015; d < range; d += 0.015)
      if (pitAt(m, towards(m.crew[i].at, p, d))) return 'Walk around the crater'
    if (pitAt(m, p)) return 'No landing in a crater'
    if (
      m.crew.some(
        (u, j) => j !== i && u.hp && dot(u.at, p) > 0.997 && dot(u.at, p) > dot(u.at, m.crew[i].at),
      )
    )
      return 'Space occupied'
  } else {
    if (tool >= unlocked(m.turn)) return 'Locked'
    if (!tools[tool] || !m.ammo[m.turn % 2][tool]) return 'Empty'
    if (range > reach(tool, loft) + 1e-6) return 'Out of reach · move closer or switch'
    if (range < 0.001) return 'Aim farther away'
  }
  return ''
}
export function marks(from: V, to: V, tool: number) {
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
function carve(m: Match, p: V, tool: number) {
  const spec = tools[tool],
    prev = pitAt(m, p)
  if (prev?.through || m.holes.length >= 96) return false
  if (prev) {
    prev.r = Math.min(0.39, Math.max(prev.r, spec.r) + 0.032)
    if (prev.deep && spec.depth) {
      prev.through = true
      m.holes.unshift({ ...prev, at: antipode(prev.at) })
      return true
    }
    prev.deep ||= spec.depth
  } else m.holes.push({ at: p, r: spec.r, deep: spec.depth, through: false })
  return false
}
function hit(m: Match, play: Play) {
  const tool = play.tool,
    w = tools[tool],
    entry = pitAt(m, play.to)
  if (entry?.through) play.exit = antipode(entry.at)
  const strikes = marks(play.from, play.exit ?? play.to, tool)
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
  if (!play.exit) for (const p of strikes) play.opened = carve(m, p, tool) || play.opened
  else for (const p of strikes.slice(1)) carve(m, p, tool)
  m.drops = m.drops.filter((d) => !pitAt(m, d.at))
  if (tool === 6) m.traps.push(towards(play.exit ?? play.to, play.from, 0.215))
  let stolen = 0,
    swapped = false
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
    if (tool === 12 && damage && i !== play.unit && !swapped) {
      m.crew[play.unit].at = next
      next = play.from
      swapped = true
    }
    if (tool === 18 && damage) {
      for (const other of m.crew)
        if (other !== u && other.hp && angle(next, other.at) < 0.32) {
          other.hp = Math.max(0, other.hp - 32)
          play.bonus = 'Double bonk!'
        }
    }
    // A direct hit launches a trooper clear. Landing inside an open shaft is fatal.
    const sink = pitAt(m, next)
    if (sink?.through || (pit?.through && dist > radius)) u.hp = 0
    else {
      u.hp = Math.max(0, u.hp - damage)
      u.at = sink ? towards(sink.at, next, sink.r + 0.035) : next
    }
    play.damage[i] = damage
  }
  const shooter = m.crew[play.unit]
  if (shooter.hp && tool === 10) shooter.guard = true
  if (shooter.hp && tool === 11 && m.turn < 20)
    shooter.hp = Math.min(100, shooter.hp + Math.floor(stolen / 2))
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
    loft < 15 ||
    loft > 75
  )
    return false
  const i = c.unit
  if (!Number.isInteger(i)) return false
  const from = m.crew[i]?.at
  if (!from || !m.crew[i].hp || side(i) !== team) return false
  const tool = c.kind === 'hop' ? -1 : c.tool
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
    if (check(m, to, i, tool, loft)) return false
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
  if (c.kind === 'hop') {
    const u = m.crew[i]
    u.at = play.to
    m.moved = i
    m.spent += angle(from, play.to)
    m.begins = Math.min(m.until, now + walkMs(from, play.to))
    m.drops = m.drops.filter((d) => {
      if (angle(d.at, u.at) > (i % 3 === 1 ? 0.32 : 0.185)) return true
      if (m.turn < 20) u.hp = Math.min(100, u.hp + 22)
      m.ammo[team][d.item]++
      play.bonus = 'Supply! +1 ' + tools[d.item].name + ' · repair'
      return false
    })
    const trapped = m.traps.find((t) => {
      for (let d = 0; d < angle(from, play.to); d += 0.03)
        if (angle(t, towards(from, play.to, d)) < 0.215) return true
      return angle(t, u.at) < 0.215
    })
    if (!trapped) return true
    m.traps = m.traps.filter((t) => t !== trapped)
    play.bonus = 'Trap! Turn lost'
    play.damage[i] = Math.min(36, u.hp)
    u.hp -= play.damage[i]
  }
  const before = m.crew.map((u) => u.hp)
  if (c.kind === 'fire') {
    if (m.ammo[team][play.tool] > 0) m.ammo[team][play.tool]--
    play.to = landing(m, i, play.to, play.tool, loft)
    hit(m, play)
  }
  m.turn++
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
  m.begins = now + (c.kind === 'pass' ? 650 : play.exit ? 3650 : 2580)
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
  if (m.moved < 0 && d > 1.06) {
    const hop = towards(from, dest, Math.min(0.83, d - 0.7))
    if (!check(m, hop, unit, -1)) return { ...order, kind: 'hop', at: hop }
  }
  const available = tools
    .map((_, i) => i)
    .filter((i) => i < unlocked(m.turn) && m.ammo[m.turn % 2][i] && tools[i].reach >= d)
  const tool =
    available.length && rng() < 0.78 ? available[Math.floor(rng() * available.length)] : d < 1.04 ? 0 : 2
  const at = towards(from, dest, Math.min(tools[tool].reach, Math.max(0.22, d + (rng() - 0.5) * 0.49)))
  return {
    ...order,
    kind: 'fire',
    bearing: bearingTo(from, at) % 360,
    power: Math.min(1, angle(from, at) / reach(tool)),
    loft: 45,
    tool,
  }
}
