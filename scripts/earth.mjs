import { ridges, major } from '../src/sim/ranges.ts'
import { detail } from './detail.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'
import { feature } from 'topojson-client'
import Delaunator from 'delaunator'
const world = JSON.parse(readFileSync('node_modules/world-atlas/land-50m.json', 'utf8'))
const w = 4096,
  h = 2048,
  sz = w * h
const shore = new Float32Array(sz).fill(4)
const grid = new Uint8Array(sz),
  height = new Uint8Array(sz)
const rad = Math.PI / 180
let seed = 83559
const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
// Even/odd scan conversion includes lakes, antimeridian cuts and the Antarctic cap.
for (const poly of feature(world, world.objects.land).features[0].geometry.coordinates) {
  const rows = new Map()
  for (const ring of poly) {
    // TopoJSON shares signed boundary nodes. Restore each ring's local seam.
    if (ring[0][1] < -80 && ring.at(-2)[0] > 170 && ring[1][0] < -170) {
      ring.pop()
      ring.push([180, ring[0][1]], [180, -90], [-180, -90], ring[0])
    } else if (ring.some(([x], j) => j > 0 && Math.abs(x - ring[j - 1][0]) > 180)) {
      const seam = []
      for (let i = ring.length - 1; i > 0; i--) {
        const a = ring[i - 1],
          b = ring[i]
        if (Math.abs(b[0] - a[0]) > 180) {
          const y = a[0] === -180 ? a[1] : b[1]
          seam.push(((y + 90) * h) / 180)
          ring.splice(i, 0, [180, y])
        }
      }
      seam.sort((a, b) => a - b)
      for (let i = 1; i < seam.length; i += 2) {
        for (let j = Math.ceil(seam[i - 1] - 0.5); j < seam[i] - 0.5; j++) {
          if (!rows.has(j)) rows.set(j, [])
          rows.get(j).push(0, w)
        }
      }
    }
    let [u, v] = ring.at(-1)
    for (const [x, y] of ring) {
      const a = ((v + 90) * h) / 180,
        b = ((y + 90) * h) / 180
      for (let j = Math.ceil(Math.min(a, b) - 0.5); j < Math.max(a, b) - 0.5; j++) {
        if (!rows.has(j)) rows.set(j, [])
        rows.get(j).push(((u + ((x - u) * (j + 0.5 - a)) / (b - a) + 180) * w) / 360)
      }
      // Refine subpixel edges from the original segment before quantization.
      const x0 = ((u + 180) * w) / 360 - 0.5,
        x1 = ((x + 180) * w) / 360 - 0.5,
        y0 = a - 0.5,
        y1 = b - 0.5
      const dx = x1 - x0,
        dy = y1 - y0,
        len = dx * dx + dy * dy
      if (len > 0 && len < 4096) {
        for (
          let j = Math.max(0, Math.floor(Math.min(y0, y1) - 3));
          j <= Math.min(h - 1, Math.max(y0, y1) + 3);
          j++
        ) {
          for (let i = Math.floor(Math.min(x0, x1) - 3); i <= Math.max(x0, x1) + 3; i++) {
            const f = Math.max(0, Math.min(1, ((i - x0) * dx + (j - y0) * dy) / len))
            const sq = (i - x0 - f * dx) ** 2 + (j - y0 - f * dy) ** 2
            const k = j * w + ((i + w) % w)
            if (sq < shore[k]) shore[k] = sq
          }
        }
      }
      u = x
      v = y
    }
  }
  for (const [j, row] of rows) {
    row.sort((a, b) => a - b)
    for (let i = 1; i < row.length; i += 2)
      grid.fill(255, j * w + Math.ceil(row[i - 1] - 0.5), j * w + Math.ceil(row[i] - 0.5))
  }
}
for (let i = 0; i < w; i++) grid[i] = 255
// Two-pass chamfer field, measured in half-texel units. The signed
// zero contour stays on the classification boundary, including the wrap.
const step = new Uint8Array(sz).fill(127)
for (let k = 0; k < sz; k++) {
  const u = k % w
  if (
    grid[k] !== grid[u === w - 1 ? k - w + 1 : k + 1] ||
    grid[k] !== grid[u === 0 ? k + w - 1 : k - 1] ||
    (k >= w && grid[k - w] !== grid[k]) ||
    (k < sz - w && grid[k + w] !== grid[k])
  )
    step[k] = 0
}
for (const d of [1, -1]) {
  for (let i = 0; i < sz; i++) {
    const k = d === 1 ? i : sz - 1 - i
    const j = k - d * w
    if (j < 0 || j >= sz) continue
    const x = k % w
    const left = x === 0 ? w - 1 : -1,
      right = x === w - 1 ? 1 - w : 1
    step[k] = Math.min(
      step[k],
      step[k + (d === 1 ? left : right)] + 2,
      step[j] + 2,
      step[j + left] + 3,
      step[j + right] + 3,
    )
  }
}
for (let i = 0; i < sz; i++) {
  const distance = shore[i] < 4 ? Math.sqrt(shore[i]) : Math.max(2, step[i] * 0.5 + 0.5)
  const value = Math.min(127, Math.floor(4 * distance))
  grid[i] = grid[i] ? 128 + value : 127 - value
}
for (const [width, peak, ...path] of ridges) {
  for (let j = 2; j < path.length; j += 2) {
    const [a, b, c, d] = path.slice(j - 2, j + 2),
      cos = Math.cos(((b + d) * rad) / 2)
    const dx = (c - a) * cos,
      dy = d - b
    for (
      let y = Math.max(0, Math.floor(((90 + Math.min(b, d) - width * 2) * w) / 360));
      y < Math.min(h, ((90 + Math.max(b, d) + width * 2) * w) / 360);
      y++
    ) {
      for (
        let x = Math.floor(((180 + Math.min(a, c) - (width * 2) / cos) * w) / 360);
        x < ((180 + Math.max(a, c) + (width * 2) / cos) * w) / 360;
        x++
      ) {
        const X = (((x + 0.5) * 360) / w - 180 - a) * cos,
          Y = ((y + 0.5) * 360) / w - 90 - b
        const f = Math.max(0, Math.min(1, (X * dx + Y * dy) / (dx * dx + dy * dy)))
        const distance = Math.hypot(X - f * dx, Y - f * dy) / width
        const k = y * w + ((x + w) % w)
        if (grid[k] >= 128)
          height[k] = Math.max(height[k], Math.round(255 * peak * Math.exp(-distance * 1.6)))
      }
    }
  }
}

// Elevation samples preserve real cirques, high plains and river cuts. Keep the
// authored crest as an art-directed spine through the actual mountain mass.
const regions = JSON.parse(gunzipSync(readFileSync('scripts/relief.gz'))).map((r) => ({
  ...r,
  values: Buffer.from(r.data, 'base64'),
}))
function sculpt(lon, lat, ridge) {
  for (const { west, south, w, h, values } of regions) {
    const x = Math.floor((lon - west) * 10),
      y = Math.floor((lat - south) * 10)
    if (x < 0 || x >= w || y < 0 || y >= h) continue
    const weight = Math.min(1, x / 12, y / 12, (w - 1 - x) / 12, (h - 1 - y) / 12)
    const k = x + y * w,
      z = values[k]
    const shoulder = (values[k - 3] + values[k + 3] + values[k - 3 * w] + values[k + 3 * w]) / 4 || z
    const scale = west === 4 ? 2.12 : west === 61 ? 1.06 : 1.35
    const body = Math.max(0, z * 0.83 + shoulder * 0.17 + 0.64 * (z - shoulder)) * scale
    // Smooth high plateau behind the Himalayan escarpment. Preserve the
    // extreme highs of the real relief and the Himalayan/Karakoram crest.
    const tibet = west === 61 && lon >= 73 && lon < 102 && lat < 39 && lat > 24
    const summit = tibet
      ? Math.max(body * 0.59 + Math.max(0, body - 175) * 0.87, ridge * 0.72 + body * 0.34)
      : Math.max(body * 0.78 + ridge * 0.21, ridge * 0.65 + body * 0.39)
    return ridge + (summit - ridge) * weight
  }
  return ridge
}
const pts = [],
  elev = []
function add(x, y, crest = 0) {
  const i = Math.min(h - 1, Math.floor(y * h)) * w + (Math.floor(x * w) % w)
  pts.push([x, y])
  elev.push(
    grid[i] < 128
      ? 0
      : Math.min(
          255,
          Math.round(
            9 +
              Math.min(10, step[i] / 4) +
              rand() * 7 +
              sculpt(x * 360 - 180, y * 180 - 90, Math.max(crest, height[i] * (0.58 + rand() * 0.23))),
          ),
        ),
  )
}
for (let i = 0; i <= 120; i++) {
  add(0, i / 120)
  add(1, i / 120)
  elev[elev.length - 1] = elev.at(-2)
}
for (let i = 1; i < 52; i++) {
  add(i / 52, 0)
  add(i / 52, 1)
}
for (let level = 0; level < 3; level++) {
  const count = [82, 148, 316][level]
  for (let j = 0; j < count / 2; j++) {
    const y = ((j + 0.5) * 2) / count
    const n = Math.ceil(count * Math.max(0.1, Math.sin(y * Math.PI)))
    for (let i = 0; i < n; i++) {
      const k = Math.floor(y * h) * w + Math.floor(((i + 0.5) * w) / n)
      if (level === 1 && step[k] > 36 && (grid[k] < 128 || rand() < 0.52)) continue
      if (level === 2 && step[k] > 16 && height[k] < 38) continue
      add((i + 0.14 + rand() * 0.72) / n, y + ((rand() - 0.5) * 1.5) / count)
    }
  }
}
// Pin the actual backbone into the Delaunay mesh, interleaving broken
// buttresses, saddle vertices and both feet of each range. The old summit
// props shrank below the globe at close zoom and left bare green terrain.
for (const [width, peak, ...path] of major) {
  let along = 0
  for (let i = 2; i < path.length; i += 2) {
    const [a, b, c, d] = path.slice(i - 2, i + 2),
      cos = Math.cos((b + d) * 0.5 * rad)
    const dx = (c - a) * cos,
      dy = d - b,
      len = Math.hypot(dx, dy)
    const n = Math.ceil(len / (width * 0.32))
    for (let j = 0; j < n; j++) {
      const f = j / n,
        swell = 0.84 + 0.16 * Math.cos(along * 4.2)
      const lon = a + (c - a) * f,
        lat = b + (d - b) * f
      const peakHeight = peak * (0.68 + rand() * 0.32) * swell
      for (const row of [0, -0.24, 0.24, -0.58, 0.58, -1, 1, -1.45, 1.45]) {
        const shift = width * (row + (rand() - 0.5) * (row === 0 ? 0.105 : 0.21))
        const skew = width * (rand() - 0.5) * 0.24
        const x = lon + (skew * dx - shift * dy) / len / cos,
          y = lat + (skew * dy + shift * dx) / len
        const high =
          row === 0
            ? peakHeight
            : peakHeight * Math.max(0.05, 1 - Math.abs(row) * (0.56 + rand() * 0.58))
        add((x + 180) / 360, (y + 90) / 180, 234 * high)
      }
      along += len / n
    }
  }
}
// Interlock valley and spur vertices with the surrounding triangulation.
for (const { west, south, w, h, values } of regions) {
  const stride = west === 4 ? 2 : west === 61 ? 3 : west === -82 ? 4 : 5
  for (let y = stride; y < h - stride; y += stride)
    for (let x = stride; x < w - stride; x += stride) {
      const k = y * w + x
      if (values[k] < 18 && values[k + stride] < 25 && values[k + w * stride] < 25) continue
      const lon = west + (x + 0.5 + stride * (rand() - 0.5) * 0.84) / 10,
        lat = south + (y + 0.5 + stride * (rand() - 0.5) * 0.84) / 10
      add((lon + 180) / 360, (lat + 90) / 180)
    }
}
// Separate jagged summits. Leave irregular passes between groups.
const peaks = []
for (const [width, peak, ...path] of ridges) {
  let along = rand() * 2
  for (let j = 2; j < path.length; j += 2) {
    const [a, b, c, d] = path.slice(j - 2, j + 2),
      cos = Math.cos(((b + d) * rad) / 2)
    const len = Math.hypot((c - a) * cos, d - b)
    while (along < len) {
      const f = along / len
      const x = a + (c - a) * f + (rand() - 0.5) * width,
        y = b + (d - b) * f + (rand() - 0.5) * width
      const index = Math.floor(((y + 90) * w) / 360) * w + Math.floor(((x + 180) * w) / 360)
      if (grid[index] >= 128) {
        const size = peak * (0.59 + rand() * 0.65)
        peaks.push(x, y, size, Math.atan2(b - d, (c - a) * cos))
      }
      along += 1.9 + rand() * 2.9 + (rand() < 0.2 ? 4 : 0)
    }
    along -= len
  }
}
const mesh = Delaunator.from(pts).triangles
const coords = new Uint16Array(pts.flatMap(([x, y]) => [Math.round(x * 65535), Math.round(y * 65535)]))
const raw = Buffer.concat([
  Buffer.from(new Uint32Array([pts.length, mesh.length]).buffer),
  grid,
  Buffer.from(coords.buffer),
  new Uint8Array(elev),
  Buffer.from(mesh.slice().buffer),
  Buffer.from(new Float32Array(peaks).buffer),
  detail(),
])
const data = gzipSync(raw, { level: 8 })
writeFileSync('public/earth.bin', data)
console.log(
  pts.length +
    ' vertices, ' +
    mesh.length / 3 +
    ' triangles, ' +
    (data.length / 1024).toFixed(0) +
    ' KiB',
)
