import type { Canopy } from './canopy'
import { sculpture } from './sculptures'
import { formations } from './formations'
import { Plume } from './plume'
import { Weather } from './weather'
import { flooded, dry } from './climate'
import { impactAudio } from './sound'
import { arch, makeBridge, layBridge } from './bridge'
import { highlands, paintFaces, plant } from './landscape'
import { cutShader, profile } from './craters'
import { positionAt, type March } from './march'
import * as T from 'three'
import { World, reduce } from '../render/world'
import { ActionModels, ranks } from './squads'
import { Surface } from './surface'
import { icons, landmark } from '../render/landmarks'
import { transform } from '../render/models'
import { ll, unit } from '../render/geo'
import { squadLabel } from './labels'
import { Field, type Aim } from './field'
import { ActionEffects } from './effects'
import { Parachute } from './parachute'
import { Landing } from './landing'
import { continent } from './land'
import { random } from '../sim/bot'
import { cargo, excavation, throat } from './art'
import {
  scale,
  angle,
  bearingTo,
  towards,
  side,
  tools,
  walkMs,
  inside,
  pitAt,
  flightPoint,
  delivery,
  bounceMs,
  impactMs,
  type V,
  type Match,
  type Play,
} from './rules'
import { sound } from '../ui/audio'
const vec = (p: V) => new T.Vector3(...p)
const clamp = T.MathUtils.clamp
export class Planet extends World {
  override models = new ActionModels(this.scene)
  surface = new Surface(highlands(this.earth.earth.geometry))
  override layout() {
    if (!this.playing) return super.layout()
    const { w, h } = this,
      compact = h < 540
    this.cx = w / 2
    this.cy = h / 2 - (compact ? 23 : 34)
    this.r = Math.max(86, Math.min(w * 0.415, (h - (compact ? 154 : 290)) * 0.47)) * this.zoom
    this.earth.uniforms.battle.value = 1
  }
  get menu() {
    return !this.playing
  }
  centerOn(p: V, zoom = this.zoom) {
    this.seek({ ...ll(vec(p).normalize()), zoom })
  }
  soldierScreen(p: V) {
    return this.screen(scale(p, this.earth.support(vec(p))))
  }
  screen(p: V) {
    return this.project(vec(p))
  }
  pick(x: number, y: number): V | undefined {
    const a = (x - this.cx) / this.r,
      b = (this.cy - y) / this.r,
      d = 1 - a * a - b * b
    if (d < 0) return
    return new T.Vector3(a, b, Math.sqrt(d)).applyQuaternion(this.camera.quaternion).toArray()
  }
  step(p: V, x: number, y: number, d: number) {
    // Lift a screen-space vector onto the tangent plane without changing
    // its projected heading. Cap foreshortening at the globe's silhouette.
    const q = this.camera.quaternion
    const n = vec(p).applyQuaternion(q.clone().invert())
    const z = -(x * n.x + y * n.y) / Math.max(0.15, n.z)
    const dir = new T.Vector3(x, y, z).applyQuaternion(q).normalize()
    return towards(p, dir.toArray(), d)
  }
  pits = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  cuts = Array.from({ length: 96 }, () => new T.Vector4())
  field = new Field()
  private plume = new Plume(this.scene)
  private bridge = makeBridge()
  private crossing?: March
  private weather: Weather
  private landing: Landing
  private chute = new Parachute(this.scene)
  private bank = 0

  // Tip the orthographic view about the landing site. The frustum shift
  // holds the ground marker in frame while the canopy descends from above.
  override cameraUpdate() {
    super.cameraUpdate()
    if (!this.bank) return
    const c = this.camera
    c.rotateX(this.bank)
    c.position.set(0, 0, 4).applyQuaternion(c.quaternion)
    const offset = Math.sin(this.bank) * (0.995 + Math.min((this.h * 0.105) / this.r, 0.16))
    this.cy += this.r * offset
    c.top += offset
    c.bottom += offset
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
  private actionFx = new ActionEffects(this.scene, this.fx)
  private pulse = this.ring.bind(this)
  private clearing = { value: Array.from({ length: 6 }, () => new T.Vector4()) }
  private shafts = { value: Array.from({ length: 48 }, () => new T.Vector4()) }
  private shaftCount = { value: 0 }
  profiles = Array.from({ length: 96 }, () => new T.Vector3())
  cutCount = { value: 0 }

  objects = [...Array.from({ length: 6 }, () => cargo(20)), ...Array.from({ length: 4 }, () => cargo(6))]
  toys = tools.map((_, i) => cargo(i))
  debris = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshLambertMaterial({ flatShading: true }),
    60,
  )
  private follow?: Play
  private impact?: Play
  private prevHoles = ''
  private source: T.Matrix4[][]
  private original: T.Matrix4[][]

  constructor(atlas: World['earth'], canopy: Canopy) {
    super(atlas)
    const mat = atlas.earth.material
    mat.uniforms.cuts = { value: this.cuts }
    mat.uniforms.profiles = { value: this.profiles }
    paintFaces(mat, atlas.geo, canopy)
    this.weather = new Weather(mat)
    plant(this.minis, this.surface, canopy, mat.uniforms.detail.value)
    canopy.groves(this.minis, this.surface, mat.uniforms.detail.value)
    formations(this.minis, this.surface)
    mat.uniforms.countCuts = this.cutCount
    mat.fragmentShader =
      'uniform vec4 cuts[96]; uniform vec3 profiles[96]; uniform int countCuts;\n' +
      mat.fragmentShader.replace('vec3 n=normalize', cutShader + 'vec3 n=normalize')
    this.landing = new Landing(mat)
    this.scene.add(this.pits, this.bridge, this.debris, ...this.objects, ...this.toys)
    for (const obj of [...this.objects, ...this.toys]) obj.visible = false
    this.debris.count = 0
    this.debris.frustumCulled = false
    // Anchor the monuments to their terrain, upright along the local normal.
    for (const [i, [type, lon, lat, size, heading]] of icons.entries()) {
      const pack = this.minis.packs[i]
      const v = unit(lon, lat)
      const shape = type === 'taj' ? landmark(type, true) : sculpture(type)
      if (shape) {
        pack.mesh.geometry.dispose()
        pack.mesh.geometry = shape
      }
      const scale = type === 'fuji' ? 0.51 : type === 'table' ? 0.7 : 0.82
      pack.items[0].copy(transform(v, this.surface.elevation(v) - size * 0.024, size * scale, heading))
    }
    // A previous crater floor or an intersecting shaft must never cap the bore.
    this.pits.material.onBeforeCompile = (shader) => {
      shader.uniforms.shafts = this.shafts
      shader.uniforms.shaftCount = this.shaftCount
      shader.vertexShader =
        'varying vec3 pitPosition;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n pitPosition=position;',
        )
      shader.fragmentShader =
        'varying vec3 pitPosition; uniform vec4 shafts[48]; uniform int shaftCount;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
        #include <clipping_planes_fragment>
        for(int i=0;i<48;i++){
          if(i>=shaftCount)break;
          vec4 axis=shafts[i];
          vec3 d=cross(pitPosition,axis.xyz);
          if(dot(d,d)<axis.w*axis.w)discard;
        }`,
        )
    }
    // Clear large silhouettes too, so peaks cannot cover a squad.
    const monuments = this.minis.packs[0].mesh.material as T.MeshLambertMaterial
    for (const material of [
      monuments,
      this.minis.solid,
      this.minis.regionalMat,
      this.minis.shade,
      this.minis.localShade,
    ]) {
      const prepare = material.onBeforeCompile.bind(material)
      material.customProgramCacheKey = () => 'action-clearing'
      material.onBeforeCompile = (shader, renderer) => {
        prepare(shader, renderer)
        shader.uniforms.clearing = this.clearing
        shader.vertexShader =
          'uniform vec4 clearing[6];\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `vec3 root=normalize(instanceMatrix[3].xyz);
             float clearance=1.;
             for(int i=0;i<6;i++){
               vec3 delta=root-clearing[i].xyz;
               float r=clearing[i].w;
               clearance=min(clearance,smoothstep(.55*r*r,1.35*r*r+.000001,dot(delta,delta)));
             }
             transformed*=clearance;
             #include <project_vertex>`,
          )
      }
    }
    this.source = this.minis.packs.map((p) => p.items)
    this.original = this.source.map((items) => items.slice())
    this.reset(false)
  }
  override backdrop() {
    super.backdrop()
    if (!this.playing) return
    // Draw distant stars on the actual sky layer, visible beyond the limb
    // and through either entrance whenever the camera clears the walls.
    const sky = this.sky.getContext('2d')!,
      rng = random(4263)
    sky.save()
    for (let i = 0; i < (this.w * this.h) / 520; i++) {
      const x = rng() * this.w,
        y = rng() * this.h,
        brightness = rng() ** 6
      sky.fillStyle = 'rgba(204,236,255,' + (0.13 + 0.83 * brightness) + ')'
      sky.fillRect(x, y, 1 + brightness, 1 + brightness)
      if (brightness > 0.86) {
        sky.globalAlpha = 0.46
        sky.fillRect(x - 2, y + 0.5, 6, 1)
        sky.fillRect(x + 0.5, y - 2, 1, 6)
        sky.globalAlpha = 1
      }
    }
    sky.restore()
  }
  icons() {
    const scene = new T.Scene(),
      c = new T.OrthographicCamera(-0.65, 0.65, 0.65, -0.65, 0.1, 10)
    c.position.set(0.66, 0.38, 3)
    c.lookAt(0, 0, 0)
    const light = new T.DirectionalLight(0xffefd7, 2.4)
    light.position.set(-1, 2, 3)
    scene.add(light, new T.HemisphereLight(0xffffff, 0x899cff, 1.8))
    this.renderer.setSize(128, 128, false)
    const icons = this.toys.map((toy) => {
      scene.add(toy)
      toy.rotation.z = -0.52
      toy.visible = true
      this.renderer.render(scene, c)
      const url = this.renderer.domElement.toDataURL()
      toy.rotation.z = 0
      this.scene.add(toy)
      toy.visible = false
      return url
    })
    // Render a tight three-quarter view once, facing in towards the clock.
    const portrait = new T.OrthographicCamera(-0.2, 0.2, 0.2, -0.2, 0.1, 10)
    const cloth = new T.MeshLambertMaterial({ vertexColors: true })
    const rim = new T.DirectionalLight(0xc5f4ff, 3.2)
    rim.position.set(1, 1, -2)
    scene.add(rim)
    const faces = [0, 1].flatMap((team) => {
      portrait.position.set(team ? 1.65 : -1.65, 1.17, 3)
      portrait.lookAt(0, 0.82, 0.065)
      return ['scout', 'leader', 'guard'].map((rank) => {
        const model = new T.Mesh(this.models.crewGeometry(rank, team), cloth)
        scene.add(model)
        this.renderer.render(scene, portrait)
        scene.remove(model)
        return this.renderer.domElement.toDataURL()
      })
    })
    cloth.dispose()
    this.resize()
    return { icons, faces }
  }
  setHoles(m: Match) {
    this.weather.update(m)
    const key = m.sea + JSON.stringify(m.holes)
    if (this.prevHoles === key) return
    this.prevHoles = key
    this.cutCount.value = m.holes.length
    this.shaftCount.value = 0
    m.holes.forEach((p, i) => {
      // Opposite entrances share one cylindrical cut. Only take one pole.
      if (p.through && (p.at[0] || p.at[1] || p.at[2]) > 0)
        this.shafts.value[this.shaftCount.value++].set(...p.at, throat(p) * 0.998)
      this.cuts[i].set(...p.at, p.r)
      const { phase, lobes, stretch } = profile(p)
      this.profiles[i].set(phase, lobes, stretch)
    })
    this.pits.geometry.dispose()
    this.pits.visible = m.holes.length > 0
    if (this.pits.visible) this.pits.geometry = excavation(m.holes, (v) => this.surface.elevation(v))
    // The display and the command hit test use the very same spherical openings.
    const tmp = new T.Vector3()
    for (const [i, items] of this.source.entries()) {
      items.length = 0
      for (const a of this.original[i]) {
        const p = tmp.setFromMatrixPosition(a).normalize()
        if (!flooded(p.toArray(), m.sea) && !m.holes.some((h) => inside(h, p.toArray(), 0.006)))
          items.push(a)
      }
    }
    this.minis.lastCamera.identity()
  }
  private ring(p: V, r: number, c: string, width = 2) {
    const point = vec(p),
      axis = new T.Vector3()
        .crossVectors(point, Math.abs(point.y) > 0.94 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
        .normalize()
    const v = new T.Vector3(),
      ctx = this.ctx
    ctx.beginPath()
    let drawing = false
    for (let j = 0; j <= 96; j++) {
      v.copy(axis)
        .applyAxisAngle(point, (j * Math.PI) / 48)
        .multiplyScalar(Math.sin(r))
        .addScaledVector(point, Math.cos(r))
      const a = this.project(v)
      if (a.z <= 0) {
        drawing = false
        continue
      }
      if (drawing) ctx.lineTo(a.x, a.y)
      else ctx.moveTo(a.x, a.y)
      drawing = true
    }
    ctx.strokeStyle = c
    ctx.lineWidth = width
    ctx.stroke()
  }
  private crates: { x: number; y: number; r: number; at: V }[] = []
  pickCrate(x: number, y: number) {
    return this.crates.find((c) => Math.abs(x - c.x) < c.r && Math.abs(y - c.y) < c.r * 0.9)?.at
  }
  reward?: { at: V; start: number; text: string; played: boolean }
  collect(play: Play) {
    if (!play.pickup) return
    const { hp, items } = play.pickup
    const text = [...(hp ? ['+' + hp + ' HP'] : []), ...items.map((i) => '+1 ' + tools[i].name)].join(
      ' · ',
    )
    this.reward = {
      at: play.to,
      start: play.at + (play.march?.ms ?? walkMs(play.from, play.to, play.ferry)),
      text,
      played: false,
    }
  }
  private drawReward(now: number) {
    const reward = this.reward
    if (!reward || now < reward.start) return
    const f = (now - reward.start) / 1650
    if (f >= 1) {
      this.reward = undefined
      return
    }
    if (!reward.played) {
      sound('claim')
      reward.played = true
    }
    const { x, y, z } = this.soldierScreen(reward.at)
    if (z <= 0) return
    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = Math.min(1, 4 * (1 - f))
    if (!reduce) {
      this.ring(reward.at, 0.04 + 0.18 * Math.sqrt(f), '#87ffc3', 3 * (1 - f))
      ctx.fillStyle = '#73ffad'
      for (let j = 0; j < 9; j++) {
        const a = j * 2.4,
          r = 22 + 55 * Math.sqrt(f),
          w = 4 * (1 - f)
        const px = x + r * Math.cos(a),
          py = y + r * 0.68 * Math.sin(a) - f * 50
        ctx.fillRect(px - w, py - w * 3, 2 * w, 6 * w)
        ctx.fillRect(px - w * 3, py - w, 6 * w, 2 * w)
      }
    }
    ctx.font = '700 18px "Barlow Condensed"'
    ctx.textAlign = 'center'
    const w = ctx.measureText(reward.text).width + 24
    const left = clamp(x, w / 2 + 6, this.w - w / 2 - 6)
    const top = clamp(
      y - 94 - (reduce ? 0 : 24 * f),
      this.h < 540 ? 82 : 140,
      this.h - (this.h < 540 ? 144 : 210),
    )
    ctx.fillStyle = '#063c32'
    ctx.fillRect(left - w / 2, top, w, 30)
    ctx.fillStyle = '#88ffb8'
    ctx.fillRect(left - w / 2, top, w, 2)
    ctx.fillText(reward.text, left, top + 21)
    ctx.restore()
  }
  private route(from: V, to: V, march?: March, index = 1) {
    const c = this.ctx,
      d = angle(from, to)
    const q = this.screen(to)
    if (q.z <= 0) return
    c.save()
    c.beginPath()
    const points = march?.path
    const start = this.soldierScreen(from)
    if (start.z > 0) c.moveTo(start.x, start.y)
    for (let i = index; i < (points?.length ?? 37); i++) {
      const p = this.soldierScreen(points?.[i] ?? towards(from, to, (d * i) / 36))
      if (p.z > 0) c.lineTo(p.x, p.y)
    }
    c.strokeStyle = '#083743ce'
    c.lineWidth = 6
    c.stroke()
    c.strokeStyle = march?.bridge ? '#ffcd72' : '#7dffdf'
    c.lineWidth = 3
    c.stroke()
    c.translate(q.x, q.y)
    c.rotate(Math.PI / 4)
    c.fillStyle = '#073344'
    c.fillRect(-6, -6, 12, 12)
    c.strokeRect(-6, -6, 12, 12)
    c.restore()
  }
  private replay(play: Play, age: number) {
    const flight = play.flight!
    const mode = delivery(play.tool)
    const size = clamp(39 / this.r, 0.019, 0.16)
    const toy = this.toys[play.tool]
    const start = this.earth.support(vec(play.from)) + 0.011
    const ms = age * 1000
    const position = (time: number) => {
      const extra = time - flight.duration
      if (extra <= 0)
        return vec(flightPoint(play.from, flight, clamp(time / flight.duration, 0, 1), start))
      if (play.exit && play.emergence) {
        if (extra < 770) return vec(play.to).lerp(vec(play.emergence), extra / 770)
        const u = clamp((extra - 770) / 1000, 0, 1)
        return vec(
          towards(play.emergence, play.exit, angle(play.emergence, play.exit) * u),
        ).multiplyScalar(1.015 + 0.8 * u * (1 - u))
      }
      if (bounceMs(play)) {
        const u = clamp(extra / bounceMs(play), 0, 1)
        return vec(towards(play.to, play.points[1], angle(play.to, play.points[1]) * u)).multiplyScalar(
          1.012 + 0.38 * u * (1 - u),
        )
      }
      return vec(play.to).multiplyScalar(1.012)
    }
    const p = position(ms)
    const dir = position(ms + 3)
      .sub(position(ms - 3))
      .normalize()
    toy.visible = true
    toy.position.copy(p)
    toy.scale.setScalar(size)
    const up = new T.Vector3(0, 1, 0)
    if (!play.exit && [1, 12, 17].includes(play.tool) && ms > flight.duration * 0.61) {
      toy.visible = false
      this.actionFx.split(
        play,
        position(flight.duration * 0.61),
        (ms / flight.duration - 0.61) / 0.39,
        size,
      )
      return
    }
    if (mode === 'Rocket' || mode === 'Shell') {
      toy.quaternion.setFromUnitVectors(up, dir)
      if (mode === 'Rocket') {
        this.actionFx.exhaust(toy, play.tool, ms)
        for (let i = 1; i <= 16; i++) {
          if (ms < i * 16) break
          const v = position(ms - i * 16).addScaledVector(dir, -size * 0.53)
          this.fx.haze.add(v, size * (0.22 + i * 0.035), 0xe2e1d6, 0.55 * (1 - i / 17), 1)
        }
      }
    } else if (mode === 'Drone') {
      if (!play.exit) this.actionFx.drone(play, toy, ms, size, this.pulse)
      else toy.quaternion.setFromUnitVectors(up, dir)
    } else {
      toy.quaternion.copy(this.camera.quaternion)
      if (mode === 'Throw' && play.tool !== 9) toy.rotateX(age * 6).rotateZ(0.5)
      else toy.rotateX(0.44).rotateY(age * 4)
    }
    if (ms > flight.duration && bounceMs(play)) {
      const u = (ms - flight.duration) / bounceMs(play)
      this.ring(play.to, 0.12 * Math.sqrt(u), '#ffd57d', 3)
      this.fx.fire(vec(play.to), 1 - u, 0)
    }
  }
  private explode(p: V, f: number, big: boolean) {
    const tmp = new T.Object3D(),
      q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), vec(p))
    const n = (this.debris.count = reduce ? 9 : 60),
      col = new T.Color()
    for (let j = 0; j < n; j++) {
      const a = j * 2.4,
        smoke = j % 3 === 0,
        t = clamp(f * 1.28 - (j % 7) * 0.025, 0, 1)
      const d = (big ? 0.67 : 0.43) * (0.52 + 0.06 * (j % 8)) * Math.sqrt(t)
      tmp.position
        .set(Math.sin(a) * d, Math.cos(a) * d, 1.04 + Math.sin(Math.PI * t) * (0.12 + 0.053 * (j % 5)))
        .applyQuaternion(q)
      tmp.rotation.set(t * 9, j * 2.4, t * 12)
      const r = (big ? 1.13 : 1) * (smoke ? 0.042 : 0.018) * Math.sin(Math.PI * Math.sqrt(t))
      if (smoke) {
        this.fx.haze.add(tmp.position, r * 6, t > 0.52 ? 0x574858 : 0xe37c32, 0.62 * (1 - t), 1)
        this.fx.light.add(tmp.position, r * 5, 0xff962c, Math.max(0, 1.1 - t * 2))
      }
      tmp.scale.set(r, smoke ? r : r * 1.55, r)
      tmp.updateMatrix()
      this.debris.setMatrixAt(j, tmp.matrix)
      this.debris.setColorAt(
        j,
        col.set(
          t < 0.27
            ? '#fffddb'
            : smoke
              ? t > 0.53
                ? '#655370'
                : '#ff8222'
              : j % 2
                ? '#ffca19'
                : '#9a3849',
        ),
      )
    }
    this.debris.instanceMatrix.needsUpdate = true
    if (this.debris.instanceColor) this.debris.instanceColor.needsUpdate = true
  }
  draw(
    dt: number,
    m: Match,
    now: number,
    selected: number,
    bearing: number,
    previous?: Match,
    aim?: Aim,
    transport?: 'boat' | 'airlift',
  ) {
    this.actionFx.reset()
    this.plume.hide()
    this.bridge.visible = false
    this.chute.hide()
    if (this.bank) {
      this.bank = 0
      this.layout()
    }
    this.landing.update(m, selected, now, !!transport, transport === 'airlift')
    this.models.charge.value = 0
    this.models.activeSide.value = -1
    for (const c of this.clearing.value) c.setScalar(0)
    if (aim) this.clearing.value[selected].set(...m.crew[selected].at, 0.033)
    if (this.menu) return this.update(dt, undefined, 0)
    if (aim) {
      this.setHoles(m)
      return this.field.draw(this, dt, m, selected, bearing, aim)
    }
    if (this.field.elapsed) {
      this.field.elapsed = 0
      this.backdrop()
    }
    const play = m.last,
      age = play ? (now - play.at) / 1000 : 10
    const flying = play?.kind === 'fire',
      duration = (play?.flight?.duration ?? 1360) / 1000,
      end = flying
        ? impactMs(play) / 1000
        : play?.kind === 'hop'
          ? (play.march?.ms ?? walkMs(play.from, play.to, play.ferry)) / 1000
          : 0,
      boom = age - end,
      nuclear = play?.tool === 19,
      aftermath = nuclear ? 2.75 : 1.07
    const data = boom < 0 && previous ? previous : m
    this.setHoles(data)
    if (play && flying && now < m.begins && this.follow !== play) {
      if (age < duration - (nuclear ? 0.33 : 0) && !reduce && play.flight) {
        if (play.flight.distance > Math.PI) {
          this.centerOn(age < duration - 0.65 ? play.from : play.to, 0.94)
        } else
          this.centerOn(
            flightPoint(play.from, play.flight, clamp(age / duration, 0, 1), 1),
            Math.min(this.zoom, 1.34),
          )
      } else {
        this.follow = play
        if (nuclear && !reduce) {
          const impact = play.exit ?? play.to
          const offset: V = [impact[2], -0.25, -impact[0]]
          this.centerOn(
            towards(impact, offset, this.w < this.h ? 0.73 : 0.97),
            this.w < this.h ? 0.71 : 1.21,
          )
        } else
          this.centerOn(
            play.exit ?? (bounceMs(play) ? play.points[1] : play.to),
            play.opened ? 1.95 : 1.55,
          )
      }
    }
    const parachuting = play?.kind === 'hop' && play.airlift && age < end
    const fall = parachuting ? clamp(age / end, 0, 1) : 0
    if (parachuting && !reduce) {
      this.bank =
        0.99 * T.MathUtils.smoothstep(fall, 0.08, 0.28) * (1 - T.MathUtils.smoothstep(fall, 0.84, 1))
      this.centerOn(play.to, 1.2 + 1.17 * this.bank)
    }
    const step =
      play?.march && !parachuting && age < end ? positionAt(play.march, age * 1000) : undefined
    if (step && play?.march?.bridge) {
      if (this.crossing !== play.march) {
        this.crossing = play.march
        layBridge(this.bridge, play.march, this.surface)
      }
      this.bridge.visible = true
    }
    if (!parachuting && play?.kind === 'hop' && age < end && this.zoom > 1.5 && !reduce) {
      this.centerOn(
        step?.p ?? towards(play.from, play.to, angle(play.from, play.to) * clamp(age / end, 0, 1)),
      )
    }
    this.update(dt, undefined, 0, undefined, () => {
      const { camera: c, ctx } = this
      for (const x of [...this.toys, ...this.objects]) x.visible = false
      this.debris.count = 0
      this.crates.length = 0
      const cargoes = [
        ...data.drops.map((d, i) => ({ p: d.at, id: i })),
        ...data.traps.map((p, i) => ({ p, id: i + 6 })),
      ]
      for (const { p, id } of cargoes) {
        const obj = this.objects[id],
          v = vec(p)
        if (!obj || v.dot(c.position) < 0 || (id < 6 && (transport || (flying && boom < 0)))) continue
        obj.visible = true
        const size = id < 6 ? clamp(43 / this.r, 0.017, 0.153) : clamp(23 / this.r, 0.014, 0.078)
        const pulse = reduce ? 0 : Math.sin(this.clock * 3 + id)
        obj.position
          .copy(v)
          .multiplyScalar(
            1 +
              (this.surface.elevation(v) - 1) * this.earth.uniforms.relief.value +
              size * (id < 6 ? 0.42 + 0.035 * pulse : 0.22),
          )
        if (id < 6) {
          const { x, y } = this.project(obj.position)
          this.crates.push({ x, y, r: Math.max(14, size * this.r * 0.54), at: p })
          this.fx.light.add(obj.position, size * 2.05, 0x21ff9a, 0.54 + 0.14 * pulse)
          const radius = size * this.r * 0.58
          ctx.save()
          ctx.translate(x, y)
          ctx.lineWidth = 1.45
          ctx.strokeStyle = '#c2ffdd'
          ctx.shadowColor = '#18ff99'
          ctx.shadowBlur = 5
          ctx.beginPath()
          for (let k = 0; k < 4; k++) {
            ctx.moveTo(-radius, -radius * 0.56)
            ctx.lineTo(-radius, -radius)
            ctx.lineTo(-radius * 0.56, -radius)
            ctx.rotate(Math.PI / 2)
          }
          ctx.stroke()
          ctx.restore()
        }
        obj.quaternion.setFromRotationMatrix(transform(v, 1, 1, Math.PI))
        obj.scale.setScalar(size)
        this.fx.stamp(v, size * 0.6, this.earth.support(v))
      }
      const labels: { x: number; y: number }[] = []
      const centers = data.crew.map((g) => this.soldierScreen(g.at))
      for (const [i, g] of data.crew.entries()) {
        if (!g.hp) continue
        let p = g.at,
          rise = 0,
          walking = false
        const dropping = parachuting && play.unit === i
        if (dropping) {
          p = play.to
          if (!reduce) {
            const glide = clamp((fall - 0.29) / 0.61, 0, 1)
            rise = 0.175 * (1 - glide) + 0.13 * (1 - T.MathUtils.smoothstep(fall, 0.16, 0.29))
          }
        } else if (play?.kind === 'hop' && play.unit === i && age < end) {
          walking = true
          p = step?.p ?? towards(play.from, play.to, angle(play.from, play.to) * clamp(age / end, 0, 1))
          if (i === selected) this.route(p, play.to, play.march, step?.index)
          if (play.march?.bridge) rise = arch(clamp(age / end, 0, 1))
        } else if (previous && play?.damage[i] && !play.airlift && boom >= 0 && boom < 0.67) {
          const f = 1 - (1 - boom / 0.67) ** 2,
            a = previous.crew[i].at
          p = towards(a, g.at, angle(a, g.at) * f)
          rise = 0.25 * Math.sin(Math.PI * f)
        }
        const v = vec(p),
          ground = this.earth.support(v)
        const a = this.screen(scale(p, ground + rise))
        if (a.z < 0) continue
        const afloat = flooded(p, data.sea) || (walking && play?.ferry && !continent(p))
        const crossing = walking && this.bridge.visible
        const s = clamp((i === selected ? 40 : 34) / this.r, 0.024, crossing ? 0.043 : 0.091)
        this.clearing.value[i].set(...p, s)
        const facing =
          walking && play
            ? bearingTo(step?.from ?? play.from, step?.to ?? play.to)
            : i === selected
              ? bearing
              : side(i)
                ? 195
                : 165
        const yaw = Math.PI - (facing * Math.PI) / 180
        if (dropping) {
          const level = 1 + (this.surface.elevation(v) - 1) * this.earth.uniforms.relief.value
          this.chute.deploy(v, level + rise, s, yaw, side(i), fall, reduce)
          if (fall < 0.39 && !reduce) {
            const plane = vec(towards(p, play.from, (0.185 - fall) * 3.9))
            this.models.put(
              'plane',
              side(i),
              plane,
              1.34,
              0.13,
              Math.PI - (bearingTo(play.from, play.to) * Math.PI) / 180,
              0,
            )
          }
          this.ring(p, s * 1.14, '#97ffc6', 2)
        }
        if (afloat)
          this.models.put(
            'ship',
            side(i),
            v,
            Math.max(1.006, this.surface.elevation(v) + 0.001),
            s,
            yaw,
            0.18,
            walking,
          )
        else {
          const base = transform(v, 1, s, yaw).clone()
          for (const [j, rank] of ranks.entries()) {
            const foot = new T.Vector3([0.22, -0.06, 0.59][j], 0, [0.55, -0.43, -0.21][j])
              .applyMatrix4(base)
              .normalize()
            for (
              let k = 0;
              !crossing && k < 5 && (!dry(foot.toArray(), data.sea) || pitAt(data, foot.toArray()));
              k++
            )
              foot.lerp(v, 0.48).normalize()
            const z = dropping
              ? 1 + (this.surface.elevation(v) - 1) * this.earth.uniforms.relief.value
              : crossing
                ? this.surface.elevation(v)
                : 1 + (this.surface.elevation(foot) - 1) * this.earth.uniforms.relief.value
            this.models.put(
              rank,
              side(i),
              foot,
              z + rise + 0.002,
              s * 0.72,
              yaw + [0, 0.24, -0.24][j],
              0.48,
              walking,
            )
          }
          const axle = new T.Vector3(-0.57, 0, 0.055).applyMatrix4(base).normalize()
          for (
            let k = 0;
            !crossing && k < 5 && (!dry(axle.toArray(), data.sea) || pitAt(data, axle.toArray()));
            k++
          )
            axle.lerp(v, 0.48).normalize()
          const floor = dropping
            ? 1 + (this.surface.elevation(v) - 1) * this.earth.uniforms.relief.value
            : crossing
              ? this.surface.elevation(v)
              : 1 + (this.surface.elevation(axle) - 1) * this.earth.uniforms.relief.value
          this.models.vehicle(i, axle, floor + rise + 0.001, s * 0.63, yaw, walking)
        }
        this.fx.stamp(v, s * 1.1, ground - 0.003, side(i) ? 0x96281d : 0x225d72)
        this.fx.light.add(
          v.clone().multiplyScalar(ground),
          s * 2.7,
          i === selected ? 0xffbe47 : side(i) ? 0xff4430 : 0x55ccff,
          0.65,
        )
        if (dropping || (flying && boom < 0)) continue
        this.ring(
          p,
          s * 1.01,
          g.guard ? '#71d4f5' : i === selected ? '#ffce70' : side(i) ? '#ff695d' : '#4cede0',
          i === selected ? 3 : 1.5,
        )
        const compact = this.mobile || this.h < 540
        // Keep the drop zone visible on small screens. Team rings stay on the ground.
        if (compact && (transport === 'airlift' || parachuting)) continue
        // Avoid drawing clipped or detached tags when a squad is off screen.
        if (a.x < 0 || a.x > this.w || a.y < 0 || a.y > this.h) continue
        const half = compact ? 38 : 49
        const gap = Math.max(28, s * this.r + (compact ? 14 : 18))
        const run = gap + half - 8
        // At phone scale the kit can sit directly above or below a group.
        // Prefer a short sideways connection to an ambiguous distant label.
        const offsets = [
          [0, -gap],
          [0, gap],
          [run, 0],
          [-run, 0],
          [run, -gap],
          [-run, -gap],
          [run, gap],
          [-run, gap],
          [0, -gap - 30],
          [0, gap + 30],
          [run + half, 0],
          [-run - half, 0],
        ]
        const offset = offsets.find(([dx, dy]) => {
          const x = a.x + dx,
            y = a.y + dy
          if (
            x < half ||
            x > this.w - half ||
            y < (this.h < 540 ? 74 : compact ? 109 : 148) ||
            y > this.h - (this.h < 540 ? 112 : compact ? 185 : 200)
          )
            return false
          return (
            !this.crates.some((q) => Math.abs(x - q.x) < q.r + half && Math.abs(y - q.y) < q.r + 14) &&
            !labels.some((q) => Math.abs(x - q.x) < 2 * half && Math.abs(y - q.y) < 30) &&
            !centers.some(
              (q, k) =>
                k !== i &&
                data.crew[k].hp &&
                q.z > 0 &&
                Math.abs(q.x - x) < half + 15 &&
                Math.abs(y - q.y) < 32,
            )
          )
        })
        // A tight landing near another squad can exhaust the label positions.
        // Keep the team ring rather than drawing a tag over the selected unit.
        if (!offset && compact && i !== selected) continue
        const [dx, dy] = offset ?? [0, gap]
        const x = clamp(a.x + dx, half, this.w - half),
          y = a.y + dy
        const len = Math.hypot(x - a.x, y - a.y)
        if (len > s * this.r + 21) {
          ctx.save()
          ctx.strokeStyle = side(i) ? '#ff9079' : '#7dfcd9'
          ctx.lineWidth = 1.5
          ctx.beginPath()
          const t = (s * this.r) / len
          ctx.moveTo(a.x + (x - a.x) * t, a.y + (y - a.y) * t)
          ctx.lineTo(x, y)
          ctx.stroke()
          ctx.restore()
        }
        labels.push({ x, y })
        squadLabel(ctx, x, y, i, g.hp, compact)
      }
      this.drawReward(now)
      if (play && flying) {
        if (boom < 0) {
          this.replay(play, age)
        } else if (boom < aftermath) {
          const big = play.tool === 19 || play.opened
          if (this.impact !== play) {
            this.impact = play
            this.shake = nuclear ? 14 : big ? 10 : 5
            impactAudio(play.tool)
          }
          const point = play.exit ?? (bounceMs(play) ? play.points[1] : play.to)
          this.fx.flash.set(...point, 1.4 * Math.max(0, 1 - boom * 4))
          ctx.save()
          ctx.globalAlpha = (1 - boom / aftermath) ** 2
          if (nuclear) {
            const f = boom / aftermath
            this.plume.draw(point, f, this.fx)
            if (!reduce) {
              ctx.fillStyle = 'rgba(255,235,191,' + 0.6 * Math.max(0, 1 - f * 10) + ')'
              ctx.fillRect(0, 0, this.w, this.h)
            }
            this.ring(point, 0.07 + 1.1 * Math.sqrt(f), '#fff4ba', 7)
            this.ring(point, 0.05 + 0.99 * Math.sqrt(f), '#ffa94e', 3)
          } else if (!this.actionFx.impact(play, boom / aftermath, this.pulse)) {
            this.explode(point, boom / aftermath, big)
            for (const q of play.points) {
              this.ring(q, tools[play.tool].r * (1 + Math.sqrt(boom)), '#ffce80', 5)
              this.fx.fire(vec(q), 1.6 * (1 - boom / aftermath), 0)
            }
          }
          ctx.restore()
        }
      }
      this.actionFx.flush()
    })
  }
}
