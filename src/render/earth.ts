import * as T from 'three'
import { unit, W, H, Geography } from './geo'
import { random } from '../sim/bot'
export async function makeEarth() {
  const file = await fetch('/earth.bin')
  if (!file.ok) throw Error('Missing local atlas')
  const bin = await new Response(file.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [n, indices] = new Uint32Array(bin, 0, 2),
    start = 8 + W * H
  const geo = new Geography(new Uint8Array(bin, 8, W * H)),
    uv = new Uint16Array(bin, start, 2 * n),
    height = new Uint8Array(bin, start + 4 * n, n)
  const ind = new Uint32Array(bin.slice(start + 5 * n, start + 5 * n + indices * 4))
  const peaks = new Float32Array(bin.slice(start + 5 * n + indices * 4, -4096 * 2048))
  const detail = new T.DataTexture(
    new Uint8Array(bin, bin.byteLength - 4096 * 2048),
    4096,
    2048,
    T.RedFormat,
  )
  detail.magFilter = T.LinearFilter
  detail.minFilter = T.LinearMipmapLinearFilter
  detail.generateMipmaps = true
  detail.wrapS = T.RepeatWrapping
  detail.needsUpdate = true
  const verts = new Float32Array(n * 3)
  const tmp = new T.Vector3()
  for (let i = 0; i < n; i++)
    unit((uv[i * 2] * 360) / 65535 - 180, (uv[i * 2 + 1] * 180) / 65535 - 90, tmp).toArray(verts, i * 3)
  for (let i = 0; i < ind.length; i += 3) {
    const k = ind[i]
    ind[i] = ind[i + 2]
    ind[i + 2] = k
  }
  const indexed = new T.BufferGeometry()
  indexed.setAttribute('position', new T.BufferAttribute(verts, 3))
  indexed.setAttribute('uv', new T.BufferAttribute(uv, 2, true))
  indexed.setAttribute('elevation', new T.BufferAttribute(height, 1, true))
  indexed.setIndex(new T.BufferAttribute(ind, 1))
  const geom = indexed.toNonIndexed(),
    rng = random(8822)
  const facets = new Float32Array(indices)
  for (let i = 0; i < indices; i += 3) facets.fill(rng(), i, i + 3)
  geom.setAttribute('facet', new T.BufferAttribute(facets, 1))
  const grid = new T.DataTexture(geo.grid, W, H, T.RedFormat)
  grid.magFilter = T.LinearFilter
  grid.generateMipmaps = true
  grid.minFilter = T.LinearMipmapLinearFilter
  grid.wrapS = T.RepeatWrapping
  grid.needsUpdate = true
  const uniforms = {
    detail: { value: detail },
    regional: { value: 0 },
    nearby: { value: 0 },
    grid: { value: grid },
    relief: { value: 1 },
    battle: { value: 0 },
    field: { value: 0 },
    center: { value: new T.Vector3() },
    flash: { value: new T.Vector4() },
  }
  const earth = new T.Mesh(
    geom,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
 attribute float elevation,facet;
 uniform float relief;
 varying vec2 tc;varying vec3 vp;varying float tone;varying vec3 wp;
 void main(){
  tc=uv;tone=facet;wp=position;
  float lift=smoothstep(.0,.053,elevation)*.010+elevation*.019;
  vp=(modelViewMatrix*vec4(position*(1.+lift*relief),1.)).xyz;
  gl_Position=projectionMatrix*vec4(vp,1.);
 }`,
      fragmentShader: `
 varying vec2 tc;varying vec3 vp;varying float tone;varying vec3 wp;
 uniform sampler2D grid,detail;uniform float regional,nearby;
 // Irregular triangular cells in geographic space, with two independently rotated scales.
 float patchHash(vec2 q){
  vec3 p=fract(vec3(q.xyx)*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 float facets(vec2 p){
  p.x+=.43*p.y;
  vec2 id=floor(p),st=fract(p);
  float flip=step(.5,patchHash(id));
  float halfCell=step(mix(st.x,1.-st.x,flip),st.y);
  return patchHash(id+halfCell*37.41)-.5;
 }
 float edge(float x,float at,float aa){return smoothstep(at-aa,at+aa,x);}
 uniform float battle,field;uniform vec3 center;
 uniform vec4 flash;
 void main(){
  vec3 n=normalize(cross(dFdx(vp),dFdy(vp))+1e-8);
  vec3 normal=normalize(mat3(viewMatrix)*wp+1e-8);
  vec3 sun=normalize(vec3(-.72,.87,.61+.6*battle));
  float facing=max(.0,normal.z);
  float lat=abs(tc.y-.5)*180.;
  float coast=(texture2D(grid,tc).r*255.-127.5)*.125;
  float zone=1.+regional*.36+nearby*.37;
  coast*=zone;
  if(field>.5)coast=mix(field>1.5?-6.:2.,coast,smoothstep(.048,.065,distance(center,wp)));
  float aa=clamp(.65*fwidth(coast),.012,.81);
  float island=edge(coast,0.,aa);
  vec2 local=tc*vec2(360.,180.);
  float sub=facets(local*.88)*regional+.71*facets(mat2(.83,.56,-.56,.83)*local*3.2)*nearby;
  float band=sin(wp.x*9.+wp.y*12.)*.55+.42*cos(wp.z*17.+wp.y*6.)+.19*sin(wp.x*27.-wp.y*8.);
  float dry=1.-smoothstep(4.,12.,abs(lat-24.+band*3.1));
  float east=smoothstep(.43,.50,tc.x)*(1.-smoothstep(.68,.77,tc.x));
  dry*=east+step(.79,tc.x)*step(tc.y,.5);
  vec3 forest=vec3(.144,.39,.29);
  vec3 land=mix(forest,vec3(.51,.65,.38),clamp(.65+band*.32+.28*tone-.32*cos(lat*.099),.0,1.));
  land=mix(land,mix(vec3(.73,.52,.33),vec3(.91,.762,.514),.6+.3*band),dry);
  float ice=smoothstep(62.,74.,lat+5.*band);
  land=mix(land,vec3(.77,.85,.86),ice);
  // The shoreline follows the signed distance field. Keep the land edge crisp and
  // vary the submerged slope continuously, with foam only along the waterline.
  float beach=1.-smoothstep(.0,.56+dry*.7,coast);
  land=mix(land,vec3(.92,.8,.58),.68*beach*(1.-ice));
  float depth=max(0.,-coast)*(.92+.13*band);
  vec3 deep=mix(vec3(.026,.195,.305),vec3(.042,.322,.407),.5+.32*band);
  vec3 sea=mix(deep,vec3(.025,.457,.51),exp(-depth*.143));
  sea=mix(sea,vec3(.198,.682,.654),exp(-depth*.36));
  sea=mix(sea,vec3(.69,.917,.829),.8*exp(-depth*2.35));
  vec3 albedo=mix(sea,land,island);
  albedo*=1.+mix(.035,.124-.046*regional,island)*(tone-.5)+sub*mix(.026,.078,island);
  // Chipped earth and wind-carved dune crests resolve only near the surface.
  vec2 dune=vec2(local.x*1.7,local.y*4.+.91*sin(local.x*3.+local.y));
  float lip=abs(fract(dune.y)-.5);
  albedo+=vec3(.076,.056,.03)*dry*nearby*island*max(0.,sub)*(1.-smoothstep(.005,.19,lip));
  vec2 rip=local*vec2(3.41,12.25);
  float wave=(1.-smoothstep(.035,.075,abs(fract(rip.y)-.5)))*(1.-smoothstep(.03,.36,abs(fract(rip.x)-.5)));
  albedo+=vec3(.16,.29,.26)*nearby*(1.-island)*wave*step(.91,patchHash(floor(rip)));
  float cartography=texture2D(detail,tc).r-.502;
  albedo=mix(albedo,vec3(.96,.88,.68),regional*.46*edge(-cartography,.22,clamp(fwidth(cartography)*.6,.01,.16)));
  albedo=mix(albedo,vec3(.055,.447,.58),(.57+.43*regional)*edge(cartography,.34,clamp(fwidth(cartography)*.6,.01,.14)));
  float l=clamp(dot(mix(normal,n,.042+.358*island),sun),-.45,1.);
  vec3 rgb=albedo*(vec3(.46,.55,.65)+vec3(.72,.58,.44)*l);
  rgb=mix(rgb,vec3(.55,.69,.74),ice*.36);
  rgb=mix(rgb,vec3(.025,.081,.15),.40*smoothstep(.02,.57,-dot(normal,sun))*(1.-.6*battle));
  rgb+=flash.w*vec3(1.,.31,.05)*exp(-21.*distance(wp,flash.xyz));
  rgb+=vec3(.12,.28,.37)*pow(max(.00001,1.-facing),3.4)*(.53+.45*l);
  if(field>.5){
   vec2 cut=local*16.;
   float grit=facets(cut)+.4*facets(cut*3.1)+.18*facets(cut*11.);
   rgb*=1.+.12*grit;
   float foam=smoothstep(.57,.74,facets(cut*vec2(.4,4.))+.4*facets(cut));
   rgb+=vec3(.31,.48,.43)*foam*(1.-island);
   rgb=mix(rgb,vec3(.73,.78,.74),.85*smoothstep(.08,.255,length(vp)));
  }
  gl_FragColor=vec4(rgb,1.);
 }`,
    }),
  )
  return { earth, geo, uniforms, peaks }
}
