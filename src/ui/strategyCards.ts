import { effects, medals, remaining, cardIssue, targeted, type Medal, type Card } from '../sim/medals'
import type { Game, Side } from '../sim/game'
import { places } from '../render/geo'
import { awardAudio } from './mixer'
import { watch, shield, vignette } from './vignette'
import { cardsMarkup } from './hand'

const orders = `
<path fill="#102238" d="M37 18L80 4l43 14-9 37-34 20-34-20z"/>
<path fill="#ffb438" d="M41 20L80 8l39 12-9 33-30 17-30-17z"/>
<path fill="#fff3ac" d="M41 20L80 8v62L50 53z"/>
<path fill="#a24420" d="M47 24l33-10 33 10-8 26-25 15-25-15z"/>
<path fill="#f67328" d="M47 24l33-10v51L55 50z"/>
<path fill="#fff3ac" d="M57 30l23-9 23 9v8l-23-9-23 9zm4 13 19-8 19 8v8l-19-8-19 8z"/>`
const troops = `
<g stroke="#192537" stroke-width="3" stroke-linejoin="round">
<path fill="#9b5631" d="M44 31l40-13 34 9v33L79 74 44 62z"/>
<path fill="#ffb64c" d="M44 31l35 9v34L44 62z"/>
<path fill="#ffe490" d="M44 31l40-13 34 9-39 13z"/>
<path fill="#2b594f" d="M56 34l39-13 10 3-38 13v32l-11-3z"/>
<path fill="#5edbc2" d="M86 46l7-2v-7l9-3v7l8-3v9l-8 3v7l-9 3v-7l-7 2z"/>
<path fill="#fff8d4" d="M39 21Q46-7 78 7l23-3 16 15-34-6z"/></g>`
const illustrations = {
  order: [3, orders],
  troops: [0, troops],
  armor: [2, shield],
  reload: [4, watch],
  defense: [1, shield],
} as const
const art = (id: Medal) => {
  const [scheme, scene] = illustrations[medals[id][2]]
  return vignette(scheme, scene)
}
const effect = (id: Medal) => effects[medals[id][2]]
const name = (side: Side) => (side ? 'Crimson' : 'Ivory')
export const strategyMarkup = `
  <button id="cardToggle" hidden aria-controls="rewards" aria-expanded="false"><i data-i="cards"></i><span></span></button>
  ${cardsMarkup}
  <div id="earned" role="status" hidden></div>`

export function record(g?: Game, side?: Side) {
  const entries = g ? g.claims.map((c) => c.id) : (Object.keys(medals) as Medal[])
  if (!entries.length) return ''
  return (
    '<h3>Achievements</h3><div class="medals">' +
    entries
      .map((id) => {
        const [title, reason] = medals[id]
        const c = g?.claims.find((x) => x.id === id)
        return `<div><strong>${title}</strong><b>${effect(id)}</b><span>${c ? (c.side === side ? 'You' : name(c.side)) + (c.used !== undefined ? ' · Played' : ' · Unused') : reason}</span></div>`
      })
      .join('') +
    '</div>'
  )
}

export function strategyCards(play: (id: Medal) => void, notice: (message: string) => void) {
  const tray = document.getElementById('rewards')!
  const hand = document.getElementById('hand')!
  const limit = document.getElementById('rewardLimit')!
  const toast = document.getElementById('earned')!
  const toggle = document.getElementById('cardToggle')!
  const cycle = document.getElementById('cycleReward')!
  const compact = matchMedia('(max-width: 1099px), (max-height: 740px)')
  let offset = 0,
    signature = '',
    previous = '',
    seen = 0,
    until = 0
  let expanded = !compact.matches
  const queue: Medal[] = []
  let pending: Medal | undefined
  compact.onchange = () => {
    expanded = !compact.matches
  }
  cycle.onclick = () => {
    offset++
  }
  toggle.onclick = () => {
    expanded = !expanded
  }

  function button(id: Medal) {
    const b = document.createElement('button')
    b.dataset.card = id
    const [title, reason] = medals[id]
    b.title = title + ' · ' + reason
    b.innerHTML = `<b>${effect(id)}</b><strong>${title}</strong><small></small>`
    b.insertBefore(art(id), b.firstChild)
    b.onclick = () => play(id)
    return b
  }

  return {
    reset(g?: Game) {
      seen = g?.claims.length ?? 0
      pending = undefined
      offset = until = queue.length = 0
      expanded = !compact.matches
      signature = previous = ''
      hand.replaceChildren()
      tray.hidden = toast.hidden = toggle.hidden = true
    },
    use(g: Game, side: Side, id: Medal, selected: number, send: (c: Card) => void) {
      const c: Card = targeted(id) ? { kind: 'card', id, site: selected } : { kind: 'card', id }
      const why = cardIssue(g, side, c)
      if (why) return notice(why)
      pending = id
      send(c)
      if (compact.matches) expanded = false
    },
    render(g: Game, side: Side, selected: number, enabled: boolean, hidden: boolean) {
      for (let i = seen; i < g.claims.length; i++) {
        const c = g.claims[i]
        if (g.tick - c.at < 40) queue.push(c.id)
      }
      seen = g.claims.length
      if (hidden) {
        tray.hidden = toast.hidden = toggle.hidden = true
        return
      }
      if (pending) {
        const used = g.claims.find((c) => c.id === pending && c.used !== undefined)
        if (used) {
          const where = used.site === undefined ? '' : places[used.site][0] + ' · '
          notice(where + effect(used.id))
          pending = undefined
        }
      }
      const now = performance.now()
      if (now >= until && (!toast.hidden || queue.length)) {
        toast.hidden = true
        const id = queue.shift()
        if (id) {
          const owner = g.claims.find((c) => c.id === id)!.side
          const local = owner === side
          const [title, reason] = medals[id]
          toast.classList.toggle('rival', !local)
          toast.innerHTML = `<div class="citation"><small>${local ? 'Achievement unlocked' : name(owner) + ' earned'}</small>
            <b>${effect(id)}</b><strong>${title}</strong><span>${reason}</span></div>`
          toast.insertBefore(art(id), toast.firstChild)
          // Restart the glint for consecutive unlocks.
          void toast.offsetWidth
          toast.hidden = false
          until = now + 3400
          if (local) awardAudio()
        }
      }
      const ids = g.claims
        .filter((c) => c.side === side && c.used === undefined)
        .map((c) => c.id)
        .reverse()
      toggle.hidden = !ids.length
      tray.hidden = !expanded || !ids.length
      if (!ids.length) {
        previous = signature = ''
        if (hand.childElementCount) hand.replaceChildren()
        return
      }
      const count = compact.matches ? 1 : 2
      const key = ids.join(',')
      if (previous !== key) {
        previous = key
        offset = 0
        toggle.querySelector('span')!.textContent = 'Cards · ' + ids.length
      }
      if (toggle.ariaExpanded !== String(expanded)) toggle.ariaExpanded = String(expanded)
      offset %= ids.length
      const next = [key, count, offset].join('/')
      if (signature !== next) {
        signature = next
        cycle.hidden = ids.length <= count
        cycle.querySelector('span')!.textContent = 'Next · ' + (offset + 1) + '/' + ids.length
        hand.replaceChildren(
          ...ids.slice(offset).concat(ids.slice(0, offset)).slice(0, count).map(button),
        )
      }
      const seconds = Math.ceil(remaining(g, side) / 10)
      limit.hidden = !seconds
      if (seconds && limit.textContent !== 'Ready in ' + seconds + 's')
        limit.textContent = 'Ready in ' + seconds + 's'
      for (const b of hand.querySelectorAll('button')) {
        const id = b.dataset.card as Medal
        const why = cardIssue(g, side, { kind: 'card', id, site: targeted(id) ? selected : undefined })
        const label = seconds
          ? 'Recharging'
          : why || (targeted(id) ? 'Use on ' + places[selected][0] : 'Use now')
        b.disabled = !enabled || !!seconds
        const hint = b.querySelector('small')!
        if (hint.textContent !== label) {
          hint.textContent = label
          b.classList.toggle('unavailable', !!why)
        }
      }
    },
  }
}
