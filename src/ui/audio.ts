import { clamp } from '../sim/game'

let ctx: AudioContext | undefined, noise: AudioBuffer, output: GainNode
export let muted = localStorage.getItem('muted') === 'true'

export function unlock() {
  if (muted) return
  if (!ctx) {
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 3), ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    output = ctx.createGain()
    output.gain.value = 0.62
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.ratio.value = 5
    output.connect(limiter).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
}
export function mute() {
  muted = !muted
  localStorage.setItem('muted', String(muted))
  unlock()
  if (ctx) output.gain.setTargetAtTime(muted ? 0 : 0.62, ctx.currentTime, 0.009)
}

type Cue =
  | 'lift'
  | 'pop'
  | 'tick'
  | 'tap'
  | 'move'
  | 'no'
  | 'fire'
  | 'hit'
  | 'blast'
  | 'fight'
  | 'fall'
  | 'claim'
  | 'block'
  | 'bell'
  | 'win'
  | 'lose'
const recent = new Map<Cue, number>()
export function sound(name: Cue, pan = 0) {
  if (!ctx || muted) return
  const c = ctx,
    now = c.currentTime
  if (
    now - (recent.get(name) ?? -1) <
    (name === 'pop' || name === 'tick' ? 0.067 : name === 'tap' ? 0.105 : 0.29)
  )
    return
  recent.set(name, now)
  const bus = c.createStereoPanner()
  bus.pan.value = clamp(pan, -0.86, 0.86)
  bus.connect(output)
  // Short shaped transients and filtered room tails, with no oscillator UI sounds.
  const layer = (
    start: number,
    duration: number,
    hz: number,
    level: number,
    attack = 0.004,
    tail = 0.32,
  ) => {
    const t = now + start,
      src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      amp = c.createGain()
    src.buffer = noise
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(hz * (0.88 + Math.random() * 0.24), t)
    filter.frequency.exponentialRampToValueAtTime(hz * tail, t + duration)
    amp.gain.setValueAtTime(0.00001, t)
    amp.gain.linearRampToValueAtTime(level, t + attack)
    amp.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    src.connect(filter).connect(amp).connect(bus)
    src.start(t, 0.65 * Math.random(), duration)
  }
  const thud = (at: number, d: number, g: number) => {
    const osc = c.createOscillator(),
      amp = c.createGain(),
      t = now + at
    osc.frequency.setValueAtTime(89 + Math.random() * 12, t)
    osc.frequency.exponentialRampToValueAtTime(31, t + d * 0.54)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(g, t + 0.013)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + d)
    osc.connect(amp).connect(bus)
    osc.start(t)
    osc.stop(t + d)
  }
  if (name === 'lift') {
    // Prop wash followed by the fabric opening and a soft touchdown.
    layer(0, 1.7, 620, 0.42, 0.32, 0.19)
    layer(0.48, 1.4, 1950, 0.13, 0.23, 0.28)
    layer(0.96, 0.27, 3500, 0.25, 0.006, 0.12)
    layer(1.05, 2.4, 1150, 0.14, 0.13, 0.36)
  } else if (name === 'pop') {
    thud(0, 0.22, 0.11)
    layer(0, 0.067, 5250, 0.26, 0.001)
    layer(0.009, 0.17, 825, 0.38)
    layer(0.065, 0.24, 1570, 0.06)
  } else if (name === 'tick') {
    layer(0, 0.085, 4200, 0.17, 0.002)
    layer(0.023, 0.096, 1740, 0.11)
  } else if (name === 'tap' || name === 'no') {
    layer(0, 0.086, name === 'tap' ? 1450 : 450, 0.21)
    layer(0.026, 0.05, 2700, 0.06)
  } else if (name === 'move' || name === 'claim' || name === 'bell') {
    layer(0, 0.12, 880, 0.33)
    layer(0.052, 0.15, 480, 0.36)
    if (name === 'move') layer(0.07, 0.34, 1380, 0.115, 0.055)
  } else if (name === 'fire' || name === 'block') {
    layer(0, 0.19, 2800, 0.23)
    layer(0.01, 0.89, 1210, 0.42, 0.095)
    layer(0.03, 1.23, 265, 0.77, 0.165)
    thud(0, 0.41, 0.136)
  } else {
    const big = name === 'blast' || name === 'fall'
    const short = name === 'fight'
    thud(0, big ? 1.26 : short ? 0.4 : 0.79, big ? 0.41 : short ? 0.12 : 0.23)
    layer(0, 0.26, 3400, short ? 0.13 : 0.25)
    layer(0.018, big ? 1.94 : 0.94, 560, big ? 1.12 : 0.64, 0.02, 0.16)
    for (let i = 0; i < (big ? 6 : 3); i++)
      layer(0.067 + i * 0.078 + Math.random() * 0.034, 0.13, 1600, 0.085)
    if (!short) layer(0.187, 1.8, 225, 0.46, 0.075)
    if (big || name === 'win' || name === 'lose') thud(0.27, 1.16, 0.19)
  }
}

// Route the Action flight mixer through the same mute control and limiter.
export function audioBus() {
  if (!ctx || muted) return
  return { ctx, noise, output }
}
