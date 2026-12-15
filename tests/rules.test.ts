import test from 'node:test'
import assert from 'node:assert/strict'
import {
  game,
  tick,
  order,
  route,
  strength,
  era,
  position,
  END,
  type Game,
  type Side,
  type Order,
} from '../src/sim/game'
import { bot, styles } from '../src/sim/bot'
function advance(g: Game, n: number) {
  for (let j = 0; j < n; j++) tick(g)
}
function move(g: Game, side: Side, from: number, to: number, count: number) {
  assert.equal(order(g, side, { kind: 'move', from, to, count }), '')
}
test('equal openings and valid orders only', () => {
  const g = game()
  assert.deepEqual(strength(g, 0), strength(g, 1))
  const initial = structuredClone(g)
  const valid = { kind: 'move', from: 0, to: 3, count: 14 }
  for (const c of [
    null,
    {},
    'boom',
    { ...valid, from: 12 },
    { ...valid, to: 7 },
    { ...valid, count: 16 },
    { ...valid, count: -4 },
    { ...valid, count: 1.9 },
    { ...valid, to: '3' },
    { kind: 'block', id: 55 },
    { kind: 'fire', from: 0, nuke: true, target: { x: 1, y: 1 } },
    { kind: 'fire', from: 0, nuke: false, target: { x: NaN, y: 0 } },
    { kind: 'fire', from: 0, nuke: false, target: { x: 2, y: 0 } },
  ]) {
    assert.ok(order(g, 0, c as Order))
    assert.deepEqual(initial, g)
  }
  move(g, 0, 0, 3, 14)
  assert.ok(order(g, 0, { kind: 'move', from: 1, to: 4, count: 10 }))
  assert.equal(g.sites[0].units, 2)
  advance(g, 85)
  assert.equal(g.sites[3].owner, 0)
  assert.equal(g.sites[3].units, 5)
})
test('forced march, reinforcement and a route cut in transit', () => {
  const g = game()
  move(g, 0, 0, 2, 15)
  assert.deepEqual(route(g, 0, 0, 2), [0, 1, 2])
  assert.equal(g.armies[0].end, 94)
  assert.deepEqual(position(g.armies[0], 47), { x: 0, y: 1 })
  g.sites[1].owner = 1
  advance(g, 47)
  assert.equal(g.armies.length, 0)
  assert.equal(g.sites[1].units, 4)
  assert.deepEqual(route(g, 0, 0, 2), [])
})
test('fire scatters, suppresses, never takes HP, and penalizes friendly fire', () => {
  const g = game()
  order(g, 0, { kind: 'fire', from: 0, nuke: false, target: { x: 0, y: 1 } })
  advance(g, 30)
  assert.equal(g.sites[1].units, 9)
  assert.equal(g.sites[0].units, 18)
  assert.equal(g.sites[1].hp, 20)
  assert.equal(g.sites[1].stun, 62)
  assert.ok(order(g, 0, { kind: 'move', from: 1, to: 4, count: 4 }))
  advance(g, 10)
  assert.equal(g.sites[1].units, 9)
})
test('a moving formation can be led and hit', () => {
  const g = game()
  move(g, 0, 0, 3, 12)
  const p = position(g.armies[0], 32)
  assert.equal(order(g, 0, { kind: 'fire', from: 1, target: p, nuke: false }), '')
  advance(g, 33)
  assert.equal(g.armies[0].count, 6)
})
test('atomic cost and reflex window apply once', () => {
  const g = game()
  g.tick = 1800
  const c = { kind: 'fire', from: 0, nuke: true, target: { x: 4, y: 0 } } as const
  assert.equal(order(g, 0, c), '')
  assert.equal(g.sites[0].units, 7)
  assert.equal(g.shots[0].end, 1872)
  const block = { kind: 'block', id: g.shots[0].id } as const
  advance(g, 57)
  assert.ok(order(g, 1, block))
  tick(g)
  assert.equal(order(g, 1, block), '')
  assert.equal(g.players[1].fire, 1903)
  assert.equal(g.players[1].block, 2138)
  assert.ok(order(g, 1, block))
  advance(g, 220)
  assert.equal(g.sites[12].hp, 20)
  assert.ok(order(g, 0, c))
})
test('simultaneous mutual destruction and immutable results', () => {
  const g = game()
  for (const i of [1, 2, 13, 14]) g.sites[i].hp = 0
  for (const i of [0, 12]) {
    g.sites[i].hp = 4
    g.sites[i].units = 0
    g.sites[i].stun = 9999
  }
  g.sites[3].owner = 1
  g.sites[9].owner = 0
  move(g, 0, 9, 12, 8)
  move(g, 1, 3, 0, 8)
  advance(g, 100)
  assert.equal(g.result, -1)
  assert.equal(g.reason, 'Mutual destruction')
  assert.equal(g.tick, 47)
  assert.ok(g.sites[0].ruin)
  assert.ok(order(g, 0, { kind: 'block', id: 1 }))
})
test('simultaneous attackers cancel before resolving neutral defenders', () => {
  const g = game()
  g.sites[6].owner = 1
  g.sites[6].units = 16
  move(g, 0, 0, 3, 15)
  move(g, 1, 6, 3, 15)
  advance(g, 47)
  assert.equal(g.sites[3].owner, -1)
  assert.equal(g.sites[3].units, 9)
})
test('no change in flight at era boundary, atomic breach and reserve musters', () => {
  const g = game()
  g.tick = 1790
  g.sites[9].owner = 0
  g.sites[9].units = 30
  g.sites[12].units = 0
  g.sites[12].stun = 9999
  move(g, 0, 9, 12, 10)
  advance(g, 65)
  assert.equal(era(g.tick), 3)
  assert.ok(g.sites[12].ruin)
  const n = g.sites[13].units + g.sites[14].units
  advance(g, 25)
  assert.equal(g.sites[13].units + g.sites[14].units, n + 9)
})
test('time, draws, scoring and reproducible headless replays', () => {
  const draw = game()
  advance(draw, END)
  assert.equal(draw.result, -1)
  const g = game()
  g.sites[0].hp = 19
  advance(g, END)
  assert.equal(g.result, 1)
  function play() {
    const g = game(),
      a = bot(0, styles[2], 200),
      b = bot(1, styles[4], 333)
    for (let t = 0; t < END; t++) {
      a(g)
      b(g)
      tick(g)
    }
    assert.notEqual(g.result, null)
    return g
  }
  assert.deepEqual(play(), play())
})
test('a rejected close atomic target spends nothing', () => {
  const g = game()
  g.tick = 1800
  const copy = structuredClone(g)
  assert.ok(order(g, 0, { kind: 'fire', from: 0, target: { x: 0.01, y: 0.01 }, nuke: true }))
  assert.deepEqual(g, copy)
})
test('arrivals on the last tick resolve before scoring', () => {
  const g = game()
  g.tick = END - 46
  g.sites[9].owner = 0
  g.sites[9].units = 13
  g.sites[12].units = 0
  g.sites[12].stun = END + 1
  move(g, 0, 9, 12, 4)
  advance(g, 46)
  assert.equal(g.result, 0)
  assert.equal(g.sites[12].hp, 8)
})
test('an intact garrison deflects one attacker, suppression removes the bonus', () => {
  function clash(stun: number) {
    const g = game()
    g.sites[3].owner = 1
    g.sites[3].stun = stun
    move(g, 0, 0, 3, 15)
    advance(g, 47)
    return g.sites[3].units
  }
  assert.equal(clash(0), 5)
  assert.equal(clash(50), 6)
})
