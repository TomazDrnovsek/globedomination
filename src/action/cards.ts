import { createElement, Shield, Timer, Footprints, Ship } from 'lucide'
import { honors, cardName } from './honors'
import { names, squad, side, type Match } from './rules'

export const cardsMarkup = `
<aside id="rewards" aria-label="Earned rewards" hidden>
  <div id="hand"></div>
  <button id="cycleReward" aria-label="Show next reward" hidden><span></span><i data-i="next"></i></button>
</aside>`

export function rewards(use: (id: number) => void) {
  const tray = document.querySelector<HTMLElement>('#rewards')!
  const hand = document.querySelector<HTMLDivElement>('#hand')!
  const cycle = document.querySelector<HTMLButtonElement>('#cycleReward')!
  const toast = document.querySelector<HTMLElement>('#earned')!
  const compact = matchMedia('(max-width: 899px), (max-height: 640px)')
  let queued: { title: string; description: string; at: number }[] = []
  let signature = '',
    offset = 0,
    previous = ''
  cycle.onclick = () => {
    offset++
  }

  function card(id: number) {
    const [title, reason, tool] = honors[id]
    const b = document.createElement('button')
    b.dataset.card = String(id)
    b.title = title + ' · ' + reason
    b.innerHTML = '<i></i><strong>' + title + '</strong><b>' + cardName(id) + '</b>'
    const icon =
      typeof tool === 'number'
        ? document.querySelector('#tool' + tool + ' img')!.cloneNode()
        : createElement(id === 0 ? Ship : id === 2 ? Shield : id === 3 ? Footprints : Timer)
    b.firstElementChild!.appendChild(icon)
    b.onclick = () => use(id)
    return b
  }

  return {
    reset() {
      queued = []
      offset = 0
      signature = previous = ''
      tray.hidden = toast.hidden = true
      hand.replaceChildren()
    },
    notify(m: Match) {
      const p = m.last
      if (!p?.earned?.length) return
      let at = Math.max(m.begins, (queued.at(-1)?.at ?? 0) + 2550)
      for (const id of p.earned) {
        queued.push({
          title: honors[id][0],
          description: squad[side(p.unit)] + ' · ' + cardName(id),
          at,
        })
        at += 2550
      }
    },
    render(m: Match, who: number, now: number, active: boolean, unit: number) {
      // Only show this team's unspent cards. Keep stable buttons across frames.
      const ids = m.claims
        .filter((c) => c.who === who && !c.used)
        .map((c) => c.id)
        .reverse()
      const key = who + ':' + ids.join(',')
      if (key !== previous) {
        offset = 0
        previous = key
      }
      const count = compact.matches ? 1 : 3
      if (offset >= ids.length) offset = 0
      const nextSignature = key + '/' + offset + '/' + count
      if (signature !== nextSignature) {
        signature = nextSignature
        tray.hidden = !ids.length
        cycle.hidden = ids.length <= count
        cycle.firstElementChild!.textContent = compact.matches
          ? offset + 1 + ' / ' + ids.length
          : 'More · ' + ids.length
        hand.replaceChildren(...ids.slice(offset).concat(ids.slice(0, offset)).slice(0, count).map(card))
      }
      for (const b of hand.querySelectorAll('button')) {
        const id = Number(b.dataset.card)
        const blocked = id === 2 && !!m.crew[unit].guard
        b.disabled = !active || blocked
        const label = blocked ? 'Shield active' : cardName(id)
        if (b.lastElementChild!.textContent !== label) b.lastElementChild!.textContent = label
        const action = blocked ? label : 'Use ' + label + ' · ' + names[unit]
        if (b.ariaLabel !== action) b.ariaLabel = action
      }
      while (queued.length && now >= queued[0].at + 2550) queued.shift()
      const next = queued[0]
      toast.hidden = !next || now < next.at
      if (!toast.hidden && toast.dataset.title !== next.title) {
        toast.dataset.title = next.title
        toast.innerHTML = '<small>' + next.description + '</small><strong>' + next.title + '</strong>'
      }
    },
  }
}
