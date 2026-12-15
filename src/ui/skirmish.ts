import { Field } from '../render/field'
import { places } from '../render/geo'
import { type World } from '../render/world'
import { other, type Game, type Order, type Side } from '../sim/game'
import { duration, penalty, PREP, type Contact } from '../sim/contact'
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
  private view?: { lon: number; lat: number; zoom: number }
  private shots = new Map<number, HTMLButtonElement>()
  private held = -1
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
    private showMap: () => void,
  ) {
    btn('leaveField').onclick = () => this.leaveForMap()
    btn('retreat').onclick = () => {
      if (this.open) this.send({ kind: 'withdraw', id: this.open })
    }
    btn('target').onclick = () => {
      if (this.open && this.controls.enabled && this.held !== this.game?.tick) {
        this.held = this.game!.tick
        this.send({ kind: 'barrage', id: this.open })
      }
    }
    for (const ev of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel'] as const) {
      world.hud.addEventListener(
        ev,
        (e) => {
          if (!this.active) return
          if (ev === 'wheel') e.preventDefault()
          e.stopImmediatePropagation()
        },
        { capture: true, passive: false },
      )
    }
  }
  private shot(id: number) {
    const button = document.createElement('button')
    button.setAttribute('aria-label', 'Block incoming shot')
    button.innerHTML = '<span>Block</span>'
    const contact = this.open
    const block = () => {
      if (contact !== this.open || !this.controls.enabled || button.disabled) return
      button.disabled = true
      this.send({ kind: 'deflect', id: contact, shot: id })
    }
    // Respond on contact. A fast moving target can leave the finger before pointerup.
    button.onpointerdown = (e) => {
      if (e.button === 0) {
        e.preventDefault()
        block()
      }
    }
    button.onclick = (e) => {
      if (e.detail === 0) block()
    }
    this.shots.set(id, button)
    el('incoming').appendChild(button)
    return button
  }
  reset() {
    this.seen = this.lastReport = this.lastBlock = 0
    this.game = undefined
    this.view = undefined
    this.switchTo()
    this.ids = ''
    el('encounters').replaceChildren()
    el('encounters').hidden = true
  }
  leaveForMap() {
    this.switchTo()
    this.showMap()
  }
  switchTo(id = 0) {
    this.held = -1
    this.shots.clear()
    el('incoming').replaceChildren()
    const w = this.world
    if (!this.open && id) this.view = w.focus ?? { lon: w.lon, lat: w.lat, zoom: w.zoom }
    this.open = id
    this.current = this.game?.contacts.find((b) => b.id === id)
    this.controls.clear()
    this.world.vx = this.world.vy = this.world.zoomMomentum = 0
    this.world.focus = undefined
    this.ids = ''
    if (id) {
      this.resume()
      this.screen ??= new Field(this.world)
      this.screen.focus(this.current!)
      sound('move')
    } else if (this.view) {
      w.seek(this.view)
      this.view = undefined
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
    for (const r of g.reports) {
      if (r.seq <= this.lastReport) continue
      this.lastReport = r.seq
      if (g.tick - r.at < 8) {
        const outcome = r.advance === side ? 'Route won' : r.advance < 0 ? 'Standoff' : 'Route lost'
        this.notice(
          outcome +
            ' · Hits ' +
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
          'Barrage · ' + places[b.teams[side].back][0] + ' · ' + Math.ceil((b.end - g.tick) / 10) + 's'
      const item = panel.children[i]
      if (item.textContent !== label) item.textContent = label
    })
  }
  draw(t: number, dt: number) {
    const g = this.game,
      b = this.current,
      F = this.screen
    if (!b || !F || !g) return
    const { ally, enemy, incoming, size } = F.render(g, b, Math.min(t, b.end), dt, this.side)
    const me = b.teams[this.side],
      foe = b.teams[other(this.side)]
    const position = (node: HTMLElement, p: { x: number; y: number }) => {
      node.style.transform = 'translate3d(' + p.x + 'px,' + p.y + 'px,0) translate(-50%,-50%)'
    }
    const rival = btn('target')
    const prep = b.start + PREP - g.tick
    const wait = Math.max(me.ready, me.ammo ? 0 : me.reload) - g.tick
    const late = g.tick + duration(b.terrain) > b.end
    const guard = me.guard - g.tick
    rival.disabled = wait > 0 || !!me.leave || late || !this.controls.enabled
    const width = Math.max(102, size * 4.28)
    rival.style.width = width + 'px'
    rival.style.height = Math.max(76, size * 3.39) + 'px'
    position(rival, { x: enemy.x + size * 0.16, y: enemy.y - size * 0.13 })
    position(el('friendly'), { x: ally.x, y: ally.y + size * 1.52 + 18 })
    const count = (us: typeof me, them: typeof foe) =>
      us.army.count - penalty(us.army.count, them.score - us.score)
    const label = me.leave
      ? 'Leaving'
      : prep > 0
        ? 'Ready in ' + seconds(prep)
        : late
          ? 'Final volley'
          : wait > 0
            ? 'Reload ' + seconds(wait)
            : 'Tap to fire · ' + me.ammo + '/2'
    const tag = rival.querySelector('span')!
    const title = 'Rival ' + count(foe, me) + '\n' + label
    if (tag.textContent !== title) tag.textContent = title
    set(
      'friendly',
      'You ' + count(me, foe) + ' · ' + (guard > 0 ? 'Shield ' + seconds(guard) : 'Shield ready'),
    )
    for (const [id, button] of this.shots)
      if (!incoming.has(id)) {
        button.remove()
        this.shots.delete(id)
      }
    for (const [id, point] of incoming) {
      const button = this.shots.get(id) ?? this.shot(id)
      position(button, point)
      button.disabled = guard > 0 || !!me.leave || !this.controls.enabled
      const msg = guard > 0 ? seconds(guard) : 'Block'
      if (button.firstChild!.textContent !== msg) button.firstChild!.textContent = msg
    }
    set('lane', 'Barrage')
    set('climate', places[me.back][0] + ' / ' + places[foe.back][0])
    set('contactTime', seconds(b.end - g.tick))
    set('clashScore', 'Hits · You ' + me.score + ' / Rival ' + foe.score)
    const trapped = g.sites[me.back].owner !== this.side
    btn('retreat').disabled = !!me.leave || trapped || !this.controls.enabled
    const retreat = btn('retreat').querySelector('span')!
    const exit = me.leave ? 'Leaving' : trapped ? 'Cut off' : 'Retreat'
    if (retreat.textContent !== exit) retreat.textContent = exit
    const terrain =
      b.terrain === 'ridge'
        ? 'Ridge · Higher arcs'
        : b.terrain === 'coast'
          ? 'Water · Slower shots'
          : 'Open ground'
    set(
      'fieldHint',
      me.leave
        ? 'Withdrawing to ' + places[me.back][0]
        : foe.leave
          ? 'Rival withdrawing'
          : prep > 0
            ? terrain + ' · More survivors advance'
            : 'Tap rival to fire · Tap red shots to block',
    )
  }
}
