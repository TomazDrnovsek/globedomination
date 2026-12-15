import * as T from 'three'
import { reduce } from '../render/world'
import type { Effects } from '../render/fx'
import { dropMs, tools, type Play, type V } from './rules'

const up = new T.Vector3(0, 1, 0)
const vec = (v: V) => new T.Vector3(...v)
const clamp = T.MathUtils.clamp
type Ring = (p: V, r: number, c: string, width?: number) => void

// All solid trails, payloads and special impacts share one dynamic batch.
export class ActionEffects {
  private batch = new T.InstancedMesh(new T.ConeGeometry(1, 1, 9), new T.MeshBasicMaterial(), 160)
  private meteors = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshLambertMaterial({ color: 0x754533, emissive: 0x5f1904, flatShading: true }),
    4,
  )
  private transform = new T.Object3D()
  private color = new T.Color()
  private axis = new T.Vector3()
  constructor(
    scene: T.Scene,
    private fx: Effects,
  ) {
    this.batch.frustumCulled = false
    this.batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.reset()
    this.meteors.frustumCulled = false
    scene.add(this.batch, this.meteors)
  }
  reset() {
    this.batch.count = 0
    this.meteors.count = 0
  }
  private cone(base: T.Vector3, tip: T.Vector3, r: number, color: number) {
    const t = this.transform,
      b = this.batch
    if (b.count >= b.instanceMatrix.count) return
    this.axis.subVectors(tip, base)
    const length = this.axis.length()
    if (length < 0.00001) return
    t.position.lerpVectors(base, tip, 0.5)
    t.quaternion.setFromUnitVectors(up, this.axis.normalize())
    t.scale.set(r, length, r)
    t.updateMatrix()
    b.setMatrixAt(b.count, t.matrix)
    b.setColorAt(b.count++, this.color.setHex(color))
  }
  flush() {
    if (!this.batch.count) return
    this.batch.instanceMatrix.needsUpdate = true
    this.batch.instanceColor!.needsUpdate = true
  }
  exhaust(toy: T.Object3D, id: number, ms: number) {
    const size = toy.scale.x
    const back = up.clone().applyQuaternion(toy.quaternion).negate()
    const spread = id === 17 ? 1 : 0
    for (let i = -spread; i <= spread; i++) {
      const origin = new T.Vector3(i * 0.34, spread ? (i ? -0.36 : -0.125) : -0.38, 0)
        .multiplyScalar(size)
        .applyQuaternion(toy.quaternion)
        .add(toy.position)
      const width = size * (spread ? 0.11 : id === 19 ? 0.27 : 0.175)
      const length =
        size *
        (spread ? 0.86 : 1.32) *
        (reduce ? 1 : 1 + 0.13 * Math.sin(ms * 0.052 + i) + 0.1 * Math.cos(ms * 0.093))
      // Stagger the bases so the white core stays visible in side view.
      for (let j = 0; j < 3; j++) {
        this.cone(
          origin.clone().addScaledVector(back, 0.28 * length * j),
          origin.clone().addScaledVector(back, length * (0.55 + j * 0.225)),
          width * (1 - 0.28 * j),
          [0xfff9cd, 0xffb31a, 0xff4b0d][j],
        )
      }
      this.fx.light.add(origin, size * 0.82, 0xff9b25, 0.74)
    }
  }
  split(play: Play, start: T.Vector3, u: number, size: number) {
    const count = play.tool === 12 ? 4 : 3
    for (const [i, p] of play.points.slice(0, count).entries()) {
      const dest = vec(p).multiplyScalar(1.015)
      if (play.tool === 12) {
        const t = u * u
        const v = dest.clone().multiplyScalar(1 + 0.69 * (1 - t))
        // The last descent is oblique so trails read from overhead as well as in profile.
        const tail = start.clone().projectOnPlane(dest.clone().normalize()).normalize()
        const bank = tail.clone().cross(dest).normalize()
        tail.addScaledVector(bank, 0.52).normalize()
        v.addScaledVector(tail, 0.49 * (1 - t))
        const obj = this.transform
        obj.position.copy(v)
        obj.rotation.set(u * 6, i, u * 9)
        obj.scale.setScalar(0.046)
        obj.updateMatrix()
        this.meteors.setMatrixAt(this.meteors.count++, obj.matrix)
        this.meteors.instanceMatrix.needsUpdate = true
        const streak = dest.clone().multiplyScalar(0.35).addScaledVector(tail, 0.245)
        for (let j = 0; j < 3; j++) {
          const start = v.clone().addScaledVector(streak, 0.06 + j * 0.19)
          this.cone(
            start,
            v.clone().addScaledVector(streak, 0.46 + j * 0.28),
            0.039 - j * 0.007,
            [0xfff0a3, 0xffb12d, 0xf64f17][j],
          )
          this.fx.light.add(start, 0.16, 0xff7719, 0.7)
        }
        for (let j = 0; j < 7; j++) {
          const smoke = v.clone().addScaledVector(streak, 0.8 + 0.054 * j)
          this.fx.haze.add(smoke, 0.064 + j * 0.012, 0xf9a375, 0.55 - j * 0.07, 1)
        }
        continue
      }
      const pos = (t: number) =>
        start
          .clone()
          .lerp(dest, t)
          .multiplyScalar(1 + 0.36 * t * (1 - t))
      const here = pos(u),
        prev = pos(Math.max(0, u - 0.04))
      const axis = here.clone().sub(prev).normalize()
      const tail = here.clone().addScaledVector(axis, -size * 0.33)
      this.cone(tail, here, size * 0.128, 0x283c4a)
      this.cone(here, here.clone().addScaledVector(axis, size * 0.11), size * 0.092, 0xffb327)
      for (let j = 0; j < 10; j++) {
        const t = u - j * 0.019
        if (t < 0) break
        this.fx.light.add(pos(t), size * (0.32 - 0.02 * j), i % 2 ? 0xff9632 : 0xffdf69, 0.9 - j * 0.083)
      }
    }
  }
  drone(play: Play, toy: T.Object3D, ms: number, size: number, ring: Ring) {
    const duration = play.flight!.duration
    const t = clamp((ms - duration) / dropMs(play), 0, 1)
    const lift = T.MathUtils.smoothstep(ms / duration, 0, 1)
    const d = vec(play.to)
    // Keep the carrier outside the target silhouette as the orbit camera catches up.
    const tangent = vec(play.from).projectOnPlane(d).normalize()
    const flank = tangent.clone().cross(d).normalize()
    const craft = toy.position
    craft
      .setLength(craft.length() + lift * 0.19)
      .addScaledVector(tangent, lift * (0.2 - 0.34 * t))
      .addScaledVector(flank, 0.16 * lift)
    const z = craft.clone().normalize(),
      x = tangent.clone().cross(z).normalize()
    toy.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z))
    toy.rotateY(reduce ? 0 : 0.19 * Math.sin(ms * 0.006))
    const tint = play.tool === 11 ? 0x59ff91 : 0x50dbff
    this.fx.light.add(craft, size * 0.85, tint, 0.66)
    if (t <= 0) return
    const start = d
      .clone()
      .multiplyScalar(1.202)
      .addScaledVector(tangent, 0.2)
      .addScaledVector(flank, 0.16)
    if (play.tool === 15) this.split(play, start, t, size)
    else {
      const end = d.clone().multiplyScalar(1.018)
      const tip = craft.clone().lerp(end, Math.min(1, t * 3))
      this.cone(craft, tip, 0.011, tint)
      this.cone(tip, craft, 0.006, 0xffffff)
      this.fx.light.add(tip, size * 1.6, tint, 0.93)
      ring(play.to, tools[play.tool].r * (1.55 - t), play.tool === 11 ? '#70ffb2' : '#70edff', 2)
    }
    if (t > 0.85) toy.scale.multiplyScalar((1 - t) / 0.15)
  }
  private bolt(a: T.Vector3, b: T.Vector3, f: number) {
    let prev = a
    const side = a.clone().cross(b).normalize()
    for (let j = 1; j <= 12; j++) {
      const t = j / 12
      const next = a
        .clone()
        .lerp(b, t)
        .normalize()
        .multiplyScalar(1.04 + 0.06 * Math.sin(t * Math.PI))
        .addScaledVector(
          side,
          j === 12 ? 0 : 0.034 * Math.sin(j * 23 + (reduce ? 0 : Math.floor(f * 12))),
        )
      this.cone(prev, next, 0.011 * (1 - f), 0xc7ffff)
      this.cone(next, prev, 0.009 * (1 - f), 0x67caff)
      this.fx.light.add(next, 0.11, 0x37aaff, 0.93 * (1 - f))
      prev = next
    }
  }
  // Returns true when the effect replaces the ordinary debris/fire burst.
  impact(play: Play, f: number, ring: Ring) {
    const id = play.tool
    const first = play.exit ?? play.to
    const p = vec(first),
      r = tools[id].r
    if (id === 8 || id === 10 || id === 11 || id === 18) {
      const tint = id === 11 ? '#65ffab' : '#81ecff'
      for (const [i, q] of play.points.entries()) {
        ring(q, r * (0.5 + f * 2.7), tint, 4)
        ring(q, r * (0.3 + f * 1.8), '#ebffff', 2)
        this.fx.light.add(vec(q).multiplyScalar(1.04), r * 3, id === 11 ? 0x55ffac : 0x58bbff, 1 - f)
        if (id === 8 && i) this.bolt(vec(play.points[i - 1]), vec(q), f)
      }
      if (id === 8 && play.points.length === 1) {
        const rot = new T.Quaternion().setFromUnitVectors(up, p)
        for (let i = 0; i < 6; i++)
          this.bolt(p, new T.Vector3(0.3 * Math.cos(i), 1, 0.3 * Math.sin(i)).applyQuaternion(rot), f)
      }
      return true
    }
    if (id === 4 || id === 5 || id === 14) {
      const ice = id === 4
      const rot = new T.Quaternion().setFromUnitVectors(up, p)
      const count = reduce ? 9 : 30
      for (let j = 0; j < count; j++) {
        const a = j * 2.4 + (ice ? 0 : f * 2)
        const dist = ice ? r * (0.7 + (j % 5) * 0.19) : (0.32 + (j % 5) * 0.07) * (1 - f) ** 2
        const base = new T.Vector3(Math.sin(a) * dist, 1.016, Math.cos(a) * dist).applyQuaternion(rot)
        if (ice) {
          const tip = base
            .clone()
            .multiplyScalar(1.33)
            .addScaledVector(p, -0.33 + 0.18 * ((j % 3) + 1) * Math.sin(f * Math.PI) ** 0.5)
          this.cone(base, tip, 0.038 * (1 - f * f), j % 2 ? 0x83dcff : 0xd9fcff)
        } else
          this.cone(
            base,
            base.clone().lerp(p.clone().multiplyScalar(1.055), 0.45),
            0.011 * (1 - f),
            0xe49dff,
          )
        this.fx.light.add(base, 0.11, ice ? 0x74eaff : 0xad45ff, 0.67 * (1 - f))
      }
      ring(first, ice ? r * (1 + f) : 0.57 * (1 - f) ** 2, ice ? '#abf6ff' : '#d9b8ff', 3)
      return true
    }
    if (id === 7) {
      const rot = new T.Quaternion().setFromUnitVectors(up, p)
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4
        this.fx.fire(
          new T.Vector3(r * Math.cos(a), 1, r * Math.sin(a)).applyQuaternion(rot).normalize(),
          0.75 * (1 - f * f),
          i,
        )
      }
    }
    return false
  }
}
