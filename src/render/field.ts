import * as T from 'three'
import { clamp, other, type Game, type Side } from '../sim/game'
import { penalty, type Contact, type Round } from '../sim/contact'
import { ll, sphere } from './geo'
import { transform } from './models'
import { reduce, type World } from './world'
import { sound } from '../ui/audio'

const rows = [
  [0.94, 0.1],
  [0.43, -0.92],
  [0.04, 1.08],
  [-0.31, -0.18],
  [-0.97, 0.91],
  [-1.23, -0.76],
]
const blue = 0x75edff,
  amber = 0xffad38
const vec = new T.Vector3(),
  trail = new T.Vector3()
const spin = new T.Matrix4(),
  fall = new T.Matrix4()
export class Field {
  private center = new T.Vector3()
  private east = new T.Vector3()
  private north = new T.Vector3()
  private start = [new T.Vector3(), new T.Vector3()]
  private heard = new Set<number>()
  private width = 0
  private height = 0
  private radius = 0
  private span = 0
  private size = 0
  private arc = 0
  private offset = 0
  constructor(private w: World) {}
  focus(b: Contact) {
    const w = this.w
    this.width = w.w
    this.height = w.h
    this.radius = clamp(w.w * 7, 4700, 10600)
    this.size = Math.min(w.w * 0.066, w.h * 0.087, 68) / this.radius
    this.span = Math.min(w.w * 0.258, w.h * 0.49) / this.radius
    this.arc = Math.min(w.h * (w.h < 540 ? 0.128 : 0.207), w.w * 0.255) / this.radius
    this.offset = Math.min(w.h * 0.059, w.w * 0.081) / this.radius
    sphere(b, this.center)
    this.east.crossVectors(w.camera.up, this.center).normalize()
    this.north.crossVectors(this.center, this.east)
    this.heard.clear()
    w.seek({ ...ll(this.center), zoom: this.radius / (w.r / w.zoom) })
  }
  private locate(x: number, y: number, out: T.Vector3) {
    return out.copy(this.center).addScaledVector(this.east, x).addScaledVector(this.north, y).normalize()
  }
  private troops(b: Contact, side: Side, local: boolean, t: number) {
    const w = this.w,
      fx = w.fx
    const direction = local ? 1 : -1
    const c = b.teams[side]
    const score = b.teams[other(side)].score
    const loss = penalty(c.army.count, score - c.score)
    const remaining = Math.max(1, c.army.count - loss)
    const arrival = reduce ? 0 : 1 - T.MathUtils.smoothstep(t - b.start, 2, 18)
    const leaving = c.leave ? clamp(1 - (c.leave - t) / 14, 0, 1) : 0
    const size = this.size
    const x = -direction * (this.span + size * (arrival + leaving * 1.5))
    const y = -direction * this.offset
    const base = this.locate(x, y, this.start[side])
    const level = w.ground(base, size)
    w.clearField(side, base, size * 2.45)
    let hit = Infinity
    for (const r of b.rounds)
      if (r.side !== side && !r.blocked && t >= r.end) hit = Math.min(hit, t - r.end)
    const sea = b.terrain === 'coast'
    const count = Math.min(sea ? 2 : rows.length, c.army.count)
    const casualty = (score + 1) % count
    for (let i = 0; i < count; i++) {
      const [u, v] = rows[i]
      const shift = reduce ? 0 : 0.088 * Math.sin(i * 3 + t * 0.21)
      const dx = sea ? (i ? -0.85 : 0.69) : 0.92 * u
      const dy = sea ? (i ? -0.64 : 0.43) : 0.87 * v + 0.1
      const p = this.locate(x + direction * size * (dx + shift), y + size * dy, vec)
      const q = ll(p)
      const atSea = w.earth.geo.openWater(q.lon, q.lat)
      const type = atSea ? 'ship' : i === 5 ? 'carrier' : i === 0 ? 'leader' : i % 2 ? 'guard' : 'scout'
      const h = atSea ? 1.006 : w.ground(p, size)
      const falling = i === casualty && hit <= 12 && !reduce
      const down = falling ? T.MathUtils.smoothstep(hit, 0, 5) : 0
      const scale =
        size *
        (atSea ? 1.09 : type === 'carrier' ? 0.82 : 0.94) *
        (falling ? 1 - T.MathUtils.smoothstep(hit, 6, 9) + T.MathUtils.smoothstep(hit, 9, 12) : 1)
      if (!falling && i >= remaining) continue
      const matrix = transform(p, h, scale, 0, atSea ? 0.24 : 0.85)
      matrix.multiply(spin.makeRotationY(direction * (1.28 + shift)))
      if (falling) matrix.multiply(fall.makeRotationX(-1.55 * down))
      w.models.place(type, side, matrix, arrival > 0.02 || leaving > 0)
      fx.stamp(p, scale * (atSea ? 0.87 : 0.5), h - 0.0009)
    }
    const here = ll(base)
    base.multiplyScalar((w.earth.geo.openWater(here.lon, here.lat) ? 1.01 : level) + size * 0.43)
  }
  private position(r: Round, f: number, local: boolean, b: Contact, out: T.Vector3) {
    const height = 4 * f * (1 - f)
    const curve = b.terrain === 'ridge' ? 1.32 : 1
    return out
      .lerpVectors(this.start[r.side], this.start[other(r.side)], f)
      .addScaledVector(this.north, height * this.arc * (local ? 0.39 : 1) * curve)
      .addScaledVector(this.center, 0.006 + height * 0.065)
  }
  private round(b: Contact, r: Round, t: number, side: Side) {
    const w = this.w,
      local = side === r.side,
      fx = w.fx
    const life = r.end - r.start,
      stop = r.blocked || r.end
    const f = clamp((Math.min(t, stop) - r.start) / life, 0, 1)
    const head = this.position(r, f, local, b, vec)
    const scale = this.size
    const elapsed = t - stop
    if (elapsed < 0) {
      if (t - r.start < 3 && !this.heard.has(-r.id)) {
        sound('fire', local ? -0.4 : 0.4)
        this.heard.add(-r.id)
      }
      for (let i = 0; i < 32; i++) {
        const g = i / 32
        if (f < g * 0.27) break
        this.position(r, f - g * 0.27, local, b, trail)
        fx.haze.add(trail, scale * (0.16 + 0.25 * g), local ? 0xffe6aa : 0xff9a73, 0.49 * (1 - g), 1)
        if (i < 14) fx.light.add(trail, 0.22 * scale, local ? amber : 0xff3d12, 1 - g * 2.3)
      }
      fx.light.add(head, scale * 1.32, local ? amber : 0xff431b, 1, 2)
      fx.light.add(head, scale * 0.37, 0xffffef, 1)
    } else {
      const k = clamp(elapsed / 12, 0, 1)
      if (!this.heard.has(r.id)) {
        this.heard.add(r.id)
        if (elapsed < 4) {
          sound(r.blocked ? 'block' : 'fight', w.project(head).x > w.cx ? 0.4 : -0.4)
          if (!reduce && !r.blocked) w.shake = 3
        }
      }
      const color = r.blocked ? blue : amber
      if (!r.blocked) {
        fx.bursts.add(head, scale * 1.16, k, r.id)
        if (k < 0.24) fx.flash.set(head.x, head.y, head.z, 0.52 * (1 - k * 4))
      }
      fx.light.add(head, scale * 2.5 * Math.sqrt(k), color, 1 - k, 3)
      fx.light.add(head, scale * 2.35, color, 1 - k * 2.6, 2)
      if (!reduce)
        for (let i = 0; i < 18; i++) {
          const phase = r.id + i * 2.4
          const reach = scale * (0.46 + 0.085 * (i % 9)) * Math.sqrt(k)
          trail
            .copy(head)
            .addScaledVector(this.east, Math.cos(phase) * reach)
            .addScaledVector(this.north, Math.sin(phase) * reach + scale * k * (1 - k) * 1.8)
          fx.light.add(trail, scale * 0.128, color, 1 - k)
          if (!r.blocked) fx.haze.add(trail, scale * (0.27 + k * 0.6), 0x504438, 0.39 * (1 - k), 1)
        }
    }
    return w.project(head)
  }
  render(g: Game, b: Contact, t: number, dt: number, side: Side) {
    const w = this.w
    if (w.w !== this.width || w.h !== this.height) this.focus(b)
    const incoming = new Map<number, { x: number; y: number }>()
    w.update(dt, g, t, undefined, () => {
      // Keep impact smoke and the flash on the globe even when a strategic
      // strike arrives while both players are looking at their squads.
      for (const e of g.events) {
        const age = (t - e.t) / 10
        if (age < 1.6 && sphere(e, vec).distanceToSquared(this.center) < 0.0064) w.fx.event(e, age)
      }
      this.troops(b, side, true, t)
      this.troops(b, other(side), false, t)
      for (const r of b.rounds) {
        const point = this.round(b, r, t, side)
        if (r.side !== side && !r.blocked && g.tick < r.end) incoming.set(r.id, point)
      }
    })
    return {
      ally: w.project(this.start[side]),
      enemy: w.project(this.start[other(side)]),
      incoming,
      size: w.r * this.size,
    }
  }
}
