import test from 'node:test'
import assert from 'node:assert/strict'
import {
  angle,
  apply,
  DROP_MS,
  match,
  moveRange,
  place,
  planAirlift,
  type Command,
} from '../src/action/rules'

const drop: Command = { kind: 'hop', unit: 0, turn: 0, airlift: true, at: place(16, -8) }
test('Airlift is shared across squads, separate from Boat and leaves the shot available', () => {
  const m = match(7, 0)
  const until = m.until
  assert.deepEqual(m.airlifts, [1, 1])
  assert.equal(apply(m, 0, drop, 120), true)
  assert.deepEqual(m.airlifts, [0, 1])
  assert.deepEqual(m.boats, [1, 1])
  assert.equal(m.moved, 0)
  assert.equal(m.spent, moveRange(m, 0))
  assert.equal(m.begins, 120 + DROP_MS)
  assert.equal(m.until, until)
  assert.equal(m.turn, 0)
  assert(m.last?.airlift)
  assert(angle(m.crew[0].at, drop.at!) < 1e-6)
  const fire: Command = { kind: 'fire', unit: 0, turn: 0, tool: 0, loft: 45, power: 0.5, bearing: 85 }
  assert(!apply(m, 0, fire, m.begins - 1))
  assert(!apply(m, 0, { ...drop, at: place(21, -10) }, m.begins))
  assert(apply(m, 0, fire, m.begins))
  assert.equal(m.turn, 1)
  assert(apply(m, 1, { turn: 1, kind: 'pass', unit: 3 }, m.begins))
  assert.equal(planAirlift(m, place(21, -10), 1), 'Airlift used')
  assert.deepEqual(m.airlifts, [0, 1])
})
test('Drop validation rejects ocean, far side, occupied land, craters, invalid commands and late arrivals without spending a charge', () => {
  const m = match(7, 0)
  assert.equal(planAirlift(m, place(-22, -7), 0), 'Airlift needs solid land')
  assert.equal(planAirlift(m, place(110, 35), 0), 'Outside airlift range')
  assert.equal(planAirlift(m, m.crew[3].at, 0), 'Space occupied')
  const before = structuredClone(m)
  for (const c of [
    { ...drop, at: place(-22, -7) },
    { ...drop, at: place(110, 35) },
    { ...drop, at: m.crew[3].at },
    { ...drop, at: m.crew[0].at },
    { ...drop, ferry: true },
    { ...drop, airlift: 'yes' },
    { ...drop, kind: 'pass' },
    { ...drop, at: [0, 0, 0] },
    { ...drop, unit: 3 },
  ]) {
    assert(!apply(m, 0, c as Command, 1))
  }
  assert(!apply(m, 1, drop, 0))
  assert(!apply(m, 0, drop, m.until - DROP_MS + 1))
  assert.deepEqual(m, before)
  m.crew[0].ice = 1
  assert(!apply(m, 0, drop, 1))
  m.crew[0].ice = 0
  m.holes.push({ at: drop.at!, r: 0.05, deep: false, through: false })
  assert(!apply(m, 0, drop, 1))
  assert.deepEqual(m.airlifts, [1, 1])
})
test('Airlift can stay on the same continent and only collects or triggers items at touchdown', () => {
  const m = match(7, 0)
  assert(apply(m, 0, { ...drop, at: place(-50, -6) }, 0))
  const other = match(7, 0)
  other.crew[0].hp = 50
  other.drops = [{ at: drop.at!, item: 4 }]
  other.traps = [other.crew[0].at, drop.at!]
  assert(apply(other, 0, drop, 1))
  assert.equal(other.last?.pickup?.hp, 22)
  assert.equal(other.traps.length, 1)
  assert.deepEqual(other.traps[0], other.last?.from)
  assert.equal(other.last?.damage[0], 36)
  assert.equal(other.turn, 1)
})
