import test from 'node:test'
import assert from 'node:assert/strict'
import {
  angle,
  robot,
  apply,
  dot,
  flight,
  match,
  moveRange,
  place,
  planWalk,
  trace,
  type Match,
} from '../src/action/rules'
import { flooded, fronts, localWeather, tide } from '../src/action/climate'
import { honors, cardName, available, stockFor, region } from '../src/action/honors'

function fire(m: Match, unit: number, tool: number, bearing = 276, power = 0.32) {
  return apply(
    m,
    m.turn % 2,
    { turn: m.turn, unit, kind: 'fire', tool, bearing, power, loft: 45 },
    m.begins,
  )
}

test('A cross-continent strike and a full orbit award different teams, only once per match', () => {
  assert.equal(honors.length, 20)
  assert.equal(new Set(honors.map((_, i) => cardName(i))).size, 20)
  const m = match(7, 0)
  assert(fire(m, 0, 0, 45, 0.48))
  assert.equal(region(m.last!.from), 'South America')
  assert.equal(region(m.last!.to), 'Africa')
  assert(m.last!.earned?.includes(0))
  assert(fire(m, 3, 0, 80, 1))
  assert(m.last!.earned?.includes(1))
  assert(fire(m, 0, 0, 276, 1))
  assert(!m.last!.earned?.includes(1))
  assert.deepEqual(
    m.claims.filter((c) => c.id < 2).map((c) => [c.id, c.who]),
    [
      [0, 0],
      [1, 1],
    ],
  )
  assert.deepEqual(match(7, 0).claims, [])
})

test('Card ownership, expiry, commitment and one-shot bonus survive serialization', () => {
  const m = match(7, 200)
  m.claims.push({ id: 1, who: 0, used: false }, { id: 4, who: 1, used: false })
  const card = { kind: 'card' as const, unit: 0, turn: 0, card: 1 }
  for (const id of [-1, 0.5, 20, 4, 0]) assert(!apply(m, 0, { ...card, card: id }, 220))
  assert(!apply(m, 1, card, 220))
  assert(!apply(m, 0, card, m.until))
  assert(!apply(m, 0, card, m.begins - 1))
  m.moved = 0
  assert(!apply(m, 0, { ...card, unit: 1 }, 220))
  assert(!available(m, 0, 12))
  assert(apply(m, 0, card, 220))
  const reloaded: Match = JSON.parse(JSON.stringify(m))
  assert(!apply(reloaded, 0, card, 221))
  assert.equal(reloaded.turn, 0)
  assert.equal(stockFor(reloaded, 0, 12), 1)
  assert.equal(stockFor(reloaded, 1, 12), 0)
  assert(fire(reloaded, 0, 12))
  assert.equal(reloaded.last!.points.length, 4)
  assert.equal(stockFor(reloaded, 0, 12), 0)
  assert(!available(reloaded, 0, 12))
  reloaded.turn = 4
  assert.equal(stockFor(reloaded, 0, 12), 1)
})

test('One card per turn for both teams, including bots and reconnects', () => {
  const m = match(7, 0)
  const range = moveRange(m, 0)
  for (const id of [0, 2, 3, 4]) m.claims.push({ id, who: 0, used: false })
  m.claims.push({ id: 8, who: 1, used: false })
  for (const id of [0, 2, 3, 4]) {
    const until = m.until
    const order = { turn: m.turn, unit: 0, kind: 'card' as const, card: id }
    assert(apply(m, 0, order, m.begins))
    if (id === 0) assert.deepEqual(m.boats, [2, 1])
    if (id === 2) assert(m.crew[0].guard)
    if (id === 3) assert.equal(moveRange(m, 0), range * 1.35)
    if (id === 4) assert.equal(m.until, until + 8000)
    const snapshot = JSON.stringify(m)
    const reloaded = JSON.parse(snapshot)
    assert(!apply(reloaded, 0, { ...order, card: 4 }, m.begins))
    assert.equal(JSON.stringify(reloaded), snapshot)
    assert.notEqual(robot(reloaded).kind, 'card')
    assert(apply(m, 0, { kind: 'pass', unit: 0, turn: m.turn }, m.begins))
    assert.equal(m.extraMove, 0)
    assert.equal(m.until - m.begins, until - reloaded.begins)
    if (id === 0) assert(apply(m, 1, { kind: 'card', unit: 3, card: 8, turn: m.turn }, m.begins))
    assert(apply(m, 1, { kind: 'pass', unit: 3, turn: m.turn }, m.begins))
  }
})

test('Only one achievement across multiple moves, redemption and a shot in one turn', () => {
  const m = match(7, 0)
  m.crew[0].at = place(-60, -1)
  m.drops = [{ at: place(-60, 1), item: 2 }]
  assert(apply(m, 0, { kind: 'hop', turn: 0, unit: 0, at: place(-60, 1) }, 0))
  assert.deepEqual(m.last!.earned, [4])
  assert(apply(m, 0, { kind: 'card', unit: 0, turn: 0, card: 4 }, m.begins))
  assert(apply(m, 0, { kind: 'hop', turn: 0, unit: 0, at: place(-60, -1) }, m.begins))
  assert(fire(m, 0, 0, 80, 1))
  assert.equal(m.claims.length, 1)
  assert(fire(m, 3, 0, 80, 1))
  assert.deepEqual(m.last!.earned, [1])
})

test('Big Boretha makes one aligned, traversable shaft from an untouched globe', () => {
  const m = match(7, 0)
  m.turn = 10
  assert(fire(m, 0, 16))
  assert(m.last!.opened)
  assert(m.last!.earned?.includes(10))
  assert.equal(m.holes.length, 2)
  assert(m.holes.every((p) => p.through))
  assert(Math.abs(dot(m.holes[0].at, m.holes[1].at) + 1) < 1e-8)
  const entry = m.last!.to
  // Put the next deterministic landing on this opening to exercise traversal.
  m.crew[3].at = m.last!.from
  assert(fire(m, 3, 16))
  assert(angle(m.last!.to, entry) < m.holes.at(-1)!.r)
  assert(m.last!.exit)
  assert(m.last!.earned?.includes(11))
})

test('Both teams see the same weather for a round and the preview includes hurricane drift', () => {
  const m = match(7, 0)
  const storm = fronts(m)[0]
  assert.deepEqual(fronts(m), fronts({ ...m, turn: 1 }))
  assert.notDeepEqual(fronts(m), fronts({ ...m, turn: 2 }))
  assert.equal(localWeather(m, fronts(m)[2]), 'Fog')
  m.crew[0].at = storm
  assert.equal(localWeather(m, storm), 'Hurricane')
  const f = flight(m, 0, 0, 90, 45, 0.4)
  assert(Math.abs(f.gust!) > 0.01)
  assert.equal(flight(m, 0, 13, 90, 45, 0.4).drift, 0)
  assert(fire(m, 0, 0, 90, 0.4))
  assert(angle(trace(storm, f, 1), m.last!.to) < 1e-6)
  assert(m.last!.earned?.includes(15))
})

test('Only late turns with enough shots flood the globe, and a boat must stay afloat', () => {
  assert.equal(tide(19, 19), 0)
  assert.equal(tide(26, 15), 0)
  const m = match(7, 0)
  m.turn = 19
  m.shots = 15
  assert(fire(m, 3, 0, 75, 0.38))
  assert.equal(m.sea, 18)
  assert(tide(23, 16) > m.sea)
  m.turn = 26
  m.sea = tide(26, 16)
  assert(m.sea > tide(23, 16))
  m.crew[1].at = place(-47, -13)
  assert(flooded(m.crew[1].at, m.sea))
  assert.equal(planWalk(m, place(-51, -12), 1), 'Boats stay on water')
  assert.equal(planWalk(m, place(-47, -12), 1, true), 'Already afloat')
  assert(apply(m, 0, { turn: 26, unit: 1, kind: 'hop', at: place(-47, -12) }, m.begins))
  assert(m.last!.earned?.includes(19))
  assert(m.last!.march!.path.every((p) => flooded(p, m.sea)))
  assert.equal(m.boats[0], 1)
})
