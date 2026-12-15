import test from 'node:test'
import assert from 'node:assert/strict'
import {
  game,
  tick,
  order,
  route,
  strength,
  supply,
  guard,
  atomicReady,
  lead,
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
test('the match clock scales independently of tick speed and is fixed after time expires', () => {
  assert.equal(game().limit, END)
  for (const limit of [600, END, 6000, 12000]) {
    const g = game(0, limit)
    advance(g, limit - 1)
    assert.equal(g.result, null)
    tick(g)
    assert.equal(g.result, -1)
    tick(g)
    assert.equal(g.tick, limit)
  }
  for (const invalid of [-1, 0, 1.5, NaN, Infinity]) assert.throws(() => game(0, invalid), RangeError)
})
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
    { ...valid, count: 18 },
    { ...valid, count: -4 },
    { ...valid, count: 1.9 },
    { ...valid, to: '3' },
    { kind: 'block', id: 55 },
    { kind: 'fire', from: 0, nuke: true, target: { x: 1, y: 1 } },
    { kind: 'fire', from: 0, nuke: false, target: { x: NaN, y: 0 } },
    { kind: 'fire', from: 0, nuke: false, target: { x: 3, y: 0 } },
  ]) {
    assert.ok(order(g, 0, c as Order))
    assert.deepEqual(initial, g)
  }
  move(g, 0, 0, 3, 14)
  assert.ok(order(g, 0, { kind: 'move', from: 1, to: 4, count: 10 }))
  assert.equal(g.sites[0].units, 4)
  advance(g, 96)
  assert.equal(g.sites[3].owner, 0)
  assert.equal(g.sites[3].units, 8)
})
test('supplied friendly travel discount replaces forced march only on linked legs', () => {
  const g = game()
  assert.equal(travel(g, [0, 1], 11)[0], 67)
  assert.equal(travel(g, [0, 1], 17)[0], 67)
  g.sites[1].supplied = false
  assert.equal(travel(g, [0, 1], 11)[0], 96)
  assert.equal(travel(g, [0, 1], 17)[0], 82)
  assert.equal(travel(g, [0, 1], 17, true)[0], 85)
})
test('forced march, reinforcement and a route cut in transit', () => {
  const g = game()
  move(g, 0, 0, 2, 17)
  assert.deepEqual(route(g, 0, 0, 2), [0, 1, 2])
  assert.equal(g.armies[0].end, 134)
  assert.deepEqual(position(g.armies[0], 67), { x: 0, y: 1 })
  g.sites[1].owner = 1
  advance(g, 67)
  assert.equal(g.armies.length, 0)
  // 18 defenders + 2 recruits lose 14 of the 17 attackers to even trades.
  assert.equal(g.sites[1].units, 6)
  assert.deepEqual(route(g, 0, 0, 2), [])
})
test('direct strikes chip structures, scatter, suppress and penalize friendly fire', () => {
  const g = game()
  order(g, 0, { kind: 'fire', from: 0, nuke: false, target: { x: 0, y: 1 } })
  advance(g, 45)
  assert.equal(g.sites[1].units, 8)
  assert.equal(g.sites[0].units, 21)
  assert.equal(g.sites[1].hp, 17)
  assert.deepEqual(g.events.at(-1)?.structural, [3, 0])
  assert.equal(g.sites[1].stun, 101)
  assert.ok(order(g, 0, { kind: 'move', from: 1, to: 4, count: 4 }))
  advance(g, 10)
  assert.equal(g.sites[1].units, 8)
})
test('a moving formation can be led and hit', () => {
  const g = game()
  move(g, 0, 0, 3, 12)
  const p = position(g.armies[0], 46)
  assert.equal(order(g, 0, { kind: 'fire', from: 1, target: p, nuke: false }), '')
  advance(g, 46)
  assert.equal(g.armies[0].count, 5)
})
test('atomic cost and reflex window apply once', () => {
  const g = game()
  g.sites[4].owner = g.sites[7].owner = 0
  supply(g)
  const c = { kind: 'fire', from: 0, nuke: true, target: { x: 4, y: 0 } } as const
  assert.equal(order(g, 0, c), '')
  assert.equal(g.sites[0].units, 9)
  assert.equal(g.shots[0].end, 95)
  const block = { kind: 'block', id: g.shots[0].id } as const
  advance(g, 70)
  assert.ok(order(g, 1, block))
  tick(g)
  assert.equal(order(g, 1, block), '')
  assert.equal(g.players[1].fire, 136)
  assert.equal(g.players[1].block, 421)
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
  move(g, 0, 9, 12, 4)
  move(g, 1, 3, 0, 4)
  advance(g, 100)
  assert.equal(g.result, -1)
  assert.equal(g.reason, 'Mutual destruction')
  assert.equal(g.tick, 96)
  assert.ok(g.sites[0].ruin)
  assert.ok(order(g, 0, { kind: 'block', id: 1 }))
})
test('simultaneous attackers cancel before resolving neutral defenders', () => {
  const g = game()
  g.sites[6].owner = 1
  g.sites[6].units = 18
  move(g, 0, 0, 3, 15)
  move(g, 1, 6, 3, 15)
  advance(g, 96)
  assert.equal(g.sites[3].owner, -1)
  assert.equal(g.sites[3].units, 6)
})
test('overrunning a base and reserve musters', () => {
  const g = game()
  g.tick = 1
  g.sites[9].owner = 0
  g.sites[9].units = 30
  g.sites[12].units = 0
  g.sites[12].stun = 9999
  move(g, 0, 9, 12, 10)
  advance(g, 96)
  assert.ok(g.sites[12].ruin)
  const n = g.sites[13].units + g.sites[14].units
  advance(g, 25)
  assert.equal(g.sites[13].units + g.sites[14].units, n + 6)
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
  g.sites[4].owner = g.sites[7].owner = 0
  supply(g)
  const copy = structuredClone(g)
  assert.ok(order(g, 0, { kind: 'fire', from: 0, target: { x: 0.01, y: 0.01 }, nuke: true }))
  assert.deepEqual(g, copy)
})
test('arrivals on the last tick resolve before scoring', () => {
  const g = game()
  g.tick = END - 96
  g.sites[9].owner = 0
  g.sites[9].units = 13
  g.sites[12].units = 0
  g.sites[12].stun = END + 1
  move(g, 0, 9, 12, 4)
  advance(g, 96)
  assert.equal(g.result, 0)
  assert.equal(g.sites[12].hp, 8)
})
test('an intact garrison deflects one attacker, suppression removes the bonus', () => {
  function clash(stun: number) {
    const g = game()
    g.sites[3].owner = 1
    g.sites[3].stun = stun
    move(g, 0, 0, 3, 15)
    advance(g, 96)
    return g.sites[3].units
  }
  assert.equal(clash(0), 8)
  assert.equal(clash(130), 9)
})
test('orders are bankable but capped, a rejected order cannot spend them', () => {
  const g = game()
  move(g, 0, 0, 3, 14)
  advance(g, 10)
  move(g, 0, 1, 4, 14)
  assert.equal(g.players[0].points, 0)
  advance(g, 69)
  assert.ok(order(g, 0, { kind: 'fort', from: 2 }))
  tick(g)
  assert.equal(g.players[0].points, 1)
  assert.equal(order(g, 0, { kind: 'fort', from: 2 }), '')
  assert.equal(g.sites[2].fort, 9)
  advance(g, 320)
  assert.equal(g.players[0].points, 3)
  assert.ok(order(g, 0, { kind: 'fort', from: 2 }))
  assert.equal(g.players[0].points, 3)
})
test('unlinked relay cannot authorize atomic orders, build or recruit', () => {
  const g = game()
  const drop = { kind: 'move', air: true, from: 1, to: 7, count: 14 } as const
  assert.ok(order(g, 0, { ...drop, to: 12 }))
  assert.ok(order(g, 0, { ...drop, count: 17 }))
  assert.equal(order(g, 0, drop), '')
  assert.equal(g.players[0].points, 0)
  advance(g, 160)
  assert.equal(g.sites[7].units, 8)
  assert.equal(g.sites[7].supplied, false)
  assert.ok(!atomicReady(g, 0))
  assert.ok(order(g, 0, { kind: 'fort', from: 7 }))
  move(g, 0, 0, 3, 16)
  advance(g, 96)
  assert.ok(atomicReady(g, 0))
  g.sites[3].owner = 1
  supply(g)
  assert.ok(!g.sites[7].supplied)
})
test('actual terrain modifies travel, guards, recruitment and blast losses', () => {
  const g = game()
  move(g, 0, 2, 5, 14)
  assert.equal(g.armies[0].end, 125)
  advance(g, 125)
  assert.equal(guard(g, 5), 4)
  move(g, 0, 1, 4, 14)
  advance(g, 125)
  assert.equal(g.sites[4].units, 10)
  const fire = (to: number) => {
    const g = game()
    assert.equal(order(g, 0, { kind: 'fire', from: 0, target: { x: 1, y: to }, nuke: false }), '')
    advance(g, 50)
    return g.sites[3 + to].units
  }
  assert.ok(fire(0) > fire(1))
})
test('when integrity ties, only connected sites score', () => {
  const g = game()
  g.sites[7].owner = 1
  supply(g)
  assert.equal(lead(g), 0)
  g.sites[3].owner = 0
  supply(g)
  g.tick = END - 1
  tick(g)
  assert.equal(g.result, 0)
  assert.equal(g.reason, 'Time · supplied sites')
})

test('guard tiers reward reserves up to eighteen and disappear under suppression', () => {
  const g = game()
  for (const [units, bonus] of [
    [5, 0],
    [6, 1],
    [11, 1],
    [12, 2],
    [17, 2],
    [18, 3],
    [42, 3],
  ]) {
    g.sites[0].units = units
    assert.equal(guard(g, 0), bonus)
  }
  g.sites[0].stun = 1
  assert.equal(guard(g, 0), 0)
})

test('precision damage cannot replace the last ground breach', () => {
  const g = game()
  g.sites[4].owner = g.sites[7].owner = 0
  g.sites[12].hp = 4
  supply(g)
  assert.equal(order(g, 0, { kind: 'fire', from: 0, target: { x: 4, y: 0 }, nuke: true }), '')
  advance(g, 95)
  assert.equal(g.sites[12].hp, 1)
  assert.equal(g.sites[12].owner, 1)
  assert.equal(g.sites[12].ruin, false)
})
import { travel } from '../src/sim/game'
import { crossing } from '../src/sim/terrain'
test('mountain chains slow real ground links both ways and air skips them', () => {
  for (const [front, a, b, belt] of [
    [0, 3, 4, 'Alps'],
    [2, 1, 4, 'Himalayas'],
    [4, 3, 6, 'Andes'],
    [1, 1, 4, 'Rockies'],
  ] as const) {
    const g = game(front),
      pass = crossing(front, a, b)
    assert.equal(pass.belt, belt)
    assert.ok(pass.ticks > 0)
    assert.deepEqual(pass, crossing(front, b, a))
    assert.equal(travel(g, [a, b], 3)[0], (front === 0 ? 96 : 125) + pass.ticks)
    assert.equal(travel(g, [a, b], 3, true)[0], 85)
  }
})
