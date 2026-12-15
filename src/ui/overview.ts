import { fronts } from '../sim/fronts'
import { points, position, type Game } from '../sim/game'
import { anchors, places } from '../render/geo'
import { Controls } from './battle'

// The rail stays in board coordinates, independent of globe rotation and camera scale.
export class Overview {
  panel = document.querySelector<HTMLElement>('#overview')!
  toggle = document.querySelector<HTMLButtonElement>('#overviewToggle')!
  locate = document.querySelector<HTMLButtonElement>('#locate')!
  canvas = document.querySelector<HTMLCanvasElement>('#overview canvas')!
  buttons: HTMLButtonElement[] = []
  front = -1
  open?: boolean
  navigating = false
  constructor(private controls: Controls) {
    this.toggle.onclick = () => {
      this.open = this.panel.hidden
    }
    this.locate.onclick = () => {
      this.navigating = !this.navigating
      this.mode()
    }
    for (const [i, p] of points.entries()) {
      const b = document.createElement('button')
      b.style.gridColumn = String(p.x + 1)
      b.style.gridRow = String(p.y + 1)
      b.onclick = () => {
        if (this.navigating) {
          this.controls.focus(i)
          this.navigating = false
          this.mode()
        } else this.controls.choose(i)
      }
      document.querySelector('#schematic')!.appendChild(b)
      this.buttons.push(b)
    }
    this.reset()
  }
  reset() {
    this.open = undefined
    this.navigating = false
    this.mode()
  }
  mode() {
    this.locate.textContent = this.navigating ? 'Tap to focus' : 'Tap to order'
    this.locate.title = 'Switch between giving orders and moving the camera'
    this.locate.classList.toggle('active', this.navigating)
  }
  update(g: Game) {
    const c = this.controls,
      w = c.w
    const on =
      this.open ??
      (w.focus
        ? !this.panel.hidden
        : w.zoom > 1.17 ||
          anchors.some((a) => {
            const p = w.project(a)
            return p.z <= 0 || p.x < 14 || p.x > w.w - 14 || p.y < 45 || p.y > w.h - 65
          }))
    this.panel.hidden = !on
    this.toggle.classList.toggle('active', on)
    if (!on) return
    const ctx = this.canvas.getContext('2d')!
    ctx.setTransform(2, 0, 0, 2, 44, 44)
    ctx.clearRect(-22, -22, 220, 132)
    const { edges } = fronts[g.front]
    const line = (i: number, j: number) => {
      ctx.beginPath()
      ctx.moveTo(points[i].x * 44, points[i].y * 44)
      ctx.lineTo(points[j].x * 44, points[j].y * 44)
      ctx.stroke()
    }
    this.buttons.forEach((b, i) => {
      const s = g.sites[i],
        color = s.owner === 0 ? 'white' : s.owner === 1 ? 'red' : 'neutral'
      const p = w.project(anchors[i])
      const inView = p.z > 0 && p.x > 0 && p.x < w.w && p.y > 60 && p.y < w.h - 106
      const cls =
        color +
        (i === 7 && (c.selected < 0 || (c.mode !== 'move' && c.mode !== 'air')) ? ' relay' : '') +
        (i === c.selected ? ' origin' : c.reachable(i) ? ' reachable' : '') +
        (s.hp ? ' base' : '') +
        ([c.selected, c.destination, c.inspect].includes(i) ? ' chosen' : '') +
        (inView ? ' visible' : '') +
        (s.owner >= 0 && !s.supplied ? ' isolated' : '')
      if (b.className !== cls) b.className = cls
      if (b.textContent !== String(s.units)) b.textContent = String(s.units)
      if (this.front !== g.front) {
        b.title = places[i][0] + ' · ' + fronts[g.front].terrain[i]
        b.setAttribute('aria-label', b.title)
      }
      for (const j of edges[i])
        if (j > i) {
          ctx.strokeStyle =
            s.owner !== -1 && g.sites[j].owner === s.owner
              ? s.owner
                ? '#ff5256'
                : '#fff1c8'
              : '#566d7a'
          ctx.lineWidth = 1.6
          line(i, j)
        }
    })
    this.front = g.front
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ffcb6e'
    const path = c.path
    for (let i = 1; i < path.length; i++) line(path[i - 1], path[i])
    for (const m of g.armies) {
      const p = position(m, g.tick)
      ctx.fillStyle = m.side ? '#ff5256' : '#fff1c8'
      ctx.beginPath()
      ctx.arc(p.x * 44, p.y * 44, 4, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const b of g.contacts) {
      ctx.save()
      ctx.translate(b.x * 44, b.y * 44)
      ctx.strokeStyle = '#ffae52'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(-5, -5)
      ctx.lineTo(5, 5)
      ctx.moveTo(5, -5)
      ctx.lineTo(-5, 5)
      ctx.stroke()
      ctx.restore()
    }
    for (const s of g.shots) {
      ctx.strokeStyle = '#ffac62'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(s.target.x * 44, s.target.y * 44, 16 + 3 * Math.sin(g.tick), 0, Math.PI * 2)
      ctx.stroke()
    }
  }
}
