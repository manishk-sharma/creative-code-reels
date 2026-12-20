import { useFrame } from '@react-three/fiber'
import { clamp } from '../../utils/random.js'

export default function TreeLeaves({ assets }) {
  const { leaves, tier } = assets

  // Continuous level of detail: draw fewer leaves as the camera moves away.
  useFrame(({ camera }) => {
    const distance = camera.position.length()
    leaves.count = Math.floor(tier.leaves * clamp(1 - (distance - 26) / 60, 0.6, 1))
  })

  return <primitive object={leaves} />
}
