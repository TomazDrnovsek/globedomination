import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { Geography, cell, board, geo, H, W, unit, ll } from '../src/render/geo'
import { points, dist } from '../src/sim/game'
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
test('packed ridge records begin at the exact end of the triangle view', () => {
  const bin = gunzipSync(readFileSync('public/earth.bin'))
  const start = 8 + W * H + 5 * bin.readUInt32LE(0) + 4 * bin.readUInt32LE(4)
  const bytes = bin.length - start - 4096 * 2048
  assert.equal(bytes % 16, 0)
  assert.ok(bytes > 100 * 16)
  for (let offset = start; offset < start + bytes; offset += 16) {
    assert.ok(Math.abs(bin.readFloatLE(offset)) <= 180)
    assert.ok(Math.abs(bin.readFloatLE(offset + 4)) <= 90)
    assert.ok(bin.readFloatLE(offset + 8) > 0 && bin.readFloatLE(offset + 8) < 1.3)
  }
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
    assert.ok(high(x - 1, y - 0.8, x + 1, y + 0.8).count >= 3, x + ' ' + y)
  }
  assert.ok(high(8, 44.7, 11, 45.3).max < high(8, 46, 11, 47).max)
  assert.ok(high(8, 50, 11, 52).max < high(8, 46, 11, 47).max)
})
