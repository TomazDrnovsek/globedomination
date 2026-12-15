import { honors, cardName, cardPlayed } from './honors'
import { names, squad, side, type Match } from './rules'
import { rewardArt } from './rewardArt'
import { awardAudio } from './sound'

export const cardsMarkup = `
<aside id="rewards" aria-label="Earned rewards" hidden>
  <div id="rewardLimit" hidden>Used · Next turn</div>
  <div id="hand"></div>
  <button id="cycleReward" aria-label="Show next reward" hidden><span></span><i data-i="next"></i></button>
</aside>`

export function rewards(use: (id: number) => void) {
  const tray = document.querySelector<HTMLElement>('#rewards')!
  const hand = document.querySelector<HTMLDivElement>('#hand')!
  const limit = document.querySelector<HTMLElement>('#rewardLimit')!
  const cycle = document.querySelector<HTMLButtonElement>('#cycleReward')!
  const toast = document.querySelector<HTMLElement>('#earned')!
  const compact = matchMedia('(max-width: 899px), (max-height: 680px)')
  let pending: { id: number; owner: number; at: number; shown: boolean } | undefined
  let signature = '',
    offset = 0,
    previous = ''
  cycle.onclick = () => {
    offset++
  }

  function card(id: number) {
    const [title, reason] = honors[id]
    const b = document.createElement('button')
    b.dataset.card = String(id)
    b.title = title + ' · ' + reason
    b.innerHTML = '<b>' + cardName(id) + '</b><strong>' + title + '</strong>'
    b.insertBefore(rewardArt(id), b.firstChild)
    b.onclick = () => use(id)
    return b
  }

  function announce(who: number, now: number, shared: boolean) {
    if (!pending || now < pending.at || now >= pending.at + 3400) {
      toast.hidden = true
      return
    }
    if (pending.shown) return
    pending.shown = true
    const { id, owner } = pending
    const local = who === owner || shared
    const team = squad[owner]
    const [title, reason] = honors[id]
    const tag = local ? (shared ? team + ' · ' : '') + 'Achievement unlocked' : team + ' earned'
    toast.classList.toggle('rival', !local)
    toast.innerHTML = `<div class="citation"><small>${tag}</small>
      <b>${cardName(id)}</b><strong>${title}</strong><span>${reason}</span></div>`
    toast.insertBefore(rewardArt(id), toast.firstChild)
    toast.hidden = false
    if (local) awardAudio()
  }

  return {
    reset() {
      pending = undefined
      offset = 0
      signature = previous = ''
      tray.hidden = toast.hidden = true
      hand.replaceChildren()
    },
    notify(m: Match) {
      const p = m.last
      if (!p?.earned?.length) return
      pending = { id: p.earned[0], owner: side(p.unit), at: m.begins, shown: false }
    },
    delay(ms: number) {
      if (pending) pending.at += ms
    },
    render(m: Match, who: number, now: number, active: boolean, unit: number, shared: boolean) {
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
      const count = compact.matches ? 1 : 2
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
      const spent = who === m.turn % 2 && cardPlayed(m)
      limit.hidden = !spent
      for (const b of hand.querySelectorAll('button')) {
        const id = Number(b.dataset.card)
        const blocked = id === 2 && !!m.crew[unit].guard
        b.disabled = !active || spent || blocked
        const label = blocked ? 'Shield active' : cardName(id)
        const effect = b.querySelector('b')!
        if (effect.textContent !== label) effect.textContent = label
        const action = spent
          ? label + ' · Available next turn'
          : blocked
            ? label
            : 'Use ' + label + ' · ' + names[unit]
        if (b.ariaLabel !== action) b.ariaLabel = action
      }
      announce(who, now, shared)
    },
  }
}
