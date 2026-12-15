import type { Pit } from './rules'

// Floor radius, wall curvature, lobes, elongation. Keep the sum of radial
// offsets below .31, the broad-phase margin used by travel and landing.
const shapes = [
  [0.24, 1.05, 3, 0.07],
  [0.4, 0.8, 5, 0.04],
  [0.14, 0.58, 4, 0.06],
  [0.38, 1.35, 3, 0.14],
  [0.52, 0.62, 6, 0.05],
  [0.12, 1.65, 5, 0.02],
  [0.48, 0.87, 4, 0.09],
  [0.64, 0.62, 3, 0.13],
  [0.58, 0.78, 6, 0.03],
  [0.36, 0.9, 3, 0.16],
  [0.45, 1.2, 5, 0.05],
  [0.55, 1.1, 4, 0.04],
  [0.49, 0.75, 5, 0.09],
  [0.29, 1.4, 4, 0.04],
  [0.17, 0.7, 3, 0.07],
  [0.45, 0.85, 4, 0.14],
  [0.21, 0.6, 7, 0.16],
  [0.32, 1, 3, 0.08],
  [0.66, 0.64, 5, 0.06],
  [0.48, 0.86, 6, 0.02],
]
export function profile(h: Pit) {
  const [floor, wall, lobes, stretch] = shapes[h.tool ?? 0] ?? shapes[0]
  const phase = h.phase ?? 0
  return { floor: floor * (1 + 0.14 * Math.sin(phase * 3)), wall, lobes, stretch, phase }
}
export function rim(h: Pit, t: number) {
  const { phase: f, lobes: n, stretch: s } = profile(h)
  const chips =
    0.49 * Math.sin(n * t + f) +
    0.25 * Math.cos((n + 4) * t - f) +
    0.17 * Math.sin(13 * t + 2 * f) +
    0.09 * Math.cos(23 * t + f)
  return h.r * (1 + s * Math.cos(2 * t - f) + (0.3 - s) * chips)
}
// Keep the CPU collision outline and the fragment cut in lockstep.
export const cutShader = `
  vec3 here=normalize(wp);
  for(int i=0;i<96;i++){
    if(i>=countCuts)break;
    vec3 center=cuts[i].xyz;
    float d=dot(here,center), r=cuts[i].w;
    if(d<1.-.86*r*r)continue;
    vec3 east=cross(vec3(0.,1.,0.),center);
    east=dot(east,east)<1e-10?vec3(-1.,0.,0.):normalize(east);
    vec3 north=cross(center,east);
    float t=atan(dot(here,east),dot(here,north));
    float f=profiles[i].x,n=profiles[i].y,s=profiles[i].z;
    float chips=.49*sin(n*t+f)+.25*cos((n+4.)*t-f)+.17*sin(13.*t+2.*f)+.09*cos(23.*t+f);
    if(d>cos(r*(1.+s*cos(2.*t-f)+(.30-s)*chips)))discard;
  }
`
