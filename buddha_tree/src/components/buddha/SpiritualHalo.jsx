import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { env, uniforms } from '../../store/runtime.js'
import { useStore } from '../../store/useStore.js'
import ParticleField from '../effects/ParticleField.jsx'

const vertexShader = `
varying vec2 vP;
void main() {
  vP = uv * 2.0 - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const fragmentShader = `
uniform float uTime;
uniform float uEnergy;
uniform float uHalo;
varying vec2 vP;

float band(float r, float at, float width) {
  float d = (r - at) / width;
  return exp(-d * d);
}

void main() {
  float r = length(vP);
  float breath = 0.82 + 0.18 * sin(uTime * 0.7);
  float ring = band(r, 0.56, 0.014) * 0.9 + band(r, 0.56, 0.06) * 0.28 + band(r, 0.44, 0.006) * 0.25;
  float petals =
    (0.5 + 0.5 * cos(atan(vP.y, vP.x) * 24.0 + uTime * 0.1)) *
    smoothstep(0.45, 0.5, r) *
    (1.0 - smoothstep(0.5, 0.56, r)) *
    0.14;
  float glow = exp(-r * r * 5.0) * 0.35;
  float a = (ring + petals + glow) * breath * uEnergy * uHalo * (1.0 - smoothstep(0.85, 1.0, r));
  gl_FragColor = vec4(vec3(1.6, 1.05, 0.42), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`

const orbitAmount = () => uniforms.uEnergy.value * useStore.getState().particles
const risingAmount = () =>
  uniforms.uEnergy.value * (0.4 + 0.6 * env.dust) * useStore.getState().particles

export default function SpiritualHalo({ tier }) {
  const light = useRef()
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: uniforms.uTime,
          uEnergy: uniforms.uEnergy,
          uHalo: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uHalo.value = env.halo
    const breath = 0.86 + 0.14 * Math.sin(uniforms.uTime.value * 0.7)
    light.current.intensity = env.glow * uniforms.uEnergy.value * breath
  })

  return (
    <group>
      <mesh material={material} position={[0, 1.72, -0.32]} renderOrder={4}>
        <planeGeometry args={[2.6, 2.6]} />
      </mesh>
      <pointLight ref={light} color="#ffc578" position={[0.35, 2.5, 1.8]} distance={10} decay={2} />
      <ParticleField
        kind={3}
        count={tier.orbit}
        color="#ffcf7a"
        size={0.045}
        intensity={1.6}
        amount={orbitAmount}
      />
      <ParticleField
        kind={2}
        count={tier.rising}
        color="#ffd48a"
        size={0.05}
        intensity={1.8}
        amount={risingAmount}
      />
    </group>
  )
}
