import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeEarth } from '../src/render/earth'
import { paintFaces } from '../src/action/landscape'
import { Canopy } from '../src/action/canopy'
import { Vector3 } from 'three'
import { sculpture } from '../src/action/sculptures'
import { excavation } from '../src/action/art'
import { continent } from '../src/action/land'
import { positionAt } from '../src/action/march'
import { terrain } from '../src/action/terrain'
import {
  angle,
  carve,
  apply,
  hopRange,
  match,
  place,
  pitAt,
  planWalk,
  walkMs,
  type Pit,
} from '../src/action/rules'

test('Action strips every border texel and shader pass, preserving rivers and Strategy', async (t) => {
  const file = readFileSync('public/earth.bin')
  t.mock.method(globalThis, 'fetch', async () => new Response(file))
  const action = await makeEarth('action')
  const strategy = await makeEarth()
  const original = strategy.uniforms.detail.value.image.data!
  const rivers = action.uniforms.detail.value.image.data!
  assert(original.some((v) => v < 128))
  assert(original.some((v) => v > 128))
  assert(rivers.every((v, i) => v === Math.max(128, original[i])))
  const canopy = new Canopy(gunzipSync(readFileSync('src/action/canopy.bin')))
  paintFaces(action.earth.material, action.geo, canopy)
  const shader = action.earth.material.fragmentShader
  assert(!shader.includes('cartography'))
  assert.match(shader, /float river=/)
  assert.match(shader, /float mountain=/)
  assert.match(shader, /waveBand\(/)
  assert(rivers.every((v) => v >= 128))
  assert.match(strategy.earth.material.fragmentShader, /edge\(-cartography/)
})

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
  // Visually dense Amazon and Congo cells previously used unrelated noise.
  for (const [x, y] of [
    [-65, -4],
    [-60, -5],
    [-62, -5],
    [21, -1],
    [114, 1],
  ]) {
    assert.equal(terrain(place(x, y)), 'Forest')
  }
  assert.equal(terrain(place(-100, 36)), 'Plains')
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
    [-65, -4, 'Forest'],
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

test('Nearby hits grow one basin, even when a new rim links two earlier pits', () => {
  const game = match(7, 0)
  carve(game, place(-73, -10), 0)
  const start = { ...game.holes[0] }
  carve(game, start.at, 7)
  const next = game.holes[0]
  assert.equal(game.holes.length, 1)
  assert(next.r > start.r && next.depth! > start.depth!)
  assert.deepEqual(next.at, start.at)
  carve(game, place(-45, -10), 0)
  assert.equal(game.holes.length, 2)
  carve(game, place(-59, -10), 0)
  assert.equal(game.holes.length, 1)
  assert(game.holes[0].r > next.r && game.holes[0].depth! > next.depth!)
  carve(game, place(110, 45), 1)
  assert.equal(game.holes.length, 2)
})

test('Growth at either mouth absorbs adjacent floors and keeps a matched tunnel', () => {
  const game = match(7, 0)
  carve(game, place(2, 0), 0)
  carve(game, place(-181, 0), 5)
  assert(carve(game, place(0, 0), 16))
  const width = game.holes[0].r
  carve(game, place(201, 0), 0)
  assert.equal(game.holes.length, 2)
  const [a, b] = game.holes
  assert(a.through && b.through && a.r > width && a.r === b.r)
  assert(Math.abs(angle(a.at, b.at) - Math.PI) < 1e-6)
})

test('Sculpted landmark meshes have grounded bases and finite, non-degenerate facets', () => {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (const name of [
    'fuji',
    'kibo',
    'uluru',
    'table',
    'torres',
    'mittens',
    'arches',
    'baobab',
    'caldera',
    'karst',
    'acacia',
    'rock',
  ]) {
    const mesh = sculpture(name)!
    const pos = mesh.getAttribute('position')
    assert.equal(pos.count, mesh.getAttribute('color').count)
    assert(pos.count > 300 && pos.count < 18000, name)
    mesh.computeBoundingBox()
    assert(mesh.boundingBox!.min.y < 0 && mesh.boundingBox!.max.y > 0.25, name)
    for (let i = 0; i < pos.count; i += 3) {
      a.fromBufferAttribute(pos, i)
      b.fromBufferAttribute(pos, i + 1).sub(a)
      c.fromBufferAttribute(pos, i + 2).sub(a)
      const area = b.cross(c).lengthSq()
      assert(Number.isFinite(area) && area > 1e-18, name + ' facet ' + i / 3)
    }
    mesh.dispose()
  }
})
