import * as T from 'three'
import { fronts, waterMap } from './climate'
import type { Match } from './rules'
import { reduce } from '../render/world'

// The fronts are fixed for a round. Only the clouds rotate, so pausing or
// reconnecting can never change the area that affects the shot.
export class Weather {
  private sea = { value: 0 }
  private cells = { value: Array.from({ length: 4 }, () => new T.Vector3()) }
  private key = ''
  constructor(mat: T.ShaderMaterial) {
    const mask = new T.DataTexture(waterMap, 720, 360, T.RedFormat)
    mask.wrapS = T.RepeatWrapping
    mask.minFilter = mask.magFilter = T.LinearFilter
    mask.needsUpdate = true
    Object.assign(mat.uniforms, { tideLevel: this.sea, basin: { value: mask }, fronts: this.cells })
    mat.fragmentShader =
      'uniform float tideLevel; uniform sampler2D basin; uniform vec3 fronts[4];\n' +
      mat.fragmentShader
        .replace(
          'coast*=zone;',
          `
      if(tideLevel>0.)coast=min(coast,(texture2D(basin,tc).r*255.-tideLevel)*1.46);
      coast*=zone;`,
        )
        .replace(
          'gl_FragColor=vec4(rgb,1.);',
          `
      for(int j=0;j<4;j++){
        vec3 axis=fronts[j];
        float radial=dot(ocean,axis);
        if(radial<.88)continue;
        float r=sqrt(max(.00001,2.-2.*radial));
        vec3 eastDir=normalize(cross(vec3(0.,1.,0.),axis)+1e-6);
        vec2 st=vec2(dot(ocean,eastDir),dot(ocean,cross(axis,eastDir)));
        vec2 windUV=st*.32+time*2.;
        float noise=.68*texture2D(gust,windUV*.38).r+.32*texture2D(gust,windUV).g;
        float cover=1.-smoothstep(.20,.44,r+.09*(noise-.5));
        if(j<2){
          float a=atan(st.y,st.x+.00001)+r*11.+seaClock*(j==0?.42:-.42);
          float spiral=.5+.5*sin(a*3.+1.14*noise+.38*sin(a*5.));
          cover*=smoothstep(.02,.068,r)*(.18+.82*smoothstep(.24,1.1,spiral+.39*noise));
        }else cover*=.31;
        vec3 cloud=mix(vec3(.32,.44,.55),vec3(.97,.994,1.),smoothstep(.12,.88,noise+.20*cover));
        rgb=mix(rgb,cloud,cover*.72);
      }
      gl_FragColor=vec4(rgb,1.);`,
        )
  }
  update(m: Match) {
    this.sea.value = m.sea
    const key = m.seed + '/' + Math.floor(m.turn / 2)
    if (key === this.key) return
    this.key = key
    fronts(m).forEach((p, i) => this.cells.value[i].fromArray(p))
  }
}

// Seed once to keep the rain stable across frames and independent of viewport aspect.
let rainSeed = 57253
const random = () => (rainSeed = (Math.imul(rainSeed, 1664525) + 1013904223) >>> 0) / 4294967296
const rain = Array.from({ length: 450 }, () => ({
  u: random(),
  v: random(),
  depth: 0.46 + random() * 0.85,
  slope: 0.48 + random() * 0.2,
}))
export function fieldWeather(
  ctx: CanvasRenderingContext2D,
  width: number,
  h: number,
  kind: string,
  time: number,
) {
  if (!kind) return
  ctx.save()
  const wet = kind === 'Hurricane'
  const color = wet ? '56,83,104' : '205,221,222'
  const veil = ctx.createLinearGradient(0, 0, 0, h * 0.88)
  veil.addColorStop(0, 'rgba(' + color + ',.7)')
  veil.addColorStop(0.42, 'rgba(' + color + ',' + (wet ? 0.61 : 0.9) + ')')
  veil.addColorStop(0.8, 'rgba(' + color + ',.15)')
  veil.addColorStop(1, 'rgba(' + color + ',0)')
  ctx.fillStyle = veil
  ctx.fillRect(0, 0, width, h)
  if (wet) {
    ctx.strokeStyle = '#c9efff4b'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    for (let i = 0; i < Math.min(450, width * 0.5); i++) {
      const { u, v, depth, slope } = rain[i]
      const fall = reduce ? 0 : time * depth * 670
      const x = width + 20 - ((u * (width + 40) + fall * slope) % (width + 40)),
        y = ((v * (h + 40) + fall) % (h + 40)) - 20
      ctx.moveTo(x, y)
      ctx.lineTo(x - 12 * depth * slope, y + 12 * depth)
    }
    ctx.stroke()
  }
  ctx.restore()
}
