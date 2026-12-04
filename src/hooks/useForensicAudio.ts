import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Synthesized forensic audio via Web Audio API — no external files, no network.
 * Scan hum on demand; clean chime on exorcism.
 */
export function useForensicAudio() {
  const [soundOn, setSoundOn] = useState(true)
  const ctxRef = useRef<AudioContext | null>(null)
  const humNodesRef = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null)

  const getCtx = useCallback(() => {
    if (typeof window === 'undefined') return null
    if (!ctxRef.current) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return null
      ctxRef.current = new Ctx()
    }
    return ctxRef.current
  }, [])

  const stopHum = useCallback(() => {
    const nodes = humNodesRef.current
    if (!nodes) return
    try {
      const now = nodes.gain.context.currentTime
      nodes.gain.gain.cancelScheduledValues(now)
      nodes.gain.gain.setValueAtTime(nodes.gain.gain.value, now)
      nodes.gain.gain.linearRampToValueAtTime(0, now + 0.15)
      nodes.osc.stop(now + 0.2)
    } catch {
      /* already stopped */
    }
    humNodesRef.current = null
  }, [])

  /** Low-frequency forensic scan hum (~1.2s, matches X-ray sweep). */
  const playScanHum = useCallback(() => {
    if (!soundOn) return
    const ctx = getCtx()
    if (!ctx) return

    void ctx.resume()
    stopHum()

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(55, ctx.currentTime)
    osc.frequency.linearRampToValueAtTime(72, ctx.currentTime + 0.6)
    osc.frequency.linearRampToValueAtTime(48, ctx.currentTime + 1.2)

    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(0.04, ctx.currentTime + 0.08)
    gain.gain.linearRampToValueAtTime(0.028, ctx.currentTime + 0.9)
    gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2)

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 1.25)
    humNodesRef.current = { osc, gain }
  }, [getCtx, soundOn, stopHum])

  /** Clean phosphor chime on successful exorcism. */
  const playExorciseChime = useCallback(() => {
    if (!soundOn) return
    const ctx = getCtx()
    if (!ctx) return

    void ctx.resume()
    stopHum()

    const now = ctx.currentTime
    const notes = [523.25, 659.25, 783.99] // C5 E5 G5

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now)
      const t0 = now + i * 0.09
      gain.gain.setValueAtTime(0, t0)
      gain.gain.linearRampToValueAtTime(0.055, t0 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t0)
      osc.stop(t0 + 0.5)
    })
  }, [getCtx, soundOn, stopHum])

  const toggleSound = useCallback(() => {
    const enabling = !soundOn
    if (!enabling) stopHum()
    setSoundOn(enabling)

    if (!enabling) return

    // User gesture unlocks AudioContext; brief confirmation tick
    const ctx = getCtx()
    if (!ctx) return
    void ctx.resume().then(() => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.03, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start()
      osc.stop(ctx.currentTime + 0.13)
    })
  }, [getCtx, soundOn, stopHum])

  useEffect(() => {
    return () => {
      stopHum()
      void ctxRef.current?.close()
      ctxRef.current = null
    }
  }, [stopHum])

  return { soundOn, toggleSound, playScanHum, playExorciseChime }
}
