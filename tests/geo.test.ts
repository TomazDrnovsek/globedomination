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
