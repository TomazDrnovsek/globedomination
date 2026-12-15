import type { ShaderMaterial } from 'three'

// Normal-only waves keep shorelines, boats and impact coordinates registered.
// Frequencies are radians per globe radius. Filter each band by its projected
// wavelength so fine highlights settle down at the horizon and in orbit.
const waves = `
vec4 waveBand(vec3 p, vec3 k, float speed) {
  float phase=dot(p,k)-seaClock*speed;
  float weight=1.-smoothstep(.64,2.4,fwidth(phase));
  return weight*vec4(normalize(k)*cos(phase),sin(phase));
}
`

const sea = `
  vec3 ocean=normalize(wp);
  vec2 time=seaClock*vec2(.00067,-.00042);
  // Bend wave fronts with the underlying current to break up parallel bands.
  vec3 flow=ocean+.0035*sin(ocean.zxy*91.+ocean.yzx*44.+seaClock*.13)
                 +.0019*cos(ocean.yzx*149.-ocean*37.-seaClock*.18);
  vec4 swell=waveBand(flow,vec3(57.,136.,61.),.49)
    +.75*waveBand(flow,vec3(-114.,195.,-38.),.67);
  vec4 ripple=waveBand(flow,vec3(238.,572.,-121.),1.02)
    +.85*waveBand(flow,vec3(-531.,613.,311.),1.26)
    +.55*waveBand(flow,vec3(1397.,-553.,-451.),1.9);
  // Broad fractured planes and smaller moving facets. Use the same lighting
  // on either side of river mouths. Avoid a layer of cloudy texture noise.
  vec2 chart=local+.16*sin(local.yx*1.76)+.04*cos(local*5.2);
  float tiles=facets(chart*.54);
  float small=facets(mat2(1.6,1.2,-1.2,1.6)*chart+vec2(11.,-3.));
  float glint=facets(chart*6.+vec2(0.,24.));
  float pixel=length(fwidth(ocean));
  float facet=.76*tiles + (1.-smoothstep(.0012,.004,pixel))*small
    +.86*(1.-smoothstep(.00045,.0016,pixel))*glint;
  vec3 slopeW=swell.xyz*.024+ripple.xyz*.036+vec3(facet,-facet,tiles)*.109;
  vec3 waterN=normalize(normal+mat3(viewMatrix)*(slopeW-ocean*dot(ocean,slopeW)));
  vec3 halfVector=normalize(sun+vec3(0.,0.,1.));
  float gloss=max(0.,dot(waterN,halfVector));
  float waveCrest=.28*swell.w+.46*ripple.w+.64*facet;
  float highlights=smoothstep(1.02,1.50,waveCrest);
  float fresnel=.025+.54*pow(1.-clamp(waterN.z,0.,1.),4.);
  vec3 reflection=vec3(.038,.106,.152)*pow(gloss,17.)+
      vec3(.32,.42,.43)*smoothstep(.969,.999,gloss)*(.23+.77*smoothstep(-.05,.81,waveCrest));
  reflection+=vec3(.19,.42,.49)*highlights*(.14+.26*regional);
  float wet=(1.-island)*smoothstep(.25,2.1,depth);
  albedo*=1.+wet*(.156*facet+.085*waveCrest);
  albedo=mix(albedo,vec3(.29,.64,.78),fresnel*wet);
`
export function oceanSurface(mat: ShaderMaterial) {
  const source = mat.fragmentShader
  const start = source.indexOf('vec3 ocean=normalize(wp);')
  const end = source.indexOf('float cartography=', start)
  if (start < 0 || end < 0) throw Error('Missing globe water shader')
  mat.fragmentShader = (source.slice(0, start) + sea + source.slice(end))
    .replace('uniform float seaClock;', 'uniform float seaClock;' + waves)
    .replace('reflection*(1.-island)*smoothstep(1.,6.,depth)', 'reflection*wet')
}
