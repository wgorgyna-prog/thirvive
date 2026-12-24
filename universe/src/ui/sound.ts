// Optional sound — OFF by default. No sound on hover/scroll/drag; subtle cues only.
let ctx: AudioContext | null = null
export function cue(kind: 'select' | 'simulate' | 'approve' | 'verified' | 'warn', level: 'off' | 'key' | 'interactive') {
  if (level === 'off') return
  if (level === 'key' && kind === 'select') return
  try {
    ctx ??= new AudioContext()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    const f = { select: 660, simulate: 520, approve: 784, verified: 988, warn: 330 }[kind]
    o.frequency.value = f
    o.type = 'sine'
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25)
    o.connect(g).connect(ctx.destination)
    o.start()
    o.stop(ctx.currentTime + 0.3)
  } catch {
    /* audio unavailable */
  }
}
