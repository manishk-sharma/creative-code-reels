import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import { clamp, lerp, mulberry32, range } from '../../utils/random.js'
import { terrainHeight } from '../../utils/terrain.js'

const matrix = new THREE.Matrix4()
const quaternion = new THREE.Quaternion()
const euler = new THREE.Euler()
const scale = new THREE.Vector3()

function respawn(leaf, spawn, rng) {
  leaf.position.copy(spawn[Math.floor(rng() * spawn.length)])
  leaf.age = 0
  leaf.rest = 0
  leaf.speed = range(rng, 0.5, 0.95)
  leaf.phase = rng() * Math.PI * 2
  leaf.spin = range(rng, -1.4, 1.4)
  leaf.size = range(rng, 0.28, 0.44)
  leaf.hold = range(rng, 5, 10)
}

// A fixed pool: each leaf detaches, spirals down, settles, fades, then is reused.
export default function FallingLeaves({ assets }) {
  const { falling, spawn } = assets

  const { pool, rng } = useMemo(() => {
    const random = mulberry32(619)
    const leaves = Array.from({ length: falling.count }, () => {
      const leaf = { position: new THREE.Vector3() }
      respawn(leaf, spawn, random)
      leaf.age = 1
      leaf.position.y = lerp(0.5, leaf.position.y, random())
      return leaf
    })
    return { pool: leaves, rng: random }
  }, [falling, spawn])

  useFrame((_, delta) => {
    if (useStore.getState().paused) return
    const dt = Math.min(delta, 0.05)
    const wind = uniforms.uWind.value
    const gust = uniforms.uGust.value

    pool.forEach((leaf, i) => {
      const { position, phase } = leaf
      const ground = terrainHeight(position.x, position.z) + 0.04
      leaf.age += dt

      if (leaf.rest === 0) {
        position.y -= leaf.speed * (0.75 + 0.35 * Math.sin(leaf.age * 1.9 + phase)) * dt
        position.x += (wind * (0.35 + gust * 1.5) + Math.cos(leaf.age * 1.3 + phase) * 0.55) * dt
        position.z += (wind * 0.12 + Math.sin(leaf.age * 1.1 + phase) * 0.55) * dt
        if (position.y <= ground) {
          position.y = ground
          leaf.rest = 0.0001
        }
      } else {
        leaf.rest += dt
      }

      const flat = clamp(leaf.rest * 1.6)
      euler.set(
        lerp(Math.sin(leaf.age * 1.7 + phase) * 0.9 - 0.6, -Math.PI / 2 + 0.12, flat),
        phase + leaf.spin * (leaf.rest ? 0 : leaf.age),
        lerp(Math.cos(leaf.age * 1.3 + phase) * 0.8, 0.05, flat),
        'YXZ',
      )
      if (leaf.rest) euler.y = phase + leaf.spin * (leaf.age - leaf.rest)

      const fade = clamp(leaf.age / 0.5) * (1 - clamp((leaf.rest - leaf.hold) / 1.6))
      quaternion.setFromEuler(euler)
      falling.setMatrixAt(
        i,
        matrix.compose(position, quaternion, scale.setScalar(Math.max(leaf.size * fade, 1e-4))),
      )

      if (leaf.rest > leaf.hold + 1.6) respawn(leaf, spawn, rng)
    })

    falling.instanceMatrix.needsUpdate = true
  })

  return <primitive object={falling} />
}
