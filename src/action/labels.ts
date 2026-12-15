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
  const color = side(index) ? '#ff8865' : '#64ecdb'
  const tag = names[index] + '  ' + hp
  const height = compact ? 21 : 26
  ctx.font = '600 ' + (compact ? 13 : 16) + 'px Barlow'
  ctx.textAlign = 'center'
  const w = Math.ceil(ctx.measureText(tag).width) + (compact ? 16 : 24)
  const left = Math.round(x - w / 2),
    top = Math.round(y - height / 2)
  const bottom = top + height,
    right = left + w
  const cut = compact ? 4 : 6
  // A cut edge and two lit planes echo the team banners without hiding the unit.
  ctx.beginPath()
  ctx.moveTo(left + cut, top)
  ctx.lineTo(right - cut, top)
  ctx.lineTo(right, top + cut)
  ctx.lineTo(right - cut, bottom)
  ctx.lineTo(left + cut, bottom)
  ctx.lineTo(left, top + cut)
  ctx.closePath()
  ctx.shadowColor = '#020a13bb'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2
  ctx.fillStyle = side(index) ? '#361e22' : '#0a2630'
  ctx.fill()
  ctx.shadowBlur = ctx.shadowOffsetY = 0
  ctx.lineWidth = 1.5
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(left + cut, top)
  ctx.lineTo(right - cut, top)
  ctx.lineTo(left, top + cut)
  ctx.closePath()
  ctx.fillStyle = '#fff6c322'
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(left, top + cut)
  ctx.lineTo(left + cut, top)
  ctx.lineTo(left + cut, bottom)
  ctx.fillStyle = color
  ctx.fill()
  ctx.fillStyle = '#fff9e9'
  ctx.fillText(tag, x, Math.round(y + height * 0.21))
  ctx.restore()
}
