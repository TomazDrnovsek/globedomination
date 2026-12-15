import { clamp } from '../sim/game'
let ctx: AudioContext | undefined, noise: AudioBuffer
export let muted = localStorage.getItem('muted') === 'true'
export function unlock() {
  if (muted) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
export function mute() {
  muted = !muted
  localStorage.setItem('muted', String(muted))
  unlock()
}
const tones = {
  tap: [620, 360, 0.075, 0.05],
  no: [146, 78, 0.17, 0.086],
  move: [178, 330, 0.18, 0.1],
  fire: [310, 45, 0.43, 0.21],
  hit: [138, 34, 0.55, 0.3],
  blast: [99, 25, 1.16, 0.45],
  fight: [210, 42, 0.27, 0.15],
  fall: [90, 27, 0.88, 0.37],
  block: [1160, 210, 0.45, 0.12],
  claim: [495, 790, 0.22, 0.11],
  bell: [740, 740, 0.31, 0.095],
  win: [390, 780, 0.71, 0.13],
  lose: [190, 69, 0.85, 0.13],
}
export function sound(name: keyof typeof tones, pan = 0) {
  if (!ctx || muted) return
  const c = ctx,
    t = c.currentTime,
    [a, b, d, g] = tones[name]
  const amp = c.createGain(),
    p = c.createStereoPanner()
  p.pan.value = clamp(pan, -1, 1)
  amp.connect(p)
  p.connect(c.destination)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(g, t + 0.01)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + d)
  const osc = c.createOscillator()
  osc.type = name === 'tap' ? 'sine' : 'triangle'
  osc.frequency.setValueAtTime(a, t)
  osc.frequency.exponentialRampToValueAtTime(b, t + d)
  osc.connect(amp)
  osc.start(t)
  osc.stop(t + d)
  if (['fight', 'fire', 'blast', 'hit', 'fall', 'move', 'block'].includes(name)) {
    const src = c.createBufferSource(),
      filter = c.createBiquadFilter()
    src.buffer = noise
    filter.frequency.setValueAtTime(name === 'block' ? 5900 : 1910, t)
    filter.frequency.exponentialRampToValueAtTime(130, t + d)
    src.connect(filter)
    filter.connect(amp)
    src.start(t)
    src.stop(t + d)
  }
}
