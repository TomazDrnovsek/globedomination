import { squadFooting } from './footing'
import { flooded, localWeather } from './climate'
import { fieldWeather } from './weather'
import { transform } from '../render/models'
import * as T from 'three'
import { squadLabel } from './labels'
import { ranks } from './squads'
import { reduce } from '../render/world'
import type { Planet } from './planet'
import { bearingTo, flight, flightPoint, shot, side, type Match, type V } from './rules'
const vec = (v: V) => new T.Vector3(...v)
export type Aim = { tool: number; loft: number; power: number }
export class Field {
  camera = new T.PerspectiveCamera(48, 1, 0.004, 6)
  elapsed = 0
  private clearance = 0
  private gradient?: CanvasGradient
  private height = 0
  private probes: { point: T.Vector3; height: number }[] = []
  private sky(world: Planet) {
    const c = world.sky.getContext('2d')!
    // Resizing the canvas or painting the globe backdrop resets fillStyle.
    if (this.elapsed && c.fillStyle === this.gradient) return
    if (!this.gradient || this.height !== world.h) {
      this.height = world.h
      this.gradient = c.createLinearGradient(0, 0, 0, world.h * 0.52)
      this.gradient.addColorStop(0, '#1b4964')
      this.gradient.addColorStop(0.38, '#5ba1ba')
      this.gradient.addColorStop(0.66, '#ffedc3')
      this.gradient.addColorStop(1, '#d3e2d7')
    }
    c.fillStyle = this.gradient
    c.fillRect(0, 0, world.w, world.h)
  }
  draw(w: Planet, dt: number, m: Match, id: number, bearing: number, aim: Aim) {
    const { w: width, h, ctx } = w
    w.clock += dt
    ctx.clearRect(0, 0, width, h)
    this.sky(w)
    const p = m.crew[id].at,
      up = vec(p)
    const forward = vec(shot(p, 0, bearing, 45, 0.12))
      .projectOnPlane(up)
      .normalize()
    const c = this.camera
    // In short landscape windows the Fire control covers the lower
    // middle. Shift the lens sideways, preserving the horizon and heading.
    const short = width > h && h < 476
    const shift = short ? Math.min(82, width * 0.15, (476 - h) * 0.66) : 0
    c.setViewOffset(width, h, shift, 0, width, h)
    // Keep the formation in the lower third as the camera settles.
    if (!this.elapsed) this.clearance = 0
    this.elapsed += dt
    const f = reduce ? 1 : T.MathUtils.smoothstep(this.elapsed, 0, 0.52)
    c.up.copy(up)
    const u = w.earth.uniforms
    u.relief.value = 1
    // The displaced terrain mesh is immutable. Reuse exact ray hits while the
    // camera and feet are stationary, including while changing loft or power.
    let probe = 0
    const ground = (v: T.Vector3) => {
      const hit = (this.probes[probe++] ??= { point: new T.Vector3(), height: 0 })
      if (!hit.point.equals(v)) {
        hit.point.copy(v)
        hit.height = w.surface.elevation(v) + 0.0003
      }
      return hit.height
    }
    const level = Math.max(ground(up), w.earth.support(up) - 0.02)
    const back = 0.174 + (1 - f) * 0.12
    const rise = 0.116 + (1 - f) * 0.44
    c.position
      .copy(up)
      .multiplyScalar(level + rise)
      .addScaledVector(forward, -back)
    const right = new T.Vector3().crossVectors(forward, up)
    // Pull the vehicle away from the screen edge in narrow portrait.
    const offset = Math.min(0.071, 0.033 * c.aspect) * T.MathUtils.smoothstep(c.aspect, 0.48, 0.86)
    c.position.addScaledVector(right, offset)
    // A ridge behind the squad can cut across the camera boom. Lift just
    // enough to clear it and ease back down when rotating into open ground.
    const focus = up.clone().multiplyScalar(level + 0.006)
    const sample = new T.Vector3()
    let lift = 0
    for (const t of [0.09, 0.13, 0.18, 0.24, 0.32, 0.42, 0.56, 0.74, 1]) {
      sample.lerpVectors(focus, c.position, t)
      const radius = sample.length()
      lift = Math.max(lift, (ground(sample.normalize()) + 0.004 - radius) / t)
    }
    this.clearance = T.MathUtils.damp(
      this.clearance,
      Math.min(0.163, lift),
      lift > this.clearance ? 28 : 8,
      dt,
    )
    c.position.addScaledVector(up, this.clearance)
    const pitch =
      Math.atan(0.48 + (1 - f) * 1.12) + Math.atan2(rise + this.clearance, back) - Math.atan2(rise, back)
    const view = forward
      .clone()
      .addScaledVector(up, -Math.tan(pitch))
      .addScaledVector(right, -offset / (back + 0.255))
    c.lookAt(c.position.clone().add(view))
    c.updateMatrixWorld()
    u.seaClock.value = reduce ? 0 : w.clock
    u.sunView.value.set(-0.53, 0.81, 0.29).normalize()
    w.light.position.copy(u.sunView.value).applyQuaternion(c.quaternion)
    u.nearby.value = u.regional.value = 1
    w.minis.update(w.clock, true, 3300, c, dt)
    w.models.begin(w.clock)
    w.models.charge.value = aim.power
    w.models.activeSide.value = side(id)
    w.models.aiming.value = aim.loft / 90
    w.fx.begin(w.clock)
    const project = (v: T.Vector3) => {
      if (v.clone().sub(c.position).dot(view) <= 0) return
      const screen = v.clone().project(c)
      if (Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1 || screen.z > 1) return
      return { x: ((screen.x + 1) * width) / 2, y: ((1 - screen.y) * h) / 2 }
    }
    const horizon = Math.acos(1.005 / c.position.length())
    const sub = c.position.clone().normalize()
    // Render the active formation first so only its members brace for the shot.
    for (const i of [id, ...Array.from(m.crew.keys()).filter((i) => i !== id)]) {
      const g = m.crew[i]
      if (!g.hp) continue
      const v = vec(g.at)
      if (v.angleTo(sub) > horizon + 0.18) continue
      const s = i === id ? 0.0168 : 0.018
      const facing = i === id ? bearing : bearingTo(g.at, p)
      const z = ground(v)
      const front = vec(shot(g.at, 0, facing, 45, 0.12))
        .projectOnPlane(v)
        .normalize()
      if (flooded(g.at, m.sea)) {
        w.models.put('ship', side(i), v, z, s * 1.84, Math.PI - (facing * Math.PI) / 180, 0)
      } else {
        const lateral = new T.Vector3().crossVectors(front, v)
        const place = squadFooting(v, m, w.earth.geo, u.detail.value)
        for (const [j, type] of ranks.entries()) {
          const foot = v
            .clone()
            .addScaledVector(front, s * [0.48, -0.36, -0.16][j])
            .addScaledVector(lateral, s * [0, -0.88, 0.84][j])
            .normalize()
          const size = s * place(foot, 0.32 * s)
          const floor = ground(foot)
          const heading = bearingTo(foot.toArray(), front.toArray())
          const yaw = [0, 0.51, -0.66][j]
          w.models.put(
            type,
            side(i),
            foot,
            floor,
            size * [1, 1.08, 0.94][j],
            Math.PI - (heading * Math.PI) / 180 + yaw,
            0,
          )
          w.fx.stamp(foot, size * 0.43, floor + 0.0004)
        }
        const axle = v
          .clone()
          .addScaledVector(lateral, -1.98 * s)
          .addScaledVector(front, 0.62 * s)
          .normalize()
        const size = s * place(axle, 0.77 * s)
        const floor = ground(axle)
        w.models.vehicle(
          i,
          axle,
          floor,
          size * 1.16,
          Math.PI - (bearingTo(axle.toArray(), front.toArray()) * Math.PI) / 180 + 0.19,
        )
        w.fx.stamp(axle, size * 1.04, floor + 0.00045)
      }
      if (i === id || v.angleTo(sub) > horizon) continue
      const screen = project(v.clone().multiplyScalar(z + s * 1.25))
      if (!screen) continue
      squadLabel(ctx, screen.x, screen.y - 14, i, g.hp, w.mobile || h < 540)
    }
    for (const obj of [...w.toys, ...w.objects]) obj.visible = false
    w.debris.count = 0
    for (const [i, d] of [...m.drops.map((d) => d.at), ...m.traps].entries()) {
      const v = vec(d),
        o = w.objects[i < m.drops.length ? i : i - m.drops.length + 6]
      if (!o || v.angleTo(sub) > horizon) continue
      o.visible = true
      const size = i < m.drops.length ? 0.026 : 0.014
      o.position.copy(v).multiplyScalar(ground(v) + size * 0.37)
      o.scale.setScalar(size)
      o.quaternion.setFromRotationMatrix(transform(v, 1, 1, Math.PI))
    }
    w.models.end()
    w.fx.end(h * 3)
    u.flash.value.set(0, 0, 0, 0)
    w.renderer.render(w.scene, c)
    fieldWeather(ctx, width, h, localWeather(m, p), w.clock)
    // Project the same curve as the replay. Only draw the visible launch
    // segment, never reveal a landing location behind the horizon.
    const path = flight(m, id, aim.tool, bearing, aim.loft, aim.power || 0.19)
    ctx.save()
    ctx.shadowColor = '#081621'
    ctx.shadowBlur = 4
    ctx.fillStyle = ctx.strokeStyle = aim.power ? '#ffd36e' : '#fffbdd'
    const ceiling = short ? 69 : Math.min(h * 0.26, 135)
    let last: { x: number; y: number } | undefined
    for (let i = 0; i <= 150; i++) {
      const t = i / 150
      const arc = vec(flightPoint(p, path, t, level + 0.017))
      if (
        arc.angleTo(up) > 0.65 ||
        arc.angleTo(sub) > horizon + Math.acos(Math.min(1, 1.008 / arc.length()))
      )
        break
      const q = project(arc)
      if (!q || q.y < ceiling) continue
      if (last && Math.hypot(q.x - last.x, q.y - last.y) < 11 && i < 150) continue
      last = q
      ctx.beginPath()
      ctx.arc(q.x, q.y, i === 150 ? 7 : 2.5, 0, Math.PI * 2)
      if (i === 150) {
        ctx.lineWidth = 2
        ctx.stroke()
      } else ctx.fill()
    }
    // A fixed sight line and moving horizon give horizontal feedback even
    // when the trajectory rises above the viewport.
    const mark = project(
      up
        .clone()
        .multiplyScalar(level + 0.015)
        .addScaledVector(forward, 0.115),
    )
    if (mark && path.distance > 0.65) {
      ctx.translate(mark.x, mark.y)
      ctx.lineWidth = 2
      for (let j = 0; j < 4; j++) {
        ctx.rotate(Math.PI / 2)
        ctx.beginPath()
        ctx.moveTo(9, 0)
        ctx.lineTo(18, 0)
        ctx.stroke()
      }
    }
    ctx.restore()
  }
}
