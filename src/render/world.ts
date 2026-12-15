import type { Canopy } from '../action/canopy'
import { Plume } from '../action/plume'
import { Surface } from '../action/surface'
import { highlands, paintFaces } from '../action/landscape'
import { formations } from '../action/formations'
import * as T from 'three'
import { Wordmark } from './wordmark'
import { makeEarth } from './earth'
import { Miniatures } from './miniatures'
import { Models } from './models'
import { anchors, ll, rad, unit, sphere, board, places } from './geo'
import { Effects } from './fx'
import { random } from '../sim/bot'
import { clamp, position, type Point, type Game, type Event } from '../sim/game'
import { fronts } from '../sim/fronts'
import { sound } from '../ui/audio'
const vec = new T.Vector3(),
  v = new T.Vector3(),
  dest = new T.Vector3()
const demo = [unit(-5, 38), unit(30, 53), unit(-66, 43), unit(16, 7), unit(-9, 16), unit(48, 33)]
const fires = [unit(16, 43), unit(32, 36), unit(-71, 35), unit(26, 3), unit(-6, 32), unit(22, 54)]
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
export class World {
  private choosing = document.documentElement.dataset.screen === 'choose'
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 9)
  renderer = new T.WebGLRenderer({
    canvas: document.querySelector('#earth')!,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  sky = document.querySelector<HTMLCanvasElement>('#sky')!
  hud = document.querySelector<HTMLCanvasElement>('#map')!
  ctx = this.hud.getContext('2d')!
  light = new T.DirectionalLight(0xffefd6, 2.38)
  fx = new Effects(this.scene)
  minis: Miniatures
  models: Models
  mark: Wordmark
  w = 0
  h = 0
  cx = 0
  cy = 0
  r = 0
  dpr = 1
  lon = -13
  lat = 19
  zoom = 1
  vx = 0
  vy = 0
  playing = false
  opening = false
  startView = { lon: 0, lat: 0, zoom: 1 }
  extent = { x: 1, y: 1 }
  frameFront() {
    const lng = places.map((p) => p[1]),
      lat = places.map((p) => p[2])
    const goal = this.startView
    goal.lon = (Math.min(...lng) + Math.max(...lng)) / 2
    goal.lat = (Math.min(...lat) + Math.max(...lat)) / 2
    for (let i = 0; i < 4; i++) {
      const dir = unit(goal.lon, goal.lat)
      const east = new T.Vector3().crossVectors(this.camera.up, dir).normalize()
      const north = new T.Vector3().crossVectors(dir, east)
      const x = anchors.map((p) => p.dot(east)),
        y = anchors.map((p) => p.dot(north))
      this.extent = { x: Math.max(...x) - Math.min(...x), y: Math.max(...y) - Math.min(...y) }
      goal.lon += (Math.max(...x) + Math.min(...x)) / (2 * rad * Math.cos(rad * goal.lat))
      goal.lat += (Math.max(...y) + Math.min(...y)) / (2 * rad)
    }
  }
  lastInput = 0
  shake = 0
  freeze = 0
  clock = 0
  lastEvent = 0
  scars: Event[] = []
  focus?: { lon: number; lat: number; zoom: number }
  surface: Surface
  protected plume = new Plume(this.scene)
  protected clearing = { value: Array.from({ length: 15 }, () => new T.Vector4()) }
  constructor(
    public earth: Awaited<ReturnType<typeof makeEarth>>,
    canopy: Canopy,
  ) {
    this.scene.add(earth.earth, this.light, new T.HemisphereLight(0xfff9f1, 0x8292bb, 1.67))
    this.models = new Models(this.scene)
    this.mark = new Wordmark(this.scene, earth.uniforms.grid.value)
    const mat = earth.earth.material
    this.minis = new Miniatures(this.scene)
    this.surface = new Surface(highlands(earth.earth.geometry, earth.geo))
    paintFaces(mat, earth.geo, canopy)
    formations(this.minis, this.surface, canopy, earth.geo, mat.uniforms.detail.value)
    // Give sites and squads breathing room without changing the terrain underneath.
    for (const material of [
      this.minis.monuments,
      this.minis.solid,
      this.minis.regionalMat,
      this.minis.shade,
      this.minis.localShade,
    ]) {
      const prepare = material.onBeforeCompile.bind(material)
      material.customProgramCacheKey = () => 'globe-clearing'
      material.onBeforeCompile = (shader, renderer) => {
        prepare(shader, renderer)
        shader.uniforms.clearing = this.clearing
        shader.uniforms.groundLift = mat.uniforms.relief
        shader.vertexShader =
          'uniform float groundLift; uniform vec4 clearing[15];\n' +
          shader.vertexShader.replace(
            '#include <project_vertex>',
            `vec3 root=normalize(instanceMatrix[3].xyz);
             float clearance=1.;
             for(int i=0;i<15;i++){
               vec3 delta=root-clearing[i].xyz;
               float r=clearing[i].w;
               clearance=min(clearance,smoothstep(.55*r*r,1.35*r*r+.000001,dot(delta,delta)));
             }
             transformed*=clearance;
             // instanceMatrix stores full relief. Follow the same continuous radial
             // morph as the terrain even when the canopy itself changes scale.
             float deltaHeight=(length(instanceMatrix[3].xyz)-1.)*(groundLift-1.);
             transformed.y+=deltaHeight/max(1e-6,length(instanceMatrix[1].xyz));
             #include <project_vertex>`,
          )
      }
    }
    this.renderer.setClearColor(0, 0)
    this.resize()
    addEventListener('resize', () => this.resize())
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      document.body.classList.add('lost')
    })
    this.renderer.domElement.addEventListener('webglcontextrestored', () =>
      document.body.classList.remove('lost'),
    )
  }
  get mobile() {
    return this.w < 740 && this.h > this.w
  }
  resize() {
    this.w = innerWidth
    this.h = innerHeight
    this.dpr = Math.min(devicePixelRatio, 2)
    const { w, h, dpr } = this
    this.mark.resize()
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w, h, false)
    for (const canvas of [this.hud, this.sky]) {
      canvas.width = w * dpr
      canvas.height = h * dpr
      canvas.getContext('2d')!.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    this.layout()
    this.backdrop()
  }
  layout() {
    const { w, h, playing, mobile } = this
    if (this.choosing && !playing) {
      const stacked = w <= h * 1.05
      this.cx = w / 2
      this.cy = h * (stacked ? 0.461 : 0.575)
      this.r = (stacked ? Math.min(w * 0.406, h * 0.22) : Math.min(w * 0.228, h * 0.301)) * this.zoom
      this.earth.uniforms.battle.value = 0
      return
    }
    this.cx = w * (playing || mobile ? 0.5 : 0.695)
    const compact = h < 540
    this.cy = playing ? (h - (compact ? 65 : mobile ? 34 : 60)) / 2 : h * (mobile ? 0.456 : 0.495)
    const base = playing
      ? Math.min(
          (w - (mobile ? 74 : 184)) / this.extent.x,
          (h - (compact ? 240 : mobile ? 422 : 375)) / this.extent.y,
        )
      : mobile
        ? Math.max(58, Math.min(w * 0.43, h * 0.18, (h - 350) * 0.427))
        : Math.min(w * 0.274, h * 0.412)
    this.r = (playing ? Math.max(128, base) : base) * this.zoom
    this.earth.uniforms.battle.value = playing ? 1 : 0
  }
  reset(playing: boolean) {
    this.opening = false
    this.playing = playing
    this.mark.reset(playing)
    if (playing) this.frameFront()
    this.lastEvent = 0
    this.scars = []
    this.plume.hide()
    for (const c of this.clearing.value) c.setScalar(0)
    this.vx = this.vy = 0
    this.layout()
    this.home(true)
    this.opening = !playing && !reduce && this.clock === 0
    this.backdrop()
  }
  home(now = false) {
    const goal = this.playing ? this.startView : { lon: -13, lat: 19, zoom: 1 }
    this.seek(goal, now)
  }
  seek(p: { lon: number; lat: number; zoom: number }, now = false) {
    this.opening = false
    this.vx = this.vy = this.zoomMomentum = 0
    if (now || reduce) {
      Object.assign(this, p)
      this.layout()
      this.focus = undefined
    } else this.focus = p
    this.lastInput = this.clock
  }
  backdrop() {
    const c = this.sky.getContext('2d')!,
      { w, h, cx, cy } = this
    const rnd = random(1400)
    c.clearRect(0, 0, w, h)
    for (let i = 0; i < (w * h) / 1550; i++) {
      const k = rnd(),
        x = rnd() * w,
        y = rnd() * h
      c.fillStyle = 'rgba(195,225,230,' + (0.08 + k ** 4 * 0.62) + ')'
      c.fillRect(x, y, k * 1.7, k * 1.7)
      if (k > 0.981) {
        c.globalAlpha = 0.35
        c.fillRect(x - 2, y + 0.5, 6, 0.5)
        c.fillRect(x + 0.6, y - 2, 0.5, 6)
        c.globalAlpha = 1
      }
    }
    c.strokeStyle = 'rgba(172,223,230,.048)'
    c.lineWidth = 0.8
    for (let y = cy % 60; !this.choosing && y < h; y += 60) {
      c.beginPath()
      c.moveTo(0, y)
      c.lineTo(w, y)
      c.stroke()
      for (let x = cx % 60; x < w; x += 60) {
        if (y === cy % 60) {
          c.beginPath()
          c.moveTo(x, 0)
          c.lineTo(x, h)
          c.stroke()
        }
        c.fillStyle = 'rgba(167,213,220,.19)'
        c.fillRect(x - 1, y - 1, 2, 2)
      }
    }
    if (this.playing) this.stars()
    if (!this.playing) {
      const radius = this.r / this.zoom
      const glow = c.createRadialGradient(cx, cy, radius * 0.98, cx, cy, radius * 1.26)
      glow.addColorStop(0, '#5bbce355')
      glow.addColorStop(0.22, '#1c889133')
      glow.addColorStop(1, '#0f586300')
      c.fillStyle = glow
      c.fillRect(0, 0, w, h)
      c.save()
      c.translate(cx, cy)
      const R = this.r / this.zoom
      // Dawn just behind the limb. Anchor both light and rays to the planet.
      c.save()
      c.translate(-R * 0.81, -R * 0.56)
      const dawn = c.createRadialGradient(0, 0, 0, 0, 0, R * 0.82)
      for (const [pos, color] of [
        [0, '#fffada'],
        [0.057, '#ffdea2fa'],
        [0.18, '#ff99508c'],
        [0.5, '#ff7c2d28'],
        [1, '#ff914700'],
      ] as const)
        dawn.addColorStop(pos, color)
      c.fillStyle = dawn
      c.fillRect(-R, -R, 2 * R, 2 * R)
      for (let j = 0; j < 20; j++) {
        c.rotate(rnd() * 1.5)
        c.fillStyle = 'rgba(255,217,153,.045)'
        c.beginPath()
        c.moveTo(0, 0)
        c.lineTo(0.65 * R * rnd(), -1)
        c.lineTo(0.5 * R * rnd(), 5)
        c.fill()
      }
      c.restore()
      for (const r of [R * 1.068, R * 1.12, R * 1.38]) {
        c.strokeStyle = 'rgba(172,223,230,.13)'
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.stroke()
      }
      for (let i = 0; i < 180; i++) {
        c.rotate(Math.PI / 90)
        c.fillStyle = i % 15 === 0 ? '#c6e8ed9c' : '#d4f7f938'
        c.fillRect(-0.65, R * 1.07, 1.3, i % 15 === 0 ? 12 : i % 5 === 0 ? 7 : 3)
      }
      c.restore()
    }
  }
  project(p: T.Vector3) {
    const e = this.camera.matrixWorld.elements
    return {
      x: this.cx + this.r * (e[0] * p.x + e[1] * p.y + e[2] * p.z),
      y: this.cy - this.r * (e[4] * p.x + e[5] * p.y + e[6] * p.z),
      z: p.dot(this.camera.position),
    }
  }
  hit(x: number, y: number) {
    const a = (x - this.cx) / this.r,
      b = (this.cy - y) / this.r,
      d = a * a + b * b
    if (d > 1) return
    return ll(vec.set(a, b, Math.sqrt(1 - d)).applyQuaternion(this.camera.quaternion))
  }
  target(x: number, y: number) {
    const pt = this.hit(x, y)
    return pt ? board(pt.lon, pt.lat) : { x: NaN, y: NaN }
  }
  orbit(dx: number, dy: number) {
    this.opening = false
    this.lon -= dx / this.r / rad
    this.lat = clamp(this.lat + dy / this.r / rad, -89.98, 89.98)
    this.focus = undefined
    this.lastInput = this.clock
  }
  zoomMomentum = 0
  pivot = { x: 0, y: 0 }
  smoothZoom(f: number, x = this.cx, y = this.cy) {
    if (reduce) {
      this.zoomBy(f, x, y)
      return
    }
    this.pivot.x = x
    this.pivot.y = y
    this.zoomMomentum = clamp(this.zoomMomentum + Math.log(f), -1.6, 1.6)
  }
  zoomBy(f: number, x = this.cx, y = this.cy) {
    this.vx = this.vy = 0
    this.focus = undefined
    this.opening = false
    const before = this.hit(x, y)
    this.zoom = clamp(this.zoom * f, this.playing ? 0.5 : 0.72, Math.max(6, 4100 / (this.r / this.zoom)))
    this.layout()
    if (before)
      for (let i = 0; i < 3; i++) {
        this.cameraUpdate()
        const after = this.hit(x, y)
        if (!after) break
        this.lat = clamp(this.lat + before.lat - after.lat, -89.98, 89.98)
        this.lon += ((before.lon - after.lon + 540) % 360) - 180
      }
    this.lastInput = this.clock
  }
  private stars() {
    // The same star field is visible beyond the limb and through Action tunnels.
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
  cameraUpdate() {
    const { camera: c, r, w, h, cx, cy } = this
    unit(this.lon, this.lat, c.position).multiplyScalar(4)
    c.lookAt(0, 0, 0)
    c.updateMatrixWorld()
    const bump = this.shake * (reduce ? 0 : 1)
    c.left = (-cx + Math.sin(this.clock * 120) * bump) / r
    c.right = c.left + w / r
    c.top = (cy + Math.cos(this.clock * 101) * bump) / r
    c.bottom = c.top - h / r
    c.updateProjectionMatrix()
    const hour = this.lon * rad + this.clock * 0.009
    const latitude = this.lat * rad
    const u = this.earth.uniforms
    u.seaClock.value = reduce ? 0 : this.clock
    u.sunView.value
      .set(
        -0.82 + 0.28 * Math.sin(hour * 2),
        0.77 - 0.51 * Math.sin(latitude) + 0.23 * Math.cos(hour),
        0.78 + 0.22 * Math.cos(hour + latitude) + 0.21 * u.battle.value,
      )
      .normalize()
    this.light.position.copy(u.sunView.value).applyQuaternion(c.quaternion)
    const warmth = 0.5 + 0.5 * Math.sin(hour - latitude)
    this.light.color.setRGB(1, 0.79 + 0.16 * warmth, 0.58 + 0.35 * warmth)
  }
  clearField(side: number, p: T.Vector3, radius: number) {
    this.clearing.value[side].set(p.x, p.y, p.z, radius)
  }
  ground(p: T.Vector3, size: number) {
    return 1 + (this.surface.elevation(p) - 1) * this.earth.uniforms.relief.value + size * 0.16
  }
  update(
    dt: number,
    g: Game | undefined,
    t: number,
    aim?: { from: number; p: Point; big: boolean },
    formation?: () => void,
  ) {
    this.clock += dt
    const battle = !!g || (this.playing && !!formation)
    if (this.opening) {
      const pan = Math.max(0, 1 - this.clock / 1.94) ** 3
      this.lon = -13 - 24 * pan
      this.lat = 19 + 6 * pan
      this.zoom = 1 + 0.184 * pan
      this.layout()
      if (!pan) this.opening = false
    }
    if (Math.abs(this.zoomMomentum) > 0.0001 && !aim) {
      const amount = this.zoomMomentum * (1 - Math.exp(-dt * 20))
      this.zoomMomentum -= amount
      this.zoomBy(Math.exp(amount), this.pivot.x, this.pivot.y)
    }
    if (this.focus) {
      const f = 1 - Math.exp(-dt * 12),
        p = this.focus
      const delta = ((((p.lon - this.lon) % 360) + 540) % 360) - 180
      this.lon += delta * f
      this.lat += (p.lat - this.lat) * f
      this.zoom += (p.zoom - this.zoom) * (formation ? 1 - Math.exp(-dt * 4.6) : f)
      this.layout()
      if (Math.abs(this.lat - p.lat) + Math.abs(this.zoom - p.zoom) + Math.abs(delta) < 0.001)
        this.focus = undefined
    } else if (!aim) {
      if (Math.abs(this.vx) + Math.abs(this.vy) > 0.6) {
        this.orbit(this.vx * dt, this.vy * dt)
        this.vx *= Math.exp(-dt * 5.3)
        this.vy *= Math.exp(-dt * 5.3)
      } else if (!battle && !reduce && this.clock - this.lastInput > 6)
        this.lon += dt * (this.choosing ? 1.15 : 0.32)
    }
    this.shake = Math.max(0, this.shake - dt * 42)
    this.cameraUpdate()
    this.ctx.clearRect(0, 0, this.w, this.h)
    if (this.clock < this.freeze && !aim) return
    const { fx, models, earth } = this
    const relief = 0.83 + 0.17 * T.MathUtils.smoothstep(this.r, 150, 2250)
    if (g) {
      this.plume.hide()
      if (formation) for (const c of this.clearing.value) c.setScalar(0)
    }
    earth.uniforms.relief.value = relief
    this.minis.update(this.clock, battle, this.r, this.camera, dt)
    earth.uniforms.regional.value = this.minis.relief
    earth.uniforms.nearby.value = T.MathUtils.smoothstep(this.r, 1450, 3800)
    fx.begin(this.clock)
    models.begin(this.clock)
    if (!battle) {
      this.mark.update(dt)
      const scale = this.minis.zoom.value
      for (let i = 0; i < demo.length; i++) {
        const p = demo[i]
        models.put('base', i % 2, p, 1.014, 0.072 * scale, 0, 0.53)
        fx.stamp(p, 0.084 * scale, 1.016)
        fx.fire(fires[i], 1.21 * scale, i * 0.23)
        fx.stamp(fires[i], 0.046 * scale, 1.011)
      }
      for (let i = 0; i < 3; i++) {
        const f = (this.clock * 0.15 + 0.308 * i) % 1
        const a = demo[i],
          b = demo[[1, 4, 0][i]]
        fx.volley(a, b, f)
        if (f < 0.28) fx.fire(b, 0.78, i)
      }
      const sway = Math.sin(this.clock * 0.49) * 0.043
      models.put(
        'ship',
        0,
        unit(-32 + Math.sin(this.clock * 0.12) * 3, 33, v),
        1.004,
        0.081 * scale,
        0.92,
        0.35 + sway,
      )
      models.put(
        'ship',
        1,
        unit(-20, 1 + Math.sin(this.clock * 0.11) * 2, v),
        1.004,
        0.084 * scale,
        -0.56,
        0.31 + sway,
      )
      models.put('ship', 0, unit(-59, 18, v), 1.004, 0.063 * scale, 0.87)
      const f = this.clock * 0.049
      models.put(
        'plane',
        1,
        unit(-49 + 13 * Math.sin(f), 52 + 5 * Math.cos(f), v),
        1.119,
        0.067 * scale,
        1.4 + f,
      )
    } else if (g && !formation) {
      const size = clamp(23 / this.r + 0.011, 0.013, 0.067)
      for (let i = 0; i < g.sites.length; i++) {
        const s = g.sites[i],
          k = s.hp ? size : size * 0.71
        const p = v
          .copy(anchors[i])
          .addScaledVector(
            vec.set(0, 1, 0).applyQuaternion(this.camera.quaternion),
            Math.min(0.091, (19 + k * this.r * 0.64) / this.r),
          )
          .normalize()
        const water = !earth.geo.land(places[i][1], places[i][2])
        const coast = ll(p)
        if (earth.geo.land(coast.lon, coast.lat) === water) {
          // Keep the site on its own side of a shoreline as the label scales.
          // Slide the model toward its anchor, keeping the anchor itself fixed.
          for (let n = 0; n < 6; n++) {
            p.lerp(anchors[i], 0.28).normalize()
            const q = ll(p)
            if (earth.geo.land(q.lon, q.lat) !== water) break
          }
        }
        this.clearing.value[i].set(p.x, p.y, p.z, k * 1.91)
        const level = water ? 1.009 : this.ground(p, k)
        const deck = water ? 'sea' + (s.hp ? 'Base' : 'Post') + (s.fort ? 'Fort' : '') : ''
        fx.stamp(p, k * 1.38, level - 0.007)
        if (s.ruin) models.put('ruin', 2, p, level - 0.007, size)
        models.put(
          deck || (s.fort ? 'fort' : s.hp ? 'base' : fronts[g.front].terrain[i]),
          s.owner < 0 ? 2 : s.owner,
          p,
          level,
          k,
          0,
          0.52,
        )
        const detail = T.MathUtils.smoothstep(this.r, 450, 1040)
        if (s.owner >= 0 && s.units > 0 && detail > 0) {
          const troop = dest
            .copy(p)
            .addScaledVector(vec.set(1, 0, 0).applyQuaternion(this.camera.quaternion), k * 1.68)
            .normalize()
          // A label offset must never turn an inland garrison into a ship.
          const afloat = water
          for (let j = 0; j < 7; j++) {
            const q = ll(troop)
            if (earth.geo.land(q.lon, q.lat) !== afloat) break
            troop.lerp(anchors[i], j === 6 ? 1 : 0.4).normalize()
          }
          const ground = afloat ? 1.006 : this.ground(troop, k * 0.72)
          models.put(
            afloat ? 'ship' : s.units === 1 ? 'leader' : s.units === 2 ? 'pair' : 'squad',
            s.owner,
            troop,
            ground,
            k * (afloat ? 0.71 : 0.79) * detail,
            s.owner === 0 ? 0.55 : -0.55,
            afloat ? 0.13 : 0.66,
          )
          fx.stamp(troop, k * 0.74 * detail, ground - 0.005)
        }
        if (s.stun > t || (s.hp && s.hp < 9)) fx.fire(p, 0.6, i)
      }
      for (const m of g.armies) {
        sphere(position(m, t), v)
        const q = ll(v),
          ship = earth.geo.openWater(q.lon, q.lat)
        const next = ll(sphere(position(m, t + 1), dest))
        const heading = Math.atan2(
          (((next.lon - q.lon + 540) % 360) - 180) * Math.cos(q.lat * rad),
          q.lat - next.lat,
        )
        const f = clamp((t - m.start) / (m.end - m.start), 0, 1)
        const phase = this.clock * 10 + m.id
        const rise = m.air
          ? 0.074 * Math.sin(Math.PI * f)
          : ship
            ? 0.0015 * Math.sin(phase * 0.3)
            : 0.001 * Math.sin(phase)
        const ground = ship ? 1.006 : this.ground(v, size)
        const k = size * (m.air ? 0.87 : ship ? 0.82 : 1.04)
        models.put(
          m.air
            ? 'plane'
            : ship
              ? 'ship'
              : m.count === 1
                ? 'leader'
                : m.count === 2
                  ? 'pair'
                  : m.count < 6
                    ? 'squad'
                    : 'army',
          m.side,
          v,
          (m.air ? Math.max(1.027, ground) : ground) + rise,
          k,
          heading,
          m.air ? 0.12 : ship ? 0.23 : 0.66,
          true,
        )
        fx.stamp(v, k * 0.64, ground - 0.005)
      }
      for (const c of g.claims) {
        if (c.used === undefined || c.site === undefined || t < c.used || t >= c.used + 8) continue
        const f = (t - c.used) / 8
        const point = v.copy(anchors[c.site]).multiplyScalar(1.035)
        fx.light.add(point, reduce ? 0.08 : 0.045 + 0.12 * f, 0x6affe1, 1 - f, 3)
      }
      for (const s of g.shots) {
        const f = (t - s.start) / (s.end - s.start)
        fx.volley(
          anchors[s.from],
          sphere(s.target, dest),
          (f - 0.1) / 0.9,
          s.nuke,
          false,
          this.camera,
          this.r,
        )
        if (s.id > this.lastEvent && t - s.start < 6) {
          this.lastEvent = s.id
          sound('fire', (this.project(anchors[s.from]).x - this.cx) / this.r)
        }
      }
      for (const e of g.events) {
        const age = (t - e.t) / 10
        fx.event(e, age)
        if (e.kind === 'blast' && age >= 0 && age < 3.2)
          this.plume.draw(sphere(e, v).toArray(), age / 3.2, fx, clamp(240 / this.r, 0.08, 0.42))
        if (e.id > this.lastEvent) {
          if (t - e.t < 6) sound(e.kind, (this.project(sphere(e, v)).x - this.cx) / this.r)
          if (t - e.t < 6 && e.kind !== 'claim' && e.kind !== 'block') {
            this.shake = e.kind === 'blast' ? 10 : e.kind === 'fight' ? 2 : 4
            if (!reduce) this.freeze = this.clock + 0.052
            this.scars.push(e)
          }
        }
      }
      this.lastEvent = g.id
      for (const scar of this.scars.slice(-120)) {
        const p = sphere(scar, v),
          r = scar.kind === 'blast' ? 0.096 : 0.035
        const h = this.ground(p, 0.012)
        fx.stamp(p, r, h, 0x441d0c)
        fx.stamp(p, r * 0.72, h + 0.001)
      }
      if (aim && Number.isFinite(aim.p.x))
        fx.volley(anchors[aim.from], sphere(aim.p, dest), 1, aim.big, true, this.camera, this.r)
    }
    formation?.()
    earth.uniforms.flash.value.copy(fx.flash)
    models.end()
    fx.end(this.r * this.renderer.getPixelRatio())
    this.renderer.render(this.scene, this.camera)
  }
}
