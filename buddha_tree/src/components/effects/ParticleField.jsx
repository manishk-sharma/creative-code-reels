import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { uniforms } from '../../store/runtime.js'
import { mulberry32, range } from '../../utils/random.js'
import vertexShader from '../../shaders/particles.vert.glsl?raw'
import fragmentShader from '../../shaders/particles.frag.glsl?raw'

// kind: 0 dust, 1 fireflies, 2 rising motes, 3 orbit. All motion runs on the GPU.
export default function ParticleField({ kind, count, color, size, intensity, amount }) {
  const geometry = useMemo(() => {
    const rng = mulberry32(1000 + kind * 77)
    const position = new Float32Array(count * 3)
    const seed = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2
      if (kind === 0) {
        const r = 12 * Math.sqrt(rng())
        position.set([Math.cos(a) * r, rng() * 9, Math.sin(a) * r], i * 3)
      } else if (kind === 1) {
        const r = range(rng, 2.8, 15)
        position.set([Math.cos(a) * r, range(rng, 0.6, 3.6), Math.sin(a) * r], i * 3)
      }
      seed.set([rng(), rng(), rng(), rng()], i * 4)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(position, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4))
    return g
  }, [kind, count])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        defines: { KIND: kind },
        uniforms: {
          uTime: uniforms.uTime,
          uWind: uniforms.uWind,
          uViewH: uniforms.uViewH,
          uAmount: { value: 0 },
          uSize: { value: size },
          uIntensity: { value: intensity },
          uColor: { value: new THREE.Color(color) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [kind, color, size, intensity],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uAmount.value = amount()
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
}
