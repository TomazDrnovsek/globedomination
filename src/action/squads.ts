import { escort } from './vehicles'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Kit, Models } from '../render/models'

class Tailor extends Kit {
  override box(
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (Math.min(w, h, d) < 0.03) return super.box(c, x, y, z, w, h, d, rx, ry, rz)
    this.add(new RoundedBoxGeometry(w, h, d, 1, 0.018), c, x, y, z, rx, ry, rz)
  }
}
// Local forward is +Z. Retain the shared walk rig but give the three silhouettes
// different stances, gear and proportions at the shoulder camera.
export const ranks = ['leader', 'guard', 'scout']
function uniform(rank: number, red: boolean) {
  const k = new Tailor(),
    heavy = rank === 1,
    leader = rank === 0
  const ink = '#192431',
    sole = '#211f24',
    leather = '#614634',
    brass = '#eeb761',
    cloth = red ? '#bc4736' : '#317d9d',
    trim = red ? '#ff7850' : '#64c8dc',
    shade = red ? '#683635' : '#26475b',
    web = heavy ? '#434838' : '#485b51',
    skin = ['#bb764b', '#85472f', '#d99765'][rank],
    canvas = '#b29162'
  const lean = [0.055, 0.084, 0.098][rank],
    wide = heavy ? 1.17 : leader ? 1 : 0.91
  // Offset planted feet and flex the knees. All coordinates above the hip
  // share one forward lean so the shoulders stay connected to the collar.
  for (const sign of [-1, 1]) {
    const x = sign * 0.074,
      z = sign * (leader ? 0.052 : 0.084),
      foot = sign * (heavy ? 0.144 : 0.119)
    const knee = 0.058 + z * 0.55
    const leg = k.parts.length
    k.loft(
      shade,
      x,
      0,
      [
        [0.202, 0.054, 0.056, knee, sign * 0.028],
        [0.257, 0.063, 0.071, knee, sign * 0.024],
        [0.35, 0.072, 0.077, 0.01 + z * 0.2, sign * 0.013],
        [0.448, 0.064, 0.071, -0.01],
      ],
      9,
      0.75,
    )
    k.box(web, x + sign * 0.074, 0.33, 0.018 + z * 0.25, 0.052, 0.11, 0.114, 0.22, 0, sign * 0.18)
    k.box(canvas, x + sign * 0.08, 0.362, 0.024 + z * 0.25, 0.052, 0.017, 0.127, 0.22, 0, sign * 0.18)
    k.joint(leg, sign, rank, z * 0.55)
    const lower = k.parts.length
    k.loft(
      cloth,
      foot,
      z,
      [
        [0.074, 0.042, 0.044],
        [0.14, 0.055, 0.064, 0.008],
        [0.216, 0.054, 0.055, knee - z, x - foot + sign * 0.028],
      ],
      8,
    )
    k.loft(
      leather,
      foot,
      z,
      [
        [0.012, 0.059, 0.093, 0.027],
        [0.058, 0.061, 0.092, 0.03],
        [0.084, 0.055, 0.053],
        [0.135, 0.059, 0.057, 0.006],
      ],
      9,
      0.58,
    )
    k.box(sole, foot, 0.016, z + 0.034, 0.12, 0.032, 0.194)
    k.box(ink, x + sign * 0.028, 0.219, knee + 0.044, 0.106, 0.102, 0.056, 0.17)
    k.box('#626959', x + sign * 0.028, 0.225, knee + 0.073, 0.076, 0.065, 0.016, 0.17)
    k.joint(lower, sign * 4, rank, z * 0.55)
  }
  const upper = k.parts.length
  k.loft(
    cloth,
    0,
    0,
    [
      [0.376, 0.134, 0.097],
      [0.446, 0.129, 0.093],
      [0.5, 0.117, 0.086],
      [0.618, 0.17, 0.111],
      [0.702, 0.185, 0.092],
      [0.742, 0.098, 0.074],
    ],
    12,
    0.65,
  )
  k.loft(
    web,
    0,
    0,
    [
      [0.465, 0.129, 0.097],
      [0.519, 0.144, 0.111],
      [0.663, 0.174, 0.124],
      [0.7, 0.143, 0.098],
    ],
    10,
    0.57,
  )
  k.drum(ink, 0, 0.445, 0, 0.148, 0.055, 0.145, 12)
  k.box(brass, 0, 0.446, 0.14, 0.053, 0.038, 0.015)
  for (const sign of [-1, 1]) {
    k.box(leather, sign * 0.091, 0.63, 0.1, 0.036, 0.204, 0.039, 0, 0, -sign * 0.17)
    k.box(canvas, sign * 0.09, 0.634, 0.12, 0.042, 0.026, 0.021)
    k.box(ink, sign * 0.09, 0.535, 0.115, 0.119, 0.099, 0.066)
    k.box('#728069', sign * 0.09, 0.555, 0.154, 0.104, 0.042, 0.022)
    const arm = k.parts.length,
      elbow = sign * 0.235
    k.loft(
      cloth,
      sign * 0.175,
      0,
      [
        [0.535, 0.058, 0.063, 0.042, sign * 0.056],
        [0.591, 0.078, 0.081, 0.013, sign * 0.037],
        [0.681, 0.088, 0.085, 0, sign * 0.011],
        [0.727, 0.059, 0.066],
      ],
      10,
    )
    k.drum(trim, elbow, 0.571, 0.029, 0.08, 0.037, 0.082, 10, 0, sign * 0.28)
    k.box(ink, sign * 0.265, 0.656, 0, 0.012, 0.066, 0.074)
    k.box(leader ? brass : trim, sign * 0.274, 0.657, 0, 0.012, 0.021, 0.068)
    k.loft(
      heavy ? shade : skin,
      elbow,
      0,
      [
        [0.486, 0.044, 0.061, 0.079],
        [0.534, 0.064, 0.081, 0.075],
        [0.58, 0.054, 0.066, 0.155, -sign * 0.034],
        [0.64, 0.038, 0.048, 0.224, -sign * 0.104],
      ],
      9,
    )
    k.drum(ink, sign * 0.131, 0.64, 0.226, 0.056, 0.079, 0.049, 9, 0.78)
    k.joint(arm, 2 * sign, rank)
  }
  // Cropped field jacket, asymmetric radio harness, rolled canvas and team tags.
  k.loft(
    ink,
    0,
    -0.139,
    [
      [0.461, 0.097, 0.046],
      [0.49, 0.129, 0.062],
      [0.677, 0.121, 0.064],
      [0.714, 0.104, 0.049],
    ],
    10,
    0.42,
  )
  k.box(web, 0, 0.574, -0.199, 0.207, 0.158, 0.067)
  k.box('#77826a', 0, 0.622, -0.237, 0.211, 0.061, 0.025, 0.09)
  for (const side of [-1, 1]) {
    k.box(leather, side * 0.074, 0.565, -0.239, 0.024, 0.168, 0.019)
    k.box(canvas, side * 0.074, 0.56, -0.252, 0.029, 0.021, 0.01)
    k.drum(ink, side * 0.144, 0.53, -0.147, 0.032, 0.101, 0.034)
    k.drum(trim, side * 0.144, 0.554, -0.147, 0.033, 0.019)
  }
  k.box(ink, 0, 0.604, -0.255, 0.104, 0.054, 0.009)
  for (const side of [-1, 1])
    k.box(leader ? brass : trim, side * 0.021, 0.606, -0.265, 0.051, 0.013, 0.012, 0, 0, -side * 0.52)
  if (rank !== 2) {
    k.drum(canvas, 0, 0.691, -0.172, 0.048, 0.287, 0.048, 12, 0, Math.PI / 2)
    for (const x of [-0.094, 0.094])
      k.drum(leather, x, 0.691, -0.172, 0.05, 0.024, 0.05, 12, 0, Math.PI / 2)
  }
  if (leader) k.drum(ink, -0.13, 0.778, -0.139, 0.008, 0.372, 0.004, 6, 0, 0.12)
  const scarf = leader ? brass : trim
  k.loft(
    scarf,
    0,
    0,
    [
      [0.689, 0.097, 0.111],
      [0.735, 0.129, 0.113],
      [0.769, 0.089, 0.092],
    ],
    12,
  )
  k.box(scarf, 0.138, 0.705, -0.129, 0.052, 0.174, 0.025, 0.69, 0, 0.47)
  const carried = k.parts.length
  k.box(ink, 0, 0.658, 0.245, 0.35, 0.064, 0.067, 0, 0.08, -0.14)
  k.box('#495661', 0.078, 0.69, 0.262, 0.315, 0.054, 0.066, 0, 0.08, -0.14)
  k.drum(ink, 0.281, 0.651, 0.233, 0.025, 0.18, 0.025, 8, 0, 1.43)
  k.joint(carried, 2, rank)
  // Faces and headgear. Beret, reinforced helmet and a scout cap.
  const head = k.parts.length
  k.loft(
    skin,
    0,
    0.037,
    [
      [0.733, 0.057, 0.065, 0.027],
      [0.769, 0.079, 0.085, 0.023],
      [0.847, 0.092, 0.094],
      [0.913, 0.086, 0.084],
    ],
    12,
    0.76,
  )
  k.loft(
    '#3c2a22',
    0,
    0.008,
    [
      [0.757, 0.07, 0.057],
      [0.812, 0.095, 0.082],
      [0.89, 0.098, 0.095],
    ],
    12,
  )
  k.box(skin, 0, 0.814, 0.136, 0.031, 0.036, 0.023, -0.24)
  k.box(ink, 0, 0.852, 0.127, 0.185, 0.048, 0.033)
  for (const sign of [-1, 1]) {
    k.box('#478398', sign * 0.044, 0.855, 0.147, 0.072, 0.031, 0.011)
    k.box('#bbe6e6', sign * 0.044, 0.865, 0.155, 0.05, 0.006, 0.008)
    k.drum(ink, sign * 0.094, 0.827, 0.029, 0.05, 0.042, 0.047, 12, 0, Math.PI / 2)
    k.drum(web, sign * 0.117, 0.827, 0.029, 0.034, 0.012, 0.035, 10, 0, Math.PI / 2)
  }
  k.drum(ink, 0, 0.888, 0.03, 0.118, 0.043, 0.114, 12)
  if (leader) {
    k.loft(
      red ? '#b52825' : '#235273',
      0,
      0.026,
      [
        [0.896, 0.115, 0.119],
        [0.933, 0.146, 0.13, 0, 0.023],
        [0.965, 0.11, 0.107, 0, 0.019],
        [0.987, 0.046, 0.054],
      ],
      12,
    )
    k.box(brass, -0.042, 0.931, 0.151, 0.044, 0.044, 0.012)
  } else {
    k.loft(
      heavy ? web : cloth,
      0,
      0.028,
      [
        [0.871, 0.132, 0.14],
        [0.921, 0.126, 0.132],
        [0.971, 0.1, 0.104],
        [0.997, 0.054, 0.066],
      ],
      12,
    )
    k.drum(trim, 0, 0.905, 0.028, 0.134, 0.018, 0.132, 12)
    if (!heavy) k.box(shade, 0, 0.888, 0.16, 0.193, 0.018, 0.112, 0.12)
    else k.box(ink, 0, 0.936, 0.157, 0.073, 0.06, 0.025)
  }
  k.joint(head, 5, rank)
  for (const g of k.parts.slice(upper)) {
    g.translate(0, -0.434, 0).rotateX(lean).scale(wide, 1, 1).translate(0, 0.434, 0)
  }
  // Weld the seams of curved fabric and headgear, keeping hard edges on insignia.
  for (let i = 0; i < k.parts.length; i++) {
    const g = k.parts[i]
    if (g.attributes.position.count <= 36) continue
    g.deleteAttribute('normal')
    const smooth = mergeVertices(g)
    smooth.computeVertexNormals()
    const result = smooth.toNonIndexed()
    result.userData = g.userData
    k.parts[i] = result
  }
  return k.finish()
}
export class ActionModels extends Models {
  charge = { value: 0 }
  activeSide = { value: -1 }
  aiming = { value: 0 }
  override animated(type: string) {
    const rank = ranks.indexOf(type)
    if (rank < 0) return super.animated(type)
    const existing = this.moving.get(type)
    if (existing) return existing
    const mat = super.animated(type)
    const rig = mat.onBeforeCompile.bind(mat)
    mat.customProgramCacheKey = () => 'action-crew-' + rank
    mat.onBeforeCompile = (shader, renderer) => {
      rig(shader, renderer)
      shader.uniforms.power = this.charge
      shader.uniforms.team = this.activeSide
      shader.uniforms.pitch = this.aiming
      shader.vertexShader =
        'uniform float power,team,pitch; attribute float faction;\n' +
        shader.vertexShader
          .replaceAll('seconds*10.', 'seconds*7.1')
          .replace('float angle=joint.x==3.', 'float angle=joint.x==5.?0.:joint.x==3.')
          .replace(
            '#include <project_vertex>',
            `
          float cycle=seconds*2.7+float(gl_InstanceID)*1.71+${(rank * 2.38).toFixed(2)};
          bool selected = gl_InstanceID == 0 && faction == team;
          float brace = selected ? power : 0.;
          float breath=sin(cycle);
          float scan=sin(.63*cycle+.45*sin(.47*cycle));
          float alert=smoothstep(.55,.98,scan)*(1.-brace);
          float shoulders=smoothstep(.41,.64,position.y);
          float twist=(.16*scan+${['.07', '-.24', '.31'][rank]}*alert)*shoulders;
          mat2 swivel=mat2(cos(twist),sin(twist),-sin(twist),cos(twist));
          transformed.xz=swivel*transformed.xz;
          float weight=smoothstep(.03,.46,position.y);
          float stance=${[0.035, 0.124, 0.084][rank]}+brace*.087;
          float still=1.-smoothstep(.1,.9,stride);
          if(joint.x==5.){
            float nod=selected ? pitch*.25 : .04*breath;
            transformed.z-=nod*(position.y-.72);
            transformed.y+=nod*(position.z-.09);
            float turn=still*(sin(cycle*.47)*.33+${['0.0', '-.22', '.29'][rank]})*(1.-brace);
            mat2 glance=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
            transformed.xz=glance*(transformed.xz-vec2(0.,.068))+vec2(0.,.068);
          }
          transformed.x+=(.034*scan+.04*alert)*weight*still;
          transformed.z+=max(0.,1.-abs(.235-position.y)*4.7)*stance*.56*still;
          transformed.y-=alert*.032*weight*still;
          transformed.y+=weight*(.011*breath-stance*still+.02*abs(gait)*stride);
          transformed.z+=weight*(stance*still*.65+.016*sin(cycle*.82));
          transformed.z+=max(0.,position.y-.44)*(.11+stance+.06*breath);
          if(abs(joint.x)==2.){
            float lift=still*(.16*breath+.22*alert+.43*brace);
            mat2 reach=mat2(cos(lift),-sin(lift),sin(lift),cos(lift));
            transformed.yz=reach*(transformed.yz-vec2(.67,.05))+vec2(.67,.05);
          }
          #include <project_vertex>
        `,
          )
    }
    return mat
  }
  // Portraits and the animated formations share the same six uniform meshes.
  crewGeometry(type: string, side: number) {
    const id = type + side
    const existing = this.batches.get(id)
    if (existing) return existing.geometry
    const geo = uniform(ranks.indexOf(type), side === 1)
    geo.setAttribute('faction', new T.InstancedBufferAttribute(new Float32Array(32).fill(side), 1))
    geo.setAttribute('stride', new T.InstancedBufferAttribute(new Float32Array(32), 1))
    const batch = new T.InstancedMesh(geo, this.animated(type), 32)
    batch.count = 0
    batch.frustumCulled = false
    this.scene.add(batch)
    this.batches.set(id, batch)
    return geo
  }
  vehicle(i: number, foot: T.Vector3, height: number, size: number, yaw: number, walking = false) {
    const type = ['buggy', 'carrier', 'tank'][i % 3],
      team = Math.floor(i / 3),
      key = type + team
    if (type !== 'carrier' && !this.batches.has(key)) {
      const batch = new T.InstancedMesh(escort(type === 'tank', team === 1), this.material, 1)
      batch.count = 0
      batch.frustumCulled = false
      this.scene.add(batch)
      this.batches.set(key, batch)
    }
    this.put(
      type,
      team,
      foot,
      height + (walking ? 0.013 * size * Math.sin(this.time.value * 8) : 0),
      size,
      yaw,
      0,
    )
  }
  override place(type: string, side: number, matrix: T.Matrix4, walking = false) {
    if (ranks.includes(type)) this.crewGeometry(type, side)
    super.place(type, side, matrix, walking)
  }
}
