import { useEffect, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { selectTier, useStore } from '../../store/useStore.js'
import { buildAssets } from '../../utils/buildAssets.js'
import RuntimeDriver from './RuntimeDriver.jsx'
import SceneLighting from './SceneLighting.jsx'
import SceneEnvironment from './SceneEnvironment.jsx'
import CameraController from './CameraController.jsx'
import Atmosphere from '../environment/Atmosphere.jsx'
import Terrain from '../environment/Terrain.jsx'
import Grass from '../environment/Grass.jsx'
import Forest from '../environment/Forest.jsx'
import BodhiTree from '../tree/BodhiTree.jsx'
import Buddha from '../buddha/Buddha.jsx'
import GoldenParticles from '../effects/GoldenParticles.jsx'
import Fireflies from '../effects/Fireflies.jsx'
import SunRays from '../effects/SunRays.jsx'
import PostProcessing from '../effects/PostProcessing.jsx'

// Hides the loading screen only after real frames have been drawn.
function FirstFrames() {
  const frames = useRef(0)
  useFrame(() => {
    if (++frames.current === 4) useStore.getState().ready()
  })
  return null
}

function useAssets() {
  const tierName = useStore(selectTier)

  useEffect(() => {
    let alive = true
    const { update } = useStore.getState()
    buildAssets(tierName, {
      cancelled: () => !alive,
      onProgress: (progress, status) => {
        if (alive && useStore.getState().phase === 'loading') update({ progress, status })
      },
    })
      .then((next) => {
        if (!next) return
        if (!alive) return next.dispose()
        const previous = useStore.getState().assets
        update({ assets: next })
        if (previous) setTimeout(() => previous.dispose(), 300)
      })
      .catch((error) => {
        console.error(error)
        if (alive) update({ error: 'The scene could not be prepared on this device.' })
      })
    return () => {
      alive = false
    }
  }, [tierName])

  return useStore((s) => s.assets)
}

export default function Experience() {
  const assets = useAssets()
  const dprScale = useStore((s) => s.dprScale)
  const monitor = useStore((s) => s.quality === 'auto' && s.phase === 'experience' && !s.paused)

  if (!assets) return null
  const { tier } = assets
  const dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, tier.dpr) * dprScale)

  return (
    <Canvas
      className="stage"
      shadows
      dpr={dpr}
      camera={{ fov: 42, near: 0.1, far: 600, position: [3.2, 3.6, 23.5] }}
      gl={{ antialias: !tier.post, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.setAttribute(
          'aria-label',
          'Interactive 3D scene of a Bodhi tree with a meditating Buddha',
        )
        gl.domElement.setAttribute('role', 'img')
      }}
    >
      <RuntimeDriver />
      <SceneEnvironment />
      <SceneLighting tier={tier} />
      <Atmosphere tier={tier} />
      <Terrain assets={assets} />
      <Grass assets={assets} />
      <Forest assets={assets} />
      <BodhiTree assets={assets} />
      <Buddha assets={assets} />
      <GoldenParticles tier={tier} />
      <Fireflies tier={tier} />
      <SunRays tier={tier} />
      <CameraController />
      {tier.post && <PostProcessing tier={tier} />}
      {monitor && (
        <PerformanceMonitor
          bounds={(hz) => (hz > 90 ? [48, 85] : [30, 55])}
          flipflops={4}
          onDecline={() => useStore.getState().decline()}
          onIncline={() => useStore.getState().incline()}
        />
      )}
      <FirstFrames />
    </Canvas>
  )
}
