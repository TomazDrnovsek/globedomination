import './results.css'
import crest from './crest.svg'

type Result = {
  outcome: 'Victory' | 'Defeat' | 'Draw'
  title: string
  summary: string
  teams: { name: string; hp: number; count: number }[]
  hpLabel: string
  countLabel: string
  campaign?: string
  medals?: string
}

export function resultsScreen(
  dialog: HTMLDialogElement,
  result: Result,
  actions: [string, () => void][],
) {
  const { outcome, teams, medals } = result
  const win = outcome === 'Victory'
  const confetti = win
    ? Array.from(
        { length: 60 },
        (_, i) =>
          `<i style="left:${(i * 37) % 100}%;top:${(i * 67) % 100}%;--turn:${(i * 73) % 360}deg;--delay:${(i % 11) * 55}ms"></i>`,
      ).join('')
    : ''
  dialog.innerHTML = `
    <div class="finale ${outcome.toLowerCase()}">
      <div class="streamers" aria-hidden="true">${confetti}</div>
      <section>
        <img src="${crest}" alt="" />
        <h2>${outcome}</h2>
        <strong class="banner"></strong>
        <div class="debrief"></div>
        <div class="tally">
          <div>${teams[0].name}</div><div></div><div>${teams[1].name}</div>
          <b>${teams[0].hp}</b><span>${result.hpLabel}</span><b>${teams[1].hp}</b>
          <b>${teams[0].count}</b><span>${result.countLabel}</span><b>${teams[1].count}</b>
        </div>
        ${result.campaign ? '<div class="progress"></div>' : ''}
        ${medals ? '<details><summary>Achievements</summary>' + medals + '</details>' : ''}
        <div id="reply" role="status"></div>
        <footer></footer>
      </section>
    </div>`
  dialog.querySelector('.banner')!.textContent = result.title
  dialog.querySelector('.debrief')!.textContent = result.summary
  if (result.campaign) dialog.querySelector('.progress')!.textContent = result.campaign
  const footer = dialog.querySelector('footer')!
  for (const [label, act] of actions) {
    const button = document.createElement('button')
    button.textContent = label
    button.autofocus = !footer.childElementCount
    button.onclick = () => {
      dialog.close()
      act()
    }
    footer.appendChild(button)
  }
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
