import * as T from 'three'
import { unit, type Geography } from '../render/geo'
import { cover, arid } from './terrain'

// Angular brush strokes along the long axis of each formation. Bake once so
// the number of named areas doesn't affect the shader's cost per pixel.
type Belt = [longitude: number, latitude: number, length: number, width: number, tilt: number]
const sand: Belt[] = [
  // Grand Erg Occidental, Libyan Sand Sea, Ténéré and western Sahara
  [-1, 30, 6, 3, -12],
  [24, 24, 7, 5, -58],
  [11, 18, 6, 4, 30],
  [-9, 21, 8, 5, 50],
  [51, 20, 7, 4, 9],
  [18, -23, 6, 4, 72],
  [13, -24, 5, 1.3, 78],
  [83, 39, 7, 3, 7],
  [106, 43, 11, 4, -10],
  [71, 27, 4, 2, 68],
  [123, -21, 6, 3, -4],
  [136, -25, 6, 4, -29],
  [-69, -23, 6, 1.6, 81],
]
const floodplains: Belt[] = [
  // Amazon, Orinoco, Pantanal, Paraná
  [-61, -4, 18, 7, 6],
  [-66, 7, 7, 3, 8],
  [-57, -17, 4, 3, -45],
  [-59, -29, 7, 2, 85],
  // Congo, Okavango, Nile, Niger
  [21, -1, 10, 7, 16],
  [22, -19, 3, 2, -45],
  [31, 22, 10, 1.7, 90],
  [31, 30, 3, 2, 0],
  [-4, 15, 4, 2, 32],
  [-91, 34, 8, 2, 94],
  [-88, 30, 4, 2, 0],
  [88, 24, 6, 3, -16],
  [105, 14, 6, 3, 104],
  [116, 31, 9, 3, 2],
  [127, 62, 11, 4, 83],
  [71, 58, 12, 5, 75],
  [26, 45, 5, 2, 6],
]
const reefs: Belt[] = [
  // Great Barrier Reef, Coral Triangle, New Caledonia, Maldives
  [146.3, -15, 6, 1.7, -61],
  [150.6, -20.4, 5, 1.65, -41],
  [155, -12, 5, 2, -21],
  [165, -21, 4, 1.5, -38],
  [130, -1, 6, 3, 15],
  [119, 9, 5, 2, 56],
  [73, 3, 6, 1.5, 91],
  // Red Sea, East African coast, Bahamas, Belize and Abrolhos
  [38, 20, 7, 1.25, -58],
  [40, -12, 6, 1.8, 73],
  [-77, 24, 6, 3, -38],
  [-87, 18, 4, 1.6, 79],
  [-38, -18, 4, 1.5, 77],
  [-146, -16, 8, 3, -26],
  [-159, 0, 6, 2, 83],
]
// At high latitudes the reef channel holds ice instead. Glaciers follow
// the mountain faces and expose bare rock on steep grades.
const glaciers: Belt[] = [
  [-73.4, -48, 4.2, 1.5, 83],
  [-140, 60, 8, 2.4, -18],
  [-49, 68, 7, 3, 68],
  [7, 61.6, 4, 1.6, 49],
  [169, -44, 3.8, 1.4, 39],
  [-18, 64, 3, 1.3, -4],
  [74, 39, 4, 1.4, 12],
  [88, 28.5, 6, 1.3, -6],
]
const W = 1440,
  H = W / 2
function atlas(geo: Geography) {
  const data = new Uint8Array(W * H * 4)
  for (const [channel, belts] of [sand, floodplains, reefs, glaciers].entries()) {
    for (const [lon, lat, a, b, angle] of belts) {
      const theta = (angle * Math.PI) / 180,
        c = Math.cos(theta),
        s = Math.sin(theta)
      const reach = 4 * Math.ceil(Math.max(a, b))
      const x0 = (lon + 180) * 4,
        y0 = (lat + 90) * 4
      for (let y = Math.floor(y0 - reach); y <= y0 + reach; y++) {
        for (let x = Math.floor(x0 - reach); x <= x0 + reach; x++) {
          const dx = (x + 0.5 - x0) / 4,
            dy = (y + 0.5 - y0) / 4
          const u = (dx * c + dy * s) / a
          let v = (dy * c - dx * s) / b
          // Stagger the channels and break the edges into shelves and cays.
          v += 0.16 * Math.sin(u * 6 + lat) + 0.12 * Math.sin(u * 12 - lon)
          const d = u * u + v * v
          if (d >= 1) continue
          const i = 4 * (y * W + x) + Math.min(channel, 2)
          data[i] = Math.max(
            data[i],
            Math.round(
              255 *
                (1 - d) *
                (channel === 2
                  ? 0.68 + 0.21 * Math.cos(u * 22 + v * 6) + 0.1 * Math.sin(v * 18 + u * 5)
                  : 1),
            ),
          )
        }
      }
    }
  }
  // Sample the movement cover field in land regions. The fine geometry
  // follows the same valleys, leaving distinct open grassland between stands.
  const point = new T.Vector3()
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lon = (x + 0.5) / 4 - 180,
        lat = (y + 0.5) / 4 - 90
      if (Math.abs(lat) > 67 || arid(lon, lat) || !geo.land(lon, lat)) continue
      const canopy = T.MathUtils.smoothstep(cover(unit(lon, lat, point).toArray()), 0.46, 0.96)
      data[4 * (y * W + x) + 3] = Math.round(255 * canopy)
    }
  const map = new T.DataTexture(data, W, H)
  map.wrapS = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
// Feed tributaries into the existing detail map before upload so the river
// banks, zoom filtering and late-game flood mask apply to them too.
function tributaries(detail: T.DataTexture) {
  const { data, width, height } = detail.image
  if (!data) return
  const rivers = [
    // Madeira, Rio Negro, Tapajós, Paraná, São Francisco
    [-65, -16, -64, -13, -65, -11, -64, -9, -61, -6, -58.8, -3],
    [-67, 2, -67, 0, -64, -0.4, -61, -2, -60, -3],
    [-56, -12, -58, -8, -57, -6, -55, -4, -55, -2],
    [-50, -19, -54, -22, -55, -26, -59, -27, -60.6, -32, -58.4, -34.5],
    [-45, -19, -44, -13, -41, -9.4, -37, -10.5],
    // Missouri, Ohio, Mackenzie and Colorado
    [-111, 46, -105, 48, -101, 47, -99, 43, -96, 42, -95, 39, -92, 38.5, -90, 39],
    [-80, 40, -83, 38.5, -86, 38, -89, 37],
    [-114, 61, -120, 62, -124, 65, -135, 68, -135, 69],
    [-106, 40, -109, 38, -111, 37, -114.5, 36, -114.8, 32],
    // Zambezi, Kasai, Orange and the Niger delta
    [19, -12, 23, -15, 25, -18, 29, -16, 33, -16, 36, -18],
    [20, -11, 21, -8, 20, -5, 17, -3],
    [28, -30, 24, -30, 21, -28.5, 19, -29, 16.5, -28.6],
    [6.6, 7.8, 6, 6, 5.4, 5.3],
    // Mekong, Irrawaddy, Brahmaputra, Ob, Lena and Murray
    [99, 30, 100, 23, 101, 20, 104, 18, 106, 14, 105, 11, 106, 9],
    [97, 27, 96, 23, 95, 21, 95, 16],
    [84, 30, 91, 29, 95, 29.5, 95.3, 27.7, 90, 26, 89.3, 24],
    [85, 52, 83, 56, 78, 59, 68, 61, 65, 66, 69, 67],
    [106, 55, 112, 57, 125, 61, 130, 62, 124, 67, 127, 72],
    [147, -36, 144, -35, 141, -34, 139, -34.3, 139, -35.5],
    // Dnieper and Rhône
    [33, 54, 30, 51, 32, 49, 35, 48, 33, 46.6],
    [6, 46.3, 5, 45, 4.7, 43.5],
  ]
  for (const path of rivers) {
    const points = []
    for (let i = 0; i < path.length; i += 2)
      points.push(
        new T.Vector2(((path[i] + 180) * width) / 360 - 0.5, ((path[i + 1] + 90) * height) / 180 - 0.5),
      )
    const curve = new T.SplineCurve(points)
    const count = Math.ceil(curve.getLength() * 1.7)
    for (const [j, p] of curve.getPoints(count).entries()) {
      const radius = 1.5 + (0.62 * j) / count
      for (let y = Math.floor(p.y) - 2; y <= p.y + 2; y++)
        for (let x = Math.floor(p.x) - 2; x <= p.x + 2; x++) {
          const d = Math.hypot(x - p.x, y - p.y)
          if (d > radius) continue
          const index = y * width + x
          data[index] = Math.max(data[index], 128 + Math.round(127 * Math.min(1, radius - d)))
        }
    }
  }
}

export function regionalColor(mat: T.ShaderMaterial, geo: Geography) {
  tributaries(mat.uniforms.detail.value)
  mat.uniforms.biomes = { value: atlas(geo) }
  mat.fragmentShader =
    'uniform sampler2D biomes;\n' +
    mat.fragmentShader
      .replace(
        'float ice=smoothstep',
        `
      vec2 grainUV=geo*.00125;
      vec3 grain=texture2D(gust,grainUV).rgb-.5;
      vec3 veins=texture2D(gust,geo*.0043).rgb-.5;
      vec4 biome=texture2D(biomes,tc+grain.xy*vec2(.006,.009)+veins.rg*vec2(.002,.003));
      float low=1.-smoothstep(.17,.5,rock);
      float grove=biome.a*low*(1.-dry);
      float marsh=smoothstep(.04,.77,biome.g+biome.g*(1.2*grain.r+.92*grain.g+.64*veins.r))*low;
      land=mix(land,mix(vec3(.54,.67,.29),vec3(.075,.38,.22),biome.a),grove*.68);
      land=mix(land,mix(vec3(.41,.66,.28),vec3(.06,.43,.315),.47+.41*grain.g+.33*biome.a),.8*marsh);
      float erg=smoothstep(.06,.89,biome.r+.32*grain.r*biome.r)*low;
      dry=max(dry,erg)*(1.-marsh);
      land=mix(land,vec3(.944,.628,.284)+.07*grain.g,erg*.88);
      float ice=smoothstep`,
      )
      .replace(
        'vec3 albedo=mix(sea,land,island);',
        `
      // Pale broken reef crests enclose a deeper turquoise lagoon. Leave
      // the original beaches and the playable coastline completely intact.
      float cold=max(step(36.,lat),step(25.,geo.y)*step(65.,geo.x));
      float shelf=(1.-cold)*biome.b*(1.+.8*grain.r+.78*veins.g+.44*grain.b);
      float shoal=smoothstep(.22,.63,shelf);
      float crest=smoothstep(.60,.88,shelf);
      vec3 lagoon=mix(vec3(.026,.38,.48),vec3(.09,.75,.72),shoal);
      lagoon+=crest*vec3(.34,.18,.11)*smoothstep(-.35,.2,grain.b);
      sea=mix(sea,lagoon,smoothstep(.04,.51,shelf)*smoothstep(.55,2.4,depth)*.91);
      vec3 albedo=mix(sea,land,island);`,
      )
      .replace(
        'albedo=mix(albedo,stone,mountain);',
        `
      albedo=mix(albedo,stone,mountain);
      float glacier=biome.b*island*cold;
      glacier*=1.-smoothstep(.24,.56,slope);
      float cracks=grain.r*.34+veins.b*.29+.12*(tone-.5);
      vec3 frost=mix(vec3(.30,.65,.79),vec3(.895,.971,1.),smoothstep(.25,.68,glacier+cracks));
      albedo=mix(albedo,frost,smoothstep(.12,.49,glacier*(1.+cracks)));
      `,
      )
      .replace(
        'float blade=smoothstep',
        `
      float dune=fract(sandUV.y*.29+.29*sin(sandUV.x*.79+drift.g*2.)+.31*drift.r);
      float back=smoothstep(.07,.72,dune)-smoothstep(.72,.79,dune);
      float slip=smoothstep(.72,.78,dune)*(1.-smoothstep(.78,.97,dune));
      albedo+=vec3(.19,.178,.099)*erg*island*(back-1.24*slip-.24)*(1.-beach);
      float blade=smoothstep`,
      )
}
