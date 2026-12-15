import * as T from 'three'
import { regionalColor } from './biomes'
import { random } from '../sim/bot'
import { transform } from '../render/models'
import { ll, type Geography } from '../render/geo'
import type { Miniatures } from '../render/miniatures'
import type { Surface } from './surface'
import { continent } from './land'
import { cover, arid } from './terrain'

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

export function paintFaces(mat: T.ShaderMaterial, geo: Geography) {
  regionalColor(mat, geo)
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
      .replace('regional*.46*edge(-cartography', 'island*regional*.46*edge(-cartography')
      .replace('.026+.21*island+.71*mountain', '.026+.21*island+.32*high+.26*mountain')
      .replace(
        /  albedo=mix\(albedo,vec3\(\.055,\.447.*?;/,
        `
        // A broken alluvial shelf, a pale lip and a deep central channel.
        vec2 banks=vec2(1./4096.,1./2048.);
        float meander=texture2D(gust,geo*.0019).r-.5;
        vec2 shift=vec2(meander,.48*sin(geo.x*4.+geo.y*3.1))*banks*regional;
        float bed=max(0.,texture2D(detail,tc+shift).r-.502)*2.;
        float bank=0.;
        for(int i=0;i<4;i++){
          vec2 off=(i<2?vec2(banks.x,0.):vec2(0.,banks.y))*(i==0||i==2?-1.:1.);
          bank=max(bank,texture2D(detail,tc+shift+off*(1.34+.48*meander)).r-.502);
        }
        float grit=texture2D(gust,geo*.057).r;
        float cut=bed+.28*(grit-.5)+.52*meander;
        float filterWidth=clamp(fwidth(bed)*.62,.054,.4);
        float valley=edge(bank,.11,.11)*(1.-regional)*island;
        albedo=mix(albedo,vec3(.17,.46,.28),valley*.59);
        float lip=edge(bank,.11+.14*meander,.12)*regional*island;
        vec3 silt=mix(vec3(.16,.33,.2),vec3(.79,.65,.36),.46+.33*dry+.3*meander);
        albedo=mix(albedo,silt,lip*(.61+.28*grit));
        albedo=mix(albedo,mix(vec3(.26,.40,.22),vec3(.81,.69,.45),.35+.46*dry+.22*grit),lip*edge(cut,.17,.15)*(.79+.16*sub));
        vec3 shallows=mix(vec3(.67,.83,.68),vec3(.14,.66,.68),smoothstep(.28,.65,cut));
        vec3 channel=mix(shallows,vec3(.03,.38,.54),smoothstep(.55,1.22,cut));
        channel+=nearby*.05*texture2D(gust,geo*.08+time*4.).g;
        albedo=mix(albedo,channel,(.94+.06*regional)*island*edge(cut,mix(.32,.53,regional),filterWidth));
      `,
      )
}

// Reuse the existing instance budgets. Bias tree locations into coherent
// stands with a few windward fringes. Match the coarse and close-up layers.
export function plant(minis: Miniatures, surface: Surface) {
  const rng = random(24701)
  const v = new T.Vector3(),
    east = new T.Vector3(),
    north = new T.Vector3()
  const vertical = new T.Vector3(0, 1, 0)
  const shadows: T.Matrix4[] = [],
    broad: T.Matrix4[] = []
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
      if (tree && density < (near ? 0.59 : 0.41) + rng() * 0.16) continue
      if (!tree && (type === 'farm' || type === 'hamlet') && density > 0.82) continue
      east.crossVectors(vertical, origin).normalize()
      north.crossVectors(origin, east)
      const size = m.getMaxScaleOnAxis()
      let group = 1
      if (tree && near) group = 3 + Math.floor(rng() * 6)
      else if (tree && density > 0.57) group = 2 + Math.floor(rng() * 3)
      const heading = rng() * Math.PI
      for (let j = 0; j < group && count < capacity; j++) {
        const d = Math.sqrt(j) * (near ? 0.0075 : 0.028),
          theta = j * 2.4 + heading
        v.copy(origin)
          .addScaledVector(east, d * Math.cos(theta))
          .addScaledVector(north, d * Math.sin(theta) * 0.64)
          .normalize()
        if (!continent(v.toArray())) continue
        const { lon, lat } = ll(v)
        if (tree && (arid(lon, lat) || cover(v.toArray()) < (near ? 0.48 : 0.41))) continue
        const z = surface.elevation(v)
        if (z < 1.005 || z > (tree ? 1.029 : 1.021)) continue
        const s = tree && !near ? 0.012 + rng() * 0.011 : size * (tree ? 0.68 + rng() * 0.3 : 1)
        items[count++] = transform(v, z - 0.055 * s, s, 6.28 * rng()).clone()
        if (near || tree) {
          v.addScaledVector(east, s * 0.26)
            .addScaledVector(north, -s * 0.2)
            .normalize()
          const shade = near ? shadows : broad
          shade.push(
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
  // Rebuild contact shadows where the orbital stands actually took root.
  for (const pack of minis.packs)
    if (!pack.near && pack.mesh.name === 'shade')
      pack.items = broad.slice(0, pack.mesh.instanceMatrix.count)
}
