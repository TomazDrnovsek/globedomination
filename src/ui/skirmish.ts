import { Field, layout } from '../render/field'
import { places } from '../render/geo'
import { reduce, type World } from '../render/world'
import { clamp, other, type Game, type Order, type Side } from '../sim/game'
import { DASH, PREP, type Contact } from '../sim/contact'
import { sound } from './audio'
import type { Controls } from './battle'

const el = (id: string) => document.getElementById(id)!
const btn = (id: string) => el(id) as HTMLButtonElement
const set = (id: string, v: string) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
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
    window.addEventListener('blur', () => this.stop())
    window.addEventListener('resize', () => this.stop())
    document.addEventListener('keydown', (e) => {
      if (
        !this.active ||
        !this.controls.enabled ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        ![
          'KeyW',
          'KeyS',
          'KeyA',
          'KeyD',
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Space',
        ].includes(e.code)
      )
        return
      e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Space') this.boost()
      else this.keys.add(e.code)
    })
    document.addEventListener('keyup', (e) => this.keys.delete(e.code))
    btn('dashState').onpointerdown = (e) => {
      if (e.button === 0 && !btn('dashState').disabled) this.boost()
    }
    btn('dashState').onclick = (e) => {
      if (e.detail === 0) this.boost()
    }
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
          if (ev === 'pointerdown' && e.button === 0 && !this.pointer) {
            canvas.setPointerCapture(e.pointerId)
            this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
            this.drive(this.game!, this.current!)
          } else if (this.pointer?.id === e.pointerId) {
            if (ev === 'pointermove') {
              this.pointer.x = e.clientX
              this.pointer.y = e.clientY
            } else this.pointer = undefined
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
  private keys = new Set<string>()
  private lastRun = -1
  private lastBearing = Infinity
  private stop() {
    this.keys.clear()
    this.pointer = undefined
    this.lastRun = -1
    this.lastBearing = Infinity
  }
  private input(b: Contact) {
    const held = (s: string, key: string) =>
      Number(this.keys.has('Key' + s) || this.keys.has('Arrow' + key))
    const dx = held('D', 'Right') - held('A', 'Left')
    const dz = held('S', 'Down') - held('W', 'Up')
    if (dx || dz) return { dx, dz }
    if (this.pointer) {
      const me = b.teams[this.side]
      const { x, y, scale } = layout(this.world.w, this.world.h)
      const u = this.pointer.x - x - me.x * scale,
        v = this.pointer.y - y - me.z * scale
      const d = Math.hypot(u, v)
      if (d > 8) return { dx: u / d, dz: v / d }
    }
    return null
  }
  private boost() {
    if (!this.current || !this.game || !this.controls.enabled) return
    const me = this.current.teams[this.side]
    if (me.leave || this.game.tick < me.dash || this.game.tick < this.current.start + PREP) return
    const bearing = this.input(this.current) ?? { dx: Math.cos(me.heading), dz: Math.sin(me.heading) }
    this.send({ kind: 'dash', id: this.open, ...bearing })
  }
  private drive(g: Game, b: Contact) {
    if (!this.controls.enabled) {
      this.stop()
      return
    }
    if (g.tick === this.lastRun || b.teams[this.side].leave) return
    const input = this.input(b)
    if (!input) {
      this.lastBearing = Infinity
      return
    }
    const a = Math.atan2(input.dz, input.dx)
    if (Math.abs(this.lastBearing - a) < 0.026 && g.tick - this.lastRun < 5) return
    this.lastRun = g.tick
    this.lastBearing = a
    this.send({ kind: 'run', id: b.id, ...input })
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
    this.stop()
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
            ' · Tags ' +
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
          'Sky Duel · ' + places[b.teams[side].back][0] + ' · ' + Math.ceil((b.end - g.tick) / 10) + 's'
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
    F.render(b, t, reduce, this.side, this.input(b))
    const me = b.teams[this.side],
      foe = b.teams[other(this.side)]
    const pre = g.tick < b.start + PREP,
      dash = me.dash - g.tick
    const touch = navigator.maxTouchPoints > 0
    set('lane', 'Sky Duel')
    set('climate', places[b.teams[0].back][0] + ' / ' + places[b.teams[1].back][0])
    set('contactTime', seconds(b.end - g.tick))
    set('dashState', dash > 0 ? 'Boost ' + seconds(dash) : touch ? 'Boost' : 'Boost · Space')
    el('dashState').style.setProperty('--ready', clamp(1 - dash / DASH, 0, 1) * 100 + '%')
    btn('dashState').disabled = pre || !!me.leave || dash > 0 || !this.controls.enabled
    const trapped = g.sites[me.back].owner !== this.side
    btn('retreat').disabled = !!me.leave || trapped || !this.controls.enabled
    const retreat = btn('retreat').querySelector('span')!
    const label = me.leave ? 'Leaving' : trapped ? 'Cut off' : 'Retreat'
    if (retreat.textContent !== label) retreat.textContent = label
    const hint = me.leave
      ? 'Withdrawing to ' + places[me.back][0]
      : foe.leave
        ? 'Rival withdrawing'
        : g.tick - b.start < 90
          ? (touch ? 'Drag to steer' : 'Drag or WASD') + ' · Keep their tail in your cone'
          : '0.4s to tag · Boost breaks a lock'
    set('fieldHint', hint)
  }
}
