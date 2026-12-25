import air from './audio/air.mp3?inline'
import ruins from './audio/ruins.mp3?inline'
import type { Cue } from './session'

// 两段原始素材均由 Sound 生成。风声首尾等功率交叠，遗迹音效按秒切片。
type Cut = [start: number, length: number, rate: number, gain: number, delay?: number, breeze?: boolean]
const cuts: Record<Cue, Cut[]> = {
  jump: [[4.67, .37, 1.68, .34], [2.1, .49, 1.82, .28, 0, true]],
  land: [[5.43, .67, 1.84, .45], [4.78, .38, 1.1, .24]],
  hook: [[4.73, .29, 1.4, .55], [1.51, .43, .81, .32, .018], [3.1, .84, 1.7, .35, .06, true]],
  release: [[.38, .42, .7, .25], [6.3, .8, 1.5, .48, 0, true]],
  seed: [[0, 1.5, 1, .65]],
  seal: [[1.5, 2, .82, .68], [5.4, 4.6, 1.1, .36], [0, 1.5, .84, .46, .25]],
  fall: [[8, 1.2, .8, .48, 0, true], [5.83, 1.8, 1.1, .38]],
  win: [[3.5, 6.5, 1, .84], [0, 1.5, .67, .5, 2.1]],
  lose: [[5.4, 4.6, .8, .6], [1.5, 2, .45, .4]],
  click: [[2.17, .22, 1.21, .48]],
}

export class Sound {
  private ctx?: AudioContext
  private master?: GainNode
  private wind?: AudioBufferSourceNode
  private volume?: GainNode
  private samples?: AudioBuffer
  private muted = false
  private intensity = 0
  private pendingClick = false

  unlock() {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ctx = this.ctx = new AudioContext({ latencyHint: 'interactive' })
      const master = this.master = ctx.createGain()
      master.gain.value = this.muted ? 0 : .82
      master.connect(ctx.destination)
      const load = async (url: string) => {
        const data = await (await fetch(url)).arrayBuffer()
        return ctx.decodeAudioData(data)
      }
      Promise.all([load(air), load(ruins)]).then(([loop, samples]) => {
        this.samples = samples
        const wind = this.wind = ctx.createBufferSource()
        wind.buffer = loop
        wind.loop = true
        const volume = this.volume = ctx.createGain()
        volume.gain.value = 0
        wind.connect(volume).connect(master)
        wind.start()
        this.applyWind()
        if (this.pendingClick) this.play('click')
      }).catch(() => { /* 设备不支持 MP3 解码时仍可游玩。 */ })
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {})
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : .82, this.ctx.currentTime, .016)
    }
  }

  play(id: Cue) {
    if (this.muted) return
    const {ctx, master, samples, wind} = this
    if (!samples || !ctx || !master || !wind) {
      if (id === 'click') this.pendingClick = true
      return
    }
    const variation = id === 'jump' || id === 'land' || id === 'hook' ? .96 + Math.random() * .08 : 1
    for (const [start, length, rate, level, delay = 0, breeze] of cuts[id]) {
      const source = ctx.createBufferSource()
      source.buffer = breeze ? wind.buffer : samples
      source.playbackRate.value = rate * variation
      const t = ctx.currentTime + delay
      const duration = length / source.playbackRate.value
      const volume = ctx.createGain()
      volume.gain.setValueAtTime(0, t)
      volume.gain.linearRampToValueAtTime(level, t + (breeze ? .045 : .005))
      volume.gain.setValueAtTime(level, t + duration * (breeze ? .32 : .62))
      volume.gain.linearRampToValueAtTime(0, t + duration)
      source.connect(volume).connect(master)
      source.start(t, start)
      source.stop(t + duration)
    }
  }

  update(speed: number, active: boolean) {
    const next = active ? .1 + Math.min(1, speed / 27) * .9 : 0
    if (Math.abs(this.intensity - next) < .015) return
    this.intensity = next
    this.applyWind()
  }

  private applyWind() {
    if (!this.ctx || !this.wind || !this.volume) return
    const t = this.ctx.currentTime
    this.volume.gain.setTargetAtTime(.53 * this.intensity, t, .14)
    this.wind.playbackRate.setTargetAtTime(.9 + .45 * this.intensity, t, .26)
  }
}
