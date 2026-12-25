import air from './audio/air.mp3?inline'
import ruins from './audio/ruins.mp3?inline'
import type { Cue, Ride } from './ride'

// Source times are seconds in the two bundled recordings, before playback-rate changes.
type Cut = [offset: number, length: number, rate: number, gain: number, delay?: number, wind?: boolean]
const cuts: Record<Cue, Cut[]> = {
  jump:  [[4.75, .33, 1.75, .42], [2.1, .64, 1.9, .37, .015, true]],
  land:  [[5.31, .58, 1.91, .49], [4.79, .38, 1.35, .39, .065]],
  hit:   [[5.27, 1.85, 1.07, .89], [4.3, .77, 1.7, .51, .084], [2.1, .44, .43, .37, .11]],
  clear: [[.34, .73, 1.1, .38], [4.5, .48, 1.63, .21, 0, true]],
  gate:  [[1.51, .59, 1.12, .49], [3.5, .42, 1.83, .23, .019, true]],
  boost: [[1.51, 1.4, 1.21, .62], [.09, 1, .83, .4, .1], [7, 2, 1.82, .56, .1, true]],
  miss:  [[4.34, .43, .79, .55], [5.9, .44, .91, .25, 0, true]],
  zone:  [[1.51, 1.5, .82, .6], [.02, 1.3, .92, .44, .13]],
  win:   [[1.51, 1.5, 1.06, .79], [7, 1.45, 1.55, .45, 0, true], [0, 1.5, .59, .55, .22]],
  lost:  [[5.5, 3, .77, .44], [1.51, 1.42, .42, .49]],
  click: [[2.15, .21, 1.32, .65]],
}

// Blend the ends of a gravel cut so the tire loop stays seamless at changing speeds.
function tireBuffer(ctx: AudioContext, sample: AudioBuffer) {
  const rate = sample.sampleRate
  const start = Math.round(4.04 * rate), n = Math.round(1.1 * rate), fade = Math.round(.12 * rate)
  const out = ctx.createBuffer(sample.numberOfChannels, n, rate)
  for (let c = 0; c < out.numberOfChannels; c++) {
    const input = sample.getChannelData(c), output = out.getChannelData(c)
    output.set(input.subarray(start, start + n))
    for (let i = 0; i < fade; i++) {
      const a = .5 * Math.PI * i / fade
      output[i] = Math.cos(a) * input[start + n + i] + Math.sin(a) * output[i]
    }
  }
  return out
}

function loop(ctx: AudioContext, master: GainNode, buffer: AudioBuffer, cutoff = 0) {
  const source = ctx.createBufferSource()
  const volume = ctx.createGain()
  volume.gain.value = 0
  source.buffer = buffer
  source.loop = true
  if (cutoff) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = cutoff
    source.connect(filter).connect(volume)
  } else source.connect(volume)
  volume.connect(master)
  source.start()
  let lastLevel = 0, lastRate = 1
  return (level: number, rate: number) => {
    if (Math.abs(lastLevel - level) > .004 || level === 0 && lastLevel !== 0) {
      volume.gain.setTargetAtTime(level, ctx.currentTime, level === 0 ? .008 : .041)
      lastLevel = level
    }
    if (Math.abs(lastRate - rate) > .009) {
      source.playbackRate.setTargetAtTime(rate, ctx.currentTime, .045)
      lastRate = rate
    }
  }
}

export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private tracks?: {
    samples: AudioBuffer
    breeze: AudioBuffer
    wind: ReturnType<typeof loop>
    tires: ReturnType<typeof loop>
    brake: ReturnType<typeof loop>
  }
  private active = new Set<AudioBufferSourceNode>()
  private muted = false
  private mode: Ride['mode'] = 'menu'
  private clicked = -Infinity

  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext({latencyHint: 'interactive'})
      const master = this.master = ctx.createGain()
      master.gain.value = this.muted || this.mode === 'paused' ? 0 : .84
      master.connect(ctx.destination)
      // Vite supplies data URLs. Decode in memory even when launched via file://.
      const load = (url: string) => {
        const binary = atob(url.slice(url.indexOf(',') + 1))
        return ctx.decodeAudioData(Uint8Array.from(binary, c => c.charCodeAt(0)).buffer)
      }
      Promise.all([load(air), load(ruins)]).then(([breeze, samples]) => {
        this.tracks = {
          samples, breeze,
          wind: loop(ctx, master, breeze),
          tires: loop(ctx, master, tireBuffer(ctx, samples), 105),
          brake: loop(ctx, master, breeze, 1450),
        }
        if (performance.now() - this.clicked < 300) this.play('click')
      }).catch(() => { /* Allow riding on browsers without an MP3 decoder. */ })
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }

  private silence() {
    if (!this.ctx || !this.master) return
    const t = this.ctx.currentTime
    const off = this.muted || this.mode === 'paused'
    this.master.gain.setTargetAtTime(off ? 0 : .84, t, .002)
    if (off) {
      this.clicked = -Infinity
      for (const source of this.active) source.stop(t + .01)
      this.active.clear()
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.silence()
  }

  play(id: Cue) {
    if (this.muted || this.mode === 'paused') return
    const {ctx, master, tracks} = this
    if (!ctx || !master || !tracks) {
      if (id === 'click') this.clicked = performance.now()
      return
    }
    const variation = id === 'jump' || id === 'land' || id === 'hit' ? .96 + Math.random() * .08 : 1
    for (const [offset, length, rate, gain, delay = 0, wind] of cuts[id]) {
      const source = ctx.createBufferSource()
      source.buffer = wind ? tracks.breeze : tracks.samples
      source.playbackRate.value = rate * variation
      const t = ctx.currentTime + delay
      const duration = length / source.playbackRate.value
      const volume = ctx.createGain()
      volume.gain.setValueAtTime(0, t)
      volume.gain.linearRampToValueAtTime(gain, t + (wind ? .046 : .004))
      volume.gain.setValueAtTime(gain, t + duration * (wind ? .31 : .54))
      volume.gain.linearRampToValueAtTime(0, t + duration)
      source.connect(volume).connect(master)
      this.active.add(source)
      source.onended = () => this.active.delete(source)
      source.start(t, offset)
      source.stop(t + duration)
    }
  }

  update(r: Ride) {
    if (this.mode !== r.mode) {
      this.mode = r.mode
      this.silence()
    }
    const layers = this.tracks
    if (!layers) return
    const riding = r.mode === 'riding'
    const speed = riding ? Math.min(1, r.v / 25) : 0
    const rolling = r.height > 0 ? 0 : Math.sqrt(speed)
    const grit = r.edge ? .64 : [.34, .47, .23, .37][r.zone]
    const skid = Math.min(1, r.brake + Math.abs(r.drift) * 1.2)
    layers.wind(riding ? .055 + speed * .38 + r.lift * .13 + (r.boost ? .11 : 0) : 0, .78 + speed * .66)
    layers.tires(rolling * grit, .68 + speed * 2.1)
    layers.brake(rolling * skid * .69, 1.22 + speed * 1.3)
  }
}
