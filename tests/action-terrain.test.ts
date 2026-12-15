import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Canopy } from '../src/action/canopy'
import { excavation } from '../src/action/art'
import { continent } from '../src/action/land'
import { positionAt } from '../src/action/march'
import { terrain } from '../src/action/terrain'
import {
  angle,
  apply,
  hopRange,
  match,
  place,
  pitAt,
  planWalk,
  walkMs,
  type Pit,
} from '../src/action/rules'

test('Forest atlas locates rainforests, northern woodland and deserts on both hemispheres', () => {
  const grid = gunzipSync(readFileSync('src/action/canopy.bin'))
  assert.equal(grid.length, 640 * 320)
  const canopy = new Canopy(grid)
  for (const [lon, lat] of [
    [-65, -4],
    [21, -1],
    [114, 1],
  ])
    assert.ok(canopy.density(lon, lat) > 0.8)
  for (const [lon, lat] of [
    [-74, 49],
    [95, 60],
  ])
    assert.ok(canopy.density(lon, lat) > 0.45)
  for (const [lon, lat] of [
    [15, 24],
    [130, -25],
  ])
    assert.ok(canopy.density(lon, lat) < 0.05)
  assert.equal(canopy.density(-180, 62), canopy.density(180, 62))
})

function blockedRoute() {
  const game = match(7, 0)
  game.turn = 2
  game.crew[1].at = place(8, 22)
  game.holes = [{ at: place(16.5, 22), r: 0.065, deep: false, through: false, tool: 7, phase: 2.4 }]
  return game
}
const at = place(25, 22)
const order = { kind: 'hop' as const, turn: 2, unit: 1, at }
test('A detour stays on land, follows the rim and charges for the full path', () => {
  const game = blockedRoute()
  const from = game.crew[1].at
  const copy = structuredClone(game)
  assert(apply(game, 0, order, 0))
  assert(apply(copy, 0, order, 0))
  const route = game.last!.march!
  assert.deepEqual(route, copy.last!.march)
  assert(!route.bridge)
  assert(route.length > angle(from, at))
  assert.equal(game.spent, route.length)
  assert.equal(game.begins, route.ms)
  for (let t = 0; t < route.ms; t += 20) {
    const { p } = positionAt(route, t)
    assert(continent(p))
    assert(!pitAt(game, p))
  }
  assert(angle(positionAt(route, route.ms).p, at) < 1e-6)
})
test('Emergency bridge costs time and cannot extend movement or end in a crater', () => {
  const game = blockedRoute()
  const from = game.crew[1].at
  const direct = angle(from, at)
  game.spent = hopRange(1) - direct - 0.001
  assert.equal(typeof planWalk(game, game.holes[0].at, 1), 'string')
  assert.equal(typeof planWalk(game, place(26, 22), 1), 'string')
  assert(!apply(game, 0, order, game.until - walkMs(from, at)))
  assert(apply(game, 0, order, 0))
  const route = game.last!.march!
  assert(route.bridge)
  assert(route.ms > walkMs(from, at))
  assert(Math.abs(route.length - direct) < 1e-6)
  assert(pitAt(game, positionAt(route, route.ms / 2).p))
  assert(!pitAt(game, game.crew[1].at))
})
test('A crater before a sea crossing never grants free passage across water', () => {
  const game = blockedRoute()
  game.crew[1].at = place(8, 22)
  game.holes[0].at = place(8, 26)
  const across = place(8, 47)
  game.spent = hopRange(1) - angle(game.crew[1].at, across) - 0.001
  assert(continent(across))
  assert.match(String(planWalk(game, across, 1)), /Water/)
})
test('Identical walking distances take progressively longer over rougher ground', () => {
  let previous = 0
  for (const [lon, lat, kind] of [
    [-100, 36, 'Plains'],
    [6, 22, 'Sand'],
    [70, 55, 'Forest'],
    [16, 21, 'Hills'],
    [86, 28, 'Mountain'],
  ] as const) {
    const from = place(lon, lat)
    assert.equal(terrain(from), kind)
    const duration = walkMs(from, place(lon, lat + 0.9))
    assert(duration > previous, kind)
    previous = duration
  }
})
test('Crater meshes have planar floors of different widths and repeatable irregular rims', () => {
  const floor = (tool: number, phase: number) => {
    const pit: Pit = { at: [0, 0, 1], r: 0.1, depth: 0.14, deep: false, through: false, tool, phase }
    const mesh = excavation([pit])
    const v = mesh.getAttribute('position')
    const radii = []
    for (let i = 0; i < v.count; i++) {
      const radius = Math.hypot(v.getX(i), v.getY(i))
      assert(Number.isFinite(radius + v.getZ(i)))
      if (Math.abs(v.getZ(i) - 0.86) < 1e-6 && radius > 0.001) radii.push(radius)
    }
    mesh.dispose()
    assert(radii.length >= 96)
    return radii
  }
  const broad = floor(7, 2)
  assert.deepEqual(broad, floor(7, 2))
  assert.notDeepEqual(broad, floor(7, 3))
  assert(Math.max(...broad) > 2 * Math.max(...floor(2, 2)))
})
