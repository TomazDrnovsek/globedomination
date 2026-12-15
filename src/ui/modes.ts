import { sound, unlock } from './audio'

type Mode = 'strategy' | 'action'
const names = { strategy: 'Strategy', action: 'Action' }
const tempo = { strategy: 'Real time', action: 'Turn based' }
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Two die-cut insignia, struck from the same wing and shield artwork.
const wing = `
    <path fill="#081826" d="M92 48 4 25 25 79 92 112Z"/>
    <path fill="#895526" d="M92 49 6 27 16 48 92 79ZM92 78 19 53 28 70 92 98ZM92 95 32 76 41 90 92 112Z"/>
    <path fill="#ffdb83" d="M92 49 6 27 17 44 92 71ZM92 73 19 53 29 66 92 92ZM92 95 32 76 42 86 92 106Z"/>
    <path fill="#fff3ba" d="M92 49 6 27 18 34 92 55ZM90 73 19 53 32 60 90 78ZM90 94 32 76 43 82 90 98Z"/>
    <path fill="#db8839" d="M92 70 17 44 36 45 92 59ZM92 91 29 66 53 72 92 82ZM92 105 42 86 92 99Z"/>`

const modeWing = `<svg viewBox="4 25 88 88" preserveAspectRatio="none" aria-hidden="true">${wing}</svg>`

function crest(mode: Mode) {
  const knight = `
    <path fill="#754622" stroke="#111f29" stroke-width="5" d="M90 95 94 78 107 69 102 62 86 69 77 57 98 32 111 27 113 15 134 27 149 46 153 74 144 95 148 105 86 105Z"/>
    <path fill="#ffd279" d="M92 94 95 77 111 67 104 56 85 65 78 56 99 32 111 28 113 15 133 28 147 47 151 73 141 94Z"/>
    <path fill="#fff2b0" d="M78 56 99 32 111 28 113 15 121 35 102 39Z"/>
    <path fill="#eba049" d="M85 65 102 39 121 35 104 56Z"/>
    <path fill="#fff2b0" d="M96 77 124 55 113 41 137 60 120 77 92 94Z"/>
    <path fill="#cf762c" d="M92 94 137 60 127 87 141 94Z"/>
    <path fill="#9d5322" d="M121 35 147 47 151 73 141 94 137 60Z"/>
    <path fill="#fff1bc" d="M113 15 133 28 147 47 121 35Z"/>
    <path fill="#243744" d="M98 44 109 40 104 46 99 47ZM83 56 90 54 86 59Z"/>
    <path fill="#ffdf90" d="M92 92H141L147 101H86Z"/><path fill="#fff6c1" d="M92 92H141L143 95H90Z"/>`
  const bolt = `
    <path fill="#9a5120" stroke="#091929" stroke-width="6" stroke-linejoin="round" d="M122 18 159 14 130 54 149 53 99 118 106 75 84 78Z"/>
    <path fill="#ffcf64" d="M122 18 159 14 127 51 149 50 99 114 109 70 84 73Z"/>
    <path fill="#fff6b8" d="M122 18 159 14 118 56 84 73Z"/>
    <path fill="#df8534" d="M159 14 127 51 149 50 116 62 118 56Z"/>
    <path fill="#fff4b1" d="M116 62 149 50 99 114Z"/>
    <path fill="#d77b26" d="M84 73 116 62 99 114 109 70Z"/>`
  return `<svg class="crest" viewBox="0 0 234 138" aria-hidden="true">
    ${wing}<g transform="translate(234) scale(-1 1)">${wing}</g>
    <path fill="#061421" stroke="#061421" stroke-width="6" d="M117 6 171 29 163 95 117 131 71 95 63 29Z"/>
    <path fill="#ffecae" d="M117 5 171 28 163 94 117 129 71 94 63 28Z"/>
    <path fill="#cb8034" d="M117 5 171 28 163 94 117 129Z"/>
    <path fill="#a8662a" d="M63 28 71 94 117 129 88 71Z"/>
    <path fill="#ffcc65" d="M171 28 163 94 117 129 152 67Z"/>
    <path fill="#142a39" d="M117 12 164 32 157 91 117 120 77 91 70 32Z"/>
    <path fill="#28536a" d="M117 16 160 35 117 116 74 35Z"/>
    <path fill="#32637a" d="M117 16 117 61 74 35Z"/>
    <path fill="#1d4055" d="M74 35 117 61 80 89Z"/>
    <path fill="#0b1c2a" d="M160 35 117 61 117 116 154 89Z"/>
    ${mode === 'strategy' ? knight : bolt}
  </svg>`
}

const shield = (mode: Mode) => `${crest(mode)}<b>${names[mode]}</b>`
const shutter = document.createElement('div')
shutter.id = 'shutter'
shutter.ariaHidden = 'true'
function close(mode: Mode) {
  shutter.innerHTML = `<div>${shield(mode)}</div>`
  document.body.appendChild(shutter)
}
export function identify(mode: string | null) {
  const tag = document.createElement('div')
  tag.id = 'identity'
  if (mode !== 'action' && mode !== 'strategy') {
    root.dataset.screen = 'choose'
    return
  }
  root.dataset.screen = mode
  tag.innerHTML = `${modeWing}<div><b>${names[mode]}</b><span>${tempo[mode]}</span></div>${modeWing}`
  document.getElementById('brand')!.appendChild(tag)
  if (sessionStorage.getItem('enterMode') === mode) {
    sessionStorage.removeItem('enterMode')
    if (!reduced.matches) {
      close(mode)
      // Let the first live globe frame render behind the closed panels.
      const loading = document.getElementById('loading')!
      const observer = new MutationObserver(() => {
        if (!loading.hidden) return
        observer.disconnect()
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            shutter.classList.add('reveal')
            root.classList.add('arrived')
            setTimeout(() => shutter.remove(), 700)
          }),
        )
      })
      observer.observe(loading, { attributes: true, attributeFilter: ['hidden'] })
      setTimeout(() => shutter.remove(), 8000)
    }
  }
}

export function chooser(lobby: HTMLElement) {
  const modes: Mode[] = ['strategy', 'action']
  lobby.innerHTML = modes
    .map(
      (mode) => `<button id="${mode}" class="path">
    ${crest(mode)}<span class="plate"><b>${names[mode]}</b>
    <small>${tempo[mode]}</small></span></button>`,
    )
    .join('')
  let choosing = false
  for (const mode of modes) {
    const button = document.getElementById(mode)!
    button.onclick = () => {
      if (choosing) return
      choosing = true
      const go = () => location.assign('?mode=' + mode)
      if (reduced.matches) return go()
      unlock()
      sound('move', mode === 'strategy' ? -0.5 : 0.5)
      sessionStorage.setItem('enterMode', mode)
      root.dataset.enter = mode
      close(mode)
      shutter.classList.add('depart')
      setTimeout(go, 540)
    }
  }
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    choosing = false
    delete root.dataset.enter
    shutter.remove()
  })
}
