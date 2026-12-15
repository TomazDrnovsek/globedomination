// Wrap both ends of the strip so north can pass the pointer in either direction.
const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
export const compass = `<div id="compass" aria-hidden="true"><div>${Array.from(
  { length: 13 },
  (_, i) => {
    const axis = (i + 6) % 8
    return `<span class="${axis === 0 ? 'north' : ''}">${directions[axis]}</span>`
  },
).join('')}</div></div>`

export function pointNorth(strip: HTMLElement, bearing: number) {
  // 13 equal intervals. The first north is centred 2.5 intervals from the left.
  strip.style.transform = 'translateX(' + (-100 * (2.5 + ((bearing + 360) % 360) / 45)) / 13 + '%)'
}
