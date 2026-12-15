import { createElement, Shield, Timer, Footprints, Ship } from 'lucide'
import { honors, cardName } from './honors'
import { names, squad, side, type Match } from './rules'

export const cardsMarkup = `
<button id="cards" aria-haspopup="dialog"><i data-i="cards"></i><span>Cards</span><b>0</b></button>
<button id="boat"><i data-i="ship"></i><span id="boatLabel"></span></button>
<div id="earned" role="status" hidden></div>
<dialog id="medals" aria-labelledby="bookTitle"><header><div><h2 id="bookTitle">First to claim</h2><p></p></div><button aria-label="Close cards">×</button></header><div id="hand"></div></dialog>`

export function cardBook(use: (id: number) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#medals')!
  const hand = dialog.querySelector<HTMLDivElement>('#hand')!
  const toggle = document.querySelector<HTMLButtonElement>('#cards')!
  const toast = document.querySelector<HTMLElement>('#earned')!
  dialog.querySelector('button')!.onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
  let queued: { title: string; description: string; at: number }[] = []
  return {
    reset() {
      queued = []
      dialog.close()
      toast.hidden = true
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
    render(m: Match, who: number, now: number, active: boolean) {
      const count = m.claims.filter((c) => c.who === who && !c.used).length
      const badge = toggle.querySelector('b')!
      if (badge.textContent !== String(count)) badge.textContent = String(count)
      toggle.classList.toggle('ready', count > 0)
      if (!active) dialog.close()
      while (queued.length && now >= queued[0].at + 2550) queued.shift()
      const next = queued[0]
      toast.hidden = !next || now < next.at || dialog.open
      if (!toast.hidden && toast.dataset.title !== next.title) {
        toast.dataset.title = next.title
        toast.innerHTML = '<small>' + next.description + '</small><strong>' + next.title + '</strong>'
      }
    },
    open(m: Match, unit: number, online: boolean) {
      const team = m.turn % 2
      dialog.querySelector('p')!.textContent =
        'First team wins each card. Tap to use for ' +
        names[unit] +
        '. ' +
        (online ? 'Online clock running.' : 'Clock paused.')
      hand.replaceChildren()
      const rows = honors.map(([name, desc], id) => {
        const claim = m.claims.find((c) => c.id === id)
        const mine = claim?.who === team && !claim.used
        const ready = mine && !(id === 2 && m.crew[unit].guard)
        const card = document.createElement('button')
        card.disabled = !ready
        card.className = mine ? 'mine' : claim ? 'spent' : 'unclaimed'
        const state = ready
          ? 'Use card'
          : mine
            ? 'Already shielded'
            : claim
              ? squad[claim.who] + (claim.used ? ' · Used' : '')
              : 'Unclaimed'
        card.innerHTML =
          '<small>' +
          state +
          '</small><strong>' +
          name +
          '</strong><span>' +
          desc +
          '</span><b>' +
          cardName(id) +
          '</b>'
        const tool = honors[id][2]
        const icon =
          typeof tool !== 'number'
            ? createElement(id === 0 ? Ship : id === 2 ? Shield : id === 3 ? Footprints : Timer)
            : document.querySelector('#tool' + tool + ' img')!.cloneNode()
        const prize = card.querySelector('b')!
        prize.insertBefore(icon, prize.firstChild)
        card.dataset.card = String(id)
        card.onclick = () => {
          dialog.close()
          use(id)
        }
        return { card, group: mine ? 0 : claim ? 2 : 1 }
      })
      for (const row of rows.sort((a, b) => a.group - b.group)) hand.appendChild(row.card)
      dialog.showModal()
      hand.scrollTop = 0
    },
    dialog,
  }
}
