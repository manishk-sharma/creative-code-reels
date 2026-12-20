import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import { VIEWS } from '../lib/assets'
import { useScene } from '../lib/store'

const INTRO = [
  ['sheshnag', 7],
  ['vishnu', 6],
  ['lakshmi', 5],
  ['brahma', 4],
  ['full', 5],
] // 27 seconds

export default function CameraRig() {
  const controls = useRef(),
    timeline = useRef(),
    get = useThree((s) => s.get)
  const shot = useScene((s) => s.shot),
    ready = useScene((s) => s.ready),
    autoRotate = useScene((s) => s.autoRotate)

  useEffect(() => {
    if (!ready) return
    const { camera, size } = get(),
      target = controls.current.target
    const wide = Math.max(1, 1.35 / (size.width / size.height)) // step back on narrow screens
    const tl = gsap.timeline({ defaults: { ease: 'sine.inOut' } })
    const add = (name, duration) => {
      const v = VIEWS[name],
        [x, y, z] = v.target,
        p = v.position.map((n, i) => v.target[i] + (n - v.target[i]) * wide)
      tl.to(camera.position, { x: p[0], y: p[1], z: p[2], duration }).to(target, { x, y, z, duration }, '<')
    }
    if (shot.name === 'intro') {
      camera.position.set(22, 7, 34)
      target.set(0, 3, 0)
      INTRO.forEach((s) => add(...s))
    } else add(shot.name, 2.2)
    timeline.current = tl
    return () => tl.kill()
  }, [shot, ready, get])

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      minDistance={2.5}
      maxDistance={45}
      minPolarAngle={0.1}
      maxPolarAngle={1.53}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
      onStart={() => timeline.current?.kill()}
    />
  )
}
