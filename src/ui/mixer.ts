import { audioBus } from './audio'
// Filtered noise for air, a descending body resonance for weight and a
// separate short attack. Each layer stops on the replay clock.
export function mixer() {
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
