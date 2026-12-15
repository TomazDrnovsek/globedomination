import * as T from 'three'
import { random } from '../sim/bot'
import { transform } from '../render/models'
import { ll } from '../render/geo'
import type { Miniatures } from '../render/miniatures'
import type { Surface } from './surface'
import { continent } from './land'
import { cover, arid } from './terrain'

// Change the actual Action surface before building the collision bins. Each
// triangle gets one rock/grass decision so outcrops end on a real mesh edge.
export function highlands(geometry: T.BufferGeometry) {
  const heights = geometry.getAttribute('elevation')
  const faces = new Float32Array(heights.count)
  for (let i = 0; i < heights.count; i += 3) {
    let h = 0
    for (let k = i; k < i + 3; k++) {
      const e = heights.getX(k)
      const raised =
        e + 0.093 * T.MathUtils.smoothstep(e, 0.09, 0.3) * (1 - T.MathUtils.smoothstep(e, 0.32, 0.76))
      heights.setX(k, raised)
      h += heights.getX(k)
    }
    faces.fill(h / 3, i, i + 3)
  }
  geometry.setAttribute('ridge', new T.BufferAttribute(faces, 1))
  return geometry
}

export function paintFaces(mat: T.ShaderMaterial) {
  mat.vertexShader =
    'attribute float ridge; varying float faceHeight;\n' +
    mat.vertexShader.replace('tc=uv;', 'faceHeight=ridge;tc=uv;').replace(/vp\.y\+=.*?;/, '')
  mat.fragmentShader =
    'varying float faceHeight;\n' +
    mat.fragmentShader
      .replace(
        'float mountain=smoothstep(.145,.36,rock)*island;',
        `
      float high=step(.16,faceHeight)*island;
      float mountain=step(.44+.09*(tone-.5),faceHeight)*island;
      float cliff=step(.22,faceHeight)*step(.19,1.-dot(normal,n));
      mountain=max(mountain,cliff*island);
      albedo*=1.-high*(.07+.12*(1.-tone));
    `,
      )
      .replace('.026+.21*island+.71*mountain', '.026+.21*island+.45*high+.26*mountain')
}

// Reuse the existing instance budgets. Bias tree locations into coherent
// stands with a few windward fringes. Match the coarse and close-up layers.
export function plant(minis: Miniatures, surface: Surface) {
  const rng = random(24701)
  const v = new T.Vector3(),
    east = new T.Vector3(),
    north = new T.Vector3()
  const vertical = new T.Vector3(0, 1, 0)
  const shadows: T.Matrix4[] = []
  for (const { mesh, items, near } of minis.packs) {
    const type = mesh.name
    if (!['grove', 'pine', 'palm', 'scrub', 'farm', 'hamlet'].includes(type)) continue
    const tree = type === 'grove' || type === 'pine'
    let count = 0
    const capacity = items.length
    const seeds = tree ? items.slice() : items
    for (let i = 0; i < seeds.length && count < capacity; i++) {
      const m = seeds[i]
      const origin = new T.Vector3().setFromMatrixPosition(m).normalize()
      const density = cover(origin.toArray())
      if (tree && density < 0.59 + rng() * 0.16) continue
      if (!tree && (type === 'farm' || type === 'hamlet') && density > 0.82) continue
      east.crossVectors(vertical, origin).normalize()
      north.crossVectors(origin, east)
      const size = m.getMaxScaleOnAxis()
      const group = tree && near ? 3 + Math.floor(rng() * 6) : 1
      const heading = rng() * Math.PI
      for (let j = 0; j < group && count < capacity; j++) {
        const d = Math.sqrt(j) * 0.0075,
          theta = j * 2.4 + heading
        v.copy(origin)
          .addScaledVector(east, d * Math.cos(theta))
          .addScaledVector(north, d * Math.sin(theta) * 0.64)
          .normalize()
        if (!continent(v.toArray())) continue
        const { lon, lat } = ll(v)
        if (tree && (arid(lon, lat) || cover(v.toArray()) < 0.48)) continue
        const z = surface.elevation(v)
        if (z < 1.005 || z > (tree ? 1.029 : 1.021)) continue
        const s = size * (tree ? 0.68 + rng() * 0.3 : 1)
        items[count++] = transform(v, z - 0.055 * s, s, 6.28 * rng()).clone()
        if (near) {
          v.addScaledVector(east, s * 0.26)
            .addScaledVector(north, -s * 0.2)
            .normalize()
          shadows.push(
            transform(v, z + 0.00028, s)
              .clone()
              .scale(new T.Vector3(1.03, 1, 0.67)),
          )
        }
      }
    }
    items.length = count
  }
  const shade = minis.packs.find((p) => p.near && p.mesh.material === minis.localShade)
  if (shade) shade.items = shadows.slice(0, shade.mesh.instanceMatrix.count)
  // Large old tree shadows are baked at the former positions.
  for (const pack of minis.packs)
    if (pack.mesh.material === minis.shade)
      pack.items = pack.items.filter((m) => m.getMaxScaleOnAxis() > 0.063)
}
