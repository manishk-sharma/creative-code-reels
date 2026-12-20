import { ASSETS } from '../config/assets.js'
import { uniforms } from '../store/runtime.js'
import { useStore } from '../store/useStore.js'

// Plays the files listed in config/assets.js and synthesises any missing layer.
export class AmbientAudio {
  constructor() {
    const Context = window.AudioContext || window.webkitAudioContext
    this.ctx = new Context()
    this.timers = new Set()
    this.running = false
    this.master = this.gain(0, this.ctx.destination)

    const reverb = this.ctx.createConvolver()
    const length = this.ctx.sampleRate * 3
    const impulse = this.ctx.createBuffer(2, length, this.ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = impulse.getChannelData(c)
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.8)
    }
    reverb.buffer = impulse
    reverb.connect(this.master)
    this.space = this.gain(0.5, reverb)
    this.layers()
  }

  gain(value, destination) {
    const node = this.ctx.createGain()
    node.gain.value = value
    node.connect(destination)
    return node
  }

  async file(name, level) {
    const url = ASSETS.audio[name]
    if (!url) return false
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const source = this.ctx.createBufferSource()
      source.buffer = await this.ctx.decodeAudioData(await response.arrayBuffer())
      source.loop = true
      source.connect(this.gain(level, this.master))
      source.start()
      return true
    } catch (error) {
      console.warn(`Could not play ${url}; using the synthesised layer.`, error)
      return false
    }
  }

  async layers() {
    if (!(await this.file('wind', 0.5))) this.synthWind()
    if (!(await this.file('forest', 0.4))) this.synthForest()
    if (!(await this.file('birds', 0.35))) this.every(3, 9, () => this.synthBird())
    if (!(await this.file('bells', 0.4))) this.every(13, 26, () => this.synthBell())
    if (!(await this.file('music', 0.35))) this.synthPad()
  }

  every(min, max, action) {
    const next = () => {
      const timer = setTimeout(() => {
        this.timers.delete(timer)
        if (this.running) action()
        next()
      }, (min + Math.random() * (max - min)) * 1000)
      this.timers.add(timer)
    }
    next()
  }

  noise() {
    const length = this.ctx.sampleRate * 6
    const buffer = this.ctx.createBuffer(2, length, this.ctx.sampleRate)
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c)
      let brown = 0
      for (let i = 0; i < length; i++) {
        brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02
        data[i] = brown * 3.2
      }
    }
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    return source
  }

  synthWind() {
    const source = this.noise()
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 380
    const level = this.gain(0.1, this.master)
    source.connect(filter).connect(level)
    source.start()

    // Follow the visible wind.
    this.windTimer = setInterval(() => {
      const now = this.ctx.currentTime
      const wind = uniforms.uWind.value
      const gust = uniforms.uGust.value
      level.gain.setTargetAtTime(0.05 + wind * 0.16 + gust * 0.22, now, 0.6)
      filter.frequency.setTargetAtTime(300 + wind * 220 + gust * 480, now, 0.8)
    }, 250)
  }

  synthForest() {
    const source = this.noise()
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 2600
    filter.Q.value = 0.5
    source.connect(filter).connect(this.gain(0.16, this.master))
    source.start()
  }

  synthBird() {
    if (useStore.getState().mode === 'moonlight') return
    const { ctx } = this
    const pan = ctx.createStereoPanner()
    pan.pan.value = Math.random() * 1.6 - 0.8
    pan.connect(this.space)

    const notes = 2 + Math.floor(Math.random() * 4)
    const base = 2300 + Math.random() * 1500
    for (let i = 0; i < notes; i++) {
      const at = ctx.currentTime + i * (0.13 + Math.random() * 0.07)
      const osc = ctx.createOscillator()
      const level = this.gain(0, pan)
      osc.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), at)
      osc.frequency.exponentialRampToValueAtTime(base * (1.1 + Math.random() * 0.3), at + 0.09)
      level.gain.setValueAtTime(0, at)
      level.gain.linearRampToValueAtTime(0.035, at + 0.02)
      level.gain.exponentialRampToValueAtTime(0.0001, at + 0.12)
      osc.connect(level)
      osc.start(at)
      osc.stop(at + 0.14)
    }
  }

  synthBell() {
    const { ctx } = this
    const now = ctx.currentTime
    const base = [196, 220, 261.6, 293.7][Math.floor(Math.random() * 4)]
    for (const [ratio, level, decay] of [
      [1, 0.1, 9],
      [2, 0.05, 7],
      [2.76, 0.035, 5],
      [4.07, 0.018, 3.4],
      [5.4, 0.01, 2.2],
    ]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = base * ratio
      const envelope = this.gain(0, this.space)
      envelope.gain.setValueAtTime(0, now)
      envelope.gain.linearRampToValueAtTime(level, now + 0.015)
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + decay)
      osc.connect(envelope)
      osc.start(now)
      osc.stop(now + decay + 0.1)
    }
  }

  synthPad() {
    const { ctx } = this
    ;[98, 146.8, 196, 293.7].forEach((frequency, i) => {
      const osc = ctx.createOscillator()
      osc.frequency.value = frequency
      osc.detune.value = (i % 2 ? 1 : -1) * 4
      const level = this.gain(0.016, this.space)
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.03 + i * 0.017
      lfo.connect(this.gain(0.011, level.gain))
      osc.connect(level)
      osc.start()
      lfo.start()
    })
  }

  start(volume) {
    clearTimeout(this.sleep)
    this.running = true
    this.ctx.resume()
    this.setVolume(volume)
  }

  setVolume(volume) {
    this.master.gain.setTargetAtTime(volume, this.ctx.currentTime, 0.5)
  }

  stop() {
    this.running = false
    this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3)
    this.sleep = setTimeout(() => this.ctx.suspend(), 1500)
  }
}
