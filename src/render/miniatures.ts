import * as T from 'three'
import { Kit, transform } from './models'
import { unit, type Geography, rad, cell } from './geo'
import { random } from '../sim/bot'
const tau = Math.PI * 2
const iron = '#374350',
  limestone = '#dfc898',
  wood = '#82502d',
  roof = '#a43e2b',
  slate = '#5f7587',
  ivory = '#fff4d8'
function house(k: Kit, x: number, z: number, r: number, c: string) {
  k.box(limestone, x, 0.27 * r, z, 0.73 * r, 0.61 * r, 0.64 * r)
  for (const i of [-1, 1])
    k.box(c, x + i * 0.208 * r, 0.698 * r, z, 0.54 * r, 0.12 * r, 0.83 * r, 0, 0, -i * 0.63)
  k.box(iron, x + 0.1 * r, 0.2 * r, z + 0.325 * r, 0.19 * r, 0.41 * r, 0.018 * r)
  k.box('#ffc45f', x - 0.19 * r, 0.3 * r, z + 0.325 * r, 0.135 * r, 0.171 * r, 0.02 * r)
  k.box(wood, x - 0.19 * r, 0.89 * r, z - 0.16 * r, 0.126 * r, 0.41 * r, 0.13 * r)
}
function miniature(name: string, seed: number) {
  const k = new Kit(),
    r = random(seed * 10101 + 746)
  if (name === 'farm') {
    house(k, -0.4, -0.14, 0.86, roof)
    for (let i = 0; i < 7; i++)
      k.box(i % 2 ? '#9b7442' : '#cfac6d', 0.5, 0.026, i * 0.155 - 0.36, 0.91, 0.032, 0.144)
    for (const x of [-0.9, -0.3, 0.3, 0.9]) k.box(wood, x, 0.13, 0.86, 0.036, 0.25, 0.036)
    k.box(wood, 0, 0.19, 0.86, 1.87, 0.035, 0.038)
  } else if (name === 'scrub') {
    k.add(new T.OctahedronGeometry(0.42), '#a97e61', -0.2, 0.13, 0)
    k.add(new T.DodecahedronGeometry(0.28), '#85634a', 0.3, 0.04, 0.3)
  } else if (name === 'peak') {
    // Asymmetric, chipped stone faces with a separate saw-toothed snow line.
    const sides = 7,
      tip = new T.Vector3((r() - 0.5) * 0.49, 1.64, (r() - 0.5) * 0.42)
    const base = [],
      middle = [],
      snow = []
    for (let i = 0; i < sides; i++) {
      const a = ((i + r() * 0.33) * tau) / sides
      const v = new T.Vector3(
        Math.cos(a) * (0.92 + r() * 0.55),
        -0.17,
        Math.sin(a) * (0.66 + r() * 0.48),
      )
      base.push(v)
      middle.push(
        v
          .clone()
          .lerp(tip, 0.29 + r() * 0.18)
          .multiplyScalar(1.16),
      )
      snow.push(
        middle
          .at(-1)!
          .clone()
          .lerp(tip, 0.27 + r() * 0.34),
      )
    }
    function face(a: T.Vector3, b: T.Vector3, c: T.Vector3, tint: string) {
      k.add(new T.BufferGeometry().setFromPoints([a, b, c]), tint, 0, 0, 0)
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides
      const stone = ['#586273', '#606f75', '#7a8281', '#697785'][i % 4]
      face(base[i], middle[i], base[j], stone)
      face(base[j], middle[i], middle[j], stone)
      face(middle[i], snow[i], middle[j], slate)
      face(middle[j], snow[i], snow[j], slate)
      face(snow[i], tip, snow[j], i % 2 ? '#f8f6e8' : '#e5f4ff')
    }
  } else if (name === 'pine' || name === 'grove') {
    for (let i = 0; i < 5; i++) {
      const s = 0.62 + r() * 0.68,
        a = i * 2.39,
        x = Math.sin(a) * Math.sqrt(i) * 0.56,
        z = Math.cos(a) * Math.sqrt(i) * 0.46
      k.drum(wood, x, 0.27 * s, z, 0.087, 0.65 * s, 0.064, 4)
      if (name === 'pine') {
        k.drum(i % 2 ? '#194132' : '#204c39', x, 0.74 * s, z, 0.46 * s, 0.91 * s, 0, 6)
        k.drum(i % 2 ? '#2b6547' : '#40744b', x, 1.11 * s, z, 0.342 * s, 0.85 * s, 0, 5)
      } else {
        k.add(
          new T.DodecahedronGeometry(0.54 * s).scale(0.94, 1.29, 0.94),
          ['#3c692f', '#538640', '#376235', '#657e36', '#1a5d42'][i],
          x,
          0.8 * s,
          z,
        )
      }
    }
  } else if (name === 'palm') {
    for (let j = 0; j < 2; j++) {
      const h = j ? 0.8 : 1.28,
        x = j * 0.62
      k.drum(wood, x, h / 2, 0.12 * j, 0.069, h, 0.046, 6)
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * tau
        k.add(
          new T.OctahedronGeometry(1)
            .scale(0.16, 0.095, 0.47)
            .rotateX(0.32 - r() * 0.65)
            .rotateY(a),
          i % 2 ? '#2c6639' : '#64913f',
          x + Math.sin(a) * 0.3,
          h,
          0.12 * j + Math.cos(a) * 0.3,
        )
      }
    }
  } else if (name === 'rock') {
    for (let j = 0; j < 5; j++)
      k.add(
        new T.DodecahedronGeometry(0.29 + r() * 0.47),
        j % 2 ? '#945633' : '#b07744',
        r() * 1.7,
        0.12,
        r() * 0.82,
      )
  } else if (name === 'hamlet') {
    house(k, -0.4, 0, 0.88, seed % 2 ? roof : iron)
    house(k, 0.35, 0.29, 0.71, seed % 3 ? roof : slate)
    house(k, 0.3, -0.56, 0.53, wood)
    for (let i = 0; i < 6; i++)
      k.box(i % 2 ? '#9e8041' : '#c6a952', -0.37, 0.03, 0.43 + i * 0.082, 0.68, 0.069, 0.076)
  } else if (name === 'beacon') {
    for (let i = 0; i < 5; i++)
      k.drum(i % 2 ? roof : ivory, 0, 0.15 + i * 0.3, 0, 0.32 - i * 0.026, 0.31, 0.294 - i * 0.026, 8)
    k.drum(iron, 0, 1.52, 0, 0.31, 0.09)
    k.drum('#ffba47', 0, 1.71, 0, 0.174, 0.36)
    k.drum(iron, 0, 1.965, 0, 0.253, 0.22, 0)
  } else if (name === 'pyramids') {
    for (const [x, z, r] of [
      [-0.6, 0.09, 0.69],
      [0.63, -0.43, 0.88],
      [0.67, 0.81, 0.41],
    ]) {
      k.drum('#d4984e', x, r * 0.52, z, r, r * 1.14, 0, 4)
      k.drum('#ffd985', x, r * 1.02, z, r * 0.146, r * 0.162, 0, 4)
    }
  } else if (name === 'spire') {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        k.box(iron, x * 0.32, 0.56, z * 0.32, 0.125, 1.21, 0.125, -0.31 * z, 0, 0.29 * x)
        k.box(iron, x * 0.105, 1.56, z * 0.105, 0.084, 1.14, 0.097, -0.101 * z, 0, 0.11 * x)
      }
    for (const [y, s] of [
      [0.67, 0.78],
      [1.16, 0.54],
      [2.12, 0.28],
    ])
      k.box(iron, 0, y, 0, s, 0.109, s)
    k.drum(iron, 0, 2.38, 0, 0.066, 0.57, 0.018, 5)
  } else if (name === 'keep') {
    k.box(limestone, 0, 0.41, 0, 1.2, 0.9, 0.91)
    k.box(wood, 0, 0.29, 0.46, 0.249, 0.56, 0.05)
    for (const x of [-0.54, 0.54])
      for (const z of [-0.43, 0.43]) {
        k.drum('#d5c7aa', x, 0.582, z, 0.23, 1.16, 0.21, 7)
        k.drum(iron, x, 1.19, z, 0.258, 0.126)
        k.drum(roof, x, 1.54, z, 0.32, 0.72, 0, 7)
        k.box(iron, x, 0.86, z + 0.2, 0.085, 0.19, 0.031)
      }
    k.drum(slate, 0, 0.89, 0, 0.51, 1.86, 0.42, 6)
    k.drum(iron, 0, 2.07, 0, 0.56, 0.61, 0, 6)
  } else if (name === 'cloud') {
    for (let i = 0; i < 6; i++) {
      const radius = 0.31 + 0.76 * Math.sin((i / 5) * Math.PI) * (0.38 + r() * 0.62)
      k.add(
        new T.DodecahedronGeometry(radius).scale(1, 0.74, 0.84),
        '#d0dee1',
        (i - 2.5) * 0.48,
        radius * 0.32 - 0.21,
        r() * 0.52,
      )
    }
  } else if (name === 'foam') {
    k.box('#b6e4dc', 0, 0, 0, 1, 0.031, 0.083)
    if (seed % 2) k.box('#8cc7c4', 0.37, 0, 0.24, 0.63, 0.03, 0.062)
  } else if (name === 'shade')
    k.add(new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2), '#152a32', 0, 0, 0)
  return k.finish()
}
const landmarks: [string, number, number, number][] = [
  ['spire', 2, 48, 0.065],
  ['keep', -4, 56, 0.059],
  ['beacon', -9, 43, 0.038],
  ['pyramids', 29, 28, 0.067],
  ['beacon', 17, -33, 0.033],
  ['beacon', -69, 43, 0.043],
  ['keep', 36, 56, 0.063],
  ['keep', 79, 28, 0.055],
  ['beacon', 142, 39, 0.047],
  ['beacon', -47, -24, 0.049],
  ['keep', 110, 31, 0.05],
  ['palm', 21, 22, 0.036],
  ['palm', -4, 22, 0.035],
  ['palm', 11, 30, 0.028],
  ['palm', 33, 16, 0.037],
  ['rock', 6, 24, 0.038],
  ['rock', 16, 18, 0.047],
  ['rock', 44, 25, 0.041],
]
export class Miniatures {
  localShade = new T.MeshBasicMaterial({
    color: 0x10232a,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
  })
  shade = new T.MeshBasicMaterial({
    color: 0x10232a,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  })
  solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  cloudMat = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    depthWrite: false,
  })
  foam = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  })
  group = new T.Group()
  weather = new T.Group()
  zoom = { value: 1 }
  fine = { value: 0 }
  local = new T.Group()
  regionalMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  conserve = false
  budget = 1
  relief = 0
  readonly viewProjection = new T.Matrix4()
  readonly lastCamera = new T.Matrix4()
  readonly bounds = new T.Frustum()
  readonly sphere = new T.Sphere()
  readonly packs: { mesh: T.InstancedMesh; items: T.Matrix4[]; radius: number; near: boolean }[] = []
  constructor(scene: T.Scene, geo: Geography, peaks: Float32Array) {
    const rng = random(11566)
    const batches = new Map<string, T.Matrix4[]>()
    function put(
      type: string,
      lon: number,
      lat: number,
      scale: number,
      heading = 0,
      h = 1.008,
      lean = 0,
      variant = 0,
    ) {
      const key = type + '-' + variant
      if (!batches.has(key)) batches.set(key, [])
      const matrix = transform(unit(lon, lat), h, scale, heading, lean).clone()
      if (type === 'cloudShade' || type === 'shade') matrix.scale(new T.Vector3(1.36, 1, 0.79))
      batches.get(key)!.push(matrix)
    }
    const avoid = landmarks.map(([, x, y]) => unit(x, y))
    for (let i = 0; i < peaks.length; i += 4) {
      const x = peaks[i],
        y = peaks[i + 1],
        d = peaks[i + 2],
        z = unit(x, y)
      if (avoid.some((p) => z.distanceTo(p) < 0.061)) continue
      const size = 0.059 * d
      put('peak', x, y, size, peaks[i + 3], 1.008, 0.08, i % 7)
      put('shade', x + size * 19, y - size * 13, size * 1.15, peaks[i + 3], 1.016)
      avoid.push(z)
    }
    for (const [type, x, y, s] of landmarks) {
      put(type, x, y, s, 0.55, 1.011, 0.32)
      put('shade', x + 0.6, y - 0.4, s * (type === 'pyramids' ? 1.31 : 0.87), 0, 1.015)
    }
    for (let i = 0; i < 4600; i++) {
      const x = rng() * 360 - 180,
        y = Math.asin(rng() * 2 - 1) / rad,
        z = unit(x, y)
      if (Math.abs(y) > 69) continue
      if (!geo.land(x, y)) {
        if (rng() < 0.21) put('foam', x, y, 0.013 + rng() * 0.024, rng() * 0.16, 1.001, 0, i % 2)
        continue
      }
      if (
        (y > 14 && y < 33 && x > -18 && x < 70) ||
        (y < -17 && x > 117 && x < 146) ||
        avoid.some((p) => z.distanceTo(p) < 0.053)
      )
        continue
      const type = rng() < 0.13 ? 'hamlet' : Math.abs(y) > 42 ? 'pine' : 'grove'
      const size = type === 'hamlet' ? 0.026 + rng() * 0.023 : 0.014 + rng() * 0.021
      put(type, x, y, size, rng() * tau, 1.008, 0, i % 4)
      put('shade', x + 0.31, y - 0.46, size * 1.07, 0, 1.014)
      if (type === 'hamlet') avoid.push(z)
    }
    for (let i = 0; i < 62; i++) {
      const lon = rng() * 360 - 180,
        lat = Math.asin(rng() * 2 - 1) / rad
      if (Math.abs(lat) > 76 || (lat > 17 && lat < 56 && lon > -16 && lon < 47)) continue
      const size = 0.025 + rng() * 0.049
      put('cloud', lon, lat, size, 0.44 - rng() * 0.57, 1.065, 0, i % 4)
      put('cloudShade', lon + 1.6, lat - 1.6, size * 1.16, 0.24, 1.018)
    }
    for (const [id, matrices] of batches) {
      const [type, n] = id.split('-'),
        cloud = type.startsWith('cloud'),
        shadow = type === 'cloudShade' || type === 'shade'
      const geometry = miniature(shadow ? 'shade' : type, +n)
      const m = new T.InstancedMesh(
        geometry,
        shadow ? this.shade : type === 'foam' ? this.foam : cloud ? this.cloudMat : this.solid,
        matrices.length,
      )
      matrices.forEach((v, i) => m.setMatrixAt(i, v))
      m.computeBoundingSphere()
      if (!cloud) {
        m.frustumCulled = false
        this.packs.push({ mesh: m, items: matrices, radius: 0.2, near: false })
      }
      ;(cloud ? this.weather : this.group).add(m)
    }
    // Group tiny features by region so that a close view only draws nearby cells.
    const region = new Map<string, T.Matrix4[]>()
    const pieces = new Map<string, T.BufferGeometry>()
    for (let i = 0; i < 25500; i++) {
      const lon = rng() * 360 - 180,
        lat = Math.asin(rng() * 2 - 1) / rad
      if (Math.abs(lat) > 67 || geo.grid[cell(lon, lat)] < 130) continue
      const arid =
        (lat > 14 && lat < 33 && lon > -18 && lon < 69) || (lat < -17 && lon > 117 && lon < 146)
      if (arid && rng() < 0.66) continue
      const type = arid
        ? rng() < 0.28
          ? 'palm'
          : 'scrub'
        : rng() < 0.14
          ? 'farm'
          : Math.abs(lat) > 39
            ? 'pine'
            : 'grove'
      const id = type
      if (!pieces.has(type)) pieces.set(type, miniature(type, 8))
      if (!pieces.has('shade')) pieces.set('shade', miniature('shade', 0))
      if (!region.has(id)) region.set(id, [])
      const size = (0.004 + rng() * 0.007) * (type === 'farm' ? 1.31 : 1)
      region.get(id)!.push(transform(unit(lon, lat), 1.011, size, rng() * tau, 0.29).clone())
      if (!region.has('shade')) region.set('shade', [])
      region.get('shade')!.push(
        transform(unit(lon + size * 22, lat - size * 16), 1.014, size)
          .clone()
          .scale(new T.Vector3(0.97, 1, 0.62)),
      )
    }
    for (const [id, items] of region) {
      const m = new T.InstancedMesh(
        pieces.get(id)!,
        id === 'shade' ? this.localShade : this.regionalMat,
        items.length,
      )
      items.forEach((v, i) => m.setMatrixAt(i, v))
      m.computeBoundingSphere()
      m.frustumCulled = false
      this.packs.push({ mesh: m, items, radius: 0.026, near: true })
      this.local.add(m)
    }
    for (const mat of [this.shade, this.solid, this.foam, this.regionalMat, this.localShade]) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.scenery =
          mat === this.regionalMat || mat === this.localShade ? this.fine : this.zoom
        shader.vertexShader =
          'uniform float scenery;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position*scenery;')
      }
    }
    scene.add(this.group, this.weather, this.local)
  }
  update(t: number, playing: boolean, r: number, camera: T.Camera, dt: number) {
    this.budget += ((this.conserve ? 0.57 : 1) - this.budget) * (1 - Math.exp(-dt * 3))
    this.weather.rotation.y = t * 0.008
    this.relief = T.MathUtils.smoothstep(r, 405, 1640)
    this.zoom.value =
      (playing ? 0.79 : 1) -
      this.relief * (playing ? 0.43 : 0.61) -
      T.MathUtils.smoothstep(r, 1700, 5300) * 0.15
    this.fine.value =
      this.budget *
      T.MathUtils.smoothstep(r, 880, 2050) *
      (1 - T.MathUtils.smoothstep(r, 3000, 6300) * 0.34)
    this.local.visible = this.fine.value > 0.01
    // Cull individual geographic cells before uploading compact visible instance batches.
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (!this.lastCamera.equals(this.viewProjection)) {
      this.bounds.setFromProjectionMatrix(this.viewProjection)
      this.lastCamera.copy(this.viewProjection)
      for (const { mesh, items, radius, near } of this.packs) {
        if (near && !this.local.visible) continue
        let count = 0
        this.sphere.radius = radius
        for (let i = 0; i < items.length; i++) {
          const matrix = items[i]
          const center = this.sphere.center.setFromMatrixPosition(matrix)
          if (
            center.dot(camera.position) < (near ? -1 : -2.3) ||
            !this.bounds.intersectsSphere(this.sphere)
          )
            continue
          mesh.setMatrixAt(count++, matrix)
        }
        mesh.count = count
        mesh.visible = !!count
        mesh.instanceMatrix.clearUpdateRanges()
        if (count) {
          mesh.instanceMatrix.addUpdateRange(0, count * 16)
          mesh.instanceMatrix.needsUpdate = true
        }
      }
    }
    this.cloudMat.opacity = (playing ? 0.19 : 0.87) * (1 - this.relief)
    this.shade.opacity = (playing ? 0.19 : 0.28) * (1 - 0.32 * this.relief)
  }
}
