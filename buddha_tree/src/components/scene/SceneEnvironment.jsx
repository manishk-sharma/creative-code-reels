import { useEffect, useLayoutEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import gsap from 'gsap'
import * as THREE from 'three'
import { env } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import { MODES, cloneEnv, mixEnv } from '../../utils/modes.js'

export default function SceneEnvironment() {
  const mode = useStore((s) => s.mode)
  const scene = useThree((s) => s.scene)

  useLayoutEffect(() => {
    scene.fog = new THREE.FogExp2(env.fog.getHex(), env.fogD)
    return () => {
      scene.fog = null
    }
  }, [scene])

  // Blend from whatever is on screen now, so modes can be switched mid-transition.
  useEffect(() => {
    const from = cloneEnv(env)
    const progress = { t: 0 }
    const tween = gsap.to(progress, {
      t: 1,
      duration: 4,
      ease: 'sine.inOut',
      onUpdate: () => mixEnv(env, from, MODES[mode], progress.t),
    })
    return () => tween.kill()
  }, [mode])

  useFrame(() => {
    if (scene.fog) {
      scene.fog.color.copy(env.fog)
      scene.fog.density = env.fogD
    }
    scene.environmentIntensity = env.envI
  })

  return (
    <Environment resolution={64} frames={1}>
      <color attach="background" args={['#3d443d']} />
      <Lightformer intensity={1.6} color="#ffe2bd" position={[0, 5, -7]} scale={[12, 6, 1]} target={[0, 0, 0]} />
      <Lightformer intensity={0.9} color="#b9d0e6" position={[0, 9, 0.1]} scale={[14, 14, 1]} target={[0, 0, 0]} />
      <Lightformer intensity={0.5} color="#7a6a45" position={[0, -6, 0.1]} scale={[14, 14, 1]} target={[0, 0, 0]} />
    </Environment>
  )
}
