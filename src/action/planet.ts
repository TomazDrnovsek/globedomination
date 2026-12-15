import * as T from 'three'
import { World, reduce } from '../render/world'
import { ll } from '../render/geo'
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
    mat.uniforms.countCuts = this.cutCount
    mat.fragmentShader =
      'uniform vec4 cuts[96]; uniform int countCuts;\n' +
      mat.fragmentShader.replace(
        'vec3 n=normalize',
        'for(int i=0;i<96;i++){if(i>=countCuts)break; if(dot(normalize(wp),cuts[i].xyz)>cuts[i].w)discard;} vec3 n=normalize',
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
    m.holes.forEach((p, i) => this.cuts[i].set(...p.at, Math.cos(p.r)))
    this.pits.geometry.dispose()
    this.pits.visible = m.holes.length > 0
    if (this.pits.visible) this.pits.geometry = excavation(m.holes)
    // The display and the command hit test use the very same spherical openings.
    const tmp = new T.Vector3()
    for (const [i, items] of this.source.entries()) {
      items.length = 0
      for (const a of this.original[i]) {
        const p = tmp.setFromMatrixPosition(a).normalize()
        if (!m.holes.some((h) => p.x * h.at[0] + p.y * h.at[1] + p.z * h.at[2] > Math.cos(h.r + 0.006)))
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
  walkGuide(from: V, range: number) {
    this.ctx.save()
    this.ctx.setLineDash([6, 6])
    this.ring(from, range, '#fffed69e')
    this.ctx.restore()
  }
  guide(from: V, p: V, loft: number, power: number) {
    const charged = power > 0
    const ctx = this.ctx
    ctx.save()
    ctx.shadowColor = '#05131b'
    ctx.shadowBlur = 3
    const point = this.arc(from, p, charged ? 1 : 0.56, charged ? '#ffcf74' : '#fff4d8', loft, true)
    const origin = this.soldierScreen(from)
    // Keep the launch cue visible even if the flight continues past the horizon.
    if (origin.z > 0) {
      const axis = this.soldierScreen(towards(from, p, 0.025))
      ctx.save()
      ctx.translate(origin.x, origin.y)
      ctx.rotate(Math.atan2(axis.y - origin.y, axis.x - origin.x))
      const radius = clamp(47 / this.r, 0.024, 0.115) * this.r * 0.68
      ctx.translate(radius + 5, 0)
      ctx.fillStyle = '#ffcf74'
      ctx.beginPath()
      ctx.moveTo(11, 0)
      ctx.lineTo(0, -6)
      ctx.lineTo(0, 6)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
      if (charged) {
        ctx.fillStyle = '#071219'
        ctx.fillRect(origin.x - 38, origin.y + Math.max(40, radius + 8), 76, 8)
        ctx.fillStyle = '#ffcf74'
        ctx.fillRect(origin.x - 36, origin.y + Math.max(40, radius + 8) + 2, 72 * power, 4)
      }
    }
    const q = this.screen(point)
    if (q.z > 0) {
      ctx.translate(q.x, q.y)
      ctx.strokeStyle = charged ? '#ffcf74' : '#fff4d8'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(0, 0, 9, 0, Math.PI * 2)
      ctx.stroke()
      for (let j = 0; j < 4; j++) {
        ctx.rotate(Math.PI / 2)
        ctx.beginPath()
        ctx.moveTo(6, 0)
        ctx.lineTo(14, 0)
        ctx.stroke()
      }
    }
    ctx.restore()
  }
  private arc(a: V, b: V, f: number, color: string, loft: number, guide = false) {
    const d = angle(a, b),
      ctx = this.ctx
    let p = a
    const up = new T.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion)
    const steps = clamp(Math.round((d * this.r * f) / 11), 6, 240)
    for (let j = 0; j <= steps; j++) {
      const u = (f * j) / steps
      const height = Math.min(0.59, d * 0.49) * Math.sin((loft * Math.PI) / 180) * (4 * u * (1 - u))
      // Use the terrain's oblique presentation to keep loft visible looking straight down.
      p = vec(towards(a, b, d * u))
        .multiplyScalar(1.025 + height)
        .addScaledVector(up, height * 0.56)
        .toArray()
      if (!guide && j < steps * 0.64) continue
      const q = this.screen(p)
      if (q.z < 0 && Math.hypot(q.x - this.cx, q.y - this.cy) < this.r) continue
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(q.x, q.y, 1.65 + (j / steps) * 0.72, 0, 7)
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
  draw(dt: number, m: Match, now: number, selected: number, bearing: number, previous?: Match) {
    if (this.menu) return this.update(dt, undefined, 0)
    const play = m.last,
      age = play ? (now - play.at) / 1000 : 10
    const flying = play?.kind === 'fire',
      end = flying ? (play?.exit ? 2.36 : 1.36) : play ? walkMs(play.from, play.to) / 1000 : 0,
      boom = age - end
    const data = boom < 0 && previous ? previous : m
    this.setHoles(data)
    if (play && flying && this.follow !== play) {
      const u = clamp((age - 0.12) / 1.07, 0, 1)
      if (age < 1.36) {
        const sweep = reduce ? 1 : u * u * (3 - 2 * u)
        this.centerOn(
          towards(play.from, play.to, angle(play.from, play.to) * sweep),
          Math.min(this.zoom, 1.5),
        )
      } else {
        this.follow = play
        this.centerOn(play.exit ?? play.to, play.opened ? 1.95 : Math.min(this.zoom, 1.6))
      }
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
        const s = clamp((i === selected ? 47 : 38) / this.r, 0.024, 0.115)
        const facing =
          walking && play
            ? bearingTo(play.from, play.to)
            : i === selected
              ? bearing
              : side(i)
                ? 195
                : 165
        this.models.put(
          ['scout', 'leader', 'guard'][i % 3],
          side(i),
          v,
          ground + rise,
          s,
          Math.PI - (facing * Math.PI) / 180,
          0.89,
          walking,
        )
        this.fx.stamp(v, s * 0.52, ground - 0.003)
        const color = side(i) ? '#ff604d' : '#f5f0dd'
        if (i === selected || g.guard) this.ring(p, s * 0.68, g.guard ? '#71d4f5' : '#ffce70', 2.4)
        ctx.save()
        const x = a.x,
          y = a.y + Math.max(24, 0.56 * s * this.r)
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
          const f = clamp(age / 1.36, 0, 1)
          const p = this.arc(play.from, play.to, f, '#ffe884', play.loft)
          const toy = this.toys[play.tool]
          toy.visible = true
          toy.position.fromArray(p)
          toy.quaternion.copy(c.quaternion)
          toy.rotateZ(age * 7)
          toy.scale.setScalar(clamp(38 / this.r, 0.022, 0.15))
          if (play.exit && age >= 1.36)
            toy.position.lerpVectors(vec(play.to), vec(play.exit), age - 1.36).multiplyScalar(1.13)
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
