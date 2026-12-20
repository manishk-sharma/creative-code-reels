import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import { GROWTH_END, env, uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import { damp, smoothstep } from '../../utils/random.js'

// Advances the shared uniforms once per frame and runs the growth clock.
export default function RuntimeDriver() {
  const growthRun = useStore((s) => s.growthRun)
  const paused = useStore((s) => s.paused)
  const growth = useRef(null)

  useEffect(() => {
    if (!growthRun) return undefined
    uniforms.uGrow.value = 0
    const tween = gsap.to(uniforms.uGrow, {
      value: GROWTH_END,
      duration: GROWTH_END,
      ease: 'none',
      onComplete: () => useStore.getState().update({ growing: false }),
    })
    growth.current = tween
    return () => tween.kill()
  }, [growthRun])

  useEffect(() => {
    growth.current?.paused(paused)
  }, [paused])

  useFrame(({ gl }, delta) => {
    const dt = Math.min(delta, 0.05)
    const state = useStore.getState()
    const u = uniforms
    u.uViewH.value = gl.domElement.height

    if (!state.paused) {
      u.uTime.value += dt
      const t = u.uTime.value
      const weather = Math.sin(t * 0.21) + Math.sin(t * 0.137 + 1.9) + Math.sin(t * 0.073 + 4.2)
      const gust = state.gusts ? smoothstep(0.9, 2.4, weather) : 0
      u.uGust.value = damp(u.uGust.value, gust, 0.9, dt)
    }

    u.uWind.value = damp(u.uWind.value, state.wind * (state.reducedMotion ? 0.35 : 1), 2, dt)
    u.uEnergy.value = smoothstep(16.8, 19.6, u.uGrow.value)
    u.uSunColor.value.copy(env.sun).multiplyScalar(env.sunI)
    u.uTranslucency.value = env.trans
  }, -3)

  return null
}
