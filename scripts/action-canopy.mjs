// Refresh with node scripts/action-canopy.mjs [directory of cached row-column PNGs].
// GIBS level 2 covers 72 degrees per 512 cells. The last row ends at 90 S.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const base =
  'https://gibs.earthdata.nasa.gov/wmts/epsg4326/best/MODIS_Combined_L3_IGBP_Land_Cover_Type_Annual/default/2024-01-01/500m/2'
// NASA MODIS IGBP classes 1–5, woody savanna, savanna and mixed cropland.
// Relative weights for art direction, not measured percent canopy.
const weight = new Map([
  [0x218a21, 1],
  [0x31cc31, 1],
  [0x98cc31, 1],
  [0x96fa96, 1],
  [0x8dba8d, 1],
  [0xdaeb9d, 0.49],
  [0xffd500, 0.14],
  [0x999356, 0.12],
])
const grid = new Float32Array(640 * 320)
for (let row = 0; row < 3; row++)
  for (let col = 0; col < 5; col++) {
    const bytes = process.argv[2]
      ? readFileSync(process.argv[2] + '/' + row + '-' + col + '.png')
      : Buffer.from(await (await fetch(base + '/' + row + '/' + col + '.png')).arrayBuffer())
    const { data, width, height } = PNG.sync.read(bytes)
    assert.equal(width, 512)
    assert.equal(height, 512)
    for (let y = 0; y < 512 && row * 512 + y < 1280; y++)
      for (let x = 0; x < 512; x++) {
        const rgb = data.readUIntBE(4 * (y * 512 + x), 3)
        const cell = (319 - row * 128 - (y >> 2)) * 640 + col * 128 + (x >> 2)
        grid[cell] += (weight.get(rgb) ?? 0) / 16
      }
  }
const at = (lon, lat) =>
  grid[Math.floor(((lon + 180) * 640) / 360) + 640 * Math.floor(((lat + 90) * 320) / 180)]
assert(at(-65, -4) > 0.6 && at(21, -1) > 0.6 && at(15, 24) === 0 && at(-120, 0) === 0)
const canopy = Buffer.from(grid.map((v) => Math.round(v * 32)))
writeFileSync('src/action/canopy.bin', gzipSync(canopy, { level: 9 }))
