import * as T from 'three'
import { fieldPos, moving, onHalf, WIDTH, type Spot, type Contact } from '../sim/contact'
import { random } from '../sim/bot'
import { blastRadius, clamp, interpolate, points, type Game, type Side } from '../sim/game'
import { ll, sphere } from './geo'
import { miniature } from './miniatures'
import { Models } from './models'
import { Bursts } from './burst'
import { sound } from '../ui/audio'
import type { World } from './world'

const unit = 0.001,
  obj = new T.Object3D(),
  vec = new T.Vector3(),
  sun = new T.Vector3()
const sky = new T.ShaderMaterial({
  depthWrite: false,
  depthTest: false,
  uniforms: { horizon: { value: 0 }, ratio: { value: 1 } },
  vertexShader: `varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,.9999,1.);}`,
  fragmentShader: `
    varying vec2 p;uniform float horizon,ratio;
    float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.103);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float n(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      float y=max(.0,p.y-horizon);
      vec2 q=vec2((p.x-.24)*ratio,y-.105);
      float r=length(q);
      vec3 c=mix(vec3(.83,.82,.71),vec3(.13,.29,.39),smoothstep(.0,.47,y));
      vec2 uv=q*vec2(4.,15.);
      float front=n(uv)*.6+n(uv*2.4)*.23+n(uv*5.2)*.12+n(uv*11.)*.05;
      c=mix(c,vec3(.25,.34,.39),smoothstep(.45,.81,front)*.68);
      c+=vec3(1.,.72,.38)*(.5*exp(-5.*r)+.7*exp(-25.*r)+1.-smoothstep(.027,.029,r));
      gl_FragColor=vec4(c,1.);
    }`,
})
export class Field {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(47, 1, 0.001, 1.3)
  ray = new T.Ray()
  globe = new T.Sphere(new T.Vector3(), 1)
  inverse = new T.Matrix4()
  side: Side = 0
  models = new Models(this.scene)
  bursts = new Bursts(this.scene)
  terrain = new T.Group()
  material = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  shade = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    color: 0x101c25,
  })
  shadows = new T.InstancedMesh(new T.CircleGeometry(1, 14).rotateX(-Math.PI / 2), this.shade, 32)
  shards = new T.InstancedMesh(new T.TetrahedronGeometry(1), new T.MeshBasicMaterial(), 128)
  pockets = new T.InstancedMesh(
    new T.RingGeometry(5.82, 6, 56).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: 0x9ffff6 }),
    4,
  )
  dust = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ depthWrite: false, transparent: true, opacity: 0.27 }),
    40,
  )
  origin = new T.Vector3()
  across = new T.Vector3()
  depth = new T.Vector3()
  basis = new T.Matrix4()
  light = new T.DirectionalLight(0xffebc0, 2.7)
  props = new Map<string, T.InstancedMesh>()
  id = -1
  sea = false
  climate = ''
  heard = new Set<number>()
  blasts = new Map<number, Spot[]>()
  zoomTime = 0
  constructor(private world: World) {
    const backdrop = new T.Mesh(new T.PlaneGeometry(2, 2), sky)
    backdrop.frustumCulled = false
    backdrop.renderOrder = -50
    const mesh = world.earth.earth
    this.scene.add(
      backdrop,
      new T.Mesh(mesh.geometry, mesh.material),
      this.terrain,
      new T.HemisphereLight(0xfff9ea, 0x8996ae, 1.65),
      this.light,
      this.shadows,
      this.shards,
      this.pockets,
      this.dust,
    )
    this.shadows.frustumCulled = false
    this.shards.frustumCulled = this.pockets.frustumCulled = this.dust.frustumCulled = false
    this.scene.fog = new T.Fog(0xb7c5c6, 0.084, 0.278)
  }
  // One tangential unit equals one thousandth of the globe radius. The camera
  // looks down the real surface normal with the current road as its x axis.
  prepare(b: Contact) {
    this.id = b.id
    this.zoomTime = this.world.clock
    this.heard.clear()
    this.blasts.clear()
    sphere(b, this.origin)
    const a = points[b.teams[0].back],
      z = points[b.teams[1].back]
    sphere(interpolate(b, z, 0.001), this.across).sub(sphere(interpolate(b, a, 0.001), vec))
    this.across.addScaledVector(this.origin, -this.across.dot(this.origin)).normalize()
    this.depth.crossVectors(this.across, this.origin).normalize()
    this.basis
      .makeBasis(this.across, this.origin, this.depth)
      .scale(vec.setScalar(unit))
      .setPosition(this.origin)
    this.inverse.copy(this.basis).invert()
    const { lon, lat } = ll(this.origin),
      geo = this.world.earth.geo
    this.sea = !geo.land(lon, lat)
    this.dust.material.color.setHex(this.sea ? 0xd1fffa : 0xd9bb95)
    this.pockets.count = 0
    for (const u of [-34, 34])
      for (const z of [-11, 11]) {
        obj.position.set(u, 0.1 - (u * u + z * z) * 0.0005, z)
        obj.quaternion.setFromUnitVectors(up, vec.set(u * unit, 1, z * unit).normalize())
        obj.scale.setScalar(1)
        obj.updateMatrix()
        this.pockets.setMatrixAt(this.pockets.count++, obj.matrix.premultiply(this.basis))
      }
    this.pockets.instanceMatrix.needsUpdate = true
    const dry =
      !this.sea &&
      ((lon > -18 && lon < 70 && lat > 14 && lat < 33) || (lon > 117 && lon < 146 && lat < -17))
    const peaks = this.world.earth.peaks
    let range = false
    for (let i = 0; i < peaks.length; i += 4) {
      if (Math.hypot((peaks[i] - lon) * Math.cos((lat * Math.PI) / 180), peaks[i + 1] - lat) < 4.5)
        range = true
    }
    this.climate = this.sea
      ? 'Open water'
      : dry
        ? 'Desert'
        : range
          ? 'Highlands'
          : Math.abs(lat) > 41
            ? 'Woodland'
            : 'Lowlands'
    const rng = random(Math.floor(1e6 * lat + lon * 153)),
      tau = 2 * Math.PI
    for (const m of this.props.values()) m.count = 0
    const put = (name: string, x: number, z: number, r: number, angle = 0, h = 0, stretch = 1) => {
      let m = this.props.get(name)
      if (!m) {
        m = new T.InstancedMesh(miniature(name, 3), name === 'shade' ? this.shade : this.material, 600)
        m.frustumCulled = false
        m.count = 0
        this.props.set(name, m)
        this.terrain.add(m)
      }
      obj.position.set(x, h - (x * x + z * z) * 0.0005, z)
      obj.rotation.set(0, angle, 0)
      obj.scale.set(r * stretch, r, r)
      obj.updateMatrix()
      m.setMatrixAt(m.count++, obj.matrix.premultiply(this.basis))
    }
    // Sample the atlas for each prop so a coastal skirmish can see both biomes.
    for (let i = 0; i < 460; i++) {
      const x = (rng() - 0.5) * 350,
        z = -122 + rng() * 244
      if (Math.abs(z) < 29 && Math.abs(x) < 60) continue
      const q = ll(vec.set(x, 0, z).applyMatrix4(this.basis).normalize())
      if (!geo.land(q.lon, q.lat)) {
        put('foam', x, z, 0.35 + rng(), rng() * 0.23, 0.21, 1 + rng() * 4)
        continue
      }
      const tall = range && Math.abs(x) > 100 && rng() < 0.15
      const type = tall
        ? 'peak'
        : rng() < 0.1
          ? 'hamlet'
          : dry
            ? rng() < 0.24
              ? 'palm'
              : 'scrub'
            : Math.abs(lat) > 40
              ? 'pine'
              : 'grove'
      const size = tall ? rng() * 8 + 3 : (0.84 + 2.9 * rng()) * (Math.abs(x) > 65 ? 1.15 : 0.66)
      put(type, x, z, size, rng() * tau)
      put('shade', x + 0.37 * size, z + 0.09 * size, size, rng() * 0.1, 0.21, 1.37)
    }
    for (let i = 0; i < 126; i++) {
      const x = (rng() - 0.5) * 142,
        z = (i % 2 ? 1 : -1) * (24 + rng() * 12)
      if (this.sea) put('foam', x, z, 0.24 + rng() * 0.51, 0, 0.12, 3.8)
      else if (rng() < 0.45) put('scrub', x, z, 0.22 + rng() * 1.06, rng() * tau)
    }
    for (const m of this.props.values()) {
      m.visible = !!m.count
      m.instanceMatrix.needsUpdate = true
    }
    this.light.position
      .copy(this.origin)
      .multiplyScalar(0.82)
      .addScaledVector(this.across, 0.36)
      .addScaledVector(this.depth, -0.71)
  }
  view(b: Contact, t: number, reduced: boolean) {
    const w = this.world,
      camera = this.camera
    if (b.id !== this.id) this.prepare(b)
    const dive = reduced ? 0 : Math.pow(1 - clamp((w.clock - this.zoomTime) / 0.8, 0, 1), 3)
    const pos = fieldPos(b.teams[this.side], t),
      dir = this.side ? -1 : 1,
      foe = fieldPos(b.teams[1 - this.side], t)
    const portrait = clamp((1 - w.w / w.h) * 2, 0, 1)
    const height = 19 + 6 * portrait + 99 * dive
    const back = 33 + 10 * portrait
    const shake = reduced
      ? 0
      : b.volleys.reduce(
          (n, v) => Math.max(n, t < v.end ? 0 : Math.max(0, 0.35 - (t - v.end) * 0.16)),
          0,
        )
    const z = pos.z * (0.7 - 0.41 * portrait) + dir * (3 - portrait * 2)
    camera.fov = 47 + 15 * portrait
    camera.aspect = w.w / w.h
    camera.up.copy(this.origin)
    camera.position
      .set(pos.x - 50 - dir * back, height + shake * Math.sin(t * 23), z + shake * Math.cos(t * 14))
      .applyMatrix4(this.basis)
    camera.lookAt(
      vec.set(pos.x - 50 + dir * 27, -2.2, foe.z * (0.12 + portrait * 0.36)).applyMatrix4(this.basis),
    )
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    const slope = Math.asin(this.origin.dot(camera.getWorldDirection(vec))) * -1
    const horizon = Math.acos(1 / camera.position.length())
    sky.uniforms.horizon.value =
      0.5 + (0.5 * Math.tan(slope - horizon)) / Math.tan((camera.fov * Math.PI) / 360)
    sky.uniforms.ratio.value = w.w / w.h
  }
  project(x: number, z: number, h = 0) {
    const u = x - 50
    vec
      .set(u, h - (u * u + z * z) * 0.0005, z)
      .applyMatrix4(this.basis)
      .project(this.camera)
    return { x: (vec.x + 1) * this.world.w * 0.5, y: (1 - vec.y) * this.world.h * 0.5 }
  }
  aim(x: number, y: number, foe: Spot): Spot {
    const head = this.project(foe.x, foe.z, 6),
      foot = this.project(foe.x, foe.z)
    // Tapping the model or its floating count picks its current location, never a future one.
    if (Math.abs(x - foot.x) < Math.max(16, foot.y - head.y) && y > head.y - 38 && y < foot.y + 4)
      return foe
    const { camera, ray, world: w } = this
    ray.origin.copy(camera.position)
    ray.direction
      .set((x * 2) / w.w - 1, 1 - (y * 2) / w.h, 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize()
    if (!ray.intersectSphere(this.globe, vec)) ray.at(0.19, vec)
    vec.applyMatrix4(this.inverse)
    return { x: onHalf(vec.x + 50, this.side ? 0 : 1), z: clamp(vec.z, -WIDTH, WIDTH) }
  }
  private squad(b: Contact, side: Side, t: number) {
    const col = b.teams[side],
      n = col.army.count
    if (!n) return
    const dir = side ? -1 : 1,
      pos = fieldPos(col, t),
      foe = fieldPos(b.teams[1 - side], t)
    const walk = moving(col, t)
    if (walk) {
      for (let i = 0; i < 16; i++) {
        const age = (t * 0.15 + i * 0.0625) % 1,
          sign = i % 2 ? 1 : -1
        const lag = age * (col.sprint ? 14 : 7)
        const u = pos.x - 50 - col.dx * lag + sign * Math.sin(i) * 2
        const z =
          pos.z -
          col.dz * lag +
          (this.sea ? sign * (1.9 + age * 2) : i % 3 && n >= 6 ? -7 * dir + (i % 4) : sign * 1.6 * dir)
        obj.position.set(u, 0.26 + age * (this.sea ? 0.02 : 1.75) - (u * u + z * z) * 0.0005, z)
        obj.rotation.set(i, age, i)
        obj.scale.setScalar((1 - age) * (0.88 + Math.sin(i) * 0.27) * (col.sprint ? 1.63 : 1))
        obj.updateMatrix()
        this.dust.setMatrixAt(this.dust.count++, obj.matrix.premultiply(this.basis))
      }
    }
    const facing = col.leave ? (-dir * Math.PI) / 2 : Math.atan2(foe.x - pos.x, foe.z - pos.z)
    const pose = (name: string, dx: number, dz: number, size: number, angle: number, phase = 0) => {
      const u = pos.x - 50 + dx * dir,
        z = pos.z + dz * dir,
        y = -(u * u + z * z) * 0.0005
      obj.position.set(u - size * 0.07, y + 0.17, z + size * 0.12)
      obj.rotation.set(0, facing, 0)
      obj.scale.set(
        size * (name === 'carrier' ? 0.52 : name === 'ship' ? 0.48 : 0.35),
        1,
        size * (name === 'ship' ? 1.09 : name === 'carrier' ? 1.02 : 0.42),
      )
      obj.updateMatrix()
      this.shadows.setMatrixAt(this.shadows.count++, obj.matrix.premultiply(this.basis))
      const gait = t + phase
      obj.position.set(
        u,
        y +
          (this.sea
            ? 0.29 * Math.sin(gait * 0.24)
            : walk
              ? 0.22 * Math.abs(Math.sin(gait))
              : 0.03 * Math.sin(gait * 0.3)),
        z,
      )
      obj.scale.setScalar(size)
      obj.rotation.set(0, facing + angle, walk && col.sprint ? -0.11 : 0)
      obj.updateMatrix()
      this.models.place(name, side, obj.matrix.premultiply(this.basis), walk)
    }
    if (this.sea) {
      pose('ship', 0, 0, 7.85, -0.35)
      if (n > 14) pose('ship', 4, 8.5, 5.75, -0.26, 3)
    } else {
      if (n >= 6) pose('carrier', 1, -7.3, 6.6, -0.35)
      if (n >= 3) pose('guard', 2.4, 6.3, 5.7, -0.14, 3)
      if (n >= 10) pose('scout', 3, -2.5, 5.9, 0.05, 1)
      if (n >= 2) pose('scout', -0.15, 3.8, 5.9, 0.1, 2)
      pose('leader', -0.5, 0, 6.6, 0.18)
    }
  }
  render(b: Contact, g: Game, t: number, reduced: boolean, side: Side) {
    this.side = side
    this.view(b, t, reduced)
    const w = this.world,
      uniforms = w.earth.uniforms
    uniforms.field.value = this.sea ? 2 : 1
    uniforms.center.value.copy(this.origin)
    uniforms.relief.value = 0
    uniforms.nearby.value = 1
    uniforms.regional.value = 0
    uniforms.flash.value.w = 0
    this.shadows.count = 0
    this.shards.count = this.dust.count = 0
    this.bursts.clear()
    this.models.begin(t * 0.1)
    this.squad(b, 0, t)
    this.squad(b, 1, t)
    this.models.end()
    const impact = (x: number, across: number, sec: number, seed: number, r = 15) => {
      if (sec < 0) return
      if (!this.sea && this.shadows.count < 32) {
        const u = x - 50,
          size = Math.min(1, sec * 6) * r
        obj.position.set(u, 0.19 - (u * u + across * across) * 0.0005, across)
        obj.rotation.set(0, seed, 0)
        obj.scale.set(size * 0.29, 1, size * 0.22)
        obj.updateMatrix()
        this.shadows.setMatrixAt(this.shadows.count++, obj.matrix.premultiply(this.basis))
      }
      if (sec > 2.2) return
      vec.set(x - 50, 1.1 - ((x - 50) ** 2 + across ** 2) * 0.0005, across).applyMatrix4(this.basis)
      this.bursts.add(vec, r * unit, sec, seed, 1)
      if (sec < 0.24) {
        sun.copy(vec).normalize()
        uniforms.flash.value.set(sun.x, sun.y, sun.z, 0.66 * (1 - sec / 0.24))
      }
      if (reduced || sec > 1.3) return
      const rand = random(seed * 7919)
      for (let i = 0; i < 32 && this.shards.count < 128; i++) {
        const speed = (rand() - 0.5) * 2,
          lift = 0.35 + rand() * 0.95,
          depth = rand() - 0.5
        const y = sec * r * (lift - sec)
        if (y < 0) continue
        const u = x - 50 + r * (depth * sec + 0.11 * sec * sec)
        const z = across + r * sec * speed
        obj.position.set(u, y + 0.45 - (u * u + z * z) * 0.0005, z)
        obj.rotation.set(sec * 16 + i, depth * 8, Math.atan2(lift - 2 * sec, speed))
        const size = r * 0.009 * (1 - sec / lift)
        obj.scale.set(size * (i % 3 ? 3.7 : 1.75), size, size)
        obj.updateMatrix()
        const j = this.shards.count++
        this.shards.setMatrixAt(j, obj.matrix.premultiply(this.basis))
        this.shards.setColorAt(
          j,
          fragment.setHex(
            this.sea ? 0xa9edff : i % 3 === 0 ? 0x402d25 : sec < 0.32 ? 0xffef99 : 0xff7b22,
          ),
        )
      }
    }
    for (const shot of b.volleys) {
      const key = shot.start * 2 + shot.side
      if (!this.heard.has(key)) {
        if (t - shot.start < 5) sound('fire', (shot.from.z * (side ? -1 : 1)) / 20)
        this.heard.add(key)
      }
      if (t >= shot.end) {
        if (!this.heard.has(-key)) {
          if (t - shot.end < 5) sound('hit', (shot.z * (side ? -1 : 1)) / 20)
          this.heard.add(-key)
        }
        impact(shot.x, shot.z, (t - shot.end) * 0.1, key)
      }
    }
    for (const e of g.events)
      if (
        (e.kind === 'hit' || e.kind === 'blast') &&
        e.t >= b.start &&
        Math.hypot(e.x - b.x, e.y - b.y) < blastRadius(e.kind === 'blast')
      ) {
        if (!this.blasts.has(e.id))
          this.blasts.set(
            e.id,
            b.teams.map((col) => fieldPos(col, e.t)),
          )
        this.blasts
          .get(e.id)!
          .forEach((at, side) => impact(at.x, at.z, (t - e.t) * 0.1, e.id + side, 29))
        if (!this.heard.has(e.id + 0.5)) {
          if (t - e.t < 6) sound(e.kind)
          this.heard.add(e.id + 0.5)
        }
      }
    this.shadows.instanceMatrix.needsUpdate = true
    this.shards.visible = !!this.shards.count
    if (this.shards.visible) {
      this.dust.instanceMatrix.needsUpdate = true
      this.dust.visible = !!this.dust.count
      this.shards.instanceMatrix.needsUpdate = true
      this.shards.instanceColor!.needsUpdate = true
    }
    w.renderer.render(this.scene, this.camera)
    uniforms.field.value = 0
  }
}
const fragment = new T.Color(),
  up = new T.Vector3(0, 1, 0)
