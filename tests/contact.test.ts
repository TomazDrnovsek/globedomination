import test from 'node:test'
import assert from 'node:assert/strict'
import {
  game,
  order,
  position,
  strength,
  supply,
  tick,
  type Game,
  type Side,
  type Order,
} from '../src/sim/game'
import { CONTACT, PREP, GUARD, RELOAD, penalty, duration, surface } from '../src/sim/contact'

function advance(g: Game, n: number) {
  while (n-- > 0) tick(g)
}
function send(g: Game, side: Side, from: number, to: number, count: number) {
  assert.equal(order(g, side, { kind: 'move', from, to, count }), '')
}
function march(a = 14, b = 14) {
  const g = game()
  g.sites[3].owner = 1
  g.sites[3].units = 35
  send(g, 0, 0, 3, a)
  send(g, 1, 3, 0, b)
  return g
}
function collide(a = 14, b = 14) {
  const g = march(a, b)
  advance(g, 62)
  assert.equal(g.contacts.length, 1)
  return g
}
test('interior crossing holds both forces in place and conserves strength', () => {
  const g = march()
  advance(g, 61)
  assert.equal(g.contacts.length, 0)
  const before = strength(g, 0)
  tick(g)
  const b = g.contacts[0]
  assert.equal(g.armies.length, 0)
  assert.deepEqual(strength(g, 0), before)
  assert.deepEqual([b.x, b.y, b.start, b.end], [0.5, 0, 62, 62 + CONTACT])
  advance(g, CONTACT)
  assert.equal(g.reports[0].advance, -1)
  assert.equal(g.contacts.length, 0)
  assert.equal(g.armies.length, 2)
  for (const m of g.armies) {
    assert.ok(m.returning)
    assert.ok(Math.abs(position(m, g.tick).x - 0.5) < 0.01)
  }
  assert.ok(order(g, 0, { kind: 'withdraw', id: b.id }))
})
test('unbalanced fights allow a lone survivor to turn back and reach the previous site first', () => {
  const g = collide(1, 30),
    id = g.contacts[0].id
  assert.equal(order(g, 0, { kind: 'withdraw', id }), '')
  assert.ok(order(g, 0, { kind: 'withdraw', id }))
  advance(g, 14)
  assert.equal(g.reports[0].advance, 1)
  const [runner, pursuer] = g.armies
  assert.equal(runner.route.at(-1), 0)
  assert.ok(runner.end < pursuer.end)
  const n = g.sites[0].units
  advance(g, runner.end - g.tick)
  assert.equal(g.sites[0].units, n + 1 + 2) // one returnee and the 10s muster
  advance(g, pursuer.end - g.tick)
  assert.equal(g.armies.length, 0)
})
test('differing speeds and a multi-hop march meet inside the correct second leg', () => {
  const g = game()
  g.sites[3].owner = 0
  g.sites[6].owner = 1
  send(g, 0, 0, 6, 12)
  advance(g, 106)
  send(g, 1, 6, 3, 4)
  advance(g, 65)
  const b = g.contacts[0]
  assert.ok(Math.abs(b.x - (1 + 133 / 213)) < 1e-10)
  assert.deepEqual(
    b.teams.map((t) => t.back),
    [3, 6],
  )
  g.sites[3].owner = 1
  assert.ok(order(g, 0, { kind: 'withdraw', id: b.id }))
  assert.equal(order(g, 1, { kind: 'withdraw', id: b.id }), '')
  advance(g, 14)
  assert.deepEqual(g.armies[0].route, [3, 6])
  assert.ok(Math.abs(position(g.armies[0], g.tick).x - b.x) < 0.01)
})
test('air transports, same direction columns and unrelated links never start a road fight', () => {
  const g = game()
  g.sites[3].owner = 1
  send(g, 0, 0, 3, 5)
  assert.equal(order(g, 1, { kind: 'move', air: true, from: 12, to: 6, count: 10 }), '')
  advance(g, 10)
  send(g, 0, 0, 3, 7)
  advance(g, 100)
  assert.deepEqual(g.contacts, [])
  assert.deepEqual(g.reports, [])
})
test('reinforcement joins a held edge once. A global strike hits both columns but no base HP', () => {
  const g = march()
  advance(g, 10)
  send(g, 0, 0, 3, 2)
  advance(g, 62)
  assert.equal(g.contacts[0].teams[0].army.count, 16)
  assert.equal(g.armies.length, 0)
  assert.equal(
    order(g, 1, { kind: 'fire', from: 12, nuke: false, target: { x: 0.5, y: 0 } }),
    'Beyond range',
  )
  advance(g, 22)
  assert.equal(order(g, 0, { kind: 'fire', from: 0, nuke: false, target: { x: 0.5, y: 0 } }), '')
  advance(g, 70)
  assert.deepEqual(
    g.contacts[0].teams.map((s) => s.army.count),
    [7, 6],
  )
  assert.equal(g.sites[0].hp, 20)
  assert.deepEqual(g.events.at(-1)?.losses, [9, 8, 0])
})
test('barrage is limited by inventory and travel time and never spends map points', () => {
  const g = collide(),
    b = g.contacts[0],
    shot = { kind: 'barrage' as const, id: b.id }
  assert.ok(order(g, 0, shot))
  advance(g, PREP)
  const before = structuredClone(g)
  for (const c of [
    { ...shot, id: NaN },
    { kind: 'dash', id: b.id },
    { kind: 'deflect', id: b.id, shot: Infinity },
  ])
    assert.ok(order(g, 0, c as Order))
  assert.deepEqual(g, before)
  assert.equal(order(g, 0, shot), '')
  assert.ok(order(g, 0, shot))
  assert.deepEqual(g.players, before.players)
  advance(g, 8)
  assert.equal(order(g, 0, shot), '')
  advance(g, 9)
  assert.ok(order(g, 0, shot))
  advance(g, RELOAD - 17)
  assert.equal(b.teams[0].ammo, 1)
  advance(g, b.end - g.tick - 1)
  assert.ok(order(g, 0, shot))
  tick(g)
  assert.equal(g.reports[0].scores[0], 2)
  assert.ok(order(g, 0, shot))
})
test('both sides fire, only hostile live shots can be blocked once, independent of HQ', () => {
  const g = collide(),
    b = g.contacts[0],
    id = b.id
  advance(g, PREP)
  for (const side of [0, 1] as const) assert.equal(order(g, side, { kind: 'barrage', id }), '')
  const cmd = { kind: 'deflect' as const, id, shot: b.rounds[0].id }
  assert.ok(order(g, 0, cmd))
  assert.equal(order(g, 1, cmd), '')
  assert.ok(order(g, 1, cmd))
  assert.equal(g.players[1].block, 0)
  advance(g, 8)
  assert.equal(order(g, 0, { kind: 'barrage', id }), '')
  const next = { ...cmd, shot: b.rounds[2].id }
  assert.ok(order(g, 1, next))
  advance(g, GUARD - 8)
  assert.equal(order(g, 1, next), '')
  advance(g, duration(b.terrain) - GUARD)
  assert.deepEqual(
    b.teams.map((x) => x.score),
    [0, 1],
  )
  assert.ok(order(g, 0, { ...cmd, shot: b.rounds[1].id }))
})
test('terrain is symmetric and slows crossings on ridges and open water', () => {
  const types = new Set()
  for (let f = 0; f < 6; f++)
    for (let i = 0; i < 12; i++)
      for (let t = 0; t <= 256; t += 8) {
        const kind = surface(f, i, i + 3, t / 256)
        types.add(kind)
        assert.equal(kind, surface(f, i + 3, i, 1 - t / 256))
      }
  assert.equal(types.size, 3)
  assert.ok(duration('land') < duration('ridge') && duration('ridge') < duration('coast'))
})
test('barrage can flip a close fight but cannot destroy a larger squad', () => {
  for (const [a, d, expected] of [
    [10, 12, 0],
    [1, 30, 1],
    [1, 1, 0],
  ]) {
    const g = collide(a, d)
    advance(g, CONTACT - 1)
    g.contacts[0].teams[0].score = 4
    const copy = structuredClone(g)
    tick(g)
    tick(copy)
    assert.deepEqual(g, copy)
    assert.equal(g.reports[0].advance, expected)
    assert.deepEqual(g.reports[0].left, [a, d - penalty(d, 4)])
    assert.ok(penalty(d, 100) <= d / 4)
  }
})
test('two lanes resolve separately and a global intercept needs no site', () => {
  const g = march()
  g.sites[4].owner = 1
  advance(g, 10)
  send(g, 0, 1, 4, 10)
  send(g, 1, 4, 1, 4)
  advance(g, 70)
  assert.equal(g.contacts.length, 2)
  const id = g.contacts[1].id
  assert.equal(order(g, 1, { kind: 'withdraw', id }), '')
  assert.equal(order(g, 1, { kind: 'fire', from: 12, target: { x: 3, y: 0 }, nuke: false }), '')
  advance(g, 21)
  assert.equal(order(g, 0, { kind: 'block', id: g.shots[0].id }), '')
  assert.equal(g.contacts.length, 1)
  assert.notEqual(g.contacts[0].id, id)
})
test('skirmish time is bounded by the match clock', () => {
  const g = game(0, 69)
  g.sites[3].owner = 1
  supply(g)
  send(g, 0, 0, 3, 6)
  send(g, 1, 3, 0, 2)
  advance(g, 62)
  assert.equal(g.contacts[0].end, 69)
  advance(g, 12)
  assert.equal(g.tick, 69)
  assert.notEqual(g.result, null)
})

test('a simultaneous impact exactly at the deadline scores for both teams before release', () => {
  const g = collide()
  const b = g.contacts[0]
  advance(g, CONTACT - duration(b.terrain))
  for (const side of [0, 1] as const) assert.equal(order(g, side, { kind: 'barrage', id: b.id }), '')
  advance(g, duration(b.terrain))
  assert.equal(g.contacts.length, 0)
  assert.deepEqual(g.reports[0].scores, [1, 1])
  assert.deepEqual(g.reports[0].left, [14, 14])
  assert.equal(g.reports[0].advance, -1)
})
