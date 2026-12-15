import { detail } from './detail.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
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
// Width in degrees and relative crest height. Secondary chains break the long ridges.
const ridges = [
  [3.1, 1, 65, 35, 73, 37, 77, 32, 84, 29, 91, 28, 96, 29, 99, 26, 102, 25],
  [5, 0.63, 70, 37, 83, 34, 93, 33, 99, 35, 103, 30],
  [2.5, 0.87, 67, 34, 73, 39, 80, 42, 88, 43, 91, 48, 98, 50],
  [2, 0.7, 95, 22, 101, 17, 100, 10],
  [2, 0.54, 108, 32, 114, 29, 119, 27],
  [1.8, 0.7, 129, 32, 135, 35, 140, 38, 144, 44],
  [2, 0.53, 120, 54, 130, 57, 139, 62, 151, 62, 161, 65],
  [1.65, 0.88, 5, 44, 7, 46, 10, 47, 14, 47, 16, 48],
  [1, 0.55, -2, 43, 1, 42.5, 3, 42.7],
  [1.2, 0.53, 10, 44, 13, 42, 16, 38],
  [1.5, 0.56, 16, 49, 22, 49, 25, 47, 24, 45, 19, 44, 16, 46],
  [1.65, 0.83, 37, 45, 42, 43, 48, 41],
  [1.8, 0.6, 27, 38, 35, 40, 41, 39, 45, 37, 50, 33, 56, 28],
  [1.9, 0.65, 48, 39, 53, 36, 61, 36, 67, 34],
  [1.4, 0.51, 33, 29, 36, 22, 43, 14],
  [2.4, 0.68, -10, 30, -5, 32, 1, 35, 8, 35],
  [1.4, 0.5, -9, 41, -5, 40, -2, 38],
  [2, 0.55, 5, 59, 9, 62, 15, 66, 21, 69, 26, 70],
  [1.3, 0.46, 56, 52, 59, 59, 60, 67],
  [2.2, 0.68, 39, 14, 37, 9, 36, 3, 37, -3, 34, -9, 34, -17],
  [1.9, 0.6, 30, 3, 29, -5, 27, -10],
  [2.4, 0.46, 18, -34, 27, -32, 30, -28, 31, -23],
  [2, 0.37, 11, 24, 17, 20, 20, 18],
  [
    2.6, 0.95, -71, 10, -75, 6, -78, 0, -78, -8, -72, -15, -67, -21, -70, -30, -70, -39, -73, -46, -70,
    -55,
  ],
  [2, 0.78, -64, -18, -65, -24, -67, -31],
  [2, 0.6, -74, 9, -83, 9, -87, 14, -95, 17, -100, 20],
  [
    3.3, 0.88, -105, 20, -109, 29, -110, 36, -106, 40, -113, 45, -117, 52, -126, 57, -140, 62, -149, 63,
    -157, 61,
  ],
  [2, 0.74, -117, 33, -120, 38, -122, 43, -122, 49, -131, 55],
  [1.8, 0.48, -85, 34, -80, 39, -75, 44, -67, 47],
  [3, 0.77, -48, 61, -43, 67, -31, 73, -25, 80],
  [2.4, 0.55, 143, -38, 149, -33, 151, -27, 146, -18],
  [1.4, 0.84, 167, -46, 172, -42, 176, -38],
  [2, 0.73, 134, -4, 143, -6, 149, -7],
  [2, 0.6, 99, 5, 102, 0, 106, -7, 115, -8, 122, -8],
  [3, 0.83, -60, -65, -71, -72, -87, -78],
  [4, 0.7, 162, -71, 168, -78, 175, -83],
]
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
const pts = [],
  elev = []
function add(x, y) {
  const i = Math.min(h - 1, Math.floor(y * h)) * w + (Math.floor(x * w) % w)
  pts.push([x, y])
  elev.push(
    grid[i] < 128
      ? 0
      : Math.min(
          255,
          Math.round(9 + Math.min(10, step[i] / 4) + rand() * 7 + height[i] * (0.61 + rand() * 0.65)),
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
