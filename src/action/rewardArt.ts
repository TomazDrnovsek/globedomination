import { honors } from './honors'

// Tiny landscape illustrations share a silhouette with the globe. Each
// vignette scales to the ribbon, reward card and high-DPI screens.
const boat = `
  <path fill="#fff9ce" d="M0 65l50-6-12-5 53-4 42 17-70-1-37 5z"/>
  <path fill="#9cf9ff" d="M6 57l32-2-9-5 31 7-20 6zM34 69l50-6 28-7-8 9z"/>
  <path fill="#17283c" d="M58 31l-4-20h3l5 19zM83 31l-4-25h2l5 25z"/>
  <path fill="#ff6137" d="M80 5l-20 9 10 1-4 6 16-8z"/>
  <path fill="#28405b" d="M44 47l3-17 42-7 11 19z"/>
  <path fill="#fff8d7" d="M43 32l1-5 45-7 6 5zM41 47l4-7 47-7 16 6z"/>
  <path fill="#78dae6" d="M53 32l9-1 1 6-11 1zm13-1 10-2 2 6-11 1zm14-2 8-2 4 6-10 1z"/>
  <path fill="#b03126" d="M26 48l101-14-19 21-62 7z"/>
  <path fill="#f35b28" d="M26 48l78-10-10 13-57 5z"/>
  <path fill="#14273d" d="M35 55l81-9-13 12-51 6-13-3z"/>
  <path fill="#fff8d7" d="M20 50l-3-4 76-8 36-8-4 6-35 6zM36 58l35 4 61-16-20 12 23 1-61 8z"/>
  <path fill="#53d3dc" d="M9 65l73 1 52-12-19 11 25-2-81 9z"/>`

const shield = `
  <path fill="#f38a2c" d="M47 16L80 5l33 11-2 27-9 13-22 16-23-16-8-13z"/>
  <path fill="#ffea91" d="M47 14L80 3l33 11-3 24-9 15-21 16-22-16-8-15z"/>
  <path fill="#ba612b" d="M80 7v61l21-16 8-15 2-21z"/>
  <path fill="#112d4f" d="M53 19l27-9 27 9-3 17-7 13-17 13-17-13-7-13z"/>
  <path fill="#1f95bb" d="M56 21l24-8 24 8-3 14-7 12-14 11-14-11-7-12z"/>
  <path fill="#98f8ff" d="M56 21l24-8v13l-21 9z"/>
  <path fill="#154379" d="M80 13l24 8-3 14-7 12-14 11z"/>
  <path fill="#fff5a8" d="M80 18l6 10 12 1-9 9 2 12-11-6-11 6 2-12-9-9 12-1z"/>
  <path fill="#f69632" d="M80 34l18-5-9 9 2 12-11-6-11 6z"/>`

const watch = `
  <g transform="rotate(13 80 40)">
  <path fill="#553355" d="M74 3h12v15H74zM96 20l8-10 8 6-9 10z"/>
  <path fill="#ffc047" d="M71 2h18v7H71zm30 9 4-5 10 8-4 5z"/>
  <circle cx="80" cy="42" r="31" fill="#7b3928"/>
  <circle cx="80" cy="39" r="31" fill="#ffb02e"/>
  <path fill="#fff2a1" d="M49 40A31 31 0 0 1 100 15L53 54z"/>
  <circle cx="80" cy="39" r="26" fill="#102442"/>
  <circle cx="80" cy="39" r="22.5" fill="#166192" stroke="#fffacc" stroke-width="4" stroke-dasharray="2.8 9"/>
  <path fill="#77deed" d="M59 38A21 21 0 0 1 89 20L61 48z"/>
  <path fill="none" stroke="#fff6c4" stroke-width="5" stroke-linecap="round" d="M80 23v16l12 5"/>
  <circle cx="80" cy="39" r="5" fill="#ffb330"/>
  </g>`

const boots = `
  <g transform="rotate(-16 80 40)">
  <path fill="#fff0a7" d="M55 15H11l31 11-21 3 35 9-22 1 24 9z"/>
  <path fill="#442831" d="M47 10h45l5 27 25 7 6 18-21 4H49L42 44z"/>
  <path fill="#bb662b" d="M50 14h37l7 25 24 8 4 9H49L45 44z"/>
  <path fill="#ffbf4b" d="M47 12h43l4 10H45zM48 30l15-3 18 29H56zM98 41l23 5 1 7-31 1z"/>
  <path stroke="#fff2b0" stroke-width="4" d="M46 13h44M73 30l19-4M77 37l18-4M82 44l17-4M71 59h54"/>
  <path fill="#59382d" d="M46 54l2-18 17 18zM50 65h9v4h-9zm19 0h9v4h-9zm19 0h9v4h-9zm19 0h9v4h-9z"/>
  </g>`

const meteor = `
  <path fill="#fc4530" d="M-16-3L-9-16 53-54 32-31 84-58 9 12-7 14z"/>
  <path fill="#ffab23" d="M-13 5l8-18 41-28-21 26 37-21L6 10z"/>
  <path fill="#fff6ad" d="M-11 9l2-13 31-20-10 16 14-5L7 9z"/>
  <path fill="#702840" stroke="#ffe489" stroke-width="2" d="M-14-3l11-8 12 4 2 12-8 8-14-1z"/>
  <path fill="#f56d27" d="M-13-2l10-8L8-6 1 1zM1 1l8-6 1 9-7 7z"/>
  <path fill="#301f38" d="M-13-2L1 1l-9 9z"/>`

const meteorShower = `<g transform="translate(30 34) scale(.5)">${meteor}</g>
  <g transform="translate(117 47) scale(.64)">${meteor}</g>
  <g transform="translate(67 45) scale(1.13)">${meteor}</g>`

const scenes = [boat, meteorShower, shield, boots, watch]
const skies = [
  ['#123664', '#1ba9c0', '#fbf7c4'],
  ['#231844', '#894669', '#fa7738'],
  ['#11345e', '#2782ad', '#64ffe0'],
  ['#793333', '#e17222', '#ffec85'],
  ['#23225f', '#664da5', '#efa7e5'],
]
const rays = Array.from(
  { length: 14 },
  (_, i) => `<path transform="rotate(${(i * 360) / 14} 80 37)" d="M80 37L67-60 84-61Z"/>`,
).join('')

export function rewardArt(id: number) {
  const scheme = id < 5 ? id : [2, 0, 3, 1, 4, 0, 4, 1, 3, 2, 4, 3, 2, 0, 1, 0][id - 5]
  const [night, day, horizon] = skies[scheme]
  const image = document.createElement('div')
  image.className = 'cardArt'
  image.ariaHidden = 'true'
  image.style.background = `radial-gradient(ellipse at 48% 70%, ${horizon} 4%, ${day} 44%, ${night} 98%)`
  image.innerHTML = `<svg width="160" height="80" viewBox="0 0 160 80" preserveAspectRatio="xMidYMid slice">
    <g fill="#fff4b5" opacity=".14">${rays}</g>
    <circle cx="80" cy="51" r="34" fill="#ffefae" opacity=".28"/>
    <path fill="#fffadd" d="M15 19l2 5 6 2-6 1-2 6-2-6-6-1 6-2zM130 6l1 5 5 1-5 2-1 5-2-5-5-2 5-1zM143 33l2 3 3 1-3 1-2 4-1-4-4-1 4-1z"/>
    <path fill="${night}" opacity=".72" d="M0 42l22-8 23 21 12-6 26 18 32-22 7 7 25-28 13 14v42H0z"/>
    <path fill="${day}" d="M0 43l22-9-8 14 15-2-6 22H0zm147-19-6 19 5 6 14-11v30l-40-10z"/>
    <path fill="#ffeabd" opacity=".9" d="M6 40l16-6 11 10-13-4-6 6 3-7zm127 0 14-16 13 14-12-6-4 7-2-5z"/>
    <path fill="#0c2539" d="M0 48l22 10 10-3 48 18 32-11 9 2 39-18v34H0z"/>
    ${id === 0 ? '<path fill="#078db7" d="M0 56h160v24H0z"/>' : ''}
    ${scenes[id] ?? ''}
  </svg>`
  const tool = honors[id][2]
  if (!scenes[id] && typeof tool === 'number') {
    const model = document.querySelector<HTMLImageElement>('#tool' + tool + ' img')!
    image.appendChild(model.cloneNode())
  }
  return image
}
