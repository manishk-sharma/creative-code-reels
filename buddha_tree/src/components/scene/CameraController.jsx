import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import gsap from 'gsap'
import * as THREE from 'three'
import { uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import { clamp, damp, lerp } from '../../utils/random.js'
import { BUDDHA_SITE, terrainHeight } from '../../utils/terrain.js'

const vec = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = vec(0, 1, 0)
const STATUE = vec(BUDDHA_SITE.x, BUDDHA_SITE.y + 1, BUDDHA_SITE.z)
const away = vec(0, 0, 0)
const axis = vec(0, 0, 0)

// Pull back on narrow screens so the whole canopy still fits.
const fit = (aspect) => clamp(1.3 / aspect, 1, 1.45)

const homeView = (aspect) => {
  const k = fit(aspect)
  return { pos: vec(3.2 * k, 3.6 + (k - 1) * 2, 23.5 * k), look: vec(0, 6.2, 0) }
}

const VIEWS = {
  home: homeView,
  buddha: (aspect) => ({
    pos: vec(1.1, 2.15, 3.7 + 5 * fit(aspect)),
    look: vec(0, BUDDHA_SITE.y + 1.05, 3.7),
  }),
  roots: () => ({ pos: vec(4.8, 1.6, 5.4), look: vec(0.4, 0.5, 0.4) }),
  canopy: () => ({ pos: vec(4.4, 1.9, 8.2), look: vec(0, 8.2, 0) }),
}

const PATHS = {
  opening: {
    duration: 22,
    pos: [
      vec(2.8, 0.8, 4.4),
      vec(3.7, 1.9, 4.8),
      vec(4, 3.4, 5.6),
      vec(1.5, 3.3, 11.5),
      vec(-6, 4.6, 19),
      vec(-2.2, 2.3, 10),
    ],
    look: [
      vec(0.6, 0.4, 0.6),
      vec(0.3, 2.4, 0),
      vec(0, 6.4, 0),
      vec(0, 7.6, 0),
      vec(0, 6, 0),
      vec(0, 1.7, 3),
    ],
  },
  growth: {
    duration: 20,
    pos: [vec(1, 1, 3), vec(3.2, 1.3, 5.8), vec(5.2, 2.8, 9.5), vec(3.6, 4.6, 16), vec(-4, 4.6, 21)],
    look: [vec(0, 0.55, 0), vec(0, 0.5, 0), vec(0, 3, 0), vec(0, 6, 0), vec(0, 6.4, 0)],
  },
}

// Moves around the trunk instead of cutting straight through it.
function orbitLerp(out, a, b, t) {
  const from = Math.atan2(a.x, a.z)
  const turn = Math.atan2(b.x, b.z) - from
  const angle = from + Math.atan2(Math.sin(turn), Math.cos(turn)) * t
  const r = lerp(Math.hypot(a.x, a.z), Math.hypot(b.x, b.z), t)
  out.set(Math.sin(angle) * r, lerp(a.y, b.y, t), Math.cos(angle) * r)
}

// Keeps the camera above ground and outside the trunk and statue.
function keepClear(p) {
  const r = Math.hypot(p.x, p.z)
  if (p.y < 6.5 && r < 2.6) {
    const k = 2.6 / Math.max(r, 0.001)
    p.x *= k
    p.z *= k
  }
  if (uniforms.uEnergy.value > 0.05) {
    away.copy(p).sub(STATUE)
    const d = away.length()
    if (d < 1.9) p.copy(STATUE).addScaledVector(away.divideScalar(Math.max(d, 0.001)), 1.9)
  }
  p.y = Math.max(p.y, terrainHeight(p.x, p.z) + 0.45)
}

export default function CameraController() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const get = useThree((s) => s.get)
  const shot = useStore((s) => s.camera)
  const paused = useStore((s) => s.paused)
  const autoRotate = useStore(
    (s) => !s.paused && !s.cinematic && (s.phase === 'experience' ? s.autoRotate : !s.reducedMotion),
  )

  const controls = useRef()
  const tween = useRef(null)
  const live = useRef(false)
  const pose = useRef({ pos: vec(0, 0, 0), look: vec(0, 6, 0) })
  const offset = useRef(vec(0, 0, 0))
  const sway = useRef({ x: 0, y: 0 })

  const release = () => {
    live.current = false
    controls.current.target.copy(pose.current.look)
    controls.current.enabled = true
    useStore.getState().update({ cinematic: false })
  }

  useEffect(() => {
    const c = controls.current
    const { width, height } = get().size
    const aspect = width / height
    const home = homeView(aspect)
    tween.current?.kill()

    const place = ({ pos, look }) => {
      live.current = false
      offset.current.set(0, 0, 0)
      camera.position.copy(pos)
      c.target.copy(look)
      c.enabled = true
      c.update()
      useStore.getState().update({ cinematic: false })
    }

    const play = (duration, ease, sample) => {
      live.current = true
      c.enabled = false
      useStore.getState().update({ cinematic: true })
      const progress = { t: 0 }
      sample(0)
      tween.current = gsap.to(progress, {
        t: 1,
        duration,
        ease,
        onUpdate: () => sample(progress.t),
        onComplete: release,
      })
    }

    const path = PATHS[shot.type]
    if (path) {
      const pos = new THREE.CatmullRomCurve3([...path.pos, home.pos])
      const look = new THREE.CatmullRomCurve3([...path.look, home.look])
      play(path.duration, 'sine.inOut', (t) => {
        pos.getPoint(t, pose.current.pos)
        look.getPoint(t, pose.current.look)
      })
    } else {
      const view = (VIEWS[shot.type] ?? homeView)(aspect)
      if (shot.type === 'intro' || useStore.getState().reducedMotion) {
        place(view)
      } else {
        const from = { pos: camera.position.clone(), look: c.target.clone() }
        play(3.2, 'power2.inOut', (t) => {
          orbitLerp(pose.current.pos, from.pos, view.pos, t)
          pose.current.look.lerpVectors(from.look, view.look, t)
        })
      }
    }

    return () => tween.current?.kill()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shot.id, camera])

  useEffect(() => {
    tween.current?.paused(paused)
  }, [paused])

  // Any drag, pinch or scroll hands the camera back to the visitor.
  useEffect(() => {
    const element = gl.domElement
    const takeOver = () => {
      if (!live.current) return
      tween.current?.kill()
      release()
    }
    const onKey = (event) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      const turn = { ArrowLeft: -0.09, ArrowRight: 0.09 }[event.key]
      const zoom = { ArrowUp: 0.94, ArrowDown: 1.06 }[event.key]
      if (!turn && !zoom) return
      event.preventDefault()
      takeOver()
      const c = controls.current
      camera.position.sub(c.target)
      if (turn) camera.position.applyAxisAngle(UP, turn)
      if (zoom) camera.position.multiplyScalar(zoom)
      camera.position.add(c.target)
    }

    element.addEventListener('pointerdown', takeOver)
    element.addEventListener('wheel', takeOver, { passive: true })
    window.addEventListener('keydown', onKey)
    return () => {
      element.removeEventListener('pointerdown', takeOver)
      element.removeEventListener('wheel', takeOver)
      window.removeEventListener('keydown', onKey)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, camera])

  // Remove last frame's parallax before OrbitControls (priority -1) reads the camera.
  useFrame(() => {
    camera.position.sub(offset.current)
    offset.current.set(0, 0, 0)
  }, -2)

  useFrame(({ pointer }, delta) => {
    if (live.current) {
      camera.position.copy(pose.current.pos)
      keepClear(camera.position)
      camera.lookAt(pose.current.look)
      return
    }

    const target = controls.current.target
    keepClear(camera.position)
    const on = useStore.getState().parallax && !matchMedia('(pointer: coarse)').matches
    sway.current.x = damp(sway.current.x, on ? pointer.x : 0, 2.5, delta)
    sway.current.y = damp(sway.current.y, on ? pointer.y : 0, 2.5, delta)

    const reach = camera.position.distanceTo(target) * 0.014
    offset.current
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 0), sway.current.x * reach)
      .addScaledVector(axis.setFromMatrixColumn(camera.matrixWorld, 1), sway.current.y * reach * 0.6)
    camera.position.add(offset.current)
    camera.lookAt(target)
  })

  return (
    <OrbitControls
      ref={controls}
      enableDamping
      dampingFactor={0.055}
      enablePan={false}
      rotateSpeed={0.55}
      zoomSpeed={0.6}
      minDistance={2.4}
      maxDistance={36}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI * 0.72}
      autoRotate={autoRotate}
      autoRotateSpeed={0.35}
    />
  )
}
