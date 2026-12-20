import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { env, uniforms } from '../../store/runtime.js'
import { fbm, mulberry32, range } from '../../utils/random.js'
import noise from '../../shaders/noise.glsl?raw'
import skyFragment from '../../shaders/sky.frag.glsl?raw'

function Sky() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: uniforms.uTime,
          uSunDir: uniforms.uSunDir,
          uSunColor: uniforms.uSunColor,
          uTop: { value: env.skyTop },
          uMid: { value: env.skyMid },
          uLow: { value: env.skyLow },
          uStars: { value: 0 },
          uClouds: { value: 0 },
        },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
            gl_Position = p.xyww;
          }`,
        fragmentShader: `${noise}\n${skyFragment}`,
      }),
    [],
  )

  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uStars.value = env.stars
    material.uniforms.uClouds.value = env.clouds
  })

  return (
    <mesh material={material} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[100, 48, 32]} />
    </mesh>
  )
}

const RIDGES = [
  { radius: 235, base: 20, height: 46, haze: 0.72, seed: 3 },
  { radius: 190, base: 13, height: 32, haze: 0.48, seed: 17 },
  { radius: 150, base: 8, height: 20, haze: 0.24, seed: 41 },
]

function Mountains() {
  const ridges = useMemo(
    () =>
      RIDGES.map((ridge) => {
        const segments = 180
        const position = []
        const index = []
        for (let i = 0; i <= segments; i++) {
          const a = (i / segments) * Math.PI * 2
          const c = Math.cos(a)
          const s = Math.sin(a)
          const top = ridge.base + fbm(c * 3.2 + ridge.seed, 0.5, s * 3.2 + ridge.seed, 5) * ridge.height
          position.push(c * ridge.radius, -14, s * ridge.radius, c * ridge.radius, top, s * ridge.radius)
          if (i < segments) {
            const k = i * 2
            index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
          }
        }
        const geometry = new THREE.BufferGeometry()
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
        geometry.setIndex(index)
        const material = new THREE.MeshBasicMaterial({ fog: false, side: THREE.DoubleSide })
        return { ...ridge, geometry, material }
      }),
    [],
  )

  useEffect(
    () => () => {
      for (const { geometry, material } of ridges) {
        geometry.dispose()
        material.dispose()
      }
    },
    [ridges],
  )

  useFrame(() => {
    for (const { material, haze } of ridges) material.color.lerpColors(env.mount, env.fog, haze)
  })

  return ridges.map(({ geometry, material, seed }) => (
    <mesh key={seed} geometry={geometry} material={material} renderOrder={-5} />
  ))
}

function Mist({ count }) {
  const geometry = useMemo(() => {
    const rng = mulberry32(557)
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    const puff = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rng()
      const r = range(rng, 9, 26)
      puff.set([Math.cos(a) * r, range(rng, 0.7, 1.9), Math.sin(a) * r, range(rng, 6, 11)], i * 4)
    }
    g.setAttribute('aPuff', new THREE.InstancedBufferAttribute(puff, 4))
    g.instanceCount = count
    return g
  }, [count])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: uniforms.uTime,
          uColor: { value: env.fog },
          uMist: { value: 0 },
        },
        vertexShader: `
          attribute vec4 aPuff;
          uniform float uTime;
          varying vec2 vP;
          varying float vSeed;
          varying float vNear;
          void main() {
            vP = position.xy;
            vSeed = aPuff.w * 7.3;
            vec3 centre = aPuff.xyz;
            centre.x += sin(uTime * 0.05 + vSeed) * 2.0;
            vec4 mv = viewMatrix * vec4(centre, 1.0);
            mv.xy += position.xy * vec2(aPuff.w, aPuff.w * 0.28);
            vNear = smoothstep(3.0, 11.0, -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          ${noise}
          uniform float uTime;
          uniform vec3 uColor;
          uniform float uMist;
          varying vec2 vP;
          varying float vSeed;
          varying float vNear;
          void main() {
            float body = 1.0 - smoothstep(0.1, 1.0, length(vP));
            float wisps = fbm3(vec3(vP * vec2(2.6, 1.2) + vSeed, uTime * 0.04));
            gl_FragColor = vec4(uColor * 1.08, body * smoothstep(0.3, 0.75, wisps) * vNear * uMist * 0.34);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )

  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])

  useFrame(() => {
    material.uniforms.uMist.value = env.mist
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
}

export default function Atmosphere({ tier }) {
  return (
    <>
      <Sky />
      <Mountains />
      <Mist count={tier.mist} />
    </>
  )
}
