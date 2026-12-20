import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import { uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import { BUDDHA_SITE } from '../../utils/terrain.js'
import SpiritualHalo from './SpiritualHalo.jsx'

function Figure({ statue, materials }) {
  if (statue.kind === 'model') return <primitive object={statue.object} />
  return (
    <>
      <mesh geometry={statue.body} material={materials.statue} castShadow receiveShadow />
      <mesh geometry={statue.head} material={materials.statue} castShadow receiveShadow />
      <primitive object={statue.curls} />
    </>
  )
}

export default function Buddha({ assets }) {
  const { statue, slab, materials, tier } = assets
  const figure = useRef()

  useFrame(() => {
    const reveal = uniforms.uEnergy.value
    figure.current.visible = reveal > 0.001
    for (const material of statue.materials) {
      const fading = reveal < 0.999
      if (material.transparent !== fading) {
        material.transparent = fading
        material.needsUpdate = true
      }
      material.opacity = reveal
    }
  })

  const hover = (on) => () => {
    document.body.style.cursor = on ? 'pointer' : ''
  }

  const select = (event) => {
    event.stopPropagation()
    const state = useStore.getState()
    if (event.delta < 6 && state.phase === 'experience' && !state.growing) state.shot('buddha')
  }

  return (
    <group position={[BUDDHA_SITE.x, BUDDHA_SITE.y, BUDDHA_SITE.z]}>
      <mesh
        geometry={slab}
        material={materials.stone}
        position={[0, -(BUDDHA_SITE.slabHeight + 0.35) / 2, 0.12]}
        castShadow
        receiveShadow
      />
      <group ref={figure}>
        <Figure statue={statue} materials={materials} />
        <ContactShadows
          position={[0, 0.012, 0.1]}
          scale={2.8}
          far={1.2}
          blur={2.2}
          opacity={0.55}
          resolution={256}
          frames={1}
        />
      </group>
      {/* Simple hit area, so pointer moves never test the detailed mesh. */}
      <mesh
        visible={false}
        position-y={1}
        onClick={select}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        <cylinderGeometry args={[0.95, 0.95, 2.1, 12]} />
      </mesh>
      <SpiritualHalo tier={tier} />
    </group>
  )
}
