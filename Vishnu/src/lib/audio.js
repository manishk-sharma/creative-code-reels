// The ambience is synthesised, so there is no recording to license.
let ctx

export function setAudio(on) {
  if (!on) return ctx?.suspend()
  if (ctx) return ctx.resume()
  ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0.5
  master.connect(ctx.destination)

  const buf = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate),
    d = buf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

  const sea = ctx.createBufferSource()
  sea.buffer = buf
  sea.loop = true
  const low = ctx.createBiquadFilter()
  low.type = 'lowpass'
  low.frequency.value = 420
  const swell = ctx.createGain()
  swell.gain.value = 0.16
  const lfo = ctx.createOscillator(),
    depth = ctx.createGain()
  lfo.frequency.value = 0.08
  depth.gain.value = 0.1
  lfo.connect(depth).connect(swell.gain)
  sea.connect(low).connect(swell).connect(master)
  sea.start()
  lfo.start()

  for (const [f, v] of [
    [110, 0.05],
    [165, 0.025],
    [220.6, 0.02],
  ]) {
    const o = ctx.createOscillator(),
      g = ctx.createGain()
    o.frequency.value = f
    g.gain.value = v
    o.connect(g).connect(master)
    o.start()
  }
}
