import test from 'node:test'
import assert from 'node:assert/strict'
import {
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
test('Both teams get four tools per round, limited stock and the same turn length', () => {
  const m = match(83, 100)
  for (let t = 0; t < 10; t++) {
    assert.equal(unlocked(t), 4 + 4 * Math.floor(t / 2))
    assert.equal(m.until - m.begins, 25000)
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
  assert.equal(m.until, 25000)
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
  assert(angle(m.last!.exit!, antipode(entry)) < 0.00001)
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
    { tool: 8 },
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
    m.turn = 8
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
      assert(g.crew.every((p) => p.hp >= 0 && p.hp <= 100 && p.at.every(Number.isFinite)))
    }
    assert.notEqual(g.result, -2)
  }
})
