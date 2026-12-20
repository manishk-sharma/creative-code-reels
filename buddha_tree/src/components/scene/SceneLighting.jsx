import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { env } from '../../store/runtime.js'

export default function SceneLighting({ tier }) {
  const gl = useThree((s) => s.gl)
  const sun = useRef()
  const hemi = useRef()
  const fill = useRef()
  const rim = useRef()
  const frame = useRef(0)

  useEffect(() => {
    sun.current.target.position.set(0, 5, 0)
    sun.current.target.updateMatrixWorld()
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl, tier])

  useFrame(() => {
    sun.current.position.copy(env.sunDir).multiplyScalar(55)
    sun.current.position.y += 5
    sun.current.color.copy(env.sun)
    sun.current.intensity = env.sunI
    hemi.current.color.copy(env.hemiSky)
    hemi.current.groundColor.copy(env.hemiGround)
    hemi.current.intensity = env.hemiI
    fill.current.color.copy(env.fill)
    fill.current.intensity = env.fillI
    rim.current.color.copy(env.rim)
    rim.current.intensity = env.rimI

    // Lower tiers refresh the shadow map every second or third frame.
    if (frame.current++ % tier.shadowEvery === 0) gl.shadowMap.needsUpdate = true
  })

  return (
    <>
      <hemisphereLight ref={hemi} />
      <directionalLight
        key={tier.shadow}
        ref={sun}
        castShadow
        shadow-mapSize={[tier.shadow, tier.shadow]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      >
        <orthographicCamera attach="shadow-camera" args={[-14, 14, 13, -13, 1, 120]} />
      </directionalLight>
      <directionalLight ref={fill} position={[4, 6, 14]} />
      <directionalLight ref={rim} position={[-5, 9, -13]} />
    </>
  )
}
