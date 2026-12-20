import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import * as THREE from 'three'
import { QUALITY, time, useScene } from '../lib/store'
import { haloFrag, haloVert, seaFrag, seaVert, skyFrag, skyVert } from '../lib/shaders'

export function Clock() {
  useFrame((_, dt) => {
    if (useScene.getState().playing) time.value += Math.min(dt, 0.05)
  })
  return null
}

export function CosmicSky() {
  const ref = useRef(),
    { octaves } = QUALITY[useScene((s) => s.quality)]
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { t: time },
        vertexShader: skyVert,
        fragmentShader: skyFrag(octaves),
      }),
    [octaves],
  )
  useFrame(({ camera }) => ref.current.position.copy(camera.position))
  return (
    <mesh ref={ref} material={material} frustumCulled={false}>
      <sphereGeometry args={[180, 48, 32]} />
    </mesh>
  )
}

export function CosmicOcean() {
  const { sea, octaves } = QUALITY[useScene((s) => s.quality)]
  const geometry = useMemo(() => new THREE.PlaneGeometry(200, 200, sea, sea).rotateX(-Math.PI / 2), [sea])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { t: time },
        vertexShader: seaVert,
        fragmentShader: seaFrag(octaves),
      }),
    [octaves],
  )
  return <mesh geometry={geometry} material={material} position-y={-0.2} frustumCulled={false} />
}

export function Aura() {
  const ref = useRef()
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { t: time },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: haloVert,
        fragmentShader: haloFrag,
      }),
    [],
  )
  useFrame(({ camera }) => ref.current.quaternion.copy(camera.quaternion))
  return (
    <mesh ref={ref} material={material} position={[-1.6, 4, -4.2]}>
      <planeGeometry args={[15, 15]} />
    </mesh>
  )
}

export function Dust() {
  const ref = useRef(),
    { dust } = QUALITY[useScene((s) => s.quality)]
  const [positions, map] = useMemo(() => {
    const p = new Float32Array(dust * 3)
    for (let i = 0; i < dust; i++) {
      const a = Math.random() * Math.PI * 2,
        r = 2 + Math.random() * 11
      p.set([Math.cos(a) * r, Math.random() * 8, Math.sin(a) * r], i * 3)
    }
    const el = document.createElement('canvas')
    el.width = el.height = 32
    const x = el.getContext('2d'),
      g = x.createRadialGradient(16, 16, 0, 16, 16, 16)
    g.addColorStop(0, 'rgba(255,235,180,1)')
    g.addColorStop(1, 'rgba(255,190,80,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 32, 32)
    return [p, new THREE.CanvasTexture(el)]
  }, [dust])
  useFrame(() => {
    ref.current.rotation.y = time.value * 0.012
    ref.current.position.y = Math.sin(time.value * 0.2) * 0.25
  })
  return (
    <points ref={ref} key={dust}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={map}
        size={0.075}
        transparent
        opacity={0.85}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

export function Lighting() {
  const { shadow } = QUALITY[useScene((s) => s.quality)]
  return (
    <>
      <directionalLight
        key={shadow}
        color="#ffdfae"
        intensity={3}
        position={[-6, 11, 9]}
        castShadow={shadow > 0}
        shadow-mapSize={[shadow || 512, shadow || 512]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      >
        <orthographicCamera attach="shadow-camera" args={[-8, 8, 8, -8, 1, 32]} />
      </directionalLight>
      <hemisphereLight args={['#7f9be8', '#dfe2ff', 0.8]} />
      <pointLight color="#ffc35a" intensity={60} distance={18} position={[-1.9, 5, -5]} />
      <Environment resolution={128} frames={1}>
        <Lightformer color="#ffd9a0" intensity={4} scale={8} position={[-8, 10, 9]} />
        <Lightformer color="#7fa8ff" intensity={2} scale={8} position={[10, 5, -8]} />
        <Lightformer color="#cfd6ff" intensity={0.8} scale={20} position={[0, -8, 0]} />
      </Environment>
    </>
  )
}

export function Post() {
  const quality = useScene((s) => s.quality),
    effects = useScene((s) => s.effects)
  if (!effects || !QUALITY[quality].post) return null
  return (
    <EffectComposer multisampling={quality === 'ultra' ? 4 : 0}>
      <Bloom mipmapBlur intensity={0.45} luminanceThreshold={0.9} luminanceSmoothing={0.2} />
      <Vignette offset={0.25} darkness={0.55} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
