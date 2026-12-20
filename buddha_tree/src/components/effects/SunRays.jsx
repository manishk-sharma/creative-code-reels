import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { env, uniforms } from '../../store/runtime.js'
import { mulberry32, range, smoothstep } from '../../utils/random.js'
import { terrainHeight } from '../../utils/terrain.js'

// Soft beams that face the camera while staying aligned with the sun.
const vertexShader = `
attribute vec3 aBase;
attribute vec3 aBeam;
uniform vec3 uSunDir;
varying vec2 vUvBeam;
varying float vFade;
varying float vPhase;

void main() {
  vec3 p = aBase + uSunDir * position.y * aBeam.z;
  vec3 side = normalize(cross(uSunDir, cameraPosition - p));
  p += side * position.x * aBeam.x * mix(1.35, 0.7, position.y);
  vUvBeam = vec2(position.x * 2.0, position.y);
  vPhase = aBeam.y;
  vFade = smoothstep(1.5, 6.0, distance(cameraPosition, p));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`

const fragmentShader = `
uniform float uTime;
uniform float uStrength;
uniform vec3 uSunColor;
varying vec2 vUvBeam;
varying float vFade;
varying float vPhase;

void main() {
  float across = pow(1.0 - min(abs(vUvBeam.x), 1.0), 2.0);
  float along = smoothstep(0.0, 0.25, vUvBeam.y) * (1.0 - smoothstep(0.5, 1.0, vUvBeam.y));
  float shimmer = 0.55 + 0.45 * sin(uTime * 0.25 + vPhase);
  gl_FragColor = vec4(uSunColor * 0.4, across * along * shimmer * vFade * uStrength);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`

export default function SunRays({ tier }) {
  const geometry = useMemo(() => {
    const rng = mulberry32(431)
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3),
    )
    g.setIndex([0, 1, 2, 0, 2, 3])
    const base = []
    const beam = []
    for (let i = 0; i < tier.rays; i++) {
      const a = (i / tier.rays) * Math.PI * 2 + rng() * 0.6
      const r = range(rng, 1.8, 8.5)
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      base.push(x, terrainHeight(x, z) - 0.2, z)
      beam.push(range(rng, 0.5, 1.7), rng() * 6.28, range(rng, 11, 16))
    }
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(new Float32Array(base), 3))
    g.setAttribute('aBeam', new THREE.InstancedBufferAttribute(new Float32Array(beam), 3))
    g.instanceCount = tier.rays
    return g
  }, [tier.rays])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: uniforms.uTime,
          uSunDir: uniforms.uSunDir,
          uSunColor: uniforms.uSunColor,
          uStrength: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uStrength.value = env.rays * 0.11 * smoothstep(14, 19, uniforms.uGrow.value)
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
}
