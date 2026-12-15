import * as T from 'three'
// The detail map stores rivers above neutral gray and borders below it.
// Leave room for the crown so clusters do not bridge narrow channels.
export function nearRiver(map: T.DataTexture, lon: number, lat: number, margin: 1 | 4) {
  const { width, height, data } = map.image
  if (!data) return false
  const x = Math.floor(((lon + 180) * width) / 360)
  const y = Math.floor(((lat + 90) * height) / 180)
  for (let dy = -margin; dy <= margin; dy += margin) {
    for (let dx = -margin; dx <= margin; dx += margin) {
      if (data[(y + dy) * width + ((x + dx + width) % width)] > 146) return true
    }
  }
  return false
}

// NASA MODIS IGBP land-cover classes averaged into 640 × 320 bins.
// The build also derives the shared movement mask from these same cells.
export async function loadCanopy() {
  const file = await fetch(new URL('./canopy.bin', import.meta.url))
  if (!file.ok) throw Error('Missing local forest atlas')
  const data = await new Response(file.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (data.byteLength !== 640 * 320) throw Error('Incomplete forest atlas')
  return new Canopy(new Uint8Array(data))
}
export class Canopy {
  constructor(private data: Uint8Array) {}
  density(lon: number, lat: number) {
    const x = ((lon + 180) * 640) / 360 - 0.5,
      y = T.MathUtils.clamp(((lat + 90) * 320) / 180 - 0.5, 0, 319)
    const a = Math.floor(x),
      b = Math.floor(y)
    const i = (a + 640) % 640,
      j = (i + 1) % 640
    const row = (n: number) => this.data[n * 640 + i] * (1 - x + a) + this.data[n * 640 + j] * (x - a)
    return T.MathUtils.lerp(row(b), row(Math.min(319, b + 1)), y - b) / 32
  }
}
