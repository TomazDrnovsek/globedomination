import { Field } from '../render/field'
import { places } from '../render/geo'
import { reduce, type World } from '../render/world'
import { clamp, other, type Game, type Order, type Side } from '../sim/game'
import {
  penalty,
  fieldPos,
  activeBoost,
  DASH,
  SPRINT,
  PREP,
  MAG,
  GRENADE,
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

export class Skirmish {
  private screen?: Field
  private pointer?: { id: number; x: number; y: number }
  private open = 0
  private seen = 0
  private lastReport = 0
  private lastBlock = 0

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
      this.tap = this.toss = false
      this.stickId = -1
      this.joyX = this.joyZ = 0
      this.pointer = undefined

      stick.firstElementChild!.removeAttribute('style')
    }
    this.stop = stop
    window.addEventListener('blur', stop)
    window.addEventListener('resize', () => {
      stop()
      this.aimX = window.innerWidth * 0.5
      this.aimY = window.innerHeight * 0.5
    })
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
      'KeyG',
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
      if (e.code === 'Space') this.boost()
      else if (e.code === 'KeyG') this.toss = true
      else this.keys.add(e.code)
    })
    document.addEventListener('keyup', (e) => this.keys.delete(e.code))
    // A second finger does not generate a click while the stick is held.
    for (const id of ['dashState', 'grenade']) {
      const press = () => {
        if (id === 'grenade') this.toss = true
        else this.boost()
      }
      btn(id).onpointerdown = (e) => {
        if (e.button === 0 && !btn(id).disabled) press()
      }
      btn(id).onclick = (e) => {
        if (e.detail === 0) press()
      }
    }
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
    canvas.addEventListener('contextmenu', (e) => {
      if (this.active) e.preventDefault()
    })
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
          if (!this.controls.enabled) return
          if (ev === 'pointerdown' || ev === 'pointermove') {
            const { w, h } = this.world
            if (e.pointerType !== 'touch') {
              this.aimX = e.clientX
              this.aimY = e.clientY
            } else if (this.pointer?.id === e.pointerId) {
              // Relative aiming leaves the opponent visible over the thumb.
              this.aimX = clamp(this.aimX + 1.25 * (e.clientX - this.pointer.x), 0, w)
              this.aimY = clamp(this.aimY + 1.25 * (e.clientY - this.pointer.y), 0, h)
              this.pointer.x = e.clientX
              this.pointer.y = e.clientY
            }
            if (ev === 'pointerdown') {
              if (e.button === 2) this.toss = true
              if (e.button === 0 && !this.pointer) {
                canvas.setPointerCapture(e.pointerId)
                this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
                this.tap = true
              }
            }
          } else if (e.pointerId === this.pointer?.id) this.pointer = undefined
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
  private aimX = 0
  private aimY = 0
  private roundAt = 0
  private throwAt = 0
  private tap = false
  private toss = false

  private joyX = 0
  private joyZ = 0
  private stickId = -1
  private lastRun = 0
  private lastX = 0
  private lastZ = 0
  private boostUntil = 0
  private input() {
    const down = (key: string, arrow: string) =>
      Number(this.keys.has('Key' + key) || this.keys.has('Arrow' + arrow))
    const dir = this.side ? -1 : 1
    const dx = dir * clamp(this.joyX + down('W', 'Up') - down('S', 'Down'), -1, 1)
    const dz = dir * clamp(this.joyZ + down('D', 'Right') - down('A', 'Left'), -1, 1)
    return { dx, dz }
  }
  private boost() {
    if (!this.current || !this.game || !this.controls.enabled) return
    const t = this.game.tick,
      me = this.current.teams[this.side]
    if (me.leave || t < me.dash || t < this.boostUntil) return
    let { dx, dz } = this.input()
    if (!dx && !dz) {
      const now = fieldPos(me, t)
      dz = now.z > 0 ? -1 : now.z < 0 ? 1 : this.side ? -1 : 1
    }
    this.send({ kind: 'dash', id: this.open, dx, dz })
    this.boostUntil = t + SPRINT
    this.lastX = this.lastZ = 0
  }
  private drive(g: Game, b: Contact) {
    if (!this.controls.enabled) {
      this.stop()
      return
    }
    const t = g.tick,
      me = b.teams[this.side]
    if (me.leave || t < this.boostUntil || activeBoost(me, t)) {
      this.lastX = this.lastZ = 0
      return
    }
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
    if (this.screen) this.screen.id = -1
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
      !activeBoost(this.current.teams[this.side], this.game.tick) &&
      (this.lastX || this.lastZ)
    ) {
      this.send({ kind: 'run', id: this.open, dx: 0, dz: 0 })
    }
    this.stop()

    this.lastX = this.lastZ = this.boostUntil = this.lastRun = 0
    this.pointer = undefined

    this.roundAt = this.throwAt = 0
    this.aimX = this.world.w / 2
    this.aimY = this.world.h / 2
    this.open = id
    this.current = this.game?.contacts.find((b) => b.id === id)
    this.controls.clear()
    this.world.vx = this.world.vy = this.world.zoomMomentum = 0
    this.world.focus = undefined
    this.ids = ''
    if (id) {
      this.resume()
      this.screen ??= new Field(this.world)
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
    else if (this.open) this.switchTo()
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
    if (this.current) this.drive(g, this.current)
    for (const r of g.reports) {
      if (r.seq <= this.lastReport) continue
      this.lastReport = r.seq
      if (g.tick - r.at < 8) {
        const outcome = r.advance === side ? 'Route won' : r.advance < 0 ? 'Standoff' : 'Route lost'
        this.notice(
          outcome +
            ' · Damage ' +
            r.scores[side] +
            '–' +
            r.scores[other(side)] +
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
    t = Math.min(t, b.end)
    w.clock += dt
    F.render(b, g, t, reduce, this.side)
    const me = b.teams[this.side],
      foe = b.teams[other(this.side)]
    const rival = fieldPos(foe, t)
    const pre = b.start + PREP - g.tick,
      dash = me.dash - g.tick,
      throwIn = me.grenade - g.tick
    const touch = navigator.maxTouchPoints > 0
    const aim = F.aim(this.aimX, this.aimY, rival.x)
    const reloading = me.rounds === 0 && me.ready > g.tick
    const live = this.controls.enabled && !me.leave && pre <= 0
    if (live) {
      if (this.toss && throwIn <= 0 && g.tick >= this.throwAt && g.tick + 13 <= b.end) {
        this.throwAt = g.tick + 6
        this.send({ kind: 'grenade', id: b.id, ...aim })
      }
      if (
        (this.tap || this.pointer) &&
        g.tick >= Math.max(me.ready, this.roundAt) &&
        g.tick + 2 <= b.end
      ) {
        this.roundAt = g.tick + 3
        this.send({ kind: 'burst', id: b.id, ...aim })
      }
    }
    this.tap = this.toss = false
    set('lane', places[b.teams[0].back][0] + ' / ' + places[b.teams[1].back][0])
    set('climate', F.climate + ' · ' + Math.ceil((g.limit - g.tick) / 10) + 's left in match')
    set('contactTime', seconds(b.end - g.tick))
    set('dashState', dash > 0 ? 'Dodge ' + seconds(dash) : touch ? 'Dodge' : 'Dodge · Space')
    set('grenade', throwIn > 0 ? 'Frag ' + seconds(throwIn) : touch ? 'Grenade' : 'Grenade · G')
    el('dashState').style.setProperty('--ready', clamp(1 - dash / DASH, 0, 1) * 100 + '%')
    el('grenade').style.setProperty('--ready', clamp(1 - throwIn / GRENADE, 0, 1) * 100 + '%')
    btn('dashState').disabled = !!me.leave || dash > 0 || !this.controls.enabled
    btn('grenade').disabled = !live || throwIn > 0 || g.tick + 13 > b.end
    const trapped = g.sites[me.back].owner !== this.side
    btn('retreat').disabled = !!me.leave || trapped || !this.controls.enabled
    const retreat = btn('retreat').querySelector('span')!
    const label = me.leave ? 'Leaving' : trapped ? 'Cut off' : 'Retreat'
    if (retreat.textContent !== label) retreat.textContent = label
    const incoming = b.shots.find((s) => s.grenade && s.side !== this.side && s.end > t)
    const left = (s: Side) => {
      const a = b.teams[s],
        lead = b.teams[other(s)].score - a.score
      return a.army.count - penalty(a.army.count, lead)
    }
    const help = me.leave
      ? 'Withdrawing to ' + places[me.back][0]
      : foe.leave
        ? 'Rival withdrawing'
        : incoming
          ? 'Incoming grenade · Dodge now'
          : g.tick - b.start >= 75
            ? 'Projected survivors · You ' + left(this.side) + ' / Rival ' + left(other(this.side))
            : touch
              ? 'Stick to move · Drag to aim and fire'
              : 'WASD to move · Hold to fire · G to throw'
    set('fieldHint', help)
    const c = w.ctx,
      small = w.w < 600 || w.h < 470
    c.clearRect(0, 0, w.w, w.h)
    c.save()
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const tag = (x: number, y: number, text: string, color: string, bg = '#272127ec') => {
      c.font = '700 ' + (small ? 14 : 18) + 'px "Barlow Condensed"'
      const width = c.measureText(text).width + 18
      c.fillStyle = bg
      c.beginPath()
      c.roundRect(x - width / 2, y - 13, width, 26, 4)
      c.fill()
      c.fillStyle = color
      c.fillText(text, x, y)
    }
    const y = small ? (w.h < 470 ? 71 : 92) : 105
    const width = small ? 107 : 138
    for (const s of [0, 1] as const) {
      const own = s === this.side,
        x = w.w * 0.5 + (own ? -1 : 1) * width * 0.5
      tag(
        x,
        y,
        (own ? 'YOU   ' : 'RIVAL   ') + b.teams[s].score + ' DMG',
        '#fff6dc',
        s ? '#a33825' : '#235769',
      )
    }
    if (pre > 0) tag(w.w * 0.5, w.h * 0.34, 'DEAL MORE DAMAGE', gold)
    const head = F.project(rival.x, rival.z, 3.44)
    c.fillStyle = team[other(this.side)]
    c.strokeStyle = '#321e1c'
    c.lineWidth = 1.5
    c.beginPath()
    c.moveTo(head.x, head.y)
    c.lineTo(head.x + 7, head.y - 9)
    c.lineTo(head.x - 7, head.y - 9)
    c.closePath()
    c.fill()
    c.stroke()
    let hit = false,
      hurt = 0
    for (const s of b.shots) {
      const age = t - s.end
      if (age < 0 || age > 5 || s.damage === undefined) continue
      if (s.side !== this.side) {
        if (s.damage) hurt = Math.max(hurt, 1 - age / 5)
        continue
      }
      if (!s.damage && !s.blocked) continue
      const pt = F.project(s.x, s.z, 3.3)
      if (s.damage) hit = true
      c.globalAlpha = clamp(2 - age * 0.4, 0, 1)
      c.font = '700 21px "Barlow Condensed"'
      c.lineWidth = 4
      c.strokeStyle = '#381c18'
      c.fillStyle = s.grenade ? gold : '#fffadc'
      const label = s.damage ? '+' + s.damage : 'COVER'
      c.strokeText(label, pt.x + 22, pt.y - age * 6)
      c.fillText(label, pt.x + 22, pt.y - age * 6)
      c.globalAlpha = 1
    }
    if (hurt > 0) {
      const grad = c.createRadialGradient(
        w.w * 0.5,
        w.h * 0.5,
        0,
        w.w * 0.5,
        w.h * 0.5,
        Math.hypot(w.w, w.h) * 0.5,
      )
      grad.addColorStop(0.54, '#ec402100')
      grad.addColorStop(1, '#ff4016b0')
      c.fillStyle = grad
      c.globalAlpha = hurt * (reduce ? 0.34 : 1)
      c.fillRect(0, 0, w.w, w.h)
      c.globalAlpha = 1
    }
    const x = this.aimX,
      yAim = this.aimY
    c.save()
    c.translate(x, yAim)
    c.rotate(hit ? Math.PI / 4 : 0)
    c.beginPath()
    for (let i = 0; i < 4; i++) {
      c.rotate(Math.PI / 2)
      c.moveTo(6, 0)
      c.lineTo(hit ? 17 : 13, 0)
    }
    c.strokeStyle = '#281e21'
    c.lineWidth = 4
    c.stroke()
    c.strokeStyle = hit ? gold : '#fffaee'
    c.lineWidth = 2
    c.stroke()
    c.fillStyle = '#fffaee'
    c.fillRect(-1, -1, 2, 2)
    c.restore()
    if (reloading) tag(w.w / 2, w.h * 0.67, 'RELOADING  ' + seconds(me.ready - g.tick), gold)
    else
      for (let j = 0; j < MAG; j++) {
        c.fillStyle = j < MAG - me.rounds ? '#fff2cb' : '#1f2936aa'
        c.strokeStyle = '#281e21aa'
        c.lineWidth = 1
        c.fillRect(w.w / 2 - 35 + j * 9, w.h * 0.67, 6, 11)
        c.strokeRect(w.w / 2 - 35 + j * 9, w.h * 0.67, 6, 11)
      }
    c.restore()
  }
}
