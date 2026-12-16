import * as T from 'three'
import { Kit, transform } from './models'
import { unit, rad } from './geo'
import { random } from '../sim/bot'
export function miniature(name: string, seed: number) {
  const k = new Kit(),
    r = random(seed * 10101 + 746)
  if (name === 'cloud') {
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
  } else if (name === 'shade')
    k.add(new T.CircleGeometry(1, 9).rotateX(-Math.PI / 2), '#152a32', 0, 0, 0)
  return k.finish()
}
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
  private cloudShade: T.MeshBasicMaterial
  cloudMat = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    transparent: true,
    depthWrite: false,
  })
  group = new T.Group()
  weather = new T.Group()
  zoom = { value: 1 }
  iconScale = { value: 1 }
  fine = { value: 0 }
  local = new T.Group()
  regionalMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  conserve = false
  cutaway = false
  budget = 1
  relief = 0
  readonly viewProjection = new T.Matrix4()
  readonly lastCamera = new T.Matrix4()
  readonly orbitScale = new WeakMap<T.Matrix4, number>()
  private lastOrbit = 0
  private scaled = new T.Matrix4()
  private scale = new T.Vector3()
  readonly bounds = new T.Frustum()
  readonly sphere = new T.Sphere()
  readonly packs: { mesh: T.InstancedMesh; items: T.Matrix4[]; radius: number; near: boolean }[] = []
  readonly monuments = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  constructor(scene: T.Scene) {
    this.cloudShade = this.shade.clone()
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
      if (type === 'cloudShade') matrix.scale(new T.Vector3(1.36, 1, 0.79))
      batches.get(key)!.push(matrix)
    }
    const { monuments } = this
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
        shadow = type === 'cloudShade'
      const geometry = miniature(shadow ? 'shade' : type, +n)
      const m = new T.InstancedMesh(geometry, shadow ? this.cloudShade : this.cloudMat, matrices.length)
      m.name = type
      matrices.forEach((v, i) => m.setMatrixAt(i, v))
      m.computeBoundingSphere()
      this.weather.add(m)
    }
    for (const mat of [this.shade, this.solid, this.regionalMat, this.localShade, monuments]) {
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.scenery =
          mat === monuments
            ? this.iconScale
            : mat === this.regionalMat || mat === this.localShade
              ? this.fine
              : this.zoom
        shader.vertexShader =
          'uniform float scenery;\n' +
          shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position*scenery;')
      }
    }
    scene.add(this.group, this.weather, this.local)
  }
  update(t: number, playing: boolean, r: number, camera: T.Camera, dt: number, orbit = 0) {
    this.budget += ((this.conserve ? 0.57 : 1) - this.budget) * (1 - Math.exp(-dt * 3))
    this.weather.rotation.y = t * 0.008
    this.relief = T.MathUtils.smoothstep(r, 405, 1640)
    this.fine.value =
      this.budget *
      T.MathUtils.smoothstep(r, 880, 2050) *
      (1 - T.MathUtils.smoothstep(r, 1650, 4400) * 0.49)
    // Retain the main canopy while its understory comes into view.
    this.zoom.value =
      (playing ? 0.85 : 1) -
      (playing ? 0.45 : 0.6) * this.relief -
      0.19 * T.MathUtils.smoothstep(r, 1550, 4100)
    this.iconScale.value = 0.94 - 0.34 * this.relief - 0.21 * T.MathUtils.smoothstep(r, 1550, 4100)
    const entering = !this.local.visible && this.fine.value > 0.01
    this.local.visible = this.fine.value > 0.01
    // Cull individual geographic cells before uploading compact visible instance batches.
    this.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    if (entering || orbit !== this.lastOrbit || !this.lastCamera.equals(this.viewProjection)) {
      this.lastOrbit = orbit
      this.bounds.setFromProjectionMatrix(this.viewProjection)
      this.lastCamera.copy(this.viewProjection)
      const field = camera instanceof T.PerspectiveCamera
      const distance = camera.position.length()
      for (const { mesh, items, radius, near } of this.packs) {
        if (near && !this.local.visible) continue
        let count = 0
        let horizon = field ? 0.59 : -0.93
        let bound = radius
        if (field && mesh.material !== this.monuments) {
          // All stands lie below 1.028. Include their entire scaled bounding
          // sphere when checking both the frustum and the far side of the globe.
          bound *= near ? this.fine.value : this.zoom.value
          if (!this.cutaway) {
            // A ray between two points just grazing the solid core has this
            // dot product. Pad by the object's radius and retain tunnel views.
            const core = 0.99 ** 2
            const tangent = Math.sqrt(Math.max(0, distance ** 2 - core) * ((1.028 + bound) ** 2 - core))
            horizon = Math.max(horizon, core - tangent - distance * bound)
          }
        }
        this.sphere.radius = bound
        for (let i = 0; i < items.length; i++) {
          const matrix = items[i]
          const center = this.sphere.center.setFromMatrixPosition(matrix)
          if (center.dot(camera.position) < horizon || !this.bounds.intersectsSphere(this.sphere))
            continue
          const target = orbit ? this.orbitScale.get(matrix) : undefined
          if (target === undefined) mesh.setMatrixAt(count++, matrix)
          else {
            const size = T.MathUtils.lerp(1, target, orbit)
            if (!size) continue
            mesh.setMatrixAt(count++, this.scaled.copy(matrix).scale(this.scale.setScalar(size)))
          }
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
    // A ground shadow stays with its tree. Cloud shadows fade with their
    // clouds, so the low camera cannot see a disc floating over a distant peak.
    this.cloudShade.opacity = this.cloudMat.opacity * 0.3
    this.weather.visible = this.cloudMat.opacity > 0
    this.shade.opacity = (playing ? 0.19 : 0.28) * (1 - 0.32 * this.relief)
  }
}
