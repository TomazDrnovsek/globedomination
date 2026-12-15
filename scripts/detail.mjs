import { mesh } from 'topojson-client'
import { readFileSync } from 'node:fs'
// A signed antialiased map. Borders occupy negative values, rivers positive.
export function detail() {
  const atlas = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'))
  const width = 4096,
    height = 2048
  const data = new Uint8Array(width * height).fill(128)
  function line(a, b, river) {
    const [x, y] = a,
      [u, v] = b,
      dx = u - x,
      dy = v - y,
      len = dx * dx + dy * dy
    if (len > 150 ** 2 || len < 1e-10) return
    const pad = river ? 4 : 2
    for (let i = Math.floor(Math.min(y, v) - pad); i < Math.max(y, v) + pad; i++) {
      for (let j = Math.floor(Math.min(x, u) - pad); j < Math.max(x, u) + pad; j++) {
        const t = Math.max(0, Math.min(1, ((j - x) * dx + (i - y) * dy) / len))
        const d = Math.hypot(j - x - t * dx, i - y - t * dy)
        const weight = Math.max(0, Math.min(1, (river ? 2.45 : 1.49) - d))
        const k = i * width + ((j + width) % width)
        if (river && weight > 0) data[k] = Math.max(data[k], 128 + 127 * weight)
        else if (!river) data[k] = Math.min(data[k], 128 - 128 * weight)
      }
    }
  }
  function paint(ring, river = false) {
    const points = ring.map(([x, y]) => [
      ((x + 180) * width) / 360 - 0.5,
      ((y + 90) * height) / 180 - 0.5,
    ])
    for (let i = 1; i < points.length; i++) line(points[i - 1], points[i], river)
  }
  for (const ring of mesh(atlas, atlas.objects.countries, (a, b) => a !== b).coordinates) paint(ring)
  // Stylized courses. These have no effect on travel or targeting.
  const paths = [
    [
      31.3, 31.6, 31.25, 30, 30.8, 29, 30.9, 27.5, 32.7, 26, 32.6, 24, 31.5, 22, 30.4, 19.5, 31.6, 18,
      33.6, 18, 32.5, 15.6, 32.8, 12.5, 31.1, 9.5, 31.7, 6, 30.9, 4, 32.6, 1,
    ],
    [32.5, 15.6, 34, 13, 35.8, 11.3, 37.4, 11.7],
    [
      -11, 9.7, -9.6, 11.2, -8, 12.6, -6.2, 13.3, -4.5, 14.4, -3.6, 15.8, -2.8, 16.9, -0.3, 16.7, 1.3,
      15.2, 2, 13.5, 3.8, 11.8, 4.7, 9.9, 6.6, 9.3, 6.7, 7.8, 6.2, 6, 5.9, 4.2,
    ],
    [12.4, -6, 16, -4, 17, -2, 18.3, 0.5, 20, 2, 24, 2.4, 26, 1, 25, -2, 27, -5, 25, -9],
    [8.6, 47, 7.5, 47.5, 7.9, 48, 8.35, 49.5, 7.5, 50.4, 6.7, 51.8, 4.2, 52],
    [
      9, 48, 12.8, 48.6, 14, 48.2, 16.3, 48.3, 19, 47.6, 18.9, 46.2, 20.5, 44.8, 22.4, 44.7, 23.5, 43.6,
      27.9, 44, 28.2, 45.4, 29.8, 45.2,
    ],
    [
      32, 57, 38, 57, 41, 57.7, 44, 56.2, 49, 55.8, 50, 53, 48, 52.4, 45, 49.1, 44.8, 48.7, 48.1, 46, 49,
      45.5,
    ],
    [48.5, 30, 47.3, 31, 44.3, 32, 41, 34.4, 38.5, 36.4, 38.7, 38.6],
    [48, 30, 46.3, 32.6, 44.5, 33.4, 43, 35, 43, 37.2, 41, 38],
    [67.5, 23.8, 68.3, 26, 68.9, 28, 71, 31.4, 72.7, 34, 75, 35, 78, 34],
    [89, 22, 89.3, 24, 84, 25.6, 80, 26.4, 78, 29.8],
    [-49, -0.5, -53, -1.7, -56, -2, -60, -3, -64, -3.8, -70, -4, -74, -4, -75, -8],
    [-89, 29, -91, 31, -91.3, 34, -90, 36, -90, 39, -91, 41, -90.5, 43, -93, 45, -94, 47],
    [121.8, 31.3, 119, 32, 116.3, 30, 114, 30.6, 112, 29.4, 109, 31, 106, 29.3, 103, 28.7],
    [120, 38, 117, 36.6, 115, 35, 111, 35, 110, 40, 107, 40, 103, 36],
  ]
  for (const path of paths) {
    const ring = []
    for (let i = 0; i < path.length; i += 2) ring.push(path.slice(i, i + 2))
    const samples = []
    for (let i = 0; i < ring.length - 1; i++) {
      const a = ring[Math.max(0, i - 1)],
        b = ring[i],
        c = ring[i + 1],
        d = ring[Math.min(ring.length - 1, i + 2)]
      for (let j = 0; j < 10; j++) {
        const t = j / 10
        samples.push(
          [0, 1].map(
            (k) =>
              b[k] +
              0.5 *
                t *
                (c[k] -
                  a[k] +
                  t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * b[k] - 3 * c[k] + d[k] - a[k]))),
          ),
        )
      }
    }
    paint([...samples, ring.at(-1)], true)
  }
  return data
}
