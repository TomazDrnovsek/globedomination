import { garrison, separateBadges, siteBadge, sitePlan } from '../src/render/sites'
import { makeEarth } from '../src/render/earth'
import { Surface } from '../src/action/surface'
import { highlands } from '../src/action/landscape'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Geography, cell, board, geo, H, W, unit, ll } from '../src/render/geo'
import { points, dist, interpolate } from '../src/sim/game'
import { surface } from '../src/sim/contact'
import profiles from '../src/sim/profiles.json'
test('seam and polar classification, including real coastlines at the date line', () => {
  const data = gunzipSync(readFileSync('public/earth.bin'))
  const atlas = new Geography(data.subarray(8, 8 + H * W))
  assert.equal(cell(-180, 67), cell(180, 67))
  assert.equal(cell(540, 67), cell(-180, 67))
  for (const lon of [-179, -90, 0, 47, 179]) {
    assert.ok(atlas.land(lon, -90))
    assert.ok(!atlas.land(lon, 90))
  }
  assert.ok(atlas.land(179, 67))
  assert.ok(atlas.land(-179, 67))
  assert.ok(!atlas.land(0, 67))
  assert.ok(atlas.land(90, 67))
  assert.ok(!atlas.land(0, 71.25))
  assert.ok(atlas.land(10, 53))
  assert.equal(atlas.pick(10, 53), 3)
  assert.equal(atlas.pick(-40, 0), -1)
})
test('continuous ballistics projection round trips at sites and along routes', () => {
  for (const a of points)
    for (const b of points) {
      const p = { x: a.x * 0.69 + b.x * 0.31, y: a.y * 0.69 + b.y * 0.31 }
      const { lon, lat } = geo(p),
        q = ll(unit(lon, lat))
      assert.ok(dist(board(q.lon, q.lat), p) < 0.00001)
    }
})
test('coast field stays byte-identical and no separate peak props remain', () => {
  const bin = gunzipSync(readFileSync('public/earth.bin'))
  const start = 8 + W * H + 5 * bin.readUInt32LE(0) + 4 * bin.readUInt32LE(4)
  const bytes = bin.length - start - 4096 * 2048
  assert.equal(bytes, 0)
  assert.equal(
    createHash('sha256')
      .update(bin.subarray(8, 8 + W * H))
      .digest('hex'),
    'f9cce6e8a4158895ceb97806e48e785c017fa7c7599db4efeac42a25ef6a7048',
  )
})
import { fronts } from '../src/sim/fronts'
import { setFront } from '../src/render/geo'
test('all fronts have symmetric links, coastline-independent projection and traversable paths', () => {
  try {
    fronts.forEach((f, i) => {
      setFront(i)
      const mirror = (j: number) => 12 - 3 * Math.floor(j / 3) + (j % 3)
      const queue = new Set([0])
      for (const a of queue) {
        assert.equal(f.terrain[a], f.terrain[mirror(a)])
        for (const b of f.edges[a]) {
          assert.ok(f.edges[b].includes(a) && f.edges[mirror(a)].includes(mirror(b)))
          queue.add(b)
          for (let j = 0; j <= 10; j++) {
            const p = {
              x: points[a].x + ((points[b].x - points[a].x) * j) / 10,
              y: points[a].y + ((points[b].y - points[a].y) * j) / 10,
            }
            const { lon, lat } = geo(p),
              q = ll(unit(lon, lat))
            assert.ok(dist(board(q.lon, q.lat), p) < 0.00001, f.name + ' ' + a + ' ' + b + ' ' + j)
          }
        }
      }
      assert.equal(queue.size, 15)
    })
  } finally {
    setFront(0)
  }
})

test('major ranges are connected sculpted relief, with lowlands on either side of the Alps', () => {
  const data = gunzipSync(readFileSync('public/earth.bin')),
    n = data.readUInt32LE(0)
  const start = 8 + W * H
  function high(west: number, south: number, east: number, north: number) {
    let count = 0,
      max = 0
    for (let i = 0; i < n; i++) {
      const lon = (data.readUInt16LE(start + 4 * i) * 360) / 65535 - 180
      const lat = (data.readUInt16LE(start + 4 * i + 2) * 180) / 65535 - 90
      if (lon < west || lon > east || lat < south || lat > north) continue
      const h = data[start + n * 4 + i]
      max = Math.max(max, h)
      if (h >= 130) count++
    }
    return { max, count }
  }
  for (const [x, y] of [
    [76, 33],
    [80, 30],
    [84, 28.5],
    [87, 28],
    [90, 28],
    [94, 29],
    [7, 45.8],
    [10, 46.6],
    [13, 47],
    [-70, -32],
    [-78, -1],
  ]) {
    assert.ok(high(x - 1, y - 0.8, x + 1, y + 0.8).max >= 130, x + ' ' + y)
  }
  assert.ok(high(74, 26, 97, 37).count < 350, 'Keep the Himalayan highlands sparse')
  assert.ok(high(8, 44.7, 11, 45.3).max < high(8, 46, 11, 47).max)
  assert.ok(high(8, 50, 11, 52).max < high(8, 46, 11, 47).max)
})

test('every crossing uses the same water classification on the globe and server in both directions', () => {
  const data = gunzipSync(readFileSync('public/earth.bin'))
  const atlas = new Geography(data.subarray(8, 8 + H * W))
  try {
    fronts.forEach((f, index) => {
      setFront(index)
      const sections: Record<string, string | undefined> = profiles[index]
      f.edges.forEach((links, a) => {
        for (const b of links) {
          if (a >= b) continue
          assert.equal(sections[a + '-' + b]?.length, 257)
          for (let i = 0; i <= 256; i++) {
            const t = i / 256
            const { lon, lat } = geo(interpolate(points[a], points[b], t))
            const kind = surface(index, a, b, t)
            assert.equal(kind, surface(index, b, a, 1 - t))
            assert.equal(
              kind === 'coast',
              atlas.openWater(lon, lat),
              f.name + ' ' + a + '-' + b + ' at ' + t,
            )
          }
        }
      })
    })
  } finally {
    setFront(0)
  }
})

test('Strategy buildings keep their map coordinates on every front', async (t) => {
  t.mock.method(globalThis, 'fetch', async (path: string) => new Response(readFileSync('public' + path)))
  const { earth, geo } = await makeEarth()
  const terrain = new Surface(highlands(earth.geometry, geo))
  for (const front of fronts) {
    for (const [name, lon, lat] of front.places) {
      const pin = unit(lon, lat)
      const { anchor, lift, water } = sitePlan(pin, geo, terrain)
      assert.equal(water, !geo.land(lon, lat), name)
      assert.deepEqual(anchor, unit(lon, lat), name)
      assert.equal(lift, water ? 0 : terrain.elevation(pin) - 1, name)
      const troop = pin.clone()
      for (const size of [0.013, 0.022, 0.067]) {
        if (garrison(troop, anchor, size, geo, water)) {
          const q = ll(troop)
          assert.equal(geo.land(q.lon, q.lat), !water, name)
          assert(troop.distanceTo(anchor) > size * 1.5, name)
        }
      }
    }
  }
})

test('Strategy badges clear the model at close zoom and slide beside it near the dock', () => {
  for (const base of [false, true]) {
    const site = { x: 195, y: 380, z: 4, base, size: base ? 68 : 48 }
    const below = siteBadge(site, 4100, 670, 390)
    assert.equal(below.x, site.x)
    assert(below.y > site.y + site.size * 0.8 + 14)
    for (const x of [30, 360]) {
      const edge = { ...site, x, y: 640 }
      const beside = siteBadge(edge, 4100, 670, 390)
      assert(beside.x >= 24 && beside.x <= 366)
      assert(beside.y <= 670 - (base ? 30 : 18))
      assert(Math.abs(dist(beside, edge) - dist(below, site)) < 1e-6)
    }
  }
})

test('neighbouring headquarters have distinct badge targets on a short screen', () => {
  const sites = [400, 420, 444].map((x) => ({ x, y: 233, z: 4, base: true, size: 12 }))
  const badges = sites.map((site) => siteBadge(site, 180, 250, 844))
  separateBadges(sites, badges, 844, 250)
  assert(badges[1].x - badges[0].x > 42)
  assert(badges[2].x - badges[1].x > 42)
})
