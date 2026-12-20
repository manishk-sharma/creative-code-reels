import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useAnimations, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { ASSETS, MODE } from '../lib/assets'
import { buildLotus, buildSheshnag, buildStem } from '../lib/build'
import { buildOpenLotus, getFigure } from '../lib/figures'
import { QUALITY, time, useScene } from '../lib/store'

// True only when a GLB exists and loaded without an error
const useHasModel = () => {
  const found = useScene((s) => s.found),
    failed = useScene((s) => s.failed)
  return (id) => !!found?.[id] && !failed.includes(id)
}

class ModelBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.error(error)
    useScene.getState().fail(this.props.id)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

function Model({ id }) {
  const { url, size, position, rotation } = ASSETS[id]
  const { scene, animations } = useGLTF(url)
  const ref = useRef(),
    { actions } = useAnimations(animations, ref)
  const fitted = useMemo(() => {
    scene.position.set(0, 0, 0)
    scene.rotation.set(...rotation)
    scene.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
    scene.removeFromParent()
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene),
      s = box.getSize(new THREE.Vector3()),
      c = box.getCenter(new THREE.Vector3())
    scene.position.set(-c.x, -box.min.y, -c.z)
    const wrap = new THREE.Group()
    wrap.add(scene)
    wrap.scale.setScalar(size / Math.max(s.x, s.y, s.z))
    return wrap
  }, [scene, size, rotation])
  useEffect(() => {
    Object.values(actions).forEach((a) => a?.play())
  }, [actions])
  useFrame(() => {
    ref.current.scale.y = 1 + Math.sin(time.value * 0.8) * 0.003
  })
  return (
    <group ref={ref} position={position}>
      <primitive object={fitted} />
    </group>
  )
}
const Glb = ({ id }) => (
  <ModelBoundary id={id}>
    <Suspense fallback={null}>
      <Model id={id} />
    </Suspense>
  </ModelBoundary>
)

function Sculpted({ id }) {
  const [figure, setFigure] = useState(null)
  useEffect(() => {
    const timer = setTimeout(() => setFigure(getFigure(id)), 50)
    return () => clearTimeout(timer)
  }, [id])
  useFrame(() => {
    if (!figure) return
    const t = time.value,
      { halos, chakra } = figure.userData
    halos.forEach((h) => {
      h.rotation.z = t * 0.06
    })
    if (chakra) chakra.rotation.z = -t * 0.6
    if (id === 'brahma') figure.position.y = 4.42 + Math.sin(t * 0.6) * 0.03
    else figure.scale.y = 1 + Math.sin(t * 0.7) * 0.005 // moves with Sheshnag's breathing
  })
  return figure ? <primitive object={figure} /> : null
}

export function Deities() {
  const has = useHasModel(),
    showBrahma = useScene((s) => s.brahma)
  const combined = MODE === 'combined' && has('combined')
  return (
    <>
      {combined ? (
        <Glb id="combined" />
      ) : (
        ['vishnu', 'lakshmi'].map((id) =>
          MODE === 'separate' && has(id) ? <Glb key={id} id={id} /> : <Sculpted key={id} id={id} />,
        )
      )}
      <group visible={showBrahma}>{has('brahma') ? <Glb id="brahma" /> : <Sculpted id="brahma" />}</group>
    </>
  )
}

export function Sheshnag() {
  const quality = useScene((s) => s.quality),
    has = useHasModel()
  const { group, necks } = useMemo(() => buildSheshnag(QUALITY[quality]), [quality])
  useFrame(() => {
    const t = time.value
    necks.forEach((n) => {
      n.rotation.x = Math.sin(t * 0.55 + Math.abs(n.userData.i) * 0.5) * 0.018
      n.rotation.z = Math.sin(t * 0.4 + n.userData.i * 0.8) * 0.014
    })
    group.scale.y = 1 + Math.sin(t * 0.7) * 0.005
  })
  return MODE === 'combined' && has('combined') ? null : <primitive object={group} />
}

const FLOATING = [
  [5.8, 3.6, 0.5],
  [-6.2, 3.2, 0.55],
  [7.5, -2.6, 0.6],
  [-7.8, -1.6, 0.5],
  [2.6, 5.4, 0.42],
  [-3.2, 6.1, 0.48],
]

export function Lotuses() {
  const has = useHasModel()
  const { main, stem, floats } = useMemo(
    () => ({
      main: buildOpenLotus(),
      stem: buildStem(),
      floats: FLOATING.map(([x, z, s]) => {
        const l = buildLotus()
        l.position.set(x, 0, z)
        l.scale.setScalar(s)
        return l
      }),
    }),
    [],
  )
  useFrame(() => {
    const t = time.value
    main.position.set(2.15, 4.05 + Math.sin(t * 0.6) * 0.03, 0.1)
    floats.forEach((l, i) => {
      l.position.y = -0.16 + Math.sin(t * 0.5 + i * 1.7) * 0.07
      l.rotation.set(Math.sin(t * 0.4 + i) * 0.05, t * 0.04 + i, Math.cos(t * 0.35 + i) * 0.05)
    })
  })
  const needsStem = MODE === 'separate' && has('vishnu') // the sculpted Vishnu has his own stem
  return (
    <>
      <primitive object={main} />
      {needsStem && <primitive object={stem} />}
      {floats.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </>
  )
}
