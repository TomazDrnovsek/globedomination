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
  // Large slow swells move through sheltered shelves and open water.
  // The triangular planes stay fixed on the globe as the light moves.
  float wet=(1.-island)*smoothstep(.15,1.8,depth);
  float fetch=smoothstep(1.7,10.,depth);
  vec3 flow=ocean+.006*sin(ocean.zxy*48.+ocean.yzx*21.+seaClock*.09);
  vec4 swell=waveBand(flow,vec3(34.,103.,54.),.32)
    +.61*waveBand(flow,vec3(-95.,144.,-32.),.49);
  vec4 ripple=waveBand(flow,vec3(192.,439.,-85.),.79)
    +.68*waveBand(flow,vec3(-368.,512.,228.),.97);
  // Evaluate derivatives across the whole quad, but skip reflection and
  // facet work where the water contribution is exactly zero.
  float detailWeight=1.-smoothstep(.0012,.004,length(fwidth(ocean)));
  vec3 reflection=vec3(0.);
  if(wet>0.){
    vec2 chart=local+.20*sin(local.yx*1.14);
    float plane=facets(chart*.37);
    float facet=plane+.38*detailWeight*facets(mat2(.79,.71,-.71,.79)*chart);
    vec3 slopeW=swell.xyz*.018 + ripple.xyz*(.006+.011*fetch)
                +vec3(facet,-facet,plane)*.044;
    vec3 waterN=normalize(normal+mat3(viewMatrix)*(slopeW-ocean*dot(ocean,slopeW)));
    vec3 eye=isOrthographic ? vec3(0.,0.,1.) : normalize(-vp);
    float glancing=1.-clamp(dot(waterN,eye),0.,1.);
    float fresnel=.025+.48*pow(glancing,4.);
    vec3 skyLight=mix(vec3(.12,.49,.64),vec3(.62,.85,.86),glancing*glancing);
    // A soft sky reflection across the disc with splinters of warm light
    // confined to the sun path. Open water stays quiet away from that path.
    float gloss=max(.0,dot(waterN,normalize(sun+eye)));
    float waveCrest=swell.w*.32+ripple.w*.42+facet*.48;
    float sparkle=smoothstep(.57,1.14,waveCrest)*smoothstep(.977,.999,gloss);
    reflection=vec3(.046,.124,.163)*pow(gloss,23.)
       +vec3(.13,.16,.15)*pow(gloss,128.)
       +vec3(.34,.36,.28)*sparkle;
    // Broad peacock-blue currents and broken turquoise crests above shelves.
    float stream=smoothstep(-1.3,1.4,band+.42*swell.w+.6*facet);
    albedo+=wet*fetch*mix(vec3(-.009,-.022,.0),vec3(.0,.034,.057),stream);
    albedo*=1.+wet*(.119*facet+.023*swell.w+.012*ripple.w);
    albedo+=wet*(1.-fetch)*vec3(.07,.12,.10)*smoothstep(.61,1.13,waveCrest);
    albedo=mix(albedo,skyLight,fresnel*wet);
  }
`
export function oceanSurface(mat: ShaderMaterial) {
  const source = mat.fragmentShader
  const start = source.indexOf('vec3 ocean=normalize(wp);')
  const end = source.indexOf('float mountain=', start)
  if (start < 0 || end < 0) throw Error('Missing globe water shader')
  mat.fragmentShader = (source.slice(0, start) + sea + source.slice(end))
    .replace('uniform float seaClock;', 'uniform float seaClock;' + waves)
    .replace('reflection*(1.-island)*smoothstep(1.,6.,depth)', 'reflection*wet')
}
