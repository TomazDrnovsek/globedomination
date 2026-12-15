import * as T from 'three'
import { World, reduce } from '../render/world'
import { ll } from '../render/geo'
import { Field, type Aim } from './field'
import { continent } from './land'
import { cargo, excavation } from './art'
import {
  scale,
  angle,
  bearingTo,
  towards,
  side,
  tools,
  names,
  walkMs,
  inside,
  trace,
  impactMs,
  type V,
  type Match,
  type Play,
} from './rules'
import { sound } from '../ui/audio'
const vec = (p: V) => new T.Vector3(...p)
const clamp = T.MathUtils.clamp
export class Planet extends World {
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
    this.seek({ ...ll(vec(p)), zoom })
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
    const n = vec(p),
      dir = new T.Vector3(x, y, 0).applyQuaternion(this.camera.quaternion).projectOnPlane(n).normalize()
    return towards(p, dir.toArray(), d)
  }
  pits = new T.Mesh(
    new T.BufferGeometry(),
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  cuts = Array.from({ length: 96 }, () => new T.Vector4())
  field = new Field()
  phases = new Float32Array(96)
  cutCount = { value: 0 }

  objects = [...Array.from({ length: 6 }, () => cargo(20)), ...Array.from({ length: 4 }, () => cargo(6))]
  toys = tools.map((_, i) => cargo(i))
  debris = new T.InstancedMesh(new T.DodecahedronGeometry(1), new T.MeshBasicMaterial(), 60)
  private follow?: Play
  private impact?: Play
  private prevHoles = ''
  private source: T.Matrix4[][]
  private original: T.Matrix4[][]

  constructor(atlas: World['earth']) {
    super(atlas)
    const mat = atlas.earth.material
    mat.uniforms.cuts = { value: this.cuts }
    mat.uniforms.phases = { value: this.phases }
    mat.vertexShader = mat.vertexShader.replace('vp.y+=', 'if(projectionMatrix[2][3]==0.)vp.y+=')
    mat.uniforms.countCuts = this.cutCount
    mat.fragmentShader =
      'uniform vec4 cuts[96]; uniform float phases[96]; uniform int countCuts;\n' +
      mat.fragmentShader.replace(
        'vec3 n=normalize',
        `vec3 here=normalize(wp);
        for(int i=0;i<96;i++){
          if(i>=countCuts)break;
          vec3 center=cuts[i].xyz;
          float d=dot(here,center), r=cuts[i].w;
          if(d<1.-.86*r*r)continue;
          vec3 east=normalize(cross(vec3(0.,1.,0.),center));
          vec3 north=cross(center,east);
          float t=atan(dot(here,east),dot(here,north)), ph=phases[i];
          float radius=r*(1.+.12*sin(3.*t+ph)+.083*cos(7.*t-ph)+.06*sin(13.*t+2.*ph)+.04*cos(23.*t+ph));
          if(d>cos(radius))discard;
        } vec3 n=normalize`,
      )

    this.scene.add(this.pits, this.debris, ...this.objects, ...this.toys)
    for (const obj of [...this.objects, ...this.toys]) obj.visible = false
    this.debris.count = 0
    this.debris.frustumCulled = false
    this.source = this.minis.packs.map((p) => p.items)
    this.original = this.source.map((items) => items.slice())
    this.reset(false)
  }
  icons() {
    const scene = new T.Scene(),
      c = new T.OrthographicCamera(-0.65, 0.65, 0.65, -0.65, 0.1, 10)
    c.position.set(0.66, 0.38, 3)
    c.lookAt(0, 0, 0)
    const light = new T.DirectionalLight(0xffefd7, 2.4)
    light.position.set(-1, 2, 3)
    scene.add(light, new T.HemisphereLight(0xffffff, 0x899cff, 1.8))
    this.renderer.setSize(76, 76, false)
    const icons = this.toys.map((toy) => {
      scene.add(toy)
      toy.visible = true
      this.renderer.render(scene, c)
      const url = this.renderer.domElement.toDataURL()
      this.scene.add(toy)
      toy.visible = false
      return url
    })
    this.resize()
    return icons
  }
  setHoles(m: Match) {
    const key = JSON.stringify(m.holes)
    if (this.prevHoles === key) return
    this.prevHoles = key
    this.cutCount.value = m.holes.length
    m.holes.forEach((p, i) => {
      this.cuts[i].set(...p.at, p.r)
      this.phases[i] = p.phase ?? 0
    })
    this.pits.geometry.dispose()
    this.pits.visible = m.holes.length > 0
    if (this.pits.visible) this.pits.geometry = excavation(m.holes)
    // The display and the command hit test use the very same spherical openings.
    const tmp = new T.Vector3()
    for (const [i, items] of this.source.entries()) {
      items.length = 0
      for (const a of this.original[i]) {
        const p = tmp.setFromMatrixPosition(a).normalize()
        if (!m.holes.some((h) => inside(h, p.toArray(), 0.006))) items.push(a)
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
  route(from: V, to: V, label: string, valid: boolean) {
    const c = this.ctx
    const d = angle(from, to)
    const color = valid ? '#ffda80' : '#ff8870'
    c.save()
    c.strokeStyle = color
    c.lineWidth = 2
    c.setLineDash([5, 4])
    c.beginPath()
    for (let i = 0; i <= 40; i++) {
      const p = this.screen(towards(from, to, (d * i) / 40))
      if (p.z > 0) c.lineTo(p.x, p.y)
    }
    c.stroke()
    const q = this.screen(to)
    if (q.z > 0) {
      c.setLineDash([])
      c.beginPath()
      c.arc(q.x, q.y, 7, 0, Math.PI * 2)
      c.stroke()
      c.fillStyle = '#061820ed'
      c.font = '700 15px "Barlow Condensed"'
      const width = c.measureText(label).width + 18
      const x = clamp(q.x - width / 2, 4, this.w - width - 4)
      c.fillRect(x, q.y - 41, width, 24)
      c.fillStyle = color
      c.fillText(label, x + 9, q.y - 24)
    }
    c.restore()
  }
  walkGuide(from: V, range: number) {
    this.ctx.save()
    this.ctx.setLineDash([6, 6])
    this.ring(from, range, '#fffed69e')
    this.ctx.restore()
  }
  private replay(play: Play, f: number) {
    const flight = play.flight!
    const ctx = this.ctx
    let p = play.from
    const steps = clamp(Math.round((flight.distance * this.r) / 12), 12, 480)
    for (let i = 0; i <= steps; i++) {
      const u = f - Math.min(0.25, 1.3 / flight.distance) * (1 - i / steps)
      if (u < 0) continue
      p = scale(trace(play.from, flight, u), 1.012 + 0.036 * (1 - u) + 4 * flight.height * u * (1 - u))
      const q = this.screen(p)
      if (q.z < 0 && Math.hypot(q.x - this.cx, q.y - this.cy) < this.r) continue
      ctx.fillStyle = '#ffcc6d'
      ctx.beginPath()
      ctx.arc(q.x, q.y, 0.6 + (2.6 * i) / steps, 0, Math.PI * 2)
      ctx.fill()
    }
    return p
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
      const r = (big ? 1.5 : 1) * (smoke ? 0.103 : 0.039) * Math.sin(Math.PI * Math.sqrt(t))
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
  ) {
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
          ? walkMs(play.from, play.to, play.ferry) / 1000
          : 0,
      boom = age - end
    const data = boom < 0 && previous ? previous : m
    this.setHoles(data)
    if (play && flying && now < m.begins && this.follow !== play) {
      if (age < duration && !reduce && play.flight) {
        if (play.flight.distance > Math.PI) {
          this.centerOn(age < duration - 0.65 ? play.from : play.to, 0.94)
        } else
          this.centerOn(
            trace(play.from, play.flight, clamp(age / duration, 0, 1)),
            Math.min(this.zoom, 1.34),
          )
      } else {
        this.follow = play
        this.centerOn(play.exit ?? play.to, play.opened ? 1.95 : 1.55)
      }
    }
    if (play?.kind === 'hop' && age < end && this.zoom > 1.5 && !reduce) {
      this.centerOn(towards(play.from, play.to, angle(play.from, play.to) * clamp(age / end, 0, 1)))
    }
    this.update(dt, undefined, 0, undefined, () => {
      const { camera: c, ctx } = this
      for (const x of [...this.toys, ...this.objects]) x.visible = false
      this.debris.count = 0
      const cargoes = [
        ...data.drops.map((d, i) => ({ p: d.at, id: i })),
        ...data.traps.map((p, i) => ({ p, id: i + 6 })),
      ]
      for (const { p, id } of cargoes) {
        const obj = this.objects[id],
          v = vec(p)
        if (!obj || v.dot(c.position) < 0) continue
        obj.visible = true
        const size = clamp(23 / this.r, 0.014, 0.078)
        obj.position.copy(v).multiplyScalar(this.earth.support(v) + size * 0.5)
        obj.quaternion.copy(c.quaternion)
        obj.rotateY(0.38 + 0.25 * Math.sin(this.clock * 2))
        obj.scale.setScalar(size)
        this.fx.stamp(v, size * 0.6, this.earth.support(v))
      }
      for (const [i, g] of data.crew.entries()) {
        if (!g.hp) continue
        let p = g.at,
          rise = 0,
          walking = false
        if (play?.kind === 'hop' && play.unit === i && age < end) {
          walking = true
          if (i === selected)
            this.route(play.from, play.to, play.ferry ? 'Land here' : 'Destination', true)
          p = towards(play.from, play.to, angle(play.from, play.to) * clamp(age / end, 0, 1))
        } else if (previous && play?.damage[i] && boom >= 0 && boom < 0.67) {
          const f = 1 - (1 - boom / 0.67) ** 2,
            a = previous.crew[i].at
          p = towards(a, g.at, angle(a, g.at) * f)
          rise = 0.25 * Math.sin(Math.PI * f)
        }
        const v = vec(p),
          ground = this.earth.support(v)
        const a = this.screen(scale(p, ground + rise))
        if (a.z < 0) continue
        const afloat = walking && play?.ferry && !continent(p)
        const s = clamp((i === selected ? 52 : 42) / this.r, 0.032, 0.123)
        const facing =
          walking && play
            ? bearingTo(play.from, play.to)
            : i === selected
              ? bearing
              : side(i)
                ? 195
                : 165
        this.models.put(
          afloat ? 'ship' : 'squad',
          side(i),
          v,
          afloat ? 1.006 : ground + rise,
          s,
          Math.PI - (facing * Math.PI) / 180,
          afloat ? 0.18 : 0.61,
          walking,
        )
        this.fx.stamp(v, s * 1.1, ground - 0.003, side(i) ? 0x96281d : 0x225d72)
        this.fx.light.add(
          v.clone().multiplyScalar(ground),
          s * 2.7,
          i === selected ? 0xffbe47 : side(i) ? 0xff4430 : 0x55ccff,
          0.65,
        )
        const color = side(i) ? '#ff604d' : '#f5f0dd'
        this.ring(
          p,
          s * 1.01,
          g.guard ? '#71d4f5' : i === selected ? '#ffce70' : side(i) ? '#ff604d' : '#92d9ea',
          i === selected ? 3 : 1.5,
        )
        ctx.save()
        const x = a.x,
          y = a.y + Math.max(26, 0.96 * s * this.r + 6)
        const tag = names[i] + '  ' + g.hp
        ctx.font = '700 14px "Barlow Condensed"'
        ctx.textAlign = 'center'
        const w = ctx.measureText(tag).width + 14
        ctx.fillStyle = '#071219ed'
        ctx.fillRect(x - w / 2, y - 10, w, 21)
        ctx.fillStyle = color
        ctx.fillRect(x - w / 2, y + 9, (w * g.hp) / 100, 3)
        ctx.fillText(tag, x, y + 5)
        ctx.restore()
      }
      if (play && flying) {
        if (boom < 0) {
          const f = clamp(age / duration, 0, 1)
          const p = this.replay(play, f)
          const toy = this.toys[play.tool]
          toy.visible = true
          toy.position.fromArray(p)
          toy.quaternion.copy(c.quaternion)
          toy.rotateZ(age * 7)
          toy.scale.setScalar(clamp(38 / this.r, 0.022, 0.15))
          if (play.exit && play.emergence && age >= duration) {
            const u = age - duration
            if (u < 0.77) toy.position.lerpVectors(vec(play.to), vec(play.emergence), u / 0.77)
            else {
              const t = u - 0.77
              toy.position
                .copy(vec(towards(play.emergence, play.exit, angle(play.emergence, play.exit) * t)))
                .multiplyScalar(1.015 + 0.8 * t * (1 - t))
            }
          }
        } else if (boom < 1.07) {
          const big = play.tool === 19 || play.opened
          if (this.impact !== play) {
            this.impact = play
            this.shake = big ? 10 : 5
            sound(big ? 'blast' : 'hit')
          }
          const point = play.exit ?? play.to
          this.fx.flash.set(...point, 1.4 * Math.max(0, 1 - boom * 4))
          this.explode(point, boom / 1.07, big)
          ctx.save()
          ctx.globalAlpha = (1 - boom / 1.07) ** 2
          for (const q of play.points) {
            this.ring(q, tools[play.tool].r * (1 + Math.sqrt(boom)), '#ffce80', 5)
            this.fx.fire(vec(q), 1.6 * (1 - boom / 1.07), 0)
          }
          ctx.restore()
        }
      }
    })
  }
}
