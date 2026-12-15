import * as T from 'three'
import { continent, fillLandings } from './land'
import {
  angle,
  bearingTo,
  dot,
  FERRY_RANGE,
  AIR_RANGE,
  DROP_MS,
  reach,
  rim,
  shot,
  type Match,
  type V,
} from './rules'

const bins = 2048
// Each bearing stops at the near edge of the first crater it crosses.
// Rasterize the irregular rims once on selection, not on every frame.
export function clearRoutes(origin: V, holes: Match['holes']) {
  const stop = new Float32Array(bins).fill(-1)
  for (const h of holes) {
    if (angle(origin, h.at) > FERRY_RANGE + 1.31 * h.r) continue
    let prev = 0,
      dist = 0
    for (let i = 0; i <= 256; i++) {
      const a = i / 256
      const p = shot(h.at, 0, a * 360, 45, rim(h, a * Math.PI * 2) / reach(0))
      const x = Math.floor((bearingTo(origin, p) * bins) / 360) % bins
      const d = dot(origin, p)
      if (i) {
        const dx = ((x - prev + bins * 1.5) % bins) - bins / 2
        for (let j = 0; j <= Math.abs(dx); j++) {
          const k = (prev + j * Math.sign(dx) + bins) % bins
          stop[k] = Math.max(stop[k], dist + ((d - dist) * j) / (Math.abs(dx) || 1))
        }
      }
      prev = x
      dist = d
    }
  }
  return stop
}
export class Landing {
  private land = { value: null as T.DataTexture | null }
  private limits = {
    value: new T.DataTexture(new Float32Array(bins), bins, 1, T.RedFormat, T.FloatType),
  }
  private origin = { value: new T.Vector3() }
  private occupied = { value: Array.from({ length: 6 }, () => new T.Vector4()) }
  private air = { value: false }
  private cutoff = { value: 2 }
  private current = new T.Vector3()
  private home = -1
  constructor(mat: T.ShaderMaterial) {
    Object.assign(mat.uniforms, {
      boatLand: this.land,
      boatStop: this.limits,
      boatFrom: this.origin,
      boatOccupied: this.occupied,
      boatMin: this.cutoff,
      airDrop: this.air,
    })
    mat.fragmentShader =
      `uniform sampler2D boatLand,boatStop;
uniform vec3 boatFrom; uniform vec4 boatOccupied[6]; uniform float boatMin; uniform bool airDrop;
` +
      mat.fragmentShader.replace(
        'gl_FragColor=vec4(rgb,1.);',
        `
    if(boatMin<=1. && island>.0){
      float d=dot(here,boatFrom);
      vec3 east=normalize(cross(vec3(0.,1.,0.),boatFrom));
      float az=atan(dot(here,east),dot(here,cross(boatFrom,east)));
      float limit=airDrop ? boatMin : max(boatMin,texture2D(boatStop,vec2(fract(az/6.2831853),.5)).r);
      bool ok=d>=limit && (airDrop ? d<.9999995 : texture2D(boatLand,tc).r>.5);
      for(int i=0;i<6;i++) if(dot(here,boatOccupied[i].xyz)>boatOccupied[i].w)ok=false;
      float edgeGlow=1.-smoothstep(0.,.016,d-limit);
      float stripe=.5+.5*sin(dot(here,vec3(73.,124.,68.)));
      vec3 tint=mix(rgb,vec3(.015,.87,.27),.51+.12*stripe)+vec3(.24,.35,.19)*edgeGlow;
      rgb=mix(rgb,ok?tint:rgb*vec3(.55,.53,.69),island);
    }
    gl_FragColor=vec4(rgb,1.);`,
      )
  }
  update(m: Match, index: number, now: number, active: boolean, airlift = false) {
    if (!active || (airlift && now + DROP_MS > m.until)) {
      this.cutoff.value = 2
      return
    }
    const from = m.crew[index].at
    if (
      this.air.value !== airlift ||
      this.cutoff.value === 2 ||
      !this.origin.value.equals(this.current.fromArray(from))
    ) {
      this.air.value = airlift
      const home = continent(from)
      if (!airlift && !this.land.value)
        this.land.value = new T.DataTexture(new Uint8Array(4096 * 2048), 4096, 2048, T.RedFormat)
      if (this.land.value && !airlift && home !== this.home) {
        fillLandings(home, this.land.value.image.data as Uint8Array)
        this.land.value.needsUpdate = true
        this.home = home
      }
      this.origin.value.fromArray(from)
      if (!airlift) {
        this.limits.value.image.data!.set(clearRoutes(from, m.holes))
        this.limits.value.needsUpdate = true
      }
      m.crew.forEach((g, i) =>
        this.occupied.value[i].set(
          ...g.at,
          i === index || !g.hp ? 2 : airlift ? 0.997 : Math.max(0.997, dot(from, g.at)),
        ),
      )
    }
    this.cutoff.value = airlift
      ? Math.cos(AIR_RANGE)
      : Math.cos(Math.max(0, Math.min(FERRY_RANGE - m.spent, (m.until - now) / 5200)))
  }
}
