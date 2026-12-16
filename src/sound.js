// Short physical effects. No external audio assets.
let ctx,
  output,
  noise,
  lastHit = 0
let enabled = true
export function audioOn(value) {
  enabled = value
  if (output) output.gain.value = value ? 0.39 : 0
}
export function unlock() {
  if (!window.AudioContext || !enabled) return
  if (!ctx) {
    ctx = new AudioContext()
    output = ctx.createGain()
    output.gain.value = 0.39
    output.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.6, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
function pulse(from, to, duration, volume, air = false) {
  const t = ctx.currentTime
  const env = ctx.createGain()
  env.gain.setValueAtTime(0.0001, t)
  env.gain.exponentialRampToValueAtTime(volume, t + 0.005)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  env.connect(output)
  let source, shape
  if (air) {
    source = ctx.createBufferSource()
    source.buffer = noise
    shape = ctx.createBiquadFilter()
    shape.type = 'bandpass'
    shape.Q.value = 1.15
    source.connect(shape)
  } else {
    source = shape = ctx.createOscillator()
  }
  shape.frequency.setValueAtTime(from, t)
  shape.frequency.exponentialRampToValueAtTime(to, t + duration)
  shape.connect(env)
  source.start(t)
  source.stop(t + duration)
}
export function sound(name) {
  if (!enabled || !ctx) return
  const wiggle = 1 + Math.random() * 0.26
  if (name === 'hit' || name === 'bank') {
    if (ctx.currentTime - lastHit < 0.046) return
    lastHit = ctx.currentTime
    pulse(1100 * wiggle, 210, 0.08, 0.25, true)
    pulse(280 * wiggle, 96, 0.059, 0.17)
  }
  if (name === 'fire') {
    pulse(535 * wiggle, 75, 0.103, 0.19)
    pulse(3400, 680, 0.075, 0.105, true)
  }
  if (name === 'pop' || name === 'heal' || name === 'click') {
    pulse(172 * wiggle, name === 'heal' ? 1390 : 690, 0.111, 0.36)
    pulse(1250 * wiggle, 80, 0.174, 0.32, true)
  }
  if (name === 'hurt' || name === 'over' || name === 'rush') {
    pulse(147, 34, 0.36, 0.58)
    pulse(1500, 90, 0.34, 0.63, true)
  }
  if (name === 'dash' || name === 'clear' || name === 'shock') {
    pulse(330, 5100, 0.375, 0.67, true)
    pulse(268, 42, 0.22, 0.28)
  }
}
