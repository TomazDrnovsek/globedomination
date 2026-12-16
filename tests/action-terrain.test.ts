import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { makeEarth } from '../src/render/earth'
import { highlands, paintFaces } from '../src/action/landscape'
import { Canopy } from '../src/action/canopy'
import { OrthographicCamera, Scene, Vector3 } from 'three'
import { Surface } from '../src/action/surface'
import { formations, GroundPlan } from '../src/action/formations'
import { Miniatures } from '../src/render/miniatures'
import { cell, unit } from '../src/render/geo'
import { squadFooting } from '../src/action/footing'
import { sculpture } from '../src/action/sculptures'
import { excavation } from '../src/action/art'
import { continent } from '../src/action/land'
import { positionAt } from '../src/action/march'
import { terrain } from '../src/action/terrain'
import {
  angle,
  bearingTo,
  carve,
  apply,
  hopRange,
  match,
  place,
  pitAt,
  shot,
  planWalk,
  walkMs,
  type Pit,
} from '../src/action/rules'

test('Action strips every border texel and shader pass, preserving rivers and Strategy', async (t) => {
  t.mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync('public' + path)))
  const action = await makeEarth('action')
  const strategy = await makeEarth()
  assert.deepEqual(
    strategy.earth.geometry.attributes.strata.array,
    action.earth.geometry.attributes.strata.array,
  )
  paintFaces(
    strategy.earth.material,
    strategy.geo,
    new Canopy(gunzipSync(readFileSync('src/action/canopy.bin'))),
  )
  assert.match(strategy.earth.material.fragmentShader, /waveBand\(/)
  assert.match(strategy.earth.material.fragmentShader, /float river=/)
  const original = strategy.uniforms.detail.value.image.data!
  const rivers = action.uniforms.detail.value.image.data!
  assert(original.some((v) => v < 128))
  assert(original.some((v) => v > 128))
  const canopy = new Canopy(gunzipSync(readFileSync('src/action/canopy.bin')))
  paintFaces(action.earth.material, action.geo, canopy)
  assert(rivers.every((v, i) => v === Math.max(128, original[i])))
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
  const approach = (bearingTo(at, route.path.at(-2)!) + 180) % 360
  assert(Math.abs(game.crew[1].heading! - approach) < 1e-8)
  assert(Math.abs(approach - bearingTo(from, at)) > 1)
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

test('Action scenery has grounded bases and finite, non-degenerate facets', () => {
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  for (const name of ['cottage', 'farm', 'grove', 'pine', 'palm', 'baobab', 'acacia']) {
    const mesh = sculpture(name)!
    const pos = mesh.getAttribute('position')
    assert.equal(pos.count, mesh.getAttribute('color').count)
    assert(pos.count > 300 && pos.count < 18000, name)
    mesh.computeBoundingBox()
    assert(mesh.boundingBox!.min.y < 0 && mesh.boundingBox!.max.y > 0.2, name)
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

test('Action relief forms one continuous shell at the date line, mountain ranges and the arch', () => {
  const b = gunzipSync(readFileSync('public/action-earth.bin'))
  const n = b.readUInt32LE(0),
    count = b.readUInt32LE(4),
    start = 8 + 4096 * 2048
  const x = (i: number) => b.readUInt16LE(start + 4 * i)
  const y = (i: number) => b.readUInt16LE(start + 4 * i + 2)
  const height = (i: number) => b[start + 4 * n + i]
  // Weld the duplicated UV seam and poles for the topological check.
  const weld = new Map<number, number>()
  const keys = Array.from({ length: n }, (_, i) => {
    const u = y(i) === 0 || y(i) === 65535 ? 0 : x(i) % 65535
    const key = y(i) * 65536 + u
    if (!weld.has(key)) weld.set(key, i)
    const index = weld.get(key)!
    assert.equal(height(index), height(i))
    return index
  })
  const edges = new Map<number, number>()
  const adjacency = new Map<number, Set<number>>()
  const at = (i: number) => keys[b.readUInt32LE(start + n * 5 + 4 * i)]
  for (let i = 0; i < count; i += 3) {
    const tri = [at(i), at(i + 1), at(i + 2)]
    if (new Set(tri).size !== 3) continue
    for (let k = 0; k < 3; k++) {
      const a = tri[k],
        c = tri[(k + 1) % 3]
      const key = a * n + c
      edges.set(key, (edges.get(key) ?? 0) + 1)
      if (!adjacency.has(a)) adjacency.set(a, new Set())
      adjacency.get(a)!.add(c)
    }
  }
  for (const [key, hits] of edges) {
    assert.equal(hits, 1)
    assert.equal(
      edges.get((key % n) * n + Math.floor(key / n)),
      1,
      'Every edge must have a reverse edge',
    )
  }
  const reached = new Set([keys[0]])
  for (const i of reached) for (const j of adjacency.get(i)!) reached.add(j)
  assert.equal(reached.size, weld.size, 'No disconnected rock meshes')
})

test('Relief and ground contacts survive zoom and keep named formations on the terrain', async (t) => {
  t.mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync('public' + path)))
  const { earth, geo, uniforms } = await makeEarth('action')
  const canopy = new Canopy(gunzipSync(readFileSync('src/action/canopy.bin')))
  const surface = new Surface(highlands(earth.geometry, geo))
  paintFaces(earth.material, geo, canopy)
  assert.match(earth.material.vertexShader, /attribute float lift;/)
  assert(!earth.material.vertexShader.includes('vp.y+='))
  const { uv, lift } = earth.geometry.attributes
  for (let i = 0; i < lift.count; i++) {
    const index = cell(uv.getX(i) * 360 - 180, uv.getY(i) * 180 - 90)
    if (geo.grid[index] < 128) assert.equal(lift.getX(i), 0, 'No ocean vertex on a mountain face')
  }
  const at = (lon: number, lat: number) => surface.elevation(unit(lon, lat))
  assert(at(-18.86, 64.32) > at(-19.45, 64.32) + 0.005, 'raised rim above the caldera')
  assert(at(-109.49, 38.74) > 1.05, 'sandstone arch')
  assert(at(131.04, -25.34) > at(134, -25.34) + 0.008, 'Uluru')
  assert(at(86.93, 27.99) > 1.06, 'Himalayan summit')
  assert(at(138.73, 35.36) > 1.035, 'Fuji')
  assert(at(37.36, -3.07) > 1.04, 'Kibo')
  const minis = new Miniatures(new Scene())
  formations(minis, surface, canopy, geo, uniforms.detail.value)
  // Horizon culling needs to contain every vertex, including contact shadows.
  const point = new Vector3()
  for (const { mesh, radius, items } of minis.packs) {
    if (mesh.material === minis.monuments) continue
    const vertices = mesh.geometry.getAttribute('position')
    let extent = 0
    for (let i = 0; i < vertices.count; i++)
      extent = Math.max(extent, point.fromBufferAttribute(vertices, i).length())
    for (const matrix of items) {
      assert(point.setFromMatrixPosition(matrix).length() < 1.028)
      assert(matrix.getMaxScaleOnAxis() * extent <= radius, mesh.name + ' exceeds its bound')
    }
  }
  const natural = [
    'rock',
    'mittens',
    'table',
    'caldera',
    'torres',
    'kibo',
    'uluru',
    'fuji',
    'karst',
    'arches',
  ]
  assert(!minis.packs.some((p) => natural.includes(p.mesh.name)))
  assert(minis.packs.some((p) => p.mesh.name === 'baobab'))
  for (const near of [true, false]) {
    const forest = minis.packs.filter((p) => p.near === near && ['grove', 'pine'].includes(p.mesh.name))
    assert(forest.flatMap((p) => p.items).length > 3000)
    for (const { items } of forest)
      for (const m of items.slice(0, 20)) {
        const v = new Vector3().setFromMatrixPosition(m)
        const root = v.length()
        assert(Math.abs(root - surface.elevation(v.normalize())) < 1e-6)
      }
  }

  // Hold the camera still to check the return to normal detail and the instance cache.
  const camera = new OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.1, 6)
  camera.position.z = 3
  camera.updateMatrixWorld()
  function counts(orbit: number) {
    minis.update(0, true, 350, camera, 0, orbit)
    const count = (...names: string[]) =>
      minis.packs.reduce((n, p) => n + (!p.near && names.includes(p.mesh.name) ? p.mesh.count : 0), 0)
    return { trees: count('pine', 'grove'), shadows: count('shade'), houses: count('cottage') }
  }
  const normal = counts(0)
  const far = counts(1)
  assert(far.trees > normal.trees * 0.7 && far.trees < normal.trees * 0.9)
  assert.equal(normal.trees - far.trees, normal.shadows - far.shadows)
  assert.equal(normal.houses, far.houses)
  assert.deepEqual(counts(0), normal)
})

test('Small scenery and large landmarks reserve shared space across longitude wrap', () => {
  const plan = new GroundPlan()
  assert(plan.reserve(unit(179.86, 16), 0.03))
  assert(!plan.reserve(unit(-179.65, 16), 0.001))
  assert(plan.reserve(unit(-176, 16), 0.008))
})

test('A squad on Shikoku stays together on dry ground, with space for its vehicle', async (t) => {
  t.mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync('public' + path)))
  const { geo, uniforms } = await makeEarth('action')
  const m = match(7, 0)
  const center = unit(134, 34)
  const front = new Vector3(...shot(center.toArray(), 0, 54, 45, 0.12))
    .projectOnPlane(center)
    .normalize()
  const lateral = new Vector3().crossVectors(front, center)
  const reserve = squadFooting(center, m, geo, uniforms.detail.value)
  const s = 0.0168
  const occupied: Vector3[] = []
  for (const [x, y, radius] of [
    [0.48, 0, 0.32],
    [-0.36, -0.88, 0.32],
    [-0.16, 0.84, 0.32],
    [0.62, -1.98, 0.77],
  ]) {
    const p = center
      .clone()
      .addScaledVector(front, x * s)
      .addScaledVector(lateral, y * s)
      .normalize()
    const room = reserve(p, radius * s)
    assert(room >= 0.7 && room <= 1)
    assert.equal(continent(p.toArray()), continent(center.toArray()))
    for (const other of occupied) assert(p.distanceTo(other) > s * (radius + 0.27))
    occupied.push(p)
  }
})
