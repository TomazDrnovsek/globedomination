import * as T from 'three'
import {
  activeBoost,
  ANGLE,
  EDGE,
  fieldPos,
  LOCK,
  PREP,
  REACH,
  type Contact,
  type Spot,
} from '../sim/contact'
import { clamp, other, type Side } from '../sim/game'
import { sphere } from './geo'
import { jet } from './jet'
import type { World } from './world'
import { sound } from '../ui/audio'

const tau = Math.PI * 2
const tint = ['#fff5dc', '#ff5349']
export function layout(w: number, h: number) {
  const short = h < 510
  const space = short ? h - 120 : h - 285
  return {
    x: w * 0.5,
    y: h * 0.5 - (short ? 10 : 21),
    scale: Math.max(1.7, Math.min(w - 10, space) / 105),
  }
}
export class Field {
  id = -1
  private scene = new T.Scene()
  private camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 9)
  private trails: Spot[][] = [[], []]
  private jets = [0, 1].map((side) => {
    const mesh = new T.Mesh(
      jet(side as Side),
      new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0.18 }),
    )
    const shadow = new T.Mesh(
      mesh.geometry,
      new T.MeshBasicMaterial({ color: 0x06121c, transparent: true, opacity: 0.32, depthWrite: false }),
    )
    this.camera.add(mesh, shadow)
    return { mesh, shadow }
  })
  private scores = [0, 0]
  private lastTick = -1
  constructor(private world: World) {
    const planet = world.earth.earth
    const material = new T.ShaderMaterial({
      vertexShader: planet.material.vertexShader,
      fragmentShader: planet.material.fragmentShader,
      uniforms: {
        ...planet.material.uniforms,
        relief: { value: 0.52 },
        flash: { value: new T.Vector4() },
        regional: { value: 1 },
        nearby: { value: 0.78 },
      },
    })
    this.scene.add(
      new T.Mesh(planet.geometry, material),
      this.camera,
      new T.HemisphereLight(0xfff4df, 0x829dc0, 1.9),
    )
    const sun = new T.DirectionalLight(0xffedd7, 2.4)
    this.camera.add(sun)
    sun.position.set(-4, 7, 2)
  }
  render(
    b: Contact,
    t: number,
    reduce: boolean,
    side: Side,
    steering: { dx: number; dz: number } | null,
  ) {
    const { w, h, ctx: c, renderer } = this.world
    const { x: cx, y: cy, scale: k } = layout(w, h)
    const r = Math.max(360, Math.min(w, h) * 2.65, w * 0.7)
    const cam = this.camera,
      pre = b.start + PREP - t
    if (b.id !== this.id) {
      this.id = b.id
      this.trails = [[], []]
      this.scores = b.teams.map((v) => v.score)
      this.lastTick = -1
      sphere(b, cam.position).multiplyScalar(4)
      cam.lookAt(0, 0, 0)
    }
    cam.left = -cx / r
    cam.right = (w - cx) / r
    cam.top = cy / r
    cam.bottom = (cy - h) / r
    cam.updateProjectionMatrix()
    const size = clamp(k * 5.7, 16, 42)
    const positions = b.teams.map((plane, i) => {
      const p = fieldPos(plane, t)
      const { mesh, shadow } = this.jets[i]
      mesh.rotation.set(reduce ? 0 : p.bank, 0, -p.heading, 'ZYX')
      mesh.position.set((p.x * k) / r, (-p.z * k) / r, -2.62 - 0.05 * i)
      mesh.scale.setScalar(size / r)
      shadow.rotation.copy(mesh.rotation)
      shadow.position
        .copy(mesh.position)
        .add(new T.Vector3((size * 0.39) / r, (-size * 0.58) / r, -0.11))
      shadow.scale.setScalar((size * 0.88) / r)
      const trail = this.trails[i]
      if (this.lastTick !== plane.moved) {
        trail.push({ x: plane.x, z: plane.z })
        if (trail.length > 17) trail.shift()
      }
      if (plane.score > this.scores[i]) sound(i === side ? 'claim' : 'hit', plane.x / 50)
      this.scores[i] = plane.score
      return p
    })
    this.lastTick = b.teams[0].moved
    renderer.render(this.scene, cam)
    c.clearRect(0, 0, w, h)
    c.save()
    c.translate(cx, cy)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    // Flight envelope and a subtle shaded perimeter over the actual route.
    const fade = c.createRadialGradient(0, 0, k * 27, 0, 0, k * 62)
    fade.addColorStop(0, '#07162914')
    fade.addColorStop(0.64, '#05162552')
    fade.addColorStop(1, '#051625ac')
    c.fillStyle = fade
    c.fillRect(-cx, -cy, w, h)
    c.beginPath()
    c.arc(0, 0, EDGE * k, 0, tau)
    c.strokeStyle = '#ffedbd80'
    c.lineWidth = 1.25
    c.setLineDash([6, 8])
    c.stroke()
    c.setLineDash([])
    for (let i = 0; i < 32; i++) {
      c.rotate(tau / 32)
      c.fillStyle = i % 4 ? '#fbf2cc7a' : '#fff4cf'
      c.fillRect(-1, k * EDGE + 4, 2, i % 4 ? 3 : 8)
    }
    const label = (x: number, y: number, msg: string, ink: string, bg = '#111b26f0', font = 15) => {
      c.font = '700 ' + font + 'px "Barlow Condensed"'
      const width = c.measureText(msg).width + 16
      x = clamp(x, -cx + width / 2 + 3, cx - width / 2 - 3)
      c.fillStyle = bg
      c.beginPath()
      c.roundRect(x - width / 2, y - font * 0.78, width, font * 1.56, 4)
      c.fill()
      c.fillStyle = ink
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillText(msg, x, y)
    }
    for (const i of [other(side), side]) {
      const p = positions[i],
        own = side === i,
        boost = activeBoost(p, t)
      const trail = this.trails[i],
        color = tint[i]
      c.save()
      c.strokeStyle = boost ? '#ffd074' : color
      for (let j = 1; j < trail.length; j++) {
        const f = j / trail.length
        c.globalAlpha = f * f * 0.8
        c.lineWidth = (boost ? 6 : 3) * f
        c.beginPath()
        c.moveTo(trail[j - 1].x * k, trail[j - 1].z * k)
        c.lineTo(trail[j].x * k, trail[j].z * k)
        c.stroke()
      }
      c.globalAlpha = 1
      c.translate(k * p.x, k * p.z)
      // Show the requested turn immediately, even during prep or network latency.
      if (own && steering && !b.teams[side].leave) {
        c.save()
        c.rotate(Math.atan2(steering.dz, steering.dx))
        c.translate(size * 1.48, 0)
        c.beginPath()
        c.moveTo(-5, -6)
        c.lineTo(5, 0)
        c.lineTo(-5, 6)
        c.lineTo(-2, 0)
        c.closePath()
        c.strokeStyle = '#172536'
        c.lineWidth = 3
        c.stroke()
        c.fillStyle = '#ffe094'
        c.fill()
        c.restore()
      }
      c.rotate(p.heading)
      const len = k * REACH
      const locked = p.lock > 0
      const gold = own ? '#ffe096' : '#ff6957'
      const fan = c.createRadialGradient(0, 0, size * 0.9, 0, 0, len)
      fan.addColorStop(0, gold + (locked ? 'ab' : '55'))
      fan.addColorStop(1, gold + (locked ? '40' : '05'))
      c.beginPath()
      c.arc(0, 0, size * 0.91, ANGLE, -ANGLE, true)
      c.arc(0, 0, len, -ANGLE, ANGLE)
      c.closePath()
      c.fillStyle = fan
      c.fill()
      c.lineWidth = locked ? 2.3 : 1.2
      c.strokeStyle = gold + (locked ? 'ff' : own ? 'ab' : '68')
      c.stroke()
      c.lineWidth = 3
      c.beginPath()
      c.arc(0, 0, len, -ANGLE, -ANGLE + (2 * ANGLE * p.lock) / LOCK)
      c.stroke()
      // A short tail bracket shows the scoring side of the rival jet.
      if (!own) {
        c.beginPath()
        c.arc(0, 0, size * 1.35, Math.PI - 0.88, Math.PI + 0.88)
        c.lineWidth = 3
        c.strokeStyle = boost ? '#a1eaff' : '#ffe08b'
        c.stroke()
      }
      for (const wing of [-1, 1]) {
        const end = -size * (boost ? 2.5 + 0.15 * Math.sin(t * 7) : 1.24)
        const flame = c.createLinearGradient(-size * 0.88, 0, end, 0)
        flame.addColorStop(0, '#fff9c6')
        flame.addColorStop(0.35, '#ffb34e')
        flame.addColorStop(1, '#ff823500')
        c.fillStyle = flame
        c.beginPath()
        c.moveTo(-size * 0.9, wing * size * 0.07)
        c.lineTo(end, wing * size * 0.17)
        c.lineTo(-size * 0.9, wing * size * 0.27)
        c.fill()
      }
      c.restore()
      const x = p.x * k,
        y = p.z * k
      const age = t - p.tagged
      if (age >= 0 && age < 9) {
        const q = positions[other(i)]
        c.beginPath()
        c.arc(k * q.x, k * q.z, size * (1.15 + age * 0.16), 0, tau)
        c.strokeStyle = gold
        c.lineWidth = clamp(5 - age * 0.56, 0.25, 5)
        c.stroke()
        label(x, y - size - 12, '+1 TAG', gold)
      } else if (own || pre > 0) label(x, y + size + 11, own ? 'YOU' : 'RIVAL', color, '#0c1826e5', 13)
    }
    const compact = h < 510
    const scoreY = compact ? -cy + 28 : -cy + (w < 600 ? 93 : 99)
    const score = (i: Side) =>
      label(
        (i === side ? -1 : 1) * (compact ? Math.min(cx - 68, 207) : 57),
        scoreY,
        (i === side ? 'YOU    ' : 'RIVAL    ') + b.teams[i].score,
        '#fff9e0',
        i ? '#ad3525' : '#205570',
        compact ? 15 : 19,
      )
    score(side)
    score(other(side))
    if (pre > 0) label(0, -k * 23, 'GET BEHIND THEM  ·  ' + Math.ceil(pre / 10), '#ffda88')
    else if (positions[other(side)].lock > 0) label(0, -k * 31, 'BREAK AWAY', '#fff1d2', '#ad3525')
    c.restore()
  }
}
