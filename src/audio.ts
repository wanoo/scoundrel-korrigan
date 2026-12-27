import { settings } from './preferences.ts'

let context: AudioContext | undefined
const theme = document.querySelector<HTMLAudioElement>('#theme')!
let musicGain: GainNode | undefined

// Use a single local track and keep the music level independent of the card sounds.
export function updateMusic() {
  if (!settings.sound || !settings.music || document.hidden) {
    theme.pause()
    return
  }
  if (!window.AudioContext) return
  const ctx = context ??= new AudioContext()
  if (!musicGain) {
    musicGain = ctx.createGain()
    ctx.createMediaElementSource(theme).connect(musicGain).connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  const gain = musicGain.gain
  if (theme.paused) gain.setValueAtTime(0, ctx.currentTime)
  gain.setTargetAtTime(settings.music / 100, ctx.currentTime, theme.paused ? .35 : .04)
  if (theme.paused) void theme.play().catch(() => {
    // Some mobile browsers require another gesture after returning to the tab.
  })
}

document.addEventListener('visibilitychange', () => {
  if (musicGain) updateMusic()
})

export function chime(notes: number[]) {
  if (!window.AudioContext) return
  const ctx = context ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  notes.forEach((frequency, index) => {
    const start = ctx.currentTime + 0.075 * index
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(0.055, start + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.6)
    oscillator.connect(gain).connect(ctx.destination)
    oscillator.start(start)
    oscillator.stop(start + 0.65)
  })
}

// A short filtered burst gives the card an audible paper edge.
export function rustle(count = 1) {
  if (!window.AudioContext) return
  const ctx = context ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.13), ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  for (let i = 0; i < count; i++) {
    const start = ctx.currentTime + 0.105 * i
    const paper = ctx.createBufferSource()
    paper.buffer = noise
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1900 + i * 120, start)
    filter.frequency.exponentialRampToValueAtTime(520, start + .11)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, start)
    gain.gain.linearRampToValueAtTime(.052, start + .015)
    gain.gain.exponentialRampToValueAtTime(.0001, start + .125)
    paper.connect(filter).connect(gain).connect(ctx.destination)
    paper.start(start)
  }
}
