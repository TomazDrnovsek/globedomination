import * as T from 'three'
import { oceanSurface } from './ocean'
import { regionalColor } from './biomes'
import { random } from '../sim/bot'
import { transform } from '../render/models'
import { ll, type Geography } from '../render/geo'
import type { Miniatures } from '../render/miniatures'
import type { Surface } from './surface'
import { continent } from './land'
import { nearRiver, type Canopy } from './canopy'

// Change the actual Action surface before building the collision bins. Each
// triangle gets one rock/grass decision so outcrops end on a real mesh edge.
export function highlands(geometry: T.BufferGeometry) {
  const heights = geometry.getAttribute('elevation')
  // Average the slopes at welded vertices. Keep authored summits sharp
  // while giving isolated high triangles a skirt of rising foothills.
  const uv = geometry.getAttribute('uv')
  const key = (i: number) =>
    Math.round(uv.getY(i) * 65535) * 65536 + (Math.round(uv.getX(i) * 65535) % 65535)
  const slopes = new Map<number, { sum: number; n: number }>()
  for (let i = 0; i < heights.count; i += 3) {
    const total = heights.getX(i) + heights.getX(i + 1) + heights.getX(i + 2)
    for (let j = i; j < i + 3; j++) {
      const id = key(j),
        row = slopes.get(id) ?? { sum: 0, n: 0 }
      row.sum += total - heights.getX(j)
      row.n += 2
      slopes.set(id, row)
    }
  }
  const faces = new Float32Array(heights.count)
  for (let i = 0; i < heights.count; i += 3) {
    let h = 0
    for (let k = i; k < i + 3; k++) {
      const raw = heights.getX(k),
        row = slopes.get(key(k))!
      const weight =
        0.43 * T.MathUtils.smoothstep(raw, 0.035, 0.115) * (1 - T.MathUtils.smoothstep(raw, 0.32, 0.62))
      const e = T.MathUtils.lerp(raw, row.sum / row.n, weight)
      const raised =
        e + 0.068 * T.MathUtils.smoothstep(e, 0.09, 0.3) * (1 - T.MathUtils.smoothstep(e, 0.32, 0.76))
      heights.setX(k, raised)
      h += heights.getX(k)
    }
    faces.fill(h / 3, i, i + 3)
  }
  geometry.setAttribute('ridge', new T.BufferAttribute(faces, 1))
  return geometry
}

export function paintFaces(mat: T.ShaderMaterial, geo: Geography, canopy: Canopy) {
  regionalColor(mat, geo, canopy)
  oceanSurface(mat)
  mat.vertexShader =
    'attribute float ridge; varying float faceHeight;\n' +
    mat.vertexShader.replace('tc=uv;', 'faceHeight=ridge;tc=uv;').replace(/vp\.y\+=.*?;/, '')
  mat.fragmentShader =
    'varying float faceHeight;\n' +
    mat.fragmentShader
      .replace(
        'float mountain=smoothstep(.145,.36,rock)*island;',
        `
      float high=(.66*smoothstep(.14,.41,rock)+.34*smoothstep(.14,.41,faceHeight))*island;
      float exposure=.68*rock+.32*faceHeight + .039*sub;
      // The high plateau keeps its alpine grass and ochres on shallow grades.
      float slopeMask=smoothstep(.015,.19,1.-dot(normal,n));
      float mountain=smoothstep(.44,.55,exposure+.023*(tone-.5))*island;
      mountain*=mix(.19,1.,max(slopeMask,smoothstep(.52,.63,rock)));
      float cliff=smoothstep(.29,.48,exposure)*smoothstep(.13,.27,1.-dot(normal,n));
      mountain=max(mountain,cliff*island);
      vec3 scree=vec3(.56,.48,.325)*(.93+.14*tone+.07*sub);
      albedo=mix(albedo,scree,high*(.41+.34*dry+.17*slopeMask));
      albedo+=high*(1.-slopeMask)*vec3(.062,.066,.059)*sub;
      albedo*=1.-high*(.045+.08*(1.-tone));
    `,
      )
      .replace('.026+.21*island+.71*mountain', '.026+.21*island+.32*high+.26*mountain')
      .replace(
        'float beach=1.',
        `
        // Bend the centreline at two scales and vary channel width separately.
        // Fade fine detail at the horizon to keep thin channels continuous.
        vec2 texel=vec2(1./4096.,1./2048.);
        vec3 eddies=texture2D(gust,geo*.016).rgb-.5;
        vec2 offset=(veins.rg*2.7+eddies.rg*.83)*texel*regional;
        float bed=max(0.,texture2D(detail,tc+offset).r-.502)*2.;
        float width=clamp(.45*grain.b+.50*veins.b+.21*eddies.r,-.34,.34);
        float edgeLevel=mix(.29,.55+width,regional);
        float aaRiver=clamp(.49*fwidth(bed),.07,.27);
        float river=edge(bed,edgeLevel,aaRiver)*island;
        float floodplain=smoothstep(.04,.31,bed)*(1.-river)*island;
        // Only occasional sand bars. The rest of the bank runs into grass.
        float bar=smoothstep(.06,.43,veins.g+.38*eddies.b+.16*dry);
        land=mix(land,mix(vec3(.16,.40,.22),vec3(.84,.72,.47),bar),floodplain*(.25+.46*bar));
        float beach=1.`,
      )
      .replace(
        'vec3 deep=mix',
        `
        float channelDepth=1.5+smoothstep(.0,.48,bed-edgeLevel)*(.97+2.7*(.5+grain.r));
        depth=mix(depth,channelDepth,river*smoothstep(.0,1.3,coast));
        island-=river;
        vec3 deep=mix`,
      )
      .replace(
        /  albedo=mix\(albedo,vec3\(\.96,\.88.*?;[\s\S]*?  albedo=mix\(albedo,vec3\(\.055,\.447.*?;/,
        `
        float border=edge(-cartography,.365,clamp(fwidth(cartography)*.56,.024,.15));
        albedo=mix(albedo,vec3(.96,.88,.68),island*regional*.36*border);`,
      )
}
// Reuse the existing instance budgets. Bias tree locations into coherent
// stands with a few windward fringes. Match the coarse and close-up layers.
export function plant(minis: Miniatures, surface: Surface, canopy: Canopy, river: T.DataTexture) {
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
    if (tree && !near) continue
    let count = 0
    const capacity = items.length
    const seeds = tree ? items.slice() : items
    for (let i = 0; i < seeds.length && count < capacity; i++) {
      const m = seeds[i]
      const origin = new T.Vector3().setFromMatrixPosition(m).normalize()
      const position = ll(origin)
      const density = canopy.density(position.lon, position.lat)
      if (tree && density < 0.055 + rng() * 0.52) continue
      if (!tree && (type === 'farm' || type === 'hamlet') && density > 0.82) continue
      east.crossVectors(vertical, origin).normalize()
      north.crossVectors(origin, east)
      const size = m.getMaxScaleOnAxis()
      const group = tree ? 2 + Math.floor(density * 4 + rng() * 3) : 1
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
        if (tree && canopy.density(lon, lat) < 0.035) continue
        if (nearRiver(river, lon, lat, 1)) continue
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
}
