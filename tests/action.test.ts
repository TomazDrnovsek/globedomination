import { flooded } from '../src/action/climate'
import test from 'node:test'
import { continent } from '../src/action/land'
import assert from 'node:assert/strict'
import {
  trace,
  flight,
  flightPoint,
  bounceMs,
  impactMs,
  delivery,
  norm,
  rim,
  pitAt,
  shot,
  bearingTo,
  match,
  angle,
  apply,
  check,
  robot,
  choose,
  place,
  towards,
  antipode,
  expire,
  unlocked,
  tools,
  landing,
  reach,
  hopRange,
  walkMs,
  type Match,
  type V,
} from '../src/action/rules'

function pass(m: Match) {
  assert(apply(m, m.turn % 2, { turn: m.turn, unit: choose(m), kind: 'pass' }, m.begins))
}
function fire(m: Match, tool: number, at: V, unit = 0, loft = 45) {
  assert(
    apply(
      m,
      m.turn % 2,
      {
        turn: m.turn,
        unit,
        kind: 'fire',
        tool,
        bearing: bearingTo(m.crew[unit].at, at) % 360,
        power: angle(m.crew[unit].at, at) / reach(tool, loft),
        loft,
      },
      m.begins,
    ),
  )
}
test('Both teams get ten starters, then two unlocks per round, limited stock and the same turn length', () => {
  const m = match(83, 100)
  for (let t = 0; t < 10; t++) {
    assert.equal(unlocked(t), 10 + 2 * Math.floor(t / 2))
    assert.equal(m.until - m.begins, 45000)
    pass(m)
  }
  assert.equal(m.ammo[0][19], 1)
  assert.deepEqual(m.ammo[0], m.ammo[1])
  fire(m, 19, m.crew[3].at)
  pass(m)
  assert.equal(check(m, m.crew[4].at, 0, 19), 'Empty')
})
test('Movement is incremental, commits a unit and consumes time and distance', () => {
  const m = match(123, 0),
    origin = m.crew[0].at,
    dest = m.crew[3].at
  const step = (d: number) =>
    apply(m, 0, { kind: 'hop', turn: 0, unit: 0, at: towards(origin, dest, d) }, m.begins)
  assert(step(0.06))
  assert(step(0.12))
  assert.equal(m.until, 45000)
  assert(Math.abs(m.spent - 0.12) < 1e-6)
  assert(check(m, dest, 1, 1))
  assert(!step(hopRange(0) + 0.03))
  m.holes.push({ at: towards(origin, dest, 0.29), r: 0.11, through: false, deep: false })
  assert(!step(0.48))
  assert(expire(m, m.until))
  assert.equal(m.spent, 0)
  assert.equal(m.turn, 1)
})
test('Crates refill inventory and traps end movement on contact', () => {
  const m = match(75, 0),
    at = m.drops[0].at,
    item = m.drops[0].item
  m.crew[0].hp = 50
  m.traps = [at]
  assert(apply(m, 0, { kind: 'hop', turn: 0, unit: 0, at }, 0))
  assert.equal(m.ammo[0][item], 3)
  assert.equal(m.crew[0].hp, 36)
  assert.equal(m.turn, 1)
  assert.equal(m.traps.length, 0)
})
test('Two deep hits open opposite ends of a tunnel and a third shot exits on the far side', () => {
  const m = match(7, 0),
    spot = place(41, 0)
  m.crew[0].at = place(0, 0)
  fire(m, 2, spot)
  const entry = m.last!.to
  assert(!m.last!.opened)
  pass(m)
  fire(m, 2, entry)
  assert(m.last!.opened)
  assert.equal(m.holes.filter((h) => h.through).length, 2)
  pass(m)
  m.crew[3].at = towards(antipode(entry), spot, 0.29)
  fire(m, 0, entry)
  assert(angle(m.last!.emergence!, antipode(entry)) < 0.00001)
  assert(angle(m.last!.exit!, antipode(entry)) > 0.2)
  assert(m.last!.damage[3] > 0)
})
test('Reject out of turn, malformed, locked, late and excessive range input', () => {
  const m = match(373, 500)
  const c = { kind: 'fire' as const, unit: 0, turn: 0, tool: 2, bearing: 12, power: 0.67 }
  for (const bad of [
    { power: 1.1 },
    { bearing: NaN },
    { bearing: -10 },
    { power: 0 },
    { turn: -1 },
    { at: [0, 0, 0] as V },
    { unit: 3 },
    { tool: 10 },
    { loft: 0 },
    { loft: Infinity },
    { at: antipode(m.crew[0].at) },
  ]) {
    assert(!apply(m, 0, { ...c, ...bad }, 500))
  }
  assert(!apply(m, 1, c, 500))
  assert(!apply(m, 0, c, 0))
  assert(!apply(m, 0, c, m.until))
  assert.equal(m.last, undefined)
})
test('All 20 tools produce the previewed landing and carve the globe', () => {
  assert.equal(tools.length, 20)
  for (const i of tools.keys()) {
    const m = match(99, 0)
    m.turn = 10
    const at = towards(m.crew[0].at, m.crew[3].at, 0.79)
    const target = landing(m, 0, at, i, 54)
    fire(m, i, at, 0, 54)
    assert(m.holes.length)
    assert(angle(target, m.last!.to) < 1e-6)
    assert(reach(i, 45) > reach(i, 54))
  }
})
test('Repeated passes end in a draw and 300 seeded bot duels terminate with valid commands', () => {
  const m = match(101, 0)
  for (let i = 0; i < 30; i++) pass(m)
  assert.equal(m.result, -1)
  for (let seed = 0; seed < 300; seed++) {
    const g = match(seed * 133336, 1000)
    for (let step = 0; step < 65 && g.result === -2; step++) {
      const cmd = robot(g)
      assert(apply(g, g.turn % 2, cmd, g.begins), JSON.stringify({ seed, cmd }))
      assert(g.holes.length <= 96)
      assert(
        g.crew.every((u) => !u.hp || ((continent(u.at) || flooded(u.at, g.sea)) && !pitAt(g, u.at))),
      )
      assert(g.crew.every((p) => p.hp >= 0 && p.hp <= 100 && p.at.every(Number.isFinite)))
    }
    assert.notEqual(g.result, -2)
  }
})

test('Water blocks walking and only the single landing craft can cross between separate landmasses', () => {
  const m = match(158, 0)
  const from = place(2, 49),
    at = place(0, 52)
  m.crew[0].at = from
  const crossing = { kind: 'hop' as const, unit: 0, turn: 0, at, ferry: true }
  assert(!apply(m, 0, crossing, 0))
  pass(m)
  pass(m)
  crossing.turn = m.turn
  assert(!apply(m, 0, { ...crossing, ferry: false }, m.begins))
  assert(!apply(m, 0, { ...crossing, at: place(0, 50.4) }, m.begins))
  assert(!apply(m, 0, { ...crossing, at: place(11, 47) }, m.begins))
  const time = m.begins
  assert(apply(m, 0, crossing, time))
  assert(m.begins > time)
  assert.deepEqual(m.boats, [0, 1])
  assert.equal(m.spent, hopRange(0))
  assert(angle(m.crew[0].at, at) < 1e-6)
  assert(m.last!.ferry)
  pass(m)
  pass(m)
  assert(!apply(m, 0, { ...crossing, turn: m.turn, at: from }, m.begins))
})
test('Walk duration is charged to the current turn and cannot go past its deadline', () => {
  const m = match(12, 0)
  m.crew[0].at = place(-110, 36)
  m.crew[3].at = place(-65, -12)
  const order = { kind: 'hop' as const, unit: 0, turn: 0, at: place(-90, 36) }
  assert(!apply(m, 0, order, m.until - 20))
  assert(apply(m, 0, order, 0))
  assert.equal(m.begins, walkMs(place(-110, 36), order.at))
  assert(m.begins > 5000 && m.begins < 6500)
  assert(!apply(m, 0, { ...order, at: place(-91, 36) }, m.begins - 1))
})
test('Overcharge retains complete orbits on both clients and ends on the simulated impact', () => {
  for (const tool of [0, 19]) {
    const m = match(435, 0)
    m.turn = 10
    const copy = structuredClone(m)
    const c = { kind: 'fire' as const, unit: 0, turn: m.turn, tool, loft: 45, power: 1, bearing: 260 }
    assert(apply(m, 0, c, 0))
    assert(apply(copy, 0, c, 0))
    assert.deepEqual(copy, m)
    const a = m.last!,
      f = a.flight!
    assert(f.distance > 4 * Math.PI)
    assert(f.duration > 4500)
    assert(angle(trace(a.from, f, Math.PI / f.distance), antipode(a.from)) < 0.05)
    assert(angle(trace(a.from, f, 1), a.to) < 1e-6)
    assert(m.begins > f.duration)
  }
})
test('Seeded chipped rims and collision boundaries agree at different bearings', () => {
  const m = match(159, 0)
  fire(m, 0, towards(m.crew[0].at, m.crew[3].at, 0.65))
  const h = m.holes[0]
  const radii = []
  for (let a = 0; a < 360; a += 10) {
    const r = rim(h, (a * Math.PI) / 180)
    radii.push(r)
    assert(pitAt(m, shot(h.at, 0, a, 45, (0.99 * r) / reach(0))))
    assert(!pitAt(m, shot(h.at, 0, a, 45, (1.01 * r) / reach(0))))
  }
  assert(Math.max(...radii) - Math.min(...radii) > 0.25 * h.r)
})

test('Action travel profiles change motion without changing the authoritative landing', () => {
  const m = match(7, 0),
    a = m.crew[2].at
  const modes = new Set()
  for (const id of tools.keys()) {
    modes.add(delivery(id))
    const path = flight(m, 2, id, 181, 33, 0.8)
    const start = flightPoint(a, path, 0, 1.03)
    const end = flightPoint(a, path, 1, 1.03)
    assert(angle(norm(start), a) < 1e-6)
    assert(angle(norm(end), trace(a, path, 1)) < 1e-6)
    const mid = flightPoint(a, path, 0.5, 1.03)
    assert(mid.every(Number.isFinite))
    if (delivery(id) === 'Rocket') assert(angle(a, norm(mid)) < path.distance * 0.5)
    if (delivery(id) === 'Throw') assert(angle(a, norm(mid)) > path.distance * 0.5)
  }
  assert.equal(modes.size, 5)
})
test('The skip and return animations finish before handing off a turn', () => {
  for (const tool of [3, 9]) {
    const m = match(7, 0)
    fire(m, tool, towards(m.crew[0].at, m.crew[3].at, 0.53))
    const play = m.last!
    assert.equal(play.points.length, 2)
    assert(angle(play.points[0], play.points[1]) > 0.3)
    assert(bounceMs(play) > 0)
    assert.equal(impactMs(play), play.flight!.duration + bounceMs(play))
    assert(m.begins > impactMs(play))
  }
})
test('India start can take all four cardinal steps and fire on the same turn', () => {
  const m = match(7, 0)
  assert(angle(m.crew[2].at, place(77, 21)) < 1e-6)
  for (const heading of [0, 270, 180, 90]) {
    const from = m.crew[2].at
    const at = shot(from, 0, heading, 45, 0.025 / reach(0))
    assert(apply(m, 0, { kind: 'hop', turn: 0, unit: 2, at }, m.begins))
    const expected = (bearingTo(at, from) + 180) % 360
    assert(Math.abs(((m.crew[2].heading! - expected + 540) % 360) - 180) < 1e-6)
  }
  const command = {
    kind: 'fire' as const,
    unit: 2,
    turn: 0,
    tool: 0,
    bearing: 181,
    loft: 33,
    power: 0.8,
  }
  assert(apply(m, 0, command, m.begins))
  assert.equal(m.turn, 1)
  assert(!apply(m, 0, command, m.begins))
})

test('Collection reports actual repair, including full HP and sudden death', () => {
  for (const [hp, turn, delta] of [
    [97, 0, 3],
    [100, 0, 0],
    [40, 20, 0],
  ]) {
    const m = match(75, 0)
    m.crew[0].hp = hp
    m.turn = turn
    const { at, item } = m.drops[0]
    assert(apply(m, 0, { kind: 'hop', turn, unit: 0, at }, 0))
    assert.deepEqual(m.last!.pickup, { hp: delta, items: [item] })
    assert.equal(m.crew[0].hp, hp + delta)
  }
})
test('Drone drops finish before the next player gets control', () => {
  for (const id of [10, 11, 15]) {
    const m = match(7, 0)
    m.turn = 10
    fire(m, id, towards(m.crew[0].at, m.crew[3].at, 0.4))
    const p = m.last!
    assert.equal(impactMs(p) - p.flight!.duration, 760)
    assert.equal(m.begins, impactMs(p) + 1220)
    assert.equal(p.points.length, id === 15 ? 3 : 1)
  }
})
test('Landing preview excludes home, water and routes obstructed by a crater', async () => {
  const { fillLandings } = await import('../src/action/land')
  const { clearRoutes } = await import('../src/action/landing')
  const from = place(2, 49)
  const mask = new Uint8Array(4096 * 2048)
  fillLandings(continent(from), mask)
  const cell = (lon: number, lat: number) =>
    mask[Math.floor(1024 + (lat * 2048) / 180) * 4096 + Math.floor(2048 + (lon * 2048) / 180)]
  assert.equal(cell(2, 49), 0)
  assert.equal(cell(-35, 42), 0)
  assert.equal(cell(0, 52), 255)
  const center = shot(from, 0, 90, 45, 0.4 / reach(0))
  const stop = clearRoutes(from, [{ at: center, r: 0.1, through: false, deep: false }])
  assert(stop[stop.length / 4] > Math.cos(0.4))
  assert(stop[stop.length / 4] < Math.cos(0.2))
  assert.equal(stop[0], -1)
})
