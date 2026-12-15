import { sculptAction } from './action-relief.mjs'
import { actionLand } from './action-land.mjs'
import { fronts } from '../src/sim/fronts.ts'
import { ridges, ranges } from '../src/sim/ranges.ts'
import { detail } from './detail.mjs'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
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
// Pin long folds and occasional signature summits into the same triangulation.
// Each fold has one continuous profile on both sides, including at path bends.
// Anchor values are relative prominence at vertices of the authored ridge.
const crowns = new Map([
  [
    ranges.Himalayas[0],
    [
      [0, 0.89],
      [2, 0.54],
      [5, 0.88],
      [7, 0.53],
      [9, 0.91],
      [11, 0.61],
      [12, 1],
      [13, 0.71],
      [14, 0.89],
      [16, 0.5],
      [19, 0.85],
      [21, 0.32],
    ],
  ],
  [
    ranges.Himalayas[1],
    [
      [0, 0.48],
      [2, 0.83],
      [3, 0.61],
      [4, 1],
      [6, 0.55],
      [8, 0.38],
    ],
  ],
  [
    ranges.Alps[0],
    [
      [0, 0.33],
      [2, 0.52],
      [3, 1],
      [4, 0.75],
      [6, 0.46],
      [8, 0.94],
      [9, 0.58],
      [10, 0.86],
      [12, 0.28],
    ],
  ],
  [
    ranges.Andes[0],
    [
      [0, 0.36],
      [2, 0.74],
      [3, 0.48],
      [6, 0.95],
      [7, 0.49],
      [9, 0.97],
      [11, 0.51],
      [13, 0.88],
      [16, 0.5],
      [17, 0.83],
      [18, 0.52],
      [20, 1],
      [22, 0.45],
      [24, 0.79],
      [25, 0.39],
      [27, 0.95],
      [29, 0.6],
      [31, 0.19],
    ],
  ],
  [
    ranges.Rockies[0],
    [
      [0, 0.32],
      [2, 0.49],
      [3, 0.87],
      [4, 0.55],
      [6, 0.74],
      [7, 1],
      [9, 0.52],
      [10, 0.85],
      [11, 1],
      [12, 0.31],
    ],
  ],
])
const ribs = []
for (const [index, path] of ridges.entries()) {
  const [width, peak, ...line] = path
  const alpine = ranges.Alps.includes(path)
  const principal = crowns.has(path)
  const w0 = width * (principal ? 1.01 : 0.87)
  const strength = peak * (principal ? 1 : 0.79)
  const spine = []
  let length = 0
  for (let i = 0; i < line.length; i += 2) {
    const lon = line[i],
      lat = line[i + 1]
    if (i) length += Math.hypot((lon - line[i - 2]) * Math.cos(rad * lat), lat - line[i - 1])
    spine.push({ lon, lat, s: length })
  }
  const knots = crowns.get(path)?.map(([i, v]) => [spine[Math.min(spine.length - 1, i)].s, v])
  const profile = (s) => {
    if (!knots)
      return (
        (0.73 +
          0.19 * Math.sin((1.48 * s) / w0 + index * 2) +
          0.08 * Math.sin((2.94 * s) / w0 + index)) *
        (0.53 + 0.47 * Math.min(1, s / w0, (length - s) / w0))
      )
    const i = knots.findIndex(([d]) => s <= d)
    if (i < 0) return knots.at(-1)[1]
    if (!i) return knots[0][1]
    const [a, u] = knots[i - 1],
      [b, v] = knots[i]
    return u + ((v - u) * (s - a)) / (b - a)
  }
  for (let j = 1; j < spine.length; j++) {
    const { lon: a, lat: b, s: start } = spine[j - 1],
      { lon: c, lat: d, s: end } = spine[j]
    const cos = Math.cos((b + d) * rad * 0.5),
      dx = (c - a) * cos,
      dy = d - b,
      len = Math.hypot(dx, dy)
    const n = Math.max(1, Math.ceil(len / (alpine ? 0.59 : principal ? 1.27 : 1.72)))
    for (let i = 0; i < n + Number(j === spine.length - 1); i++) {
      const u = i / n,
        lon = a + u * (c - a),
        lat = b + u * dy
      for (const row of principal ? [0, -0.54, 0.54, -1.15, 1.15] : [0, -0.9, 0.9]) {
        const shift = w0 * row * (0.83 + 0.34 * rand()),
          skew = row ? w0 * (rand() - 0.5) * 0.49 : 0
        ribs.push([
          lon + (skew * dx - shift * dy) / len / cos,
          lat + (skew * dy + shift * dx) / len,
          row === 0,
        ])
      }
    }
    const pad = w0 * 1.65
    for (
      let y = Math.max(0, Math.floor(((90 + Math.min(b, d) - pad) * h) / 180));
      y < Math.min(h, ((90 + Math.max(b, d) + pad) * h) / 180);
      y++
    )
      for (
        let x = Math.floor(((180 + Math.min(a, c) - pad / cos) * w) / 360);
        x < ((180 + Math.max(a, c) + pad / cos) * w) / 360;
        x++
      ) {
        const X = (((x + 0.5) * 360) / w - 180 - a) * cos,
          Y = ((y + 0.5) * 180) / h - 90 - b
        const f = Math.max(0, Math.min(1, (X * dx + Y * dy) / (len * len)))
        const s = start + f * (end - start)
        const span = w0 * (1 + 0.18 * Math.sin((s * 1.34) / w0 + index))
        const cross = Math.hypot(X - f * dx, Y - f * dy) / span
        const k = y * w + ((x + w) % w)
        const z = profile(s) * Math.max(0, 1 - cross * 0.82)
        if (grid[k] >= 128) height[k] = Math.max(height[k], Math.round(245 * strength * z))
      }
  }
}
// A low-pass elevation envelope shapes foothills and the plateau without
// imprinting individual noisy DEM samples onto the silhouette.
const regions = JSON.parse(gunzipSync(readFileSync('scripts/relief.gz'))).map((r) => ({
  ...r,
  values: Buffer.from(r.data, 'base64'),
}))
function sculpt(lon, lat, ridge) {
  let base = 0
  for (const { west, south, w, h, values } of regions) {
    const x = Math.floor((lon - west) * 10),
      y = Math.floor((lat - south) * 10)
    if (x < 0 || x >= w || y < 0 || y >= h) continue
    const radius = west === 4 ? 4 : 10
    let sum = 0,
      weight = 0
    for (let v = -radius; v <= radius; v += 2)
      for (let u = -radius; u <= radius; u += 2) {
        if (x + u < 0 || x + u >= w || y + v < 0 || y + v >= h) continue
        const factor = (radius + 1 - Math.abs(u)) * (radius + 1 - Math.abs(v))
        sum += values[(y + v) * w + x + u] * factor
        weight += factor
      }
    base =
      (sum / Math.max(1, weight)) *
      (west === 4 ? 0.94 : west === 61 ? 0.42 : 0.57) *
      Math.min(1, x / 15, y / 15, (w - 1 - x) / 15, (h - 1 - y) / 15)
  }
  return base + ridge * (1 - base / 260)
}
const pts = [],
  elev = []
function add(x, y, ridgePoint = false) {
  const i = Math.min(h - 1, Math.floor(y * h)) * w + (Math.floor(x * w) % w)
  if (!ridgePoint && height[i] > 19) return
  pts.push([x, y])
  elev.push(
    grid[i] < 128
      ? 0
      : Math.min(
          255,
          Math.round(
            9 + Math.min(10, step[i] / 4) + rand() * 3 + sculpt(x * 360 - 180, y * 180 - 90, height[i]),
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
// Give summits priority where branches overlap. Keep the flanks broad.
const occupied = new Set()
for (const [x, y] of ribs.sort((a, b) => Number(b[2]) - Number(a[2]))) {
  const u = (x + 180) / 360,
    v = (y + 90) / 180
  if (u <= 0 || v <= 0 || u >= 1 || v >= 1) continue
  const k = Math.floor(v * h) * w + Math.floor(u * w)
  if (grid[k] < 128) continue
  const cell = Math.round(x * 2.35) + Math.round(y * 2.35) * 1000
  if (occupied.has(cell)) continue
  occupied.add(cell)
  add(u, v, true)
}
// Shared one-dimensional sections keep terrain decisions server-authoritative
// without including a 4096x2048 map in the Worker.
const profiles = fronts.map(({ places, edges }) => {
  const result = {}
  edges.forEach((list, a) =>
    list.forEach((b) => {
      if (b <= a) return
      let section = ''
      for (let i = 0; i <= 256; i++) {
        const t = i / 256
        const x = Math.floor(a / 3) * (1 - t) + Math.floor(b / 3) * t,
          y = (a % 3) * (1 - t) + (b % 3) * t
        const l = Math.min(3, Math.floor(x)),
          m = Math.min(1, Math.floor(y)),
          k = l * 3 + m
        const mix = (c) =>
          (1 - x + l) * ((1 - y + m) * places[k][c] + (y - m) * places[k + 1][c]) +
          (x - l) * ((1 - y + m) * places[k + 3][c] + (y - m) * places[k + 4][c])
        const ix = Math.floor(((mix(1) + 180) * w) / 360) % w,
          iy = Math.floor(((mix(2) + 90) * h) / 180)
        const idx = iy * w + ((ix + w) % w)
        section += grid[idx] < 115 ? '~' : height[idx] > 62 ? '^' : '.'
      }
      result[a + '-' + b] = section
    }),
  )
  return result
})
const profileFile = 'src/sim/profiles.json',
  json = JSON.stringify(profiles, null, 2) + '\n'
if (!existsSync(profileFile) || readFileSync(profileFile, 'utf8') !== json)
  writeFileSync(profileFile, json)
// Cut buttresses into the most prominent massifs only. The shoulders join
// the same continuous triangulation as the foothills and the valleys.
const summits = [
  [76.51, 35.88, 1.55, 252],
  [79.97, 30.38, 1.65, 233],
  [83.82, 28.51, 1.42, 226],
  [86.93, 27.99, 1.77, 255],
  [89.3, 27.84, 1.04, 221],
  [95.06, 29.63, 1.38, 226],
  [6.89, 45.83, 0.87, 233],
  [10.66, 46.83, 0.88, 219],
  [12.69, 47.07, 0.71, 211],
  [-74.2, 5, 1.25, 218],
  [-78.62, -1.47, 1.24, 222],
  [-77.6, -9.12, 1.55, 237],
  [-69.84, -17.8, 1.44, 224],
  [-68.27, -24.76, 1.59, 212],
  [-70.01, -32.65, 1.73, 247],
  [-71.84, -42.25, 1.36, 220],
  [-73.07, -49.27, 1.37, 226],
  [-106, 40, 1.78, 215],
  [-115, 50, 1.75, 224],
  [-119.5, 53.1, 1.71, 215],
  [-149, 63, 1.98, 237],
]
for (const [x, y, r, top] of summits) {
  const cos = Math.cos(y * rad)
  for (let i = pts.length - 1; i >= 0; i--) {
    const dist = Math.hypot((pts[i][0] * 360 - 180 - x) * cos, pts[i][1] * 180 - 90 - y)
    if (dist < r * 0.61) {
      pts.splice(i, 1)
      elev.splice(i, 1)
    }
  }
  pts.push([(x + 180) / 360, (y + 90) / 180])
  elev.push(top)
  const phi = rand() * 0.65,
    cant = 0.12 * r * (rand() - 0.5)
  for (let j = 0; j < 9; j++) {
    const a = phi + (j * 2 * Math.PI) / 9
    const radius = r * (0.58 + rand() * 0.25)
    const u = (180 + x + (radius * Math.cos(a)) / cos) / 360,
      v = (90 + y + radius * Math.sin(a)) / 180
    const idx = Math.floor(u * w) + w * Math.floor(v * h)
    if (grid[idx] < 128) continue
    pts.push([u, v])
    elev.push(Math.round(top * (j % 2 ? 0.49 + rand() * 0.13 : 0.65 + rand() * 0.11)))
    // Offset a few hard shoulders to break the rotational symmetry of a cone.
    if (j % 2 === 0) {
      const offset = radius * (0.29 + rand() * 0.33)
      pts.push([
        (180 + x + (cant + Math.cos(a + 0.12) * offset) / cos) / 360,
        (90 + y + Math.sin(a + 0.12) * offset) / 180,
      ])
      elev.push(Math.round(top * (0.773 + 0.162 * rand())))
    }
  }
}
const mesh = Delaunator.from(pts).triangles
const ink = detail()
function writeAtlas(path, points, faces, levels, strata = new Uint8Array()) {
  const coords = new Uint16Array(
    points.flatMap(([x, y]) => [Math.round(x * 65535), Math.round(y * 65535)]),
  )
  const data = gzipSync(
    Buffer.concat([
      Buffer.from(new Uint32Array([points.length, faces.length]).buffer),
      grid,
      Buffer.from(coords.buffer),
      new Uint8Array(levels),
      Buffer.from(faces.slice().buffer),
      strata,
      ink,
    ]),
    { level: 8 },
  )
  writeFileSync(path, data)
  console.log(
    path,
    points.length,
    'vertices,',
    faces.length / 3,
    'triangles,',
    Math.round(data.length / 1024),
    'KiB',
  )
}
writeAtlas('public/earth.bin', pts, mesh, elev)
const action = sculptAction(pts, mesh, elev, grid, w, h)
writeAtlas('public/action-earth.bin', action.pts, action.mesh, action.elev, action.strata)
actionLand(grid, w, h, action.pts, action.mesh, action.elev)
