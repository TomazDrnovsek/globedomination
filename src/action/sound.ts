import { audioBus } from '../ui/audio'
import { delivery, impactMs, type Play } from './rules'

// Filtered noise for air, a descending body resonance for weight and a
// separate short attack. Each layer stops on the replay clock.
function mixer() {
  const audio = audioBus()
  if (!audio) return
  const { ctx, noise, output } = audio
  const pan = ctx.createStereoPanner(),
    volume = ctx.createGain(),
    now = ctx.currentTime
  volume.connect(pan).connect(output)
  function layer(
    delay: number,
    duration: number,
    hz: number,
    end: number,
    gain: number,
    kind: 'bass' | 'wind' | 'crack' = 'crack',
    attack = 0.009,
  ) {
    const t = now + delay,
      amp = ctx.createGain()
    const src = kind === 'bass' ? ctx.createOscillator() : ctx.createBufferSource()
    let pitch: AudioParam
    if ('buffer' in src) {
      src.buffer = noise
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = kind === 'wind' ? 'bandpass' : 'lowpass'
      filter.Q.value = kind === 'wind' ? 2.4 : 0.6
      pitch = filter.frequency
      src.connect(filter).connect(amp)
    } else {
      pitch = src.frequency
      src.connect(amp)
    }
    pitch.setValueAtTime(hz, t)
    pitch.exponentialRampToValueAtTime(end, t + duration)
    amp.gain.setValueAtTime(0.0001, t)
    amp.gain.linearRampToValueAtTime(gain, t + Math.min(duration * 0.35, attack))
    if (kind === 'wind') amp.gain.linearRampToValueAtTime(gain * 0.62, t + duration * 0.74)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    amp.connect(volume)
    src.start(t)
    src.stop(t + duration)
  }
  return { layer, pan: pan.pan, now, stop: () => volume.gain.setTargetAtTime(0, ctx.currentTime, 0.018) }
}
export function launchAudio(p: Play, elapsed: number) {
  const bus = mixer()
  const seconds = (impactMs(p) - Math.max(0, elapsed)) / 1000
  if (!bus || seconds < 0.06) return
  const { layer, pan, now } = bus
  const mode = delivery(p.tool),
    pitch = 1 + (p.tool % 4) * 0.085
  const engine = mode === 'Rocket',
    drone = mode === 'Drone',
    tossed = mode === 'Throw'
  const center = engine ? 380 : drone ? 660 : tossed ? 1840 : 1120
  const passes = Math.ceil(seconds / 2)
  const d = seconds / passes
  for (let i = 0; i < passes; i++) {
    const t = i * d
    pan.setValueAtTime(-0.52, now + t)
    pan.linearRampToValueAtTime(0.58, now + t + d * 0.74)
    pan.linearRampToValueAtTime(0, now + t + d)
    layer(t, d, center * pitch, center * 0.37, engine ? 0.36 : 0.18, 'wind', d * 0.26)
    layer(t, d, center * 0.8, center * 2.35, 0.105, 'wind', d * 0.33)
    if (drone) for (let k = 0; k < d; k += 0.096) layer(t + k, 0.085, 420, 130, 0.13)
    if (engine) layer(t, d, 158, 56, 0.35, 'wind', 0.21)
  }
  if (elapsed < 120) {
    layer(0, tossed ? 0.24 : 0.48, tossed ? 1450 : 3900, 330, tossed ? 0.2 : 0.36)
    layer(
      0.012,
      engine ? 0.68 : 0.27,
      engine ? 154 : tossed ? 245 : 112,
      42,
      tossed ? 0.046 : 0.16,
      'bass',
    )
    if (mode === 'Deploy') layer(0.098, 0.22, 4800, 790, 0.34)
    if (mode === 'Shell') layer(0.045, 0.76, 730, 180, 0.7)
  }
  return bus.stop
}
export function impactAudio(id: number) {
  const bus = mixer()
  if (!bus) return
  const { layer } = bus
  const big = id === 19 || id === 16,
    ice = id === 4,
    electric = [8, 10, 11, 18].includes(id)
  const count = id === 12 ? 4 : [1, 15, 17].includes(id) ? 3 : 1
  for (let i = 0; i < count; i++) {
    const t = i * 0.13
    layer(t, big ? 1.9 : 0.54, 110 + id * 3, 32, big ? 0.47 : 0.19, 'bass')
    layer(t, 0.31, electric ? 7400 : 3400, 580, 0.27)
    layer(t + 0.015, big ? 2.54 : 0.89, big ? 700 : 1040, 105, big ? 1.1 : 0.52, 'crack', 0.036)
  }
  if (big) {
    layer(0.19, 1.67, 78, 24, 0.29, 'bass')
    layer(0.07, 1.83, 1440, 164, 0.31, 'wind', 0.21)
  }
  if (ice || electric)
    for (let j = 0; j < 7; j++) layer(j * 0.046, 0.16, ice ? 7800 : 3800, ice ? 3800 : 130, 0.12, 'wind')
  if (id === 5 || id === 14) layer(0, 0.8, 170, 1360, 0.42, 'wind', 0.23)
  if (id === 7) layer(0, 1.1, 3100, 380, 0.24, 'wind')
}

// A soft medal strike and a short rising chord, once on the local reveal.
export function awardAudio() {
  const bus = mixer()
  if (!bus) return
  const { layer } = bus
  layer(0, 0.29, 600, 3200, 0.19, 'wind', 0.11)
  layer(0.115, 0.16, 5100, 580, 0.35)
  layer(0.118, 0.39, 176, 67, 0.14, 'bass')
  for (const [delay, hz, gain] of [
    [0.12, 392, 0.071],
    [0.2, 587.33, 0.062],
    [0.31, 783.99, 0.056],
  ]) {
    layer(delay, 1.05, hz, hz, gain, 'bass', 0.014)
    layer(delay, 0.44, hz * 2.01, hz * 2, gain * 0.25, 'bass')
  }
}
