import { crossing } from '../sim/terrain'
import { Vector3 } from 'three'
import {
  clamp,
  blastRadius,
  baseLoss,
  dist,
  RANGE,
  AIR_CAP,
  travel,
  guard,
  other,
  flight,
  interpolate,
  HP,
  points,
  position,
  route,
  validPoint,
  type Game,
  type Point,
  type Side,
  type Order,
} from '../sim/game'
import { fronts } from '../sim/fronts'
import { anchors, sphere, places, ll } from '../render/geo'
import { siteBadge, separateBadges } from '../render/sites'
import { arcOffset } from '../render/fx'
import { World, reduce } from '../render/world'
import { sound, unlock } from './audio'
export type Mode = 'move' | 'fire' | 'nuke' | 'air' | 'fort'
const ink = '#0b1c25',
  ivory = '#fff4d8',
  red = '#ff4851',
  gold = '#ffd276',
  gray = '#cdd7cf'
const tau = 2 * Math.PI
const scratch = new Vector3()
export class Controls {
  selected = -1
  destination = -1
  inspect = -1
  get busy() {
    return this.touch.size > 0
  }
  get firing() {
    return this.mode === 'fire' || this.mode === 'nuke'
  }
  get plan() {
    return this.selected >= 0 && (this.mode === 'fort' || this.destination >= 0)
  }
  change(mode: Mode) {
    this.mode = mode
    if (this.selected >= 0) this.inspect = -1
    this.destination = -1
    this.pointer = this.hover = undefined
  }
  select(i: number) {
    this.selected = i
    this.destination = -1
    this.inspect = -1
    if (this.mode === 'fort') this.change('move')
  }
  focus(i: number) {
    this.w.seek({
      ...ll(anchors[i]),
      zoom: Math.max(this.w.zoom, Math.min(5, 2050 / (this.w.r / this.w.zoom))),
    })
  }
  choose(i: number) {
    const g = this.game
    if (!g || !this.enabled) return
    if (this.selected < 0) {
      if (g.sites[i].owner === this.side) this.select(i)
      else this.inspect = i
    } else if (this.firing) {
      const nuke = this.mode === 'nuke'
      if (i !== this.selected && (nuke || dist(points[i], points[this.selected]) <= RANGE))
        this.send({ kind: 'fire', from: this.selected, nuke, target: points[i] })
      else this.notice('Choose a different site within range')
    } else if (this.selected === i) this.clear()
    else this.march(i)
  }
  reachable(i: number) {
    const g = this.game
    if (!g || this.selected < 0 || this.selected === i || this.firing || this.mode === 'fort')
      return false
    const origin = g.sites[this.selected]
    if (origin.stun > g.tick || origin.units < 2 || (this.mode === 'air' && !origin.supplied))
      return false
    return this.mode === 'air'
      ? g.sites[i].owner !== other(this.side)
      : route(g, this.side, this.selected, i).length > 0
  }
  moveIssue() {
    const g = this.game,
      i = this.selected
    if (!g || i < 0 || this.mode !== 'move') return ''
    const site = g.sites[i],
      name = places[i][0]
    if (site.stun > g.tick) return name + ' suppressed · ' + Math.ceil((site.stun - g.tick) / 10) + 's'
    if (site.units < 2) return name + ' needs its last defender · Select another site'
    if (g.players[this.side].move > g.tick)
      return name + ' regrouping · ' + ((g.players[this.side].move - g.tick) / 10).toFixed(1) + 's'
    if (this.inspect >= 0 && !this.reachable(this.inspect))
      return 'No route to ' + places[this.inspect][0] + ' · Take a linked site first'
    return ''
  }
  get path() {
    const g = this.game
    if (!g || this.selected < 0 || this.destination < 0) return []
    return this.mode === 'air'
      ? [this.selected, this.destination]
      : route(g, this.side, this.selected, this.destination)
  }
  summary() {
    const g = this.game!,
      i = this.selected,
      j = this.destination
    if (this.mode === 'fort') {
      const site = g.sites[i]
      if (site.fort) return 'Protected · ' + site.fort + ' armor remaining'
      if (!site.supplied) return 'Cut off · reconnect to a base'
      if (site.units < 3) return 'Need 3 troops to fortify'
      if (site.stun > g.tick) return 'Suppressed · ' + Math.ceil((site.stun - g.tick) / 10) + 's'
    }
    if (this.mode === 'fort') return 'Instant · ' + places[i][0] + ' · −2 troops / +9 armor'
    if (!this.path.length) return 'Route cut · choose another target'
    const s = g.sites[j],
      type = fronts[g.front].terrain[j],
      n = this.count()
    const sec = (travel(g, this.path, n, this.mode === 'air').at(-1)! - g.tick) / 10
    const dit =
      s.owner === this.side
        ? s.supplied && this.mode !== 'air'
          ? 'reinforce −30%'
          : 'reinforce'
        : s.units + s.fort + guard(g, j) + ' defense'
    const left = g.sites[i].units - n
    const path = this.path
    const belt =
      this.mode === 'air'
        ? ''
        : path
            .slice(1)
            .map((v, k) => crossing(g.front, path[k], v).belt)
            .find(Boolean)
    return (
      places[j][0] +
      ' · ' +
      (belt ? belt + ' pass' : type) +
      ' · ' +
      dit +
      ' · ' +
      sec.toFixed(1) +
      's · leave ' +
      left
    )
  }
  confirm() {
    if (!this.enabled || !this.plan) return
    if (this.mode === 'fort') this.send({ kind: 'fort', from: this.selected })
    else if (this.path.length)
      this.send({
        kind: 'move',
        from: this.selected,
        to: this.destination,
        count: this.count(),
        air: this.mode === 'air',
      })
  }
  mode: Mode = 'move'
  ratio = 2
  hover?: Point
  pointer?: Point
  private start?: Point
  private task: 'orbit' | 'order' | 'pinch' | 'select' = 'orbit'
  private touch = new Map<number, Point>()
  private last = 0
  private dockTop = Infinity
  private pinch = 0
  private dragging = false
  private startNode = -1
  private retap = false
  game?: Game
  side: Side = 0
  enabled = false
  constructor(
    public w: World,
    private send: (c: Order) => void,
    private notice: (s: string) => void,
  ) {
    const dock = document.getElementById('commands')!
    const measure = () => {
      this.dockTop = dock.getBoundingClientRect().top
    }
    new ResizeObserver(measure).observe(dock)
    addEventListener('resize', measure)
    const el = w.hud
    el.oncontextmenu = (e) => {
      e.preventDefault()
      this.clear()
    }
    el.onpointerdown = (e) => {
      if (e.button !== 0) return
      unlock()
      const p = { x: e.clientX, y: e.clientY }
      if (this.touch.size && this.task === 'order' && (this.dragging || this.firing)) return
      this.touch.set(e.pointerId, p)
      el.setPointerCapture(e.pointerId)
      w.vx = w.vy = w.zoomMomentum = 0
      w.focus = undefined
      w.opening = false
      if (this.touch.size > 1) {
        this.pointer = undefined
        this.pinch = dist(...this.pair())
        this.task = 'pinch'
        return
      }
      this.start = p
      this.last = performance.now()
      this.dragging = false
      const hit = this.siteHit(p)
      const i = (this.startNode = hit >= 0 ? hit : this.landHit(p))
      this.retap = i >= 0 && i === this.selected
      const mine = hit >= 0 && this.game?.sites[hit].owner === this.side
      if (this.enabled && this.game && ((this.selected >= 0 && this.firing) || mine)) {
        this.task = 'order'
        if (!this.firing || this.selected < 0) {
          if (this.selected < 0 || !mine || this.selected === i) this.select(i)
          sound('tap', (p.x / w.w) * 2 - 1)
        }
        this.pointer = p
      } else this.task = this.enabled && this.game && i >= 0 ? 'select' : 'orbit'
    }
    el.onpointermove = (e) => {
      const old = this.touch.get(e.pointerId)
      if (!old || !this.start) {
        if (this.enabled && this.firing && e.pointerType === 'mouse')
          this.hover = { x: e.clientX, y: e.clientY }
        return
      }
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
          if (!this.firing) {
            if (this.dragging) {
              if (this.startNode >= 0 && this.game.sites[this.startNode].owner === this.side)
                this.select(this.startNode)
              this.march(this.pick(p))
            } else if (this.retap) this.clear()
            else if (this.startNode !== this.selected) this.march(this.startNode)
          } else if (this.dragging || this.startNode !== this.selected) this.shoot(p)
        } else if (this.task === 'select' && !this.dragging) this.choose(this.startNode)
        else if (this.task === 'orbit' && !this.dragging) this.clear()
      }
      this.pointer = undefined
      if (!this.touch.size) this.start = undefined
    }
    el.onpointerleave = () => {
      this.hover = undefined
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
    this.selected = this.inspect = this.destination = -1
    this.pointer = undefined
    this.hover = undefined
    this.touch.clear()
    this.start = undefined
  }
  count() {
    const n = this.game?.sites[this.selected]?.units || 0
    return Math.max(
      0,
      Math.min(
        this.mode === 'air' ? AIR_CAP : Infinity,
        n - 1,
        Math.ceil(n * [0.25, 0.5, 0.75, 1][this.ratio]),
      ),
    )
  }
  private badges: Point[] = []
  private siteHit(p: Point, badgeOnly = false) {
    if (!this.game) return -1
    let nearest = Infinity,
      idx = -1
    for (const [i, center] of this.badges.entries()) {
      const site = this.w.projectedSites[i]
      if (site.z < 0.22) continue
      // The visible badge has priority where it overlaps another model.
      const badge = dist(center, p)
      if (badge < (site.base ? 18 : 14)) return i
      if (badgeOnly) continue
      const model = dist(site, p)
      const d = Math.min(model, badge)
      if (d < nearest && (badge < 24 || model < Math.max(24, site.size * 0.85))) {
        nearest = d
        idx = i
      }
    }
    return idx
  }
  private landHit(p: Point) {
    if (!this.game) return -1
    const q = this.w.hit(p.x, p.y)
    return q ? this.w.earth.geo.pick(q.lon, q.lat) : -1
  }
  pick(p: Point) {
    const hit = this.siteHit(p)
    return hit >= 0 ? hit : this.landHit(p)
  }
  march(to: number) {
    if (to < 0 || to === this.selected) return
    if (this.selected < 0) {
      this.inspect = to
      return
    }
    const g = this.game!
    if (this.mode === 'fort') this.change('move')
    if (this.mode === 'air' && g.sites[to].owner === other(this.side)) {
      this.notice('Fly to a neutral or friendly site')
      return
    }
    if (this.mode === 'move' && g.sites[this.selected].units < 2) {
      if (g.sites[to].owner === this.side) this.select(to)
      else this.notice(this.moveIssue())
      return
    }
    if (this.mode === 'move' && !route(g, this.side, this.selected, to).length) {
      if (g.sites[to].owner === this.side) {
        this.select(to)
        return
      }
      this.inspect = to
      this.notice(
        g.sites[to].owner === other(this.side)
          ? 'Capture a linked site first'
          : 'No route · try Airlift',
      )
      return
    }
    this.destination = to
    this.inspect = -1
    sound('tap')
  }
  aim(p: Point) {
    const hit = this.siteHit(p, true)
    const target = hit >= 0 ? { ...points[hit] } : this.w.target(p.x, p.y),
      from = this.selected,
      big = this.mode === 'nuke'
    const d = dist(points[from], target),
      limit = big ? 6 : RANGE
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
    const { edges, terrain } = fronts[g.front]
    const c = w.ctx,
      pos = w.projectedSites
    const small = w.w < 600 || w.h < 540
    const dockTop = this.dockTop
    this.badges = pos.map((site) => siteBadge(site, w.r, dockTop, w.w))
    separateBadges(pos, this.badges, w.w, dockTop)
    const end = this.pointer ? this.pick(this.pointer) : this.destination
    const path = selected >= 0 && mode === 'move' ? route(g, this.side, selected, end) : []
    const armyColors = [ivory, red]
    // Keep route strokes on the projected surface at close zoom.
    function link(i: number, j: number) {
      c.beginPath()
      c.moveTo(pos[i].x, pos[i].y)
      const steps = w.zoom < 1.1 ? 4 : 12
      for (let n = 1; n < steps; n++) {
        const point = w.project(sphere(interpolate(points[i], points[j], n / steps), scratch))
        c.lineTo(point.x, point.y)
      }
      c.lineTo(pos[j].x, pos[j].y)
      c.stroke()
    }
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
      c.moveTo(p.x - l + 5, p.y - 11)
      c.lineTo(p.x + l, p.y - 11)
      c.lineTo(p.x + l - 5, p.y + 11)
      c.lineTo(p.x - l, p.y + 11)
      c.closePath()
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
        const zoomFade = clamp((w.zoom - 1.1) * 0.92, 0, 1)
        c.globalAlpha = lit ? 1 : 1 - 0.55 * zoomFade
        c.strokeStyle = '#07161d88'
        c.lineWidth = 4
        link(i, j)
        c.strokeStyle = lit
          ? gold
          : g.sites[i].owner !== -1 && g.sites[i].owner === g.sites[j].owner
            ? armyColors[g.sites[i].owner as Side]
            : '#fff9e4b3'
        c.lineWidth = lit ? 3 : 1.55
        c.setLineDash(lit ? [] : [4, 5])
        link(i, j)
        c.setLineDash([])
        c.globalAlpha = 1
      }
    }
    if (
      mode === 'air' &&
      selected >= 0 &&
      this.destination >= 0 &&
      pos[selected].z > 0 &&
      pos[this.destination].z > 0
    ) {
      c.strokeStyle = gold
      c.lineWidth = 2.5
      c.setLineDash([8, 5])
      line(pos[selected], pos[this.destination])
      c.setLineDash([])
    }
    // The route layer sits above WebGL. Clear its strokes over the buildings.
    c.globalCompositeOperation = 'destination-out'
    c.fillStyle = 'black'
    for (const p of pos) {
      if (p.z < 0.22) continue
      circle(p, p.size * 0.74)
      c.fill()
    }
    c.globalCompositeOperation = 'source-over'
    if (this.pointer && mode === 'move' && selected >= 0 && this.dragging) {
      c.strokeStyle = path.length ? gold : '#f9edcf70'
      c.lineWidth = 2
      line(pos[selected], this.pointer)
      tag(
        { x: this.pointer.x, y: this.pointer.y - 45 },
        path.length ? 'Send ' + this.count() : 'No route',
      )
    }
    for (const [i, model] of pos.entries()) {
      const p = this.badges[i]
      if (model.z < 0.22 || p.x < -40 || p.x > w.w + 40 || p.y < -40 || p.y > w.h + 40) continue
      const site = g.sites[i],
        { x, y } = p,
        base = site.hp > 0,
        team = site.owner
      const color = team === 0 ? ivory : team === 1 ? red : gray
      const r = (base ? 17 : 14) - (small ? 2 : 0) + (selected === i ? 4 : 0)
      if (this.destination < 0 && this.reachable(i)) {
        circle(p, r + 6)
        c.lineWidth = 5
        c.strokeStyle = '#1f181a99'
        c.stroke()
        c.strokeStyle = gold
        c.lineWidth = 2.8
        c.setLineDash([9, 4])
        c.stroke()
        c.setLineDash([])
      }
      if (i === selected) {
        const pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(w.clock * 5)
        circle(p, r + 12 + pulse * 5)
        c.fillStyle = '#ffb33142'
        c.fill()
        c.strokeStyle = '#febb3a'
        c.lineWidth = 2
        c.stroke()
        circle(p, r + 7)
        c.lineWidth = 8
        c.strokeStyle = ink
        c.stroke()
        c.fillStyle = gold
        c.beginPath()
        c.moveTo(x, y - r - 11)
        c.lineTo(x - 9, y - r - 23)
        c.lineTo(x + 9, y - r - 23)
        c.closePath()
        c.lineWidth = 2
        c.stroke()
        c.fill()
      }
      if (i === selected || i === this.destination || i === this.inspect) {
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
      const face = c.createLinearGradient(0, -r, 0, r)
      const [top, bottom] =
        i === selected
          ? ['#fff0af', gold]
          : team === 1
            ? ['#ef4e39', '#90152e']
            : team === 0
              ? ['#fffef2', '#efdbb3']
              : ['#2b505b', '#0a2230']
      face.addColorStop(0, top)
      face.addColorStop(1, bottom)
      c.fillStyle = face
      c.fill()
      c.stroke()
      c.shadowBlur = 0
      c.shadowOffsetY = 0
      c.fillStyle = i === selected || team === 0 ? ink : 'white'
      c.font = '700 ' + (small ? 16 : 19) + 'px "Barlow Condensed"'
      c.fillText(String(site.units), 0, 0)
      if (base) {
        const l = small ? 15 : 19
        c.fillStyle = ink
        c.fillRect(-l - 2, r + 4, l * 2 + 4, 7)
        c.fillStyle = color
        c.fillRect(-l, r + 6, (l * 2 * site.hp) / HP, 3)
      }
      const name = w.zoom > 1.55 || i === selected || this.inspect === i
      const type = terrain[i]
      const text =
        team >= 0 && !site.supplied
          ? 'CUT OFF'
          : site.fort
            ? '+' + site.fort + ' cover'
            : base
              ? name
                ? site.hp + ' HP'
                : ''
              : type
      if (i === 7 && (selected < 0 || (mode !== 'move' && mode !== 'air'))) {
        c.strokeStyle = gold
        c.lineWidth = 2
        circle({ x: 0, y: 0 }, r + 5)
        c.stroke()
      }
      if (name || (text && (!small || w.zoom > 1.26 || site.fort || (!site.supplied && team >= 0)))) {
        const below = r + (base ? 26 : 18)
        const caption = (name ? places[i][0] + ' · ' : '') + text
        // At the southern edge, tuck a label beside its token above the command bar.
        const lateral = y + below + 12 > dockTop
        const half = c.measureText(caption).width / 2
        const left =
          x + r + 15 + 2 * half > w.w ||
          (x < model.x && x > r + 15 + 2 * half) ||
          (x === model.x && x > w.cx)
        const dx = (left ? -1 : 1) * (r + 15 + half)
        tag(
          lateral ? { x: dx, y: 0 } : { x: 0, y: below },
          caption,
          team >= 0 && !site.supplied ? '#aa3926' : type === 'Relay' ? '#83501a' : '#071822e3',
        )
      }
      if (site.stun > t) {
        c.fillStyle = gold
        c.font = 'bold 22px sans-serif'
        c.fillText('ϟ', -r - 3, -r + 2)
      }
      c.restore()
    }
    for (const b of g.contacts) {
      const p = w.project(sphere(b, scratch))
      if (p.z <= 0) continue
      tag(p, b.teams[0].army.count + '  ⚔  ' + b.teams[1].army.count, '#963e28')
    }
    for (const m of g.armies) {
      const p = w.project(sphere(position(m, t), scratch))
      if (p.z < 0) continue
      if (m.end - t < 4 || t - m.start < 4) continue
      const next = w.project(sphere(position(m, t + 1), scratch))
      const theta = Math.atan2(next.y - p.y, next.x - p.x)
      const offset = clamp((w.r - 720) * 0.014, 0, 51)
      c.save()
      c.translate(p.x + Math.cos(theta) * (11 + offset), p.y + Math.sin(theta) * (11 + offset))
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
      tag(
        { x: p.x, y: p.y + 21 + offset },
        (m.air ? '✈ ' : m.returning ? '↩ ' : '') +
          m.count +
          (w.zoom > 1.5 ? ' · ' + Math.ceil(Math.max(0, m.end - t) / 10) + 's' : ''),
        m.side === 1 ? '#9b182d' : ink,
      )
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
    // Keep an undistorted sight. Scale its area with projected local spacing.
    // The target callout below checks the actual hit list in board coordinates.
    function zone(center: Point, big: boolean, fraction = 1, fill = false) {
      const r = blastRadius(big)
      const p = w.project(sphere(center, scratch))
      const h = w.project(sphere({ x: center.x + r, y: center.y }, scratch))
      const v = w.project(sphere({ x: center.x, y: center.y + r }, scratch))
      const size = Math.sqrt(Math.abs((h.x - p.x) * (v.y - p.y) - (h.y - p.y) * (v.x - p.x)))
      circle(p, Math.max(19, size) * fraction)
      if (fill) {
        c.fillStyle = '#ffae381c'
        c.fill()
      }
      c.stroke()
    }
    for (const e of g.events) {
      if (!e.losses || t - e.t > 23 || t < e.t) continue
      const p = w.project(sphere(e, scratch))
      if (p.z <= 0) continue
      const hits = [
        e.losses[other(this.side)] ? 'Rival −' + e.losses[other(this.side)] : '',
        e.losses[this.side] ? 'Yours −' + e.losses[this.side] : '',
        e.losses[2] ? 'Neutral −' + e.losses[2] : '',
        e.structural?.[other(this.side)] ? 'Rival base −' + e.structural[other(this.side)] + ' HP' : '',
        e.structural?.[this.side] ? 'Own base −' + e.structural[this.side] + ' HP' : '',
        e.cover ? 'Armor −' + e.cover : '',
      ].filter(Boolean)
      c.globalAlpha = clamp((23 - t + e.t) / 6, 0, 1)
      tag(
        { x: p.x, y: p.y - 35 - (t - e.t) * 1.3 },
        hits.join(' · ') || 'No losses',
        e.losses[this.side] ? '#8f221e' : ink,
      )
      c.globalAlpha = 1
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
      zone(m.target, m.nuke)
      c.lineWidth = 3
      zone(m.target, m.nuke, clamp((m.end - t) / (m.end - m.start), 0, 1))
      if (m.nuke) tag({ x: p.x, y: p.y - 36 }, '☢ ' + ((m.end - t) / 10).toFixed(1) + 's', '#a21222')
    }
    const pointer = this.pointer || this.hover
    if (pointer && this.firing && selected >= 0) {
      const aim = this.aim(pointer)
      if (!validPoint(aim.p)) return
      trajectory(selected, aim.p, gold, -1, aim.big)
      const p = w.project(sphere(aim.p, scratch))
      c.lineWidth = 2
      c.strokeStyle = gold
      zone(aim.p, aim.big, 1, true)
      const eta = flight(aim.d, aim.big)
      const inside = (at: Point) => dist(at, aim.p) < blastRadius(aim.big)
      const sites = g.sites.filter((_, i) => inside(points[i]))
      const troops = g.armies.filter((m) => !m.air && inside(position(m, g.tick + eta)))
      const contact = g.contacts.some((b) => inside(b))
      const friendly =
        contact || troops.some((m) => m.side === this.side) || sites.some((s) => s.owner === this.side)
      const hp = g.sites.reduce((v, s, i) => v + baseLoss(s.hp, dist(points[i], aim.p), aim.big), 0)
      const targets = [
        hp ? 'Base −' + hp + ' HP' : sites.length ? 'Garrison' : '',
        troops.length ? 'Squad' : '',
        contact ? 'Barrage' : '',
      ].filter(Boolean)
      for (let i = 0; i < points.length; i++) {
        if (!inside(points[i])) continue
        circle(pos[i], g.sites[i].hp ? 25 : 20)
        c.stroke()
      }
      for (const m of troops) {
        const at = w.project(sphere(position(m, g.tick + eta), scratch))
        circle(at, 9)
        c.stroke()
      }
      const what = (targets.join(' + ') || 'Empty ground') + (friendly ? ' · Friendly fire' : '')
      tag(
        { x: clamp(p.x, 102, w.w - 102), y: Math.max(106, p.y - 55) },
        what,
        friendly ? '#962b25' : targets.length ? ink : '#82451c',
      )
      line({ x: p.x - 12, y: p.y }, { x: p.x + 12, y: p.y })
      line({ x: p.x, y: p.y - 12 }, { x: p.x, y: p.y + 12 })
      tag(
        { x: clamp(p.x, 64, w.w - 64), y: Math.max(81, p.y - 80) },
        (aim.over ? 'MAX' : Math.round((100 * aim.d) / aim.limit) + '%') +
          ' · ' +
          flight(aim.d, aim.big) / 10 +
          's',
      )
    }
  }
}
