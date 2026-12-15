export const shield = `
  <path fill="#f38a2c" d="M47 16L80 5l33 11-2 27-9 13-22 16-23-16-8-13z"/>
  <path fill="#ffea91" d="M47 14L80 3l33 11-3 24-9 15-21 16-22-16-8-15z"/>
  <path fill="#ba612b" d="M80 7v61l21-16 8-15 2-21z"/>
  <path fill="#112d4f" d="M53 19l27-9 27 9-3 17-7 13-17 13-17-13-7-13z"/>
  <path fill="#1f95bb" d="M56 21l24-8 24 8-3 14-7 12-14 11-14-11-7-12z"/>
  <path fill="#98f8ff" d="M56 21l24-8v13l-21 9z"/>
  <path fill="#154379" d="M80 13l24 8-3 14-7 12-14 11z"/>
  <path fill="#fff5a8" d="M80 18l6 10 12 1-9 9 2 12-11-6-11 6 2-12-9-9 12-1z"/>
  <path fill="#f69632" d="M80 34l18-5-9 9 2 12-11-6-11 6z"/>`

export const watch = `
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

export function vignette(scheme: number, scene: string, water = false) {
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
    ${water ? '<path fill="#078db7" d="M0 56h160v24H0z"/>' : ''}
    ${scene}
  </svg>`
  return image
}
