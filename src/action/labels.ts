import { names, side } from './rules'

// Use the same team colors and type at both camera distances.
export function squadLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  index: number,
  hp: number,
  compact: boolean,
) {
  ctx.save()
  const color = side(index) ? '#ff695d' : '#4cede0'
  const tag = names[index] + '  ' + hp
  const height = compact ? 21 : 26
  ctx.font = '600 ' + (compact ? 13 : 16) + 'px Barlow'
  ctx.textAlign = 'center'
  const w = Math.ceil(ctx.measureText(tag).width) + (compact ? 16 : 24)
  const left = Math.round(x - w / 2),
    top = Math.round(y - height / 2)
  const bg = ctx.createLinearGradient(0, top, 0, top + height)
  bg.addColorStop(0, '#1b3146f7')
  bg.addColorStop(1, '#04101cf5')
  ctx.beginPath()
  ctx.roundRect(left, top, w, height, height / 2)
  ctx.shadowColor = '#020a13bb'
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 2
  ctx.fillStyle = bg
  ctx.fill()
  ctx.shadowOffsetY = 0
  ctx.shadowColor = color
  ctx.shadowBlur = 2
  ctx.lineWidth = 1.3
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.fillStyle = '#f6fbff'
  ctx.fillText(tag, x, Math.round(y + height * 0.21))
  ctx.restore()
}
