import test from 'node:test'
import assert from 'node:assert/strict'
import { game, order, tick, type Game, type Order, type Side } from '../src/sim/game'
import { claim, remaining, cardDelay, type Medal } from '../src/sim/medals'
import { bot } from '../src/sim/bot'

function advance(g: Game, ticks: number) {
  while (ticks-- > 0) tick(g)
}
function arrive(g: Game, side: Side, from: number, to: number, count = 14, air = false) {
  assert.equal(order(g, side, { kind: 'move', from, to, count, air }), '')
  advance(g, g.armies.at(-1)!.end - g.tick)
}
const ids = (g: Game) => g.claims.map((c) => c.id)

test('first capture wins a single card, saved through a snapshot and reset per duel', () => {
  const g = game()
  arrive(g, 0, 1, 4)
  arrive(g, 1, 13, 10)
  assert.deepEqual(ids(g), ['depot'])
  const copy: Game = JSON.parse(JSON.stringify(g))
  const card = { kind: 'card', id: 'depot' } as const
  assert.ok(order(copy, 1, card))
  copy.players[0].points = 3
  assert.ok(order(copy, 0, card))
  copy.players[0].points = 1
  assert.equal(order(copy, 0, card), '')
  assert.equal(copy.players[0].points, 2)
  advance(copy, cardDelay)
  assert.ok(order(copy, 0, card))
  assert.deepEqual(ids(game()), [])
})
test('same-tick depot captures leave the medal open for both teams', () => {
  const g = game()
  for (const side of [0, 1] as const) {
    assert.equal(
      order(g, side, { kind: 'move', from: side ? 13 : 1, to: side ? 10 : 4, count: 14, air: true }),
      '',
    )
  }
  advance(g, 85)
  assert.deepEqual(ids(g), [])
})
test('airlift, connected relay, high ground and recovery have priority over overlapping awards', () => {
  const g = game()
  arrive(g, 0, 1, 7, 9, true)
  assert.deepEqual(ids(g), ['bridgehead'])
  arrive(g, 0, 1, 4, 9)
  assert.deepEqual(ids(g), ['bridgehead', 'lifeline'])
  arrive(g, 0, 2, 5)
  assert.equal(ids(g).at(-1), 'ridge')
  const h = game()
  arrive(h, 0, 1, 4)
  arrive(h, 0, 4, 7, 7)
  assert.equal(ids(h).at(-1), 'relay')
})
test('card commands reject forgeries, stale owners, overflow and suppressed or cut-off sites without consumption', () => {
  const g = game()
  arrive(g, 0, 0, 3)
  assert.deepEqual(ids(g), ['forest'])
  const play = (site?: number, id: Medal = 'forest') => order(g, 0, { kind: 'card', id, site })
  const initial = structuredClone(g)
  for (const site of [undefined, 99, 13, 8, -1, NaN, 1.1, '1' as unknown as number])
    assert.ok(play(site))
  for (const id of ['intercept', '__proto__', null, {}]) assert.ok(play(1, id as Medal))
  assert.deepEqual(g, initial)
  const s = g.sites[3]
  s.supplied = false
  assert.ok(play(3))
  s.supplied = true
  s.stun = g.tick + 1
  assert.ok(play(3))
  s.stun = 0
  s.units = 40
  assert.ok(play(3))
  s.units = 39
  assert.equal(play(3), '')
  assert.equal(s.units, 42)
  assert.equal(g.claims[0].site, 3)
  g.result = 0
  assert.ok(order(g, 0, { kind: 'card', id: 'forest' }))
})
test('armor, strike and intercept cards respect ceilings and exact per-side cooldowns', () => {
  const g = game()
  claim(g, 0, 'cover')
  claim(g, 1, 'hold')
  g.sites[12].fort = 6
  assert.ok(order(g, 1, { kind: 'card', id: 'hold', site: 12 }))
  g.sites[12].fort = 5
  assert.equal(order(g, 1, { kind: 'card', id: 'hold', site: 12 }), '')
  assert.equal(g.sites[12].fort, 9)
  assert.equal(remaining(g, 1), 120)
  assert.equal(remaining(g, 0), 0)
  assert.equal(order(g, 0, { kind: 'card', id: 'cover', site: 1 }), '')
  tick(g)
  claim(g, 0, 'intercept')
  const reload = { kind: 'card', id: 'intercept' } as const
  advance(g, 118)
  g.players[0].fire = 229
  assert.ok(order(g, 0, reload))
  tick(g)
  assert.equal(order(g, 0, reload), '')
  assert.equal(g.players[0].fire, 179)
  claim(g, 0, 'precision')
  advance(g, cardDelay)
  const defense: Order = { kind: 'card', id: 'precision' }
  assert.ok(order(g, 0, defense))
  g.players[0].block = g.tick + 15
  assert.equal(order(g, 0, defense), '')
  assert.equal(g.players[0].block, g.tick)
})
test('real intercept and accurate impacts earn their own rewards', () => {
  const g = game()
  g.sites[7].owner = 0
  g.sites[7].supplied = true
  const fire = () => order(g, 0, { kind: 'fire', from: 7, target: { x: 4, y: 1 }, nuke: false })
  assert.equal(fire(), '')
  assert.equal(order(g, 1, { kind: 'block', id: g.shots[0].id }), '')
  assert.deepEqual(ids(g), ['intercept'])
  advance(g, 230)
  assert.equal(fire(), '')
  advance(g, 85)
  assert.deepEqual(ids(g), ['intercept', 'precision'])
})
test('a base can earn a defense medal, fall and award the rival a breach', () => {
  const g = game()
  Object.assign(g.sites[3], { owner: 1, units: 42 })
  g.sites[0].units = 0
  arrive(g, 1, 3, 0, 8)
  assert.deepEqual(ids(g), ['hold'])
  arrive(g, 1, 3, 0)
  assert.deepEqual(ids(g), ['hold', 'breach'])
})
test('bot spends only its own earned cards using the same clock', () => {
  const g = game()
  claim(g, 1, 'forest')
  claim(g, 0, 'depot')
  const ai = bot(1, 'flank', 35)
  for (let i = 0; i < 70; i++) {
    ai(g)
    tick(g)
  }
  assert.ok(g.claims[0].used)
  assert.equal(g.claims[1].used, undefined)
})
test('a Barrage block and a later winning score grant separate achievements', () => {
  const g = game()
  Object.assign(g.sites[3], { owner: 1, units: 35 })
  for (const side of [0, 1] as const) {
    assert.equal(order(g, side, { kind: 'move', from: side ? 3 : 0, to: side ? 0 : 3, count: 14 }), '')
  }
  advance(g, 82)
  const contact = g.contacts[0]
  for (const side of [0, 1] as const)
    assert.equal(order(g, side, { kind: 'barrage', id: contact.id }), '')
  assert.equal(order(g, 0, { kind: 'deflect', id: contact.id, shot: contact.rounds[1].id }), '')
  advance(g, contact.end - g.tick)
  assert.deepEqual(ids(g), ['block', 'advance'])
  assert.ok(g.claims.every((c) => c.side === 0))
})
