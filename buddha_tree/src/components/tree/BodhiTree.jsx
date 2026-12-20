import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { uniforms } from '../../store/runtime.js'
import { smoothstep } from '../../utils/random.js'
import { terrainHeight } from '../../utils/terrain.js'
import TreeTrunk from './TreeTrunk.jsx'
import TreeBranches from './TreeBranches.jsx'
import TreeRoots from './TreeRoots.jsx'
import TreeLeaves from './TreeLeaves.jsx'
import FallingLeaves from './FallingLeaves.jsx'

function Seed() {
  const mesh = useRef()
  const light = useRef()

  useFrame(() => {
    const g = uniforms.uGrow.value
    const life = smoothstep(0, 1.5, g) * (1 - smoothstep(4.6, 6.2, g))
    const pulse = 0.85 + 0.15 * Math.sin(uniforms.uTime.value * 2.4)
    mesh.current.visible = life > 0.001
    mesh.current.scale.set(0.07 * life, 0.1 * life, 0.07 * life)
    light.current.intensity = life * pulse * 4
  })

  return (
    <group position={[0, terrainHeight(0, 0) + 0.08, 0]}>
      <mesh ref={mesh}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshBasicMaterial color={[4, 2.5, 0.8]} />
      </mesh>
      <pointLight ref={light} color="#ffc86b" distance={5} decay={2} intensity={0} position-y={0.35} />
    </group>
  )
}

export default function BodhiTree({ assets }) {
  return (
    <group>
      <Seed />
      <TreeRoots assets={assets} />
      <TreeTrunk assets={assets} />
      <TreeBranches assets={assets} />
      <TreeLeaves assets={assets} />
      <FallingLeaves assets={assets} />
    </group>
  )
}
