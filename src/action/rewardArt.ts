import { shield, watch, vignette } from '../ui/vignette'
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
export function rewardArt(id: number) {
  const scheme = id < 5 ? id : [2, 0, 3, 1, 4, 0, 4, 1, 3, 2, 4, 3, 2, 0, 1, 0][id - 5]
  const image = vignette(scheme, scenes[id] ?? '', id === 0)
  const tool = honors[id][2]
  if (!scenes[id] && typeof tool === 'number') {
    const model = document.querySelector<HTMLImageElement>('#tool' + tool + ' img')!
    image.appendChild(model.cloneNode())
  }
  return image
}
