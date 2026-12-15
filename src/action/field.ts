import * as T from 'three'
import { continent } from './land'
import { pitAt } from './rules'
import { reduce } from '../render/world'
import type { Planet } from './planet'
import { bearingTo, flight, trace, shot, side, names, type Match, type V, type Flight } from './rules'
const vec = (v: V) => new T.Vector3(...v)
const point = (p: V, f: Flight, u: number, start: number) =>
  vec(trace(p, f, u)).multiplyScalar(1.012 + (start - 1.012) * (1 - u) + 4 * f.height * u * (1 - u))
export type Aim = { tool: number; loft: number; power: number }
export class Field {
  camera = new T.PerspectiveCamera(48, 1, 0.004, 6)
  elapsed = 0
  private gradient?: CanvasGradient
  private height = 0
  private terrain?: T.Mesh
  private samples = new Map<string, number>()
  private elevation(w: Planet, v: T.Vector3) {
    // Bake the field shader displacement once. Raycast only when a foot
    // position changes, so each member stands on its own terrain triangle.
    if (!this.terrain) {
      const attrs = w.earth.earth.geometry.attributes
      const pos = attrs.position.clone()
      for (let i = 0; i < pos.count; i++) {
        const e = attrs.elevation.getX(i)
        const lift =
          T.MathUtils.smoothstep(e, 0, 0.053) * 0.009 + e * 0.014 + 0.063 * Math.max(0, e - 0.17)
        pos.setXYZ(i, pos.getX(i) * (1 + lift), pos.getY(i) * (1 + lift), pos.getZ(i) * (1 + lift))
      }
      this.terrain = new T.Mesh(
        new T.BufferGeometry().setAttribute('position', pos),
        new T.MeshBasicMaterial({ side: T.DoubleSide }),
      )
    }
    const key = v
      .toArray()
      .map((n) => n.toFixed(5))
      .join(',')
    const cached = this.samples.get(key)
    if (cached !== undefined) return cached
    const ray = new T.Raycaster(v.clone().multiplyScalar(1.14), v.clone().negate(), 0, 0.2)
    const result = (ray.intersectObject(this.terrain, false)[0]?.point.length() ?? 1.01) + 0.0007
    if (this.samples.size > 384) this.samples.clear()
    this.samples.set(key, result)
    return result
  }
  private sky(world: Planet) {
    const c = world.sky.getContext('2d')!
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
    c.aspect = width / h
    c.updateProjectionMatrix()
    // A three-person wedge spans ~0.06 globe units. Keep the leader in
    // the lower third, with clear ground and a strip of sky above the horizon.
    this.elapsed += dt
    const f = reduce ? 1 : T.MathUtils.smoothstep(this.elapsed, 0, 0.52)
    c.up.copy(up)
    const u = w.earth.uniforms
    u.relief.value = 1
    const ground = (v: T.Vector3) => this.elevation(w, v)
    const level = Math.max(ground(up), w.earth.support(up) - 0.02)
    const back = 0.174 + (1 - f) * 0.12
    c.position
      .copy(up)
      .multiplyScalar(level + 0.116 + (1 - f) * 0.44)
      .addScaledVector(forward, -back)
    const right = new T.Vector3().crossVectors(forward, up)
    const offset = Math.min(0.074, 0.05 * c.aspect)
    c.position.addScaledVector(right, offset)
    const view = forward
      .clone()
      .addScaledVector(up, -(0.48 + (1 - f) * 1.12))
      .addScaledVector(right, -offset / (back + 0.255))
    c.lookAt(c.position.clone().add(view))
    c.updateMatrixWorld()
    u.seaClock.value = reduce ? 0 : w.clock
    u.sunView.value.set(-0.53, 0.81, 0.29).normalize()
    w.light.position.copy(u.sunView.value).applyQuaternion(c.quaternion)
    u.nearby.value = u.regional.value = 1
    w.minis.update(w.clock, true, 3300, c, dt)
    w.models.begin(w.clock)
    w.fx.begin(w.clock)
    const project = (v: T.Vector3) => {
      if (v.clone().sub(c.position).dot(view) <= 0) return
      const screen = v.clone().project(c)
      if (Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1 || screen.z > 1) return
      return { x: ((screen.x + 1) * width) / 2, y: ((1 - screen.y) * h) / 2 }
    }
    const horizon = Math.acos(1.005 / c.position.length())
    const sub = c.position.clone().normalize()
    for (const [i, g] of m.crew.entries()) {
      if (!g.hp) continue
      const v = vec(g.at)
      if (v.angleTo(sub) > horizon + 0.18) continue
      const s = i === id ? 0.03 : 0.034
      const facing = i === id ? bearing : bearingTo(g.at, p)
      const z = ground(v)
      const front = vec(shot(g.at, 0, facing, 45, 0.12))
        .projectOnPlane(v)
        .normalize()
      const lateral = new T.Vector3().crossVectors(front, v)
      for (const [j, type] of ['leader', 'guard', 'scout'].entries()) {
        const foot = v
          .clone()
          .addScaledVector(front, s * (j === 0 ? 0.37 : -0.28))
          .addScaledVector(lateral, s * (j === 0 ? 0 : j === 1 ? -0.61 : 0.61))
          .normalize()
        for (let step = 0; step < 6 && (!continent(foot.toArray()) || pitAt(m, foot.toArray())); step++)
          foot.lerp(v, 0.4).normalize()
        const floor = ground(foot)
        const heading = bearingTo(foot.toArray(), front.toArray())
        w.models.put(type, side(i), foot, floor, s, Math.PI - (heading * Math.PI) / 180, 0)
        w.fx.stamp(foot, s * 0.43, floor + 0.0004)
      }
      if (i === id || v.angleTo(sub) > horizon) continue
      const screen = project(v.clone().multiplyScalar(z + s * 1.25))
      if (!screen) continue
      ctx.save()
      ctx.font = 'bold 15px "Barlow Condensed"'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#061820eb'
      ctx.fillRect(screen.x - 39, screen.y - 21, 78, 22)
      ctx.fillStyle = side(i) ? '#ff755f' : '#fcf3cf'
      ctx.fillText(names[i] + '  ' + g.hp, screen.x, screen.y - 5)
      ctx.fillRect(screen.x - 39, screen.y, (78 * g.hp) / 100, 3)
      ctx.restore()
    }
    for (const obj of [...w.toys, ...w.objects]) obj.visible = false
    w.debris.count = 0
    for (const [i, d] of [...m.drops.map((d) => d.at), ...m.traps].entries()) {
      const v = vec(d),
        o = w.objects[i < m.drops.length ? i : i - m.drops.length + 6]
      if (!o || v.angleTo(sub) > horizon) continue
      o.visible = true
      o.position.copy(v).multiplyScalar(ground(v) + 0.012)
      o.scale.setScalar(0.024)
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v)
    }
    w.models.end()
    w.fx.end(h * 3)
    u.flash.value.set(0, 0, 0, 0)
    w.renderer.render(w.scene, c)
    // Project the same curve as the replay. Only draw the visible launch
    // segment, never reveal a landing location behind the horizon.
    const path = flight(m, id, aim.tool, bearing, aim.loft, aim.power || 0.19)
    ctx.save()
    ctx.shadowColor = '#081621'
    ctx.shadowBlur = 4
    ctx.fillStyle = ctx.strokeStyle = aim.power ? '#ffd36e' : '#fffbdd'
    const ceiling = Math.min(h * 0.26, 135)
    let last: { x: number; y: number } | undefined
    for (let i = 0; i <= 150; i++) {
      const t = i / 150
      const arc = point(p, path, t, level + 0.03)
      if (
        path.distance * t > 0.65 ||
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
    if (aim.power) {
      const size = Math.min(210, width * 0.45)
      const y = h - (h < 540 ? 122 : 187)
      const x = (width - size) / 2
      ctx.fillStyle = '#061820eb'
      ctx.fillRect(x - 4, y - 4, size + 8, 15)
      ctx.fillStyle = '#34505e'
      ctx.fillRect(x, y, size, 7)
      ctx.fillStyle = '#ffcb6e'
      ctx.fillRect(x, y, size * aim.power, 7)
      if (aim.tool === 0 || aim.tool === 19) {
        ctx.fillStyle = '#ed6245'
        ctx.fillRect(x + size * 0.85, y, Math.max(2, size * (aim.power - 0.85)), 7)
      }
    }
  }
}
