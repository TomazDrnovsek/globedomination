// Optional source refresh, never run by npm build. Keep only the upper terrain
// envelope in each 0.1° cell, quantized in 32 m steps. See public/terrain.txt.
import { PNG } from 'pngjs'
import { writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
const boxes = [
  [61, 22, 105, 44],
  [4, 42, 18, 49],
  [-82, -56, -62, 12],
  [-131, 25, -101, 57],
]
const tiles = new Map()
const xOf = (lon) => ((lon + 180) * 8192) / 360
const yOf = (lat) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 4096
const regions = []
for (const [west, south, east, north] of boxes) {
  const w = (east - west) * 10,
    h = (north - south) * 10
  const heights = new Uint8Array(w * h)
  for (let x = Math.floor(xOf(west) / 256); x <= Math.floor(xOf(east) / 256); x++)
    for (let y = Math.floor(yOf(north) / 256); y <= Math.floor(yOf(south) / 256); y++) {
      const key = x + '/' + y
      if (!tiles.has(key)) {
        const res = await fetch(
          'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/' + key + '.png',
        )
        if (!res.ok) throw Error(key + ' ' + res.status)
        tiles.set(key, PNG.sync.read(Buffer.from(await res.arrayBuffer())).data)
      }
      const data = tiles.get(key)
      for (let j = 0; j < 256; j++) {
        const lat =
          (Math.atan(Math.sinh(Math.PI * (1 - (2 * (256 * y + j + 0.5)) / 8192))) * 180) / Math.PI
        const v = Math.floor((lat - south) * 10)
        if (v < 0 || v >= h) continue
        for (let i = 0; i < 256; i++) {
          const u = Math.floor((((x * 256 + i + 0.5) * 360) / 8192 - 180 - west) * 10)
          if (u < 0 || u >= w) continue
          const a = (j * 256 + i) * 4
          heights[v * w + u] = Math.max(
            heights[v * w + u],
            Math.min(255, Math.round((data[a] * 256 + data[a + 1] - 32768) / 32)),
          )
        }
      }
    }
  regions.push({ west, south, w, h, data: Buffer.from(heights).toString('base64') })
  console.log(west, south, tiles.size)
}
writeFileSync('scripts/relief.gz', gzipSync(JSON.stringify(regions)))
