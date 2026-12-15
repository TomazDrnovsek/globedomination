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
import { CONTACT, PREP, WIDTH, STEP, fieldPos, penalty, MAG, RELOAD, coverZ } from '../src/sim/contact'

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
  advance(g, 48)
  assert.equal(g.contacts.length, 1)
  return g
}
test('interior crossing holds both forces in place and conserves strength', () => {
  const g = march()
  advance(g, 47)
  assert.equal(g.contacts.length, 0)
  const before = strength(g, 0)
  tick(g)
  const b = g.contacts[0]
  assert.equal(g.armies.length, 0)
  assert.deepEqual(strength(g, 0), before)
  assert.deepEqual([b.x, b.y, b.start, b.end], [0.5, 0, 48, 48 + CONTACT])
  advance(g, CONTACT)
  assert.equal(g.reports[0].advance, -1)
  assert.equal(g.contacts.length, 0)
  assert.equal(g.armies.length, 2)
  for (const m of g.armies) {
    assert.ok(m.returning)
    assert.deepEqual(position(m, g.tick), { x: 0.5, y: 0 })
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
  assert.equal(g.sites[0].units, n + 1)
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
  advance(g, 36)
  const b = g.contacts[0]
  assert.ok(Math.abs(b.x - (1 + 106 / 166)) < 1e-10)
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
  advance(g, 48)
  assert.equal(g.contacts[0].teams[0].army.count, 16)
  assert.equal(g.armies.length, 0)
  assert.equal(
    order(g, 1, { kind: 'fire', from: 12, nuke: false, target: { x: 0.5, y: 0 } }),
    'Beyond range',
  )
  advance(g, 22)
  assert.equal(order(g, 0, { kind: 'fire', from: 0, nuke: false, target: { x: 0.5, y: 0 } }), '')
  advance(g, 40)
  assert.deepEqual(
    g.contacts[0].teams.map((s) => s.army.count),
    [7, 6],
  )
  assert.equal(g.sites[0].hp, 20)
  assert.deepEqual(g.events.at(-1)?.losses, [9, 8, 0])
})
test('reject forged, duplicate and out-of-bounds inputs without spending orders', () => {
  const g = collide(),
    id = g.contacts[0].id
  const dash = { kind: 'dash' as const, id, dx: 1, dz: 0 }
  const before = structuredClone(g)
  for (const cmd of [
    { ...dash, id: id + 1 },
    { ...dash, dz: NaN },
    { ...dash, dx: 0 },
    { ...dash, dx: 2 },
    { ...dash, dx: '1' },
    { kind: 'lob', id, z: 1, held: 5 },
  ]) {
    assert.ok(order(g, 0, cmd as Order))
  }
  assert.deepEqual(g, before)
  assert.equal(order(g, 0, dash), '')
  assert.ok(order(g, 0, dash))
  assert.deepEqual(g.players, before.players)
  advance(g, CONTACT)
  assert.ok(order(g, 0, dash))
})
test('damage flips a close fight with deterministic replay but cannot erase a column', () => {
  for (const [a, d, expected] of [
    [10, 12, 0],
    [1, 30, 1],
    [1, 1, 0],
  ]) {
    const g = collide(a, d),
      b = g.contacts[0]
    const copy = structuredClone(g)
    for (const state of [g, copy])
      while (state.contacts.length) {
        order(state, 0, { kind: 'burst', id: b.id, z: 0, h: 1.55 })
        tick(state)
      }
    assert.deepEqual(g, copy)
    const result = g.reports[0]
    assert.equal(result.advance, expected)
    assert.ok(result.scores[0] >= 48)
    assert.deepEqual(result.left, [a, d - Math.floor(d / 4)])
    assert.equal(g.armies.length, 2)
  }
  for (let n = 1; n < 80; n++) assert.ok(penalty(n, 100) <= n / 4)
})
test('validate aim, travel, reload and simultaneous hits', () => {
  const g = collide(),
    b = g.contacts[0]
  const shot = { kind: 'burst' as const, id: b.id, z: 0, h: 1.5 }
  advance(g, PREP)
  for (const cmd of [
    { ...shot, z: -17 },
    { ...shot, h: NaN },
    { ...shot, z: Infinity },
    { ...shot, h: 7 },
  ]) {
    assert.ok(order(g, 0, cmd))
  }
  for (let i = 0; i < MAG; i++) {
    for (const side of [0, 1] as const) {
      assert.equal(order(g, side, shot), '')
      assert.ok(order(g, side, shot))
      assert.equal(b.teams[side].score, i * 6)
    }
    advance(g, 3)
  }
  assert.equal(b.teams[0].ready - g.tick, RELOAD - 3)
  assert.ok(order(g, 0, shot))
  advance(g, RELOAD - 3)
  assert.equal(order(g, 0, { ...shot, h: 5 }), '')
  advance(g, b.end - g.tick)
  assert.deepEqual(g.reports[0].scores, [48, 48])
  assert.equal(g.reports[0].advance, -1)
})
test('cover stops shots, thrown grenades clear it and a dodge can avoid the blast', () => {
  for (const dodge of [true, false]) {
    const g = collide(),
      b = g.contacts[0],
      z = coverZ[0]
    b.teams.forEach((c) => (c.z = z))
    advance(g, PREP)
    const shot = { kind: 'grenade' as const, id: b.id, z, h: 1.5 }
    assert.equal(order(g, 0, { ...shot, kind: 'burst' }), '')
    assert.ok(b.shots[0].blocked)
    assert.equal(order(g, 0, shot), '')
    assert.ok(order(g, 0, shot))
    advance(g, 5)
    assert.equal(b.teams[0].score, 0)
    if (dodge) {
      assert.equal(order(g, 1, { kind: 'dash', id: b.id, dx: 0, dz: 1 }), '')
      advance(g, 3)
      assert.equal(order(g, 1, { kind: 'run', id: b.id, dx: 0, dz: 1 }), '')
      advance(g, 5)
    } else advance(g, 8)
    assert.equal(b.teams[0].score, dodge ? 0 : 18)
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
  const g = game(0, 55)
  g.sites[3].owner = 1
  supply(g)
  send(g, 0, 0, 3, 6)
  send(g, 1, 3, 0, 2)
  advance(g, 48)
  assert.equal(g.contacts[0].end, 55)
  advance(g, 12)
  assert.equal(g.tick, 55)
  assert.notEqual(g.result, null)
})

test('steering is normalized, stops on lost input and never crosses bounds', () => {
  const g = collide(),
    b = g.contacts[0],
    id = b.id,
    col = b.teams[0]
  const run = { kind: 'run' as const, id, dx: -1, dz: 1 }
  for (const dx of [1.01, Infinity, NaN]) assert.ok(order(g, 0, { ...run, dx }))
  assert.equal(order(g, 0, run), '')
  advance(g, 10)
  const pos = fieldPos(col, g.tick)
  assert.ok(Math.abs(Math.hypot(pos.x - 9, pos.z) - STEP * 10) < 1e-8)
  assert.deepEqual(fieldPos(col, g.tick + 2), fieldPos(col, g.tick + 200))
  advance(g, 2)
  assert.equal(order(g, 0, { ...run, dx: 0, dz: 0 }), '')
  const at = fieldPos(col, g.tick)
  advance(g, 3)
  assert.deepEqual(fieldPos(col, g.tick), at)
  assert.equal(order(g, 0, { kind: 'dash', id, dx: 0, dz: 1 }), '')
  advance(g, 4)
  assert.ok(fieldPos(col, g.tick).z > at.z)
  advance(g, 4)
  assert.equal(order(g, 0, { kind: 'run', id, dx: 0, dz: 1 }), '')
  advance(g, 10)
  assert.equal(fieldPos(col, g.tick).z, WIDTH)
  assert.ok(order(g, 0, { kind: 'dash', id, dx: 1, dz: 0 }))
})
