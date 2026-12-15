import { Vector3 } from 'three'
import {
  clamp,
  dist,
  edges,
  era,
  eras,
  flight,
  HP,
  places,
  points,
  position,
  route,
  validPoint,
  type Game,
  type Point,
  type Side,
  type Order,
} from '../sim/game'
import { anchors, sphere } from '../render/geo'
import { arcOffset } from '../render/fx'
import { World } from '../render/world'
import { sound, unlock } from './audio'
export type Mode = 'move' | 'fire' | 'nuke'
const ink = '#0b1c25',
  ivory = '#fff4d8',
  red = '#ff4851',
  gold = '#ffd276',
  gray = '#cdd7cf'
const tau = 2 * Math.PI
const scratch = new Vector3()
export class Controls {
  selected = -1
  mode: Mode = 'move'
  ratio = 2
  pointer?: Point
  private start?: Point
  private task: 'orbit' | 'order' | 'pinch' | 'select' = 'orbit'
  private touch = new Map<number, Point>()
  private last = 0
  private pinch = 0
  private dragging = false
  private startNode = -1
  game?: Game
  side: Side = 0
  enabled = false
  constructor(
    public w: World,
    private send: (c: Order) => void,
    private notice: (s: string) => void,
  ) {
    const el = w.hud
    el.oncontextmenu = (e) => {
      e.preventDefault()
      this.clear()
    }
    el.onpointerdown = (e) => {
      if (e.button !== 0) return
      unlock()
      const p = { x: e.clientX, y: e.clientY }
      if (this.touch.size && this.task === 'order') return
      this.touch.set(e.pointerId, p)
      el.setPointerCapture(e.pointerId)
      w.vx = w.vy = w.zoomMomentum = 0
      w.focus = undefined
      if (this.touch.size > 1) {
        this.pinch = dist(...this.pair())
        this.task = 'pinch'
        return
      }
      this.start = p
      this.last = performance.now()
      this.dragging = false
      const i = (this.startNode = this.pick(p))
      const mine = this.game?.sites[i]?.owner === this.side
      if (this.enabled && this.game && ((this.selected >= 0 && this.mode !== 'move') || mine)) {
        this.task = 'order'
        if (this.mode === 'move' || this.selected < 0) {
          this.selected = i
          sound('tap', (p.x / w.w) * 2 - 1)
        }
        this.pointer = p
      } else this.task = this.enabled && this.game && i >= 0 ? 'select' : 'orbit'
    }
    el.onpointermove = (e) => {
      const old = this.touch.get(e.pointerId)
      if (!old || !this.start) return
      const p = { x: e.clientX, y: e.clientY },
        dx = p.x - old.x,
        dy = p.y - old.y,
        now = performance.now()
      this.touch.set(e.pointerId, p)
      if (this.task === 'pinch') {
        if (this.touch.size < 2) return
        const [a, b] = this.pair(),
          d = dist(a, b)
        if (d > 2 && this.pinch > 2) w.zoomBy(d / this.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2)
        this.pinch = d
        return
      }
      if (dist(this.start, p) > 6) this.dragging = true
      if (this.task === 'order') this.pointer = p
      else if (this.dragging) {
        w.orbit(dx, dy)
        const k = 1000 / Math.max(9, now - this.last)
        w.vx = clamp(dx * k, -1450, 1450)
        w.vy = clamp(dy * k, -1450, 1450)
      }
      this.last = now
    }
    const end = (e: PointerEvent, cancel = false) => {
      if (!this.touch.delete(e.pointerId)) return
      if (performance.now() - this.last > 78) w.vx = w.vy = 0
      const p = { x: e.clientX, y: e.clientY }
      if (!cancel && this.enabled && this.game) {
        if (this.task === 'order' && this.selected >= 0) {
          if (this.mode === 'move') {
            if (this.dragging) this.march(this.pick(p))
          } else if (this.dragging || this.startNode !== this.selected) this.shoot(p)
        } else if (this.task === 'select' && !this.dragging) this.march(this.startNode)
        else if (this.task === 'orbit' && !this.dragging) this.clear()
      }
      this.pointer = undefined
      if (!this.touch.size) this.start = undefined
    }
    el.onpointerup = (e) => end(e)
    el.onpointercancel = el.onlostpointercapture = (e) => end(e, true)
    el.onwheel = (e) => {
      e.preventDefault()
      if (!this.pointer)
        w.smoothZoom(Math.exp(clamp(-e.deltaY * 0.0017, -0.36, 0.36)), e.clientX, e.clientY)
    }
    el.ondblclick = (e) => {
      if (!this.game) w.zoomBy(1.38, e.clientX, e.clientY)
    }
  }
  pair() {
    return [...this.touch.values()] as [Point, Point]
  }
  clear() {
    this.mode = 'move'
    this.selected = -1
    this.pointer = undefined
    this.touch.clear()
    this.start = undefined
  }
  count() {
    const n = this.game?.sites[this.selected]?.units || 0
    return Math.max(0, Math.min(n - 1, Math.ceil(n * [0.25, 0.5, 0.75, 1][this.ratio])))
  }
  pick(p: Point) {
    let nearest = 24,
      idx = -1
    if (!this.game) return idx
    for (let i = 0; i < anchors.length; i++) {
      const q = this.w.project(anchors[i]),
        d = dist(q, p)
      if (q.z > 0.1 && d < nearest) {
        nearest = d
        idx = i
      }
    }
    if (idx < 0) {
      const q = this.w.hit(p.x, p.y)
      if (q) idx = this.w.earth.geo.pick(q.lon, q.lat)
    }
    return idx
  }
  march(to: number) {
    if (to < 0 || to === this.selected) return
    if (this.selected < 0) {
      this.notice('Select one of your territories')
      return
    }
    this.send({ kind: 'move', from: this.selected, to, count: this.count() })
  }
  aim(p: Point) {
    const target = this.w.target(p.x, p.y),
      from = this.selected,
      big = this.mode === 'nuke'
    const d = dist(points[from], target),
      limit = big ? 6 : eras[era(this.game!.tick)].range
    const over = d > limit
    if (over) {
      target.x = points[from].x + ((target.x - points[from].x) * limit) / d
      target.y = points[from].y + ((target.y - points[from].y) * limit) / d
    }
    return { from, p: target, big, limit, d: Math.min(d, limit), over }
  }
  shoot(p: Point) {
    const a = this.aim(p)
    if (!validPoint(a.p) || a.d < 0.18) {
      this.notice('Drag toward a target on the battlefield')
      return
    }
    this.send({ kind: 'fire', from: a.from, nuke: a.big, target: a.p })
    this.mode = 'move'
  }
  draw(t: number) {
    const { w, game: g, selected, mode } = this
    if (!g) return
    const c = w.ctx,
      pos = anchors.map((p) => w.project(p))
    const small = w.w < 600 || w.h < 540
    const end = this.pointer ? this.pick(this.pointer) : -1
    const path = selected >= 0 && mode === 'move' ? route(g, this.side, selected, end) : []
    const armyColors = [ivory, red]
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    function circle(p: Point, r: number) {
      c.beginPath()
      c.arc(p.x, p.y, r, 0, tau)
    }
    function line(a: Point, b: Point) {
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(b.x, b.y)
      c.stroke()
    }
    function tag(p: Point, s: string, bg: string = ink) {
      c.font = '700 15px "Barlow Condensed"'
      const l = c.measureText(s).width / 2 + 8
      c.fillStyle = bg
      c.beginPath()
      c.roundRect(p.x - l, p.y - 11, l * 2, 22, 4)
      c.fill()
      c.fillStyle = ivory
      c.fillText(s, p.x, p.y)
    }
    for (const [i, p] of pos.entries()) {
      if (p.z <= 0) continue
      for (const j of edges[i]) {
        const q = pos[j]
        if (j <= i || q.z < 0) continue
        const a = path.indexOf(i),
          b = path.indexOf(j)
        const lit = a >= 0 && b >= 0 && Math.abs(a - b) === 1
        c.strokeStyle = '#07161d88'
        c.lineWidth = 4
        line(p, q)
        c.strokeStyle = lit
          ? gold
          : g.sites[i].owner !== -1 && g.sites[i].owner === g.sites[j].owner
            ? armyColors[g.sites[i].owner as Side]
            : '#fff9e4b3'
        c.lineWidth = lit ? 3 : 1.55
        c.setLineDash(lit ? [] : [4, 5])
        line(p, q)
        c.setLineDash([])
      }
    }
    if (this.pointer && mode === 'move' && selected >= 0 && this.dragging) {
      c.strokeStyle = path.length ? gold : '#f9edcf70'
      c.lineWidth = 2
      line(pos[selected], this.pointer)
      tag(
        { x: this.pointer.x, y: this.pointer.y - 45 },
        path.length ? 'Send ' + this.count() : 'No route',
      )
    }
    for (const [i, p] of pos.entries()) {
      if (p.z < 0.22 || p.x < -40 || p.x > w.w + 40 || p.y < -40 || p.y > w.h + 40) continue
      const site = g.sites[i],
        { x, y } = p,
        base = site.hp > 0,
        team = site.owner
      const color = team === 0 ? ivory : team === 1 ? red : gray
      const r = (base ? 17 : 14) - (small ? 2 : 0)
      if (i === selected) {
        circle(p, r + 8)
        c.lineWidth = 3
        c.strokeStyle = gold
        c.stroke()
        circle(p, r + 11)
        c.lineWidth = 1
        c.strokeStyle = '#ffd27688'
        c.stroke()
      }
      c.save()
      c.translate(x, y)
      c.shadowColor = '#03080bf5'
      c.shadowBlur = 6
      c.shadowOffsetY = 2
      c.beginPath()
      if (team === 1) {
        const d = r * 1.29
        c.moveTo(0, -d)
        c.lineTo(d, 0)
        c.lineTo(0, d)
        c.lineTo(-d, 0)
        c.closePath()
      } else if (team === 0) c.arc(0, 0, r, 0, tau)
      else c.roundRect(-r, -r, r * 2, r * 2, 5)
      c.lineWidth = base ? 2.5 : 1.6
      c.strokeStyle = team === 1 ? '#ffc2ad' : color
      c.fillStyle = team === 1 ? '#bf1c35' : team === 0 ? ivory : '#11252dcc'
      c.fill()
      c.stroke()
      c.shadowBlur = 0
      c.shadowOffsetY = 0
      c.fillStyle = team === 0 ? ink : 'white'
      c.font = '700 ' + (small ? 16 : 19) + 'px "Barlow Condensed"'
      c.fillText(String(site.units), 0, 0)
      if (base) {
        const l = small ? 15 : 19
        c.fillStyle = ink
        c.fillRect(-l - 2, r + 4, l * 2 + 4, 7)
        c.fillStyle = color
        c.fillRect(-l, r + 6, (l * 2 * site.hp) / HP, 3)
      }
      if (w.r > 1190 || (i === selected && w.r > 500)) {
        c.globalAlpha = i === selected ? 1 : clamp((w.r - 1190) / 340, 0, 1)
        tag({ x: 0, y: r + (base ? 26 : 18) }, places[i][0] + (base ? ' · ' + site.hp + ' HP' : ''))
        c.globalAlpha = 1
      }
      if (site.stun > t) {
        c.fillStyle = gold
        c.font = 'bold 22px sans-serif'
        c.fillText('ϟ', -r - 3, -r + 2)
      }
      c.restore()
    }
    for (const m of g.armies) {
      const p = w.project(sphere(position(m, t), scratch))
      if (p.z < 0) continue
      if (m.end - t < 4 || t - m.start < 4) continue
      const next = w.project(sphere(position(m, t + 1), scratch))
      const theta = Math.atan2(next.y - p.y, next.x - p.x)
      c.save()
      c.translate(p.x + Math.cos(theta) * 11, p.y + Math.sin(theta) * 11)
      c.rotate(theta)
      c.fillStyle = armyColors[m.side]
      c.strokeStyle = ink
      c.lineWidth = 1.5
      c.beginPath()
      c.moveTo(6, 0)
      c.lineTo(-4, -5)
      c.lineTo(-2, 0)
      c.lineTo(-4, 5)
      c.closePath()
      c.stroke()
      c.fill()
      c.restore()
      tag({ x: p.x, y: p.y + 19 }, String(m.count), m.side === 1 ? '#9b182d' : ink)
    }
    // At a nadir view a vertical parabola projects to a line. Add a
    // screen-space elevation cue while retaining the two geographic endpoints.
    const trajectory = (from: number, to: Point, tint: string, progress: number, atomic = false) => {
      const a = pos[from],
        b = w.project(sphere(to, scratch))
      if (a.z < 0 || b.z < 0) return
      const offset = arcOffset(a.x - b.x, a.y - b.y, atomic)
      const mx = (a.x + b.x) * 0.5 + offset.x,
        my = (a.y + b.y) * 0.5 + offset.y
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.quadraticCurveTo(mx, my, b.x, b.y)
      c.strokeStyle = '#04121d9e'
      c.lineWidth = 3.25
      c.stroke()
      c.setLineDash(progress < 0 ? [3, 5] : [1, 6])
      c.lineWidth = 1.8
      c.strokeStyle = tint
      c.stroke()
      c.setLineDash([])
      if (progress < 0) return
      const f = clamp((progress - 0.1) / 0.9, 0, 1),
        k = 1 - f
      const x = a.x * k * k + 2 * mx * k * f + b.x * f * f,
        y = a.y * k * k + 2 * my * k * f + b.y * f * f
      c.save()
      c.translate(x, y)
      c.rotate(Math.atan2(k * (my - a.y) + f * (b.y - my), k * (mx - a.x) + f * (b.x - mx)))
      c.shadowColor = '#ff6c14'
      c.shadowBlur = 10
      c.fillStyle = '#ff7524'
      c.beginPath()
      c.moveTo(-20, 0)
      c.lineTo(0, -3)
      c.lineTo(6, 0)
      c.lineTo(0, 3)
      c.fill()
      c.fillStyle = '#fff7c0'
      c.beginPath()
      c.ellipse(1, 0, atomic ? 8 : 4, atomic ? 4 : 2, 0, 0, tau)
      c.fill()
      c.restore()
    }
    for (const m of g.shots) {
      trajectory(
        m.from,
        m.target,
        m.side === this.side ? ivory : '#ff8266',
        (t - m.start) / (m.end - m.start),
        m.nuke,
      )
      const p = w.project(sphere(m.target, scratch))
      if (p.z < 0) continue
      c.strokeStyle = m.side === this.side ? ivory : '#ff503d'
      c.lineWidth = 2
      const r = (m.nuke ? 1.13 : 0.52) * 0.28 * w.r
      circle(p, r)
      c.stroke()
      c.lineWidth = 4
      circle(p, r * clamp((m.end - t) / (m.end - m.start), 0, 1))
      c.stroke()
      if (m.nuke) tag({ x: p.x, y: p.y - 36 }, '☢ ' + ((m.end - t) / 10).toFixed(1) + 's', '#a21222')
    }
    if (this.pointer && mode !== 'move' && selected >= 0) {
      const aim = this.aim(this.pointer)
      if (!validPoint(aim.p)) return
      trajectory(selected, aim.p, gold, -1, aim.big)
      const p = w.project(sphere(aim.p, scratch))
      c.lineWidth = 2
      c.strokeStyle = gold
      circle(p, (aim.big ? 1.13 : 0.52) * 0.28 * w.r)
      c.stroke()
      line({ x: p.x - 12, y: p.y }, { x: p.x + 12, y: p.y })
      line({ x: p.x, y: p.y - 12 }, { x: p.x, y: p.y + 12 })
      tag(
        { x: clamp(p.x, 64, w.w - 64), y: p.y - 64 },
        (aim.over ? 'MAX' : Math.round((100 * aim.d) / aim.limit) + '%') +
          ' · ' +
          flight(aim.d, aim.big) / 10 +
          's',
      )
    }
  }
}
