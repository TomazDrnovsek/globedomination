import Delaunator from 'delaunator'

// Coordinates and footprints in angular degrees. Profiles shape the existing relief,
// including both sides of each flank. Nothing here has its own render transform.
const sites = [
  ['corcovado', -43.34, -22.79, 0.88, 0.68, 0.27],
  ['fuji', 138.73, 35.36, 1.74, 1.36, 0.39],
  ['kibo', 37.36, -3.07, 2.24, 1.68, -0.26],
  ['uluru', 131.04, -25.34, 1.94, 1.24, -0.26],
  ['table', 18.59, -33.78, 0.98, 0.74, 0.36],
  ['mittens', -110.1, 36.98, 1.72, 1.19, 0.33],
  ['arches', -109.49, 38.74, 1.02, 0.7, -0.19],
  ['torres', -72.99, -50.94, 1.22, 1.03, -0.47],
  ...[
    [-122, 46.2, 1.55, 1.35, -0.2],
    [-90.9, 14.6, 1.2, 0.89, 0.47],
    [-78.45, -0.68, 1.33, 1.1, 0.18],
    [-71.9, -39.4, 1.24, 1, 0.53],
    [-19.45, 64.32, 1.61, 1.21, 0.15],
    [29.24, -1.5, 1.36, 1.15, 0.83],
    [112.95, -7.95, 1, 0.53, 0.26],
    [160.6, 56, 1.54, 1.28, 0.51],
    [175.6, -39.2, 1, 0.79, 0.2],
  ].map((p) => ['caldera', ...p]),
  ...[
    [110.3, 25.1, 2.14, 1.57, 0.4],
    [102.4, 19, 1.82, 1.42, -0.64],
    [44.8, -18.5, 1.16, 0.88, 0.94],
    [16.4, 44, 1.15, 0.64, -0.38],
  ].map((p) => ['karst', ...p]),
  ['outcrop', 6, 24, 1.82, 1.1, -0.29],
  ['outcrop', 16, 18, 2.1, 1.34, 0.76],
  ['outcrop', 44, 25, 1.88, 1.19, 0.39],
]

const clamp = (x) => Math.max(0, Math.min(1, x))
function ease(a, b, x) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const blend = (a, b, t) => a + (b - a) * t
const radians = Math.PI / 180

// Average at indexed vertices before adding local rock detail. Preserve the crests.
function slopes(pts, triangles, elev) {
  const sum = new Float32Array(pts.length),
    count = new Uint16Array(pts.length)
  for (let i = 0; i < triangles.length; i += 3) {
    const total = elev[triangles[i]] + elev[triangles[i + 1]] + elev[triangles[i + 2]]
    for (let j = i; j < i + 3; j++) {
      const k = triangles[j]
      sum[k] += total - elev[k]
      count[k] += 2
    }
  }
  return elev.map((h, k) => {
    if (!count[k] || h < 33) return h
    const weight = 0.43 * ease(0.035, 0.115, h / 255) * (1 - ease(0.32, 0.62, h / 255))
    const e = blend(h, sum[k] / count[k], weight) / 255
    return Math.round(255 * (e + 0.068 * ease(0.09, 0.3, e) * (1 - ease(0.32, 0.76, e))))
  })
}

// Build a small lookup for sampling the original, continuous triangular surface.
// The apron of every formation returns to that surface instead of a fixed height.
function sampler(pts, triangles, heights) {
  const bins = new Map()
  for (let i = 0; i < triangles.length; i += 3) {
    const a = pts[triangles[i]],
      b = pts[triangles[i + 1]],
      c = pts[triangles[i + 2]]
    for (let y = Math.floor(Math.min(a[1], b[1], c[1]) * 90); y <= Math.max(a[1], b[1], c[1]) * 90; y++)
      for (
        let x = Math.floor(Math.min(a[0], b[0], c[0]) * 180);
        x <= Math.max(a[0], b[0], c[0]) * 180;
        x++
      ) {
        const key = y * 181 + x
        if (!bins.has(key)) bins.set(key, [])
        bins.get(key).push(i)
      }
  }
  return (x, y) => {
    const bin = bins.get(Math.floor(y * 90) * 181 + Math.floor(x * 180))
    for (const i of bin ?? []) {
      const a = triangles[i],
        b = triangles[i + 1],
        c = triangles[i + 2]
      const [u, v] = pts[a],
        dx = pts[b][0] - u,
        dy = pts[b][1] - v,
        ex = pts[c][0] - u,
        ey = pts[c][1] - v
      const det = dx * ey - dy * ex
      const s = ((x - u) * ey - (y - v) * ex) / det,
        t = ((y - v) * dx - (x - u) * dy) / det
      if (s >= -1e-6 && t >= -1e-6 && s + t <= 1.000001)
        return heights[a] * (1 - s - t) + heights[b] * s + heights[c] * t
    }
    throw Error('Outside relief grid')
  }
}

// The same cross sections drive elevation and mineral colour. A tapered skirt,
// striated shoulder and broken crown give each family its own silhouette.
function section(type, x, y, phase) {
  const a = Math.atan2(y, x)
  const fluting = 0.5 + 0.5 * Math.cos(a * 11 + phase + 1.5 * Math.sin(3 * a))
  const r =
    Math.hypot(x, y) * (1 + 0.072 * Math.sin(a * 3 + phase) + 0.055 * Math.cos(a * 5) - 0.082 * fluting)
  if (type === 'corcovado') return [0.94 * ease(1, 0.17, r), 0.82 * ease(0.97, 0.29, r), 0x52654d]
  if (type === 'caldera' || type === 'fuji' || type === 'kibo') {
    const lava = type === 'caldera',
      lip = type === 'kibo' ? 0.23 : lava ? 0.17 : 0.09
    const flank = clamp((1.02 - r) / (1.02 - lip)) ** 1.72
    const bowl = 1 - ease(0.48 * lip, lip, r)
    const h = flank * (0.91 + 0.09 * fluting) - bowl * (lava ? 0.4 : 0.19)
    const snow = type === 'fuji' ? 0.56 : 0.7
    const color = lava
      ? r < lip * 0.65
        ? 0xff6a14
        : r < lip
          ? 0x552f2c
          : h > 0.52
            ? 0x76504a
            : 0x705952
      : h > snow - 0.12 * fluting
        ? 0xe9f3fb
        : h > 0.36
          ? 0x687387
          : 0x837868
    return [h, ease(0.94, 0.39, r), color]
  }
  if (type === 'uluru' || type === 'table') {
    const d = (Math.abs(x) ** 3.6 + Math.abs(y - 0.14 * Math.sin(x * 4)) ** 3.6) ** (1 / 3.6)
    const contour = d + 0.046 * Math.cos(8 * a) + 0.014 * Math.sin(a * 17)
    const h = 0.23 * ease(1, 0.51, d) + 0.64 * ease(0.63, 0.39, contour) + 0.11 * ease(0.56, 0.04, d)
    return [
      h * (0.96 + 0.04 * Math.sin(x * 6 + y * 2)),
      ease(1, 0.54, d),
      type === 'table'
        ? h > 0.81
          ? 0x879052
          : 0x95816e
        : h > 0.76
          ? 0xda7644
          : h > 0.36
            ? 0xb64c2e
            : 0xd89053,
    ]
  }
  const karst = type === 'karst',
    torres = type === 'torres',
    arch = type === 'arches'
  const spurs = arch
    ? [
        [-0.39, 0, 1, 0.28],
        [0.39, 0, 1, 0.28],
      ]
    : type === 'mittens'
      ? [
          [-0.4, -0.17, 1, 0.4],
          [-0.11, -0.16, 0.77, 0.17],
          [0.31, 0.27, 0.87, 0.32],
          [0.55, 0.28, 0.67, 0.14],
          [0.48, -0.41, 0.4, 0.21],
        ]
      : [
          [-0.46, -0.12, 0.66, 0.28],
          [-0.16, 0.23, 1, 0.32],
          [0.23, 0.12, 0.87, 0.32],
          [0.45, -0.29, 0.62, 0.26],
          [-0.23, -0.52, 0.42, 0.21],
          [0.54, 0.48, 0.32, 0.23],
        ]
  let crown = 0
  for (const [u, v, h, w] of spurs) {
    const dx = (x - u) / w,
      dy = (y - v) / w
    const d =
      (Math.abs(dx) ** 3 + Math.abs(dy) ** 3) ** (1 / 3) +
      0.09 * Math.sin(12 * x + phase) * Math.cos(14 * y)
    crown = Math.max(
      crown,
      h * (0.45 * ease(1.47, 0.36, d) + 0.55 * ease(0.81, torres ? 0.04 : 0.47, d)),
    )
  }
  const h = 0.23 * ease(1.15, 0.22, r) + 0.77 * crown
  const shade = karst
    ? crown > 0.62
      ? 0x6a873f
      : 0x879080
    : torres
      ? h > 0.71
        ? 0xe5effa
        : 0x697381
      : h > 0.75
        ? 0xe69457
        : h > 0.48
          ? 0xae5134
          : h > 0.33
            ? 0xd37444
            : 0xb9673a
  return [h, ease(0.04, 0.31, h), shade]
}

export function sculptAction(points, triangles, elev, grid, w, h) {
  const heights = slopes(points, triangles, elev)
  const sample = sampler(points, triangles, heights)
  const pts = [],
    levels = [],
    colors = [],
    used = new Set()
  let bridge
  const put = (u, v, z, weight = 0, color = 0) => {
    const x = Math.round(65535 * u),
      y = Math.round(65535 * v)
    const key = x + 65536 * y
    if (used.has(key)) return
    used.add(key)
    pts.push([x / 65535, y / 65535])
    levels.push(Math.min(255, Math.round(z)))
    colors.push(
      Math.round((color >> 16) * weight),
      Math.round(((color >> 8) & 255) * weight),
      Math.round((color & 255) * weight),
      Math.round(255 * weight),
    )
    return pts.length - 1
  }
  const forms = sites.map(([type, lon, lat, width, depth, angle]) => {
    const cos = Math.cos(lat * radians),
      c = Math.cos(angle),
      s = Math.sin(angle)
    const project = (x, y) => [
      (lon + 180 + (x * c * width - y * s * depth) / cos) / 360,
      (lat + 90 + x * s * width + y * c * depth) / 180,
    ]
    const base = sample(...project(0, 0))
    const prominence = {
      corcovado: 62,
      caldera: 103,
      fuji: 134,
      kibo: 141,
      karst: 70,
      uluru: 65,
      table: 86,
      mittens: 85,
      arches: 54,
      torres: 133,
      outcrop: 44,
    }[type]
    const top = Math.min(249, Math.max(28, base * 0.86) + prominence)
    return {
      type,
      lon,
      lat,
      project,
      top,
      contains(u, v) {
        const dx = (u * 360 - 180 - lon) * cos,
          dy = v * 180 - 90 - lat
        return Math.abs(dx * c + dy * s) < width * 1.03 && Math.abs(dy * c - dx * s) < depth * 1.03
      },
    }
  })
  // Weld the map seam, including both pole caps. Retain two distinct texture coordinates.
  for (const [i, [u, v]] of points.entries()) {
    if (v < 0.009 || v > 0.991 || forms.some((f) => f.contains(u, v))) continue
    put(u, v, u === 0 || u === 1 ? elev[i] : heights[i])
  }
  // A matched ring under each pole keeps Delaunay from joining a single
  // distant vertex to several non-adjacent copies of the same pole.
  for (let i = 0; i <= 52; i++)
    for (const d of [0, 0.008]) {
      put(i / 52, d, 19)
      put(i / 52, 1 - d, 0)
    }
  // Put extra vertices along steep coasts. Without these, a single triangle
  // can carry a strip of ocean all the way up an adjacent mountain face.
  for (let y = 44; y < h - 44; y += 4)
    for (let x = 3 + (y % 8) / 2; x < w - 3; x += 4) {
      const d = grid[y * w + x] - 127.5
      if (Math.abs(d) > 14) continue
      const u = (x + 0.5) / w,
        v = (y + 0.5) / h
      const level = sample(u, v)
      if (level < 25 || forms.some((f) => f.contains(u, v))) continue
      put(u, v, d < 0 ? 0 : Math.min(level, 10 + d * 3.2))
    }
  // Sample the waterline itself where a volcanic flank runs into the sea.
  // Leave the interior rings intact, including the openings in the arch.
  for (const form of forms) {
    const cx = Math.floor(((form.lon + 180) * w) / 360)
    const cy = Math.floor(((form.lat + 90) * h) / 180)
    for (let y = cy - 36; y <= cy + 36; y++)
      for (let x = cx - 56; x <= cx + 56; x++) {
        const u = (x + 0.5) / w,
          v = (y + 0.5) / h
        if (Math.abs(grid[y * w + x] - 127.5) <= 1.5 && form.contains(u, v)) put(u, v, 0)
      }
  }
  for (const { type, lon, lat, project, top } of forms) {
    const phase = lon + lat
    if (type === 'arches') bridge = { project, top }
    function add(x, y) {
      const [u, v] = project(x, y)
      const coast = grid[Math.floor(v * h) * w + Math.floor(u * w)]
      const [value, weight, tint] = section(type, x, y, phase)
      const inland = ease(127, 136, coast)
      const base = coast < 128 ? 0 : Math.max(10, sample(u, v))
      put(u, v, blend(base, top, clamp(value) * inland), weight * inland, tint)
    }
    if (['caldera', 'fuji', 'kibo'].includes(type)) {
      add(0, 0)
      const r = type === 'kibo' ? 0.23 : type === 'fuji' ? 0.09 : 0.17
      for (const d of [r * 0.51, r * 0.8, r * 1.06, r * 1.36, 0.44, 0.62, 0.84, 1.08, 1.32]) {
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12 + phase + 0.035 * Math.sin(d * 9 + i * 6)
          const b = d * (1 + 0.035 * Math.sin(7 * i + d * 4))
          add(b * Math.cos(a), b * Math.sin(a))
        }
      }
    } else {
      const n = type === 'outcrop' ? 8 : 12
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++) {
          const x = (i + 0.24 * Math.cos(i * 13.17 + j * 1.8 + phase)) / n,
            y = (j + 0.25 * Math.sin(i * 1.93 - j * 9 + phase)) / n
          // Leave the two keystones open for the natural bridge below.
          if (type === 'arches' && Math.hypot(Math.abs(x) - 0.39, y) < 0.196) continue
          add(x, y)
        }
    }
  }
  // Stitch a curved sandstone vault directly into the two exposed rings.
  // Its underside and top share the same vertices as the valley walls.
  const sides = 10
  function archRing(t) {
    return Array.from({ length: sides }, (_, i) => {
      const a = (i * 2 * Math.PI) / sides
      const x = Math.cos(t) * (-0.39 + 0.092 * Math.cos(a))
      const y = 0.123 * Math.sin(a)
      const z = bridge.top - 6 + (25 - 6 * Math.cos(a)) * Math.sin(t)
      return put(...bridge.project(x, y), z, 1, Math.cos(a) > 0.28 ? 0xb05a3b : 0xec9252)
    })
  }
  let left = archRing(0)
  const right = archRing(Math.PI)
  const rim = new Set([...left, ...right])
  const base = Delaunator.from(pts).triangles,
    faces = []
  for (let i = 0; i < base.length; i += 3) {
    const a = base[i],
      b = base[i + 1],
      c = base[i + 2]
    if (rim.has(a) && rim.has(b) && rim.has(c)) continue
    faces.push(a, b, c)
  }
  if (base.length - faces.length !== 6 * (sides - 2)) throw Error('Open arch seam')
  for (let j = 1; j <= 9; j++) {
    const next = j === 9 ? right : archRing((Math.PI * j) / 9)
    for (let i = 0; i < sides; i++) {
      const n = (i + 1) % sides
      faces.push(left[n], left[i], next[i], left[n], next[i], next[n])
    }
    left = next
  }
  return { pts, mesh: Uint32Array.from(faces), elev: levels, strata: new Uint8Array(colors) }
}
