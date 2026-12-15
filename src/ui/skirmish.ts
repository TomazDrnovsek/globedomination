import { Field } from '../render/field'
import { places } from '../render/geo'
import { reduce, type World } from '../render/world'
import { clamp, other, type Game, type Order, type Side } from '../sim/game'
import {
  airTime,
  fieldPos,
  cover,
  power,
  RADIUS,
  RELOAD,
  DASH,
  SPRINT,
  WIDTH,
  PREP,
  type Spot,
  type Contact,
} from '../sim/contact'
import { sound } from './audio'
import type { Controls } from './battle'

const el = (id: string) => document.getElementById(id)!
const btn = (id: string) => el(id) as HTMLButtonElement
const set = (id: string, v: string) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
const team = ['#fff5d9', '#ff5352'],
  gold = '#ffce6c'
const seconds = (v: number) => (Math.max(0, v) * 0.1).toFixed(1) + 's'
type Aim = { x: number; y: number; pointer: number; start: number }

export class Skirmish {
  private screen?: Field
  private aim?: Aim
  private open = 0
  private seen = 0
  private lastReport = 0
  private lastBlock = 0
  private aftermath?: { at: number; clock: number }
  private ids = ''
  private side: Side = 0
  private current?: Contact
  private game?: Game
  get active() {
    return !!this.open
  }
  constructor(
    private world: World,
    private controls: Controls,
    private send: (order: Order) => void,
    private notice: (s: string) => void,
    private resume: () => void,
  ) {
    btn('leaveField').onclick = () => this.switchTo()
    btn('retreat').onclick = () => {
      if (this.open) this.send({ kind: 'withdraw', id: this.open })
    }
    const canvas = world.hud
    const stick = el('stick')
    const stop = () => {
      this.keys.clear()
      this.stickId = -1
      this.joyX = this.joyZ = 0
      this.aim = undefined
      this.cursor = undefined
      stick.firstElementChild!.removeAttribute('style')
    }
    this.stop = stop
    window.addEventListener('blur', stop)
    const valid = [
      'KeyW',
      'KeyS',
      'KeyA',
      'KeyD',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
    ]
    document.addEventListener('keydown', (e) => {
      if (
        !this.active ||
        !this.controls.enabled ||
        !valid.includes(e.code) ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Space') this.dodge()
      else this.keys.add(e.code)
    })
    document.addEventListener('keyup', (e) => this.keys.delete(e.code))
    btn('dashState').onclick = () => this.dodge()
    stick.onpointerdown = (e) => {
      if (this.stickId >= 0) return
      this.stickId = e.pointerId
      stick.setPointerCapture(e.pointerId)
      steer(e)
    }
    const steer = (e: PointerEvent) => {
      if (e.pointerId !== this.stickId) return
      const r = stick.getBoundingClientRect()
      const x = r.y + r.height / 2 - e.clientY,
        z = e.clientX - r.x - r.width / 2
      const f = Math.max(0.31 * r.width, Math.hypot(x, z))
      this.joyX = Math.round((x / f) * 10) / 10
      this.joyZ = Math.round((z / f) * 10) / 10
      const knob = stick.firstElementChild as HTMLElement
      knob.style.transform = 'translate(' + this.joyZ * 30 + '%,' + -this.joyX * 30 + '%)'
    }
    stick.onpointermove = steer
    stick.onlostpointercapture =
      stick.onpointercancel =
      stick.onpointerup =
        (e) => {
          if (this.stickId !== e.pointerId) return
          this.stickId = -1
          this.joyX = this.joyZ = 0
          stick.firstElementChild!.removeAttribute('style')
        }
    // A stick, pointer aim and HQ can use separate fingers simultaneously.
    for (const ev of [
      'pointerdown',
      'pointermove',
      'pointerup',
      'pointercancel',
      'lostpointercapture',
    ] as const) {
      canvas.addEventListener(
        ev,
        (e) => {
          if (!this.active) return
          e.stopImmediatePropagation()
          if (!this.controls.enabled || !this.current || !this.screen || this.aftermath) return
          const id = e.pointerId
          if (ev === 'pointercancel' || ev === 'lostpointercapture') {
            if (this.aim?.pointer === id) this.aim = undefined
            return
          }
          if (ev === 'pointerdown' && e.button === 0 && !this.aim) {
            canvas.setPointerCapture(id)
            this.aim = { pointer: id, x: e.clientX, y: e.clientY, start: performance.now() }
          }
          const a = this.aim
          if (!a) {
            if (e.pointerType === 'mouse' && ev === 'pointermove')
              this.cursor = { x: e.clientX, y: e.clientY }
            return
          }
          if (id !== a.pointer) return
          a.x = e.clientX
          a.y = e.clientY
          if (ev === 'pointerup') {
            const foe = fieldPos(this.current.teams[other(this.side)], this.lastTick)
            const target = this.screen.aim(a.x, a.y, foe)
            this.aim = undefined
            if (e.pointerType === 'mouse') this.cursor = a
            this.send({ kind: 'lob', id: this.open, ...target, lift: this.charge(a) })
          }
        },
        true,
      )
    }
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.active) {
          e.preventDefault()
          e.stopImmediatePropagation()
        }
      },
      { capture: true, passive: false },
    )
  }
  private stop: () => void
  private keys = new Set<string>()
  private lastTick = 0
  private cursor?: { x: number; y: number }
  private joyX = 0
  private joyZ = 0
  private stickId = -1
  private lastRun = 0
  private lastX = 0
  private lastZ = 0
  private dodgingUntil = 0
  private charge(a: Aim) {
    return clamp((performance.now() - a.start) / 850, 0, 1)
  }
  private input() {
    const down = (key: string, arrow: string) =>
      Number(this.keys.has('Key' + key) || this.keys.has('Arrow' + arrow))
    const dir = this.side ? -1 : 1
    return {
      dx: dir * clamp(this.joyX + down('W', 'Up') - down('S', 'Down'), -1, 1),
      dz: dir * clamp(this.joyZ + down('D', 'Right') - down('A', 'Left'), -1, 1),
    }
  }
  private dodge() {
    if (!this.current || !this.game || this.aftermath || !this.controls.enabled) return
    const { dx, dz } = this.input(),
      t = this.game.tick,
      me = this.current.teams[this.side]
    if (me.leave || t < me.dash || t < this.dodgingUntil) return
    const now = fieldPos(me, t)
    this.send({ kind: 'dash', id: this.open, dx, dz: dx || dz ? dz : now.z > 0 ? -1 : 1 })
    this.dodgingUntil = t + SPRINT
    this.lastX = this.lastZ = 0
  }
  private drive(g: Game, b: Contact) {
    if (!this.controls.enabled) {
      this.stop()
      return
    }
    const t = g.tick,
      me = b.teams[this.side]
    if (me.leave || t < this.dodgingUntil || (me.sprint && t < me.moved + SPRINT)) return
    const { dx, dz } = this.input()
    const changed = this.lastX !== dx || this.lastZ !== dz
    if (!changed && (!(dx || dz) || t - this.lastRun < 7)) return
    if (t === this.lastRun && (dx || dz)) return
    this.lastRun = t
    this.lastX = dx
    this.lastZ = dz
    this.send({ kind: 'run', id: b.id, dx, dz })
  }
  reset() {
    this.seen = this.lastReport = this.lastBlock = 0
    this.game = undefined
    this.switchTo()
    this.ids = ''
    el('encounters').replaceChildren()
    el('encounters').hidden = true
  }
  switchTo(id = 0) {
    if (
      this.current &&
      this.game?.contacts.includes(this.current) &&
      !this.current.teams[this.side].leave &&
      (this.lastX || this.lastZ)
    ) {
      this.send({ kind: 'run', id: this.open, dx: 0, dz: 0 })
    }
    this.stop()
    this.cursor = undefined
    this.lastX = this.lastZ = this.dodgingUntil = this.lastRun = 0
    this.aim = undefined
    this.aftermath = undefined
    this.open = id
    this.current = this.game?.contacts.find((b) => b.id === id)
    this.controls.clear()
    this.world.vx = this.world.vy = this.world.zoomMomentum = 0
    this.world.focus = undefined
    this.ids = ''
    if (id) {
      this.resume()
      this.screen ??= new Field(this.world)
      this.screen.id = -1
      sound('move')
    }
    document.body.classList.toggle('engaged', !!id)
    el('fieldUI').hidden = !id
  }
  update(g: Game, side: Side) {
    this.game = g
    this.side = side
    if (g.result !== null) {
      if (this.open) this.switchTo()
      el('encounters').hidden = true
      return
    }
    const list = g.contacts
    const active = list.find((b) => b.id === this.open)
    if (active) this.current = active
    else if (this.open) {
      // The simulation already released both columns. Let the last impact
      // play out locally, even when the update arrived between frames.
      const report = g.reports.find((r) => r.id === this.open)
      if (!this.aftermath && this.current && report?.left.includes(0) && g.tick - report.at < 6) {
        this.aim = undefined
        this.aftermath = { at: report.at, clock: this.world.clock }
        this.current = structuredClone(this.current)
        this.current.teams.forEach((col, i) => (col.army.count = report.left[i]))
        this.current.volleys = this.current.volleys.filter((s) => s.end <= report.at)
      }
      if (!this.aftermath || this.world.clock - this.aftermath.clock >= 0.8) this.switchTo()
    }
    for (const e of g.events) {
      if (e.kind !== 'block' || e.id <= this.lastBlock) continue
      this.lastBlock = e.id
      if (g.tick - e.t < 6) {
        if (this.open) sound('block')
        this.notice(e.side === side ? 'HQ intercepted the strike' : 'Rival intercepted your strike')
      }
    }
    for (const b of list) {
      if (b.id <= this.seen) continue
      this.seen = b.id
      if (
        !this.open &&
        this.controls.enabled &&
        !this.controls.busy &&
        !this.controls.plan &&
        !this.controls.firing
      )
        this.switchTo(b.id)
    }
    if (this.current && !this.aftermath) this.drive(g, this.current)
    for (const r of g.reports) {
      if (r.seq <= this.lastReport) continue
      this.lastReport = r.seq
      if (g.tick - r.at < 8) {
        const outcome = r.advance === side ? 'Route won' : r.advance < 0 ? 'Standoff' : 'Route lost'
        this.notice(
          outcome +
            ' · ' +
            r.left[side] +
            ' ' +
            (r.advance === side ? 'advance' : 'return') +
            ' · ' +
            r.left[other(side)] +
            ' rivals left',
        )
        sound(r.advance === side ? 'claim' : 'fight')
      }
    }
    const keys = list.filter((b) => b.id !== this.open).map((b) => b.id)
    const panel = el('encounters')
    if (keys.join() !== this.ids || panel.children.length !== keys.length) {
      this.ids = keys.join()
      panel.replaceChildren(
        ...keys.map((id) => {
          const item = document.createElement('button')
          item.onclick = () => this.switchTo(id)
          return item
        }),
      )
    }
    panel.hidden = !keys.length
    keys.forEach((id, i) => {
      const b = list.find((b) => b.id === id)!,
        label =
          'Fight · ' + places[b.teams[side].back][0] + ' · ' + Math.ceil((b.end - g.tick) / 10) + 's'
      const item = panel.children[i]
      if (item.textContent !== label) item.textContent = label
    })
  }
  draw(t: number, dt: number) {
    const g = this.game,
      b = this.current,
      F = this.screen,
      w = this.world
    if (!b || !F || !g) return
    const c = w.ctx,
      side = this.side,
      foe = other(side)
    t = this.aftermath ? this.aftermath.at + 10 * (w.clock - this.aftermath.clock) : Math.min(t, b.end)
    w.clock += dt
    this.lastTick = t
    F.render(b, g, t, reduce, side)
    c.clearRect(0, 0, w.w, w.h)
    if (this.aftermath) {
      btn('retreat').disabled = btn('dashState').disabled = true
      set('fieldHint', 'Skirmish ended')
      set('contactTime', 'END')
      set('lobState', 'Fire over')
      set('dashState', 'Dodge over')
      return
    }
    const me = b.teams[side],
      cd = me.fire - g.tick,
      dash = me.dash - g.tick
    const here = fieldPos(me, t),
      enemy = fieldPos(b.teams[foe], t)
    const aiming = this.aim || this.cursor
    const target = aiming ? F.aim(aiming.x, aiming.y, enemy) : undefined
    const lift = this.aim ? this.charge(this.aim) : 0
    const flight = airTime(here, target || enemy, lift)
    const late = b.end - g.tick < flight
    set('lane', places[b.teams[0].back][0] + '  /  ' + places[b.teams[1].back][0])
    set('contactTime', seconds(b.end - g.tick))
    set('climate', F.climate + ' · ' + Math.ceil((g.limit - g.tick) / 10) + 's left in match')
    set(
      'lobState',
      cd > 0
        ? 'Fire ' + seconds(cd)
        : late
          ? 'Too late'
          : lift
            ? 'Power ' + Math.round(lift * 100) + '%'
            : 'Fire ready',
    )
    set('dashState', dash > 0 ? 'Dodge ' + seconds(dash) : 'Dodge')
    const ready = cd > 0 ? 1 - cd / RELOAD : lift || 1
    el('lobState').style.setProperty('--ready', clamp(ready, 0, 1) * 100 + '%')
    el('dashState').style.setProperty('--ready', clamp(1 - dash / DASH, 0, 1) * 100 + '%')
    btn('dashState').disabled = !!me.leave || dash > 0 || !this.controls.enabled
    const trapped = g.sites[me.back].owner !== side
    btn('retreat').disabled = !!me.leave || trapped || !this.controls.enabled
    const retreat = btn('retreat').querySelector('span')!
    const label = me.leave ? 'Leaving' : trapped ? 'Cut off' : 'Retreat'
    if (retreat.textContent !== label) retreat.textContent = label
    const touch = navigator.maxTouchPoints > 0
    const hint = me.leave
      ? 'Falling back to ' + places[me.back][0]
      : this.aim
        ? cd > 0
          ? 'Reloading · ' + seconds(cd)
          : late
            ? 'Too late to land'
            : 'Release to fire · ' +
              seconds(flight) +
              ' · up to ' +
              power(me.army.count, lift) +
              ' losses'
        : b.teams[foe].leave
          ? 'Rival withdrawing'
          : cover(here)
            ? 'In cover · Half damage'
            : touch
              ? 'Stick to move · Tap to fire · Hold for power'
              : 'WASD move   ·   Click to fire   ·   Hold for power   ·   Space dodge'
    set('fieldHint', hint)
    c.save()
    if (!reduce) c.globalAlpha = clamp((w.clock - F.zoomTime - 0.18) / 0.34, 0, 1)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineCap = 'round'
    const small = w.w < 600 || w.h < 470
    const tag = (x: number, y: number, text: string, color: string, large = false) => {
      c.font = '700 ' + (large ? (small ? 16 : 20) : small ? 13 : 15) + 'px "Barlow Condensed"'
      const width = c.measureText(text).width + 18
      x = clamp(x, width / 2 + 3, w.w - width / 2 - 3)
      c.fillStyle = '#06141ded'
      c.beginPath()
      c.roundRect(x - width / 2, y - (large ? 14 : 11), width, large ? 28 : 22, 4)
      c.fill()
      c.fillStyle = color
      c.fillText(text, x, y)
    }
    const loop = (p: Spot, color: string, r: number, fill = false) => {
      c.beginPath()
      for (let j = 0; j <= 48; j++) {
        const a = (j * Math.PI) / 24
        const q = F.project(p.x + r * Math.cos(a), p.z + r * Math.sin(a), 0.13)
        c.lineTo(q.x, q.y)
      }
      if (fill) {
        c.fillStyle = color + '24'
        c.fill()
      }
      c.lineWidth = 1.6
      c.strokeStyle = color
      c.stroke()
    }
    // Project the same world-space bounds and safety pockets used by the simulation.
    for (const s of [0, 1] as const) {
      const dir = s ? -1 : 1
      const back = s ? 90 : 10,
        front = s ? 58 : 42
      c.setLineDash([6, 8])
      c.strokeStyle = team[s] + '75'
      c.lineWidth = 1.5
      c.beginPath()
      for (const [x, z] of [
        [back, -WIDTH],
        [front, -WIDTH],
        [front, WIDTH],
        [back, WIDTH],
        [back, -WIDTH],
      ]) {
        const q = F.project(x, z, 0.12)
        c.lineTo(q.x, q.y)
      }
      c.stroke()
      c.setLineDash([])
      if (s !== side) continue
      for (const z of [-11, 11]) {
        const pocket = { x: back + 6 * dir, z }

        if (s === side && !cover(here)) {
          const q = F.project(pocket.x, z)
          if (q.x > 23 && q.x < w.w - 23 && q.y < w.h - 50 && w.h >= 490 && (!touch || q.x > 120))
            tag(q.x, Math.min(q.y, w.h - 143), 'COVER', '#9afaff')
        }
      }
    }
    const arc = (from: Spot, to: Spot, lift: number, color: string, progress: number) => {
      const peak = 5 + 9 * lift
      const at = (p: number) =>
        F.project(
          from.x + (to.x - from.x) * p,
          from.z + (to.z - from.z) * p,
          5.6 * (1 - p) + 4 * p * (1 - p) * peak,
        )
      const draw = (first: number, last: number) => {
        c.beginPath()
        for (let i = 0; i <= 26; i++) {
          const q = at(first + (last - first) * (i / 26))
          c.lineTo(q.x, q.y)
        }
        c.stroke()
      }
      c.strokeStyle = '#04121d70'
      c.lineWidth = 3
      draw(0, 1)
      c.setLineDash(progress < 0 ? [6, 6] : [3, 7])
      c.strokeStyle = color
      c.lineWidth = 1.8
      draw(0, 1)
      c.setLineDash([])
      loop(to, color, RADIUS, progress >= 0)
      if (progress >= 0) {
        const q = at(progress)
        c.shadowBlur = 10
        c.shadowColor = '#ff6c14'
        c.lineWidth = 4
        c.strokeStyle = '#ff782a'
        draw(Math.max(0, progress - 0.18), progress)
        c.fillStyle = '#fff4ae'
        c.beginPath()
        c.arc(q.x, q.y, 5.2, 0, Math.PI * 2)
        c.fill()
        c.shadowBlur = 0
      }
    }
    for (const s of b.volleys) {
      const pt = F.project(s.x, s.z)
      if (t < s.end) {
        arc(s.from, s, s.lift, team[s.side], clamp((t - s.start) / (s.end - s.start), 0, 1))
        tag(pt.x, pt.y + 18, seconds(s.end - t), team[s.side])
      } else if (t < s.end + 11 && s.loss !== undefined) {
        tag(
          pt.x,
          pt.y - 20 - 2.8 * (t - s.end),
          s.loss ? '−' + s.loss + (s.protected ? ' COVER' : '') : 'MISS',
          gold,
          true,
        )
      }
    }
    if (target && !me.leave) {
      const pt = F.project(target.x, target.z)
      const color = cd > 0 ? '#d1d1c5' : gold
      if (this.aim || cd <= 0) arc(here, target, lift, color, -1)
      c.lineWidth = 2
      c.strokeStyle = color
      c.beginPath()
      c.arc(pt.x, pt.y, 9, 0, Math.PI * 2)
      c.stroke()
      for (const d of [-1, 1]) {
        c.beginPath()
        c.moveTo(pt.x + 5 * d, pt.y)
        c.lineTo(pt.x + 15 * d, pt.y)
        c.moveTo(pt.x, pt.y + 5 * d)
        c.lineTo(pt.x, pt.y + 15 * d)
        c.stroke()
      }
    }
    for (const s of [0, 1] as const) {
      const at = s === side ? here : enemy,
        pt = F.project(at.x, at.z, 7.6)
      const color = team[s]
      const y = s === side ? F.project(at.x, at.z).y + 21 : pt.y - 19
      const label =
        (s ? '◆ ' : '● ') +
        (s === side ? 'YOU  ' : 'RIVAL  ') +
        b.teams[s].army.count +
        (cover(at) ? '  ▰' : '')
      tag(pt.x, clamp(y, small ? 78 : 99, w.h - (small ? 91 : 110)), label, color, true)
      if (s !== side) {
        c.fillStyle = color
        c.beginPath()
        c.moveTo(pt.x - 5, y + 15)
        c.lineTo(pt.x + 5, y + 15)
        c.lineTo(pt.x, y + 21)
        c.fill()
      }
    }
    if (g.tick < b.start + PREP)
      tag(w.w / 2, w.h * 0.5, 'CONTACT  /  ' + Math.ceil((b.start + PREP - g.tick) / 10), gold, true)
    c.restore()
  }
}
