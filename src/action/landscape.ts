import * as T from 'three'
import { oceanSurface } from './ocean'
import { regionalColor } from './biomes'
import { cell, type Geography } from '../render/geo'
import type { Canopy } from './canopy'

// Use the same triangulation at every scale. The mean elevation carries
// long planes of rock across the smaller variations in the ground colour.
export function highlands(geometry: T.BufferGeometry, geo: Geography) {
  const uv = geometry.getAttribute('uv')
  const strata = geometry.getAttribute('strata')
  const heights = geometry.getAttribute('elevation')
  const faces = new Float32Array(heights.count)
  // Bake the radial displacement just once. The shader and CPU contact
  // triangles consume the identical floats even at steep volcanic rims.
  const lift = new Float32Array(heights.count)
  for (let i = 0; i < lift.length; i++) {
    const e = heights.getX(i)
    const coast = geo.grid[cell(uv.getX(i) * 360 - 180, uv.getY(i) * 180 - 90)] - 127.5
    const elevation =
      T.MathUtils.smoothstep(e, 0, 0.053) * 0.009 + e * 0.014 + 0.063 * Math.max(0, e - 0.17)
    // The finer triangulation at named sites can hold a steeper sea cliff.
    // Keep headlands such as Fuji while bringing offshore vertices to sea level.
    const grade = 0.00083 + 0.0034 * strata.getW(i)
    lift[i] = Math.min(elevation, Math.max(0, coast) * grade)
  }
  geometry.setAttribute('lift', new T.BufferAttribute(lift, 1))
  for (let i = 0; i < heights.count; i += 3) {
    const h = (heights.getX(i) + heights.getX(i + 1) + heights.getX(i + 2)) / 3
    faces.fill(h, i, i + 3)
  }
  geometry.setAttribute('ridge', new T.BufferAttribute(faces, 1))
  return geometry
}

export function paintFaces(mat: T.ShaderMaterial, geo: Geography, canopy: Canopy) {
  regionalColor(mat, geo, canopy)
  oceanSurface(mat)
  mat.vertexShader =
    'attribute float lift; attribute vec4 strata; varying vec4 mineral; attribute float ridge; varying float faceHeight;\n' +
    mat.vertexShader
      .replace(/float lift=.*?;/, '')
      .replace('tc=uv;', 'mineral=strata;faceHeight=ridge;tc=uv;')
      .replace(/vp\.y\+=.*?;/, '')
  mat.fragmentShader =
    'varying vec4 mineral; varying float faceHeight;\n' +
    mat.fragmentShader
      .replace(
        'float mountain=smoothstep(.145,.36,rock)*island;',
        `
      float high=(.66*smoothstep(.14,.41,rock)+.34*smoothstep(.14,.41,faceHeight))*island;
      float exposure=.32*rock+.68*faceHeight + .017*sub;
      // The high plateau keeps its alpine grass and ochres on shallow grades.
      float slopeMask=smoothstep(.015,.19,1.-dot(normal,n));
      float mountain=smoothstep(.38,.51,exposure+.023*(tone-.5))*island;
      mountain*=mix(.24,1.,max(slopeMask,smoothstep(.52,.63,faceHeight)));
      float cliff=smoothstep(.29,.48,exposure)*smoothstep(.13,.27,1.-dot(normal,n));
      mountain=max(mountain,cliff*island);
      vec3 scree=vec3(.56,.48,.325)*(.93+.14*tone+.07*sub);
      albedo=mix(albedo,scree,high*(.41+.34*dry+.17*slopeMask));
      albedo+=high*(1.-slopeMask)*vec3(.062,.066,.059)*sub;
      albedo*=1.-high*(.045+.08*(1.-tone));
    `,
      )
      .replace(
        'float l=clamp',
        `
        // Premultiplied pigments taper into the surrounding country. Use the actual
        // face normal on escarpments so each shelf catches the same light as the hills.
        float deposit = mineral.a * island;
        float heat = smoothstep(.91,.99,mineral.r)*(1.-smoothstep(.1,.2,mineral.b))*island;
        albedo = albedo*(1.-deposit) + mineral.rgb*island*(.96+.12*(tone-.5)+.045*sub);
        mountain=max(mountain,deposit);
        float l=clamp`,
      )
      .replace(
        '.026+.21*island+.71*mountain',
        'min(.94,.026+.21*island+.38*high+.31*mountain+.39*deposit)',
      )
      .replace(
        'rgb+=flash.w',
        `
        rgb+=vec3(.86,.29,.012)*heat*(.89+.11*sin(seaClock*1.6+tone*4.));
        rgb+=flash.w`,
      )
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
}
