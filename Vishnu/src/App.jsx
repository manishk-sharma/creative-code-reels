import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { checkAssets } from './lib/assets'
import { QUALITY, useScene } from './lib/store'
import { Aura, Clock, CosmicOcean, CosmicSky, Dust, Lighting, Post } from './components/Environment3D'
import { Deities, Lotuses, Sheshnag } from './components/Figures'
import CameraRig from './components/CameraRig'
import { Interface, Loading } from './components/Interface'

export default function App() {
  const [webgl] = useState(() => !!document.createElement('canvas').getContext('webgl2'))
  const quality = useScene((s) => s.quality),
    effects = useScene((s) => s.effects)
  const found = useScene((s) => s.found),
    patch = useScene((s) => s.patch)
  useEffect(() => {
    checkAssets().then((found) => patch({ found }))
  }, [patch])
  if (!webgl)
    return (
      <p className="fatal">
        This experience needs WebGL 2. Turn on hardware acceleration or try another browser.
      </p>
    )
  const q = QUALITY[quality]
  return (
    <>
      {found && (
        <Canvas
          shadows={q.shadow > 0}
          dpr={q.dpr}
          camera={{ fov: 38, near: 0.1, far: 400, position: [22, 7, 34] }}
          gl={{ toneMappingExposure: 1.15 }}
        >
          <Clock />
          <CosmicSky />
          <CosmicOcean />
          <Lighting />
          <Sheshnag />
          <Lotuses />
          <Deities />
          {effects && (
            <>
              <Aura />
              <Dust />
            </>
          )}
          <CameraRig />
          <Post />
        </Canvas>
      )}
      <Interface />
      <Loading />
    </>
  )
}
