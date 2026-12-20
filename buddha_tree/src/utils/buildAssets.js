import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { ASSETS } from '../config/assets.js'
import { TIERS } from './performance.js'
import { clamp, fbm, lerp, mulberry32, noise3, range, smoothstep } from './random.js'
import { BUDDHA_SITE, TERRAIN_RADIUS, terrainHeight } from './terrain.js'
import { generateTree } from './generateTree.js'
import { createLeafGeometry } from './leafGeometry.js'
import { getMaterials } from './materials.js'
import { getTextures } from './textures.js'
import { sculptBuddha } from './sculptBuddha.js'

const TAU = Math.PI * 2
const shared = {} // built once, kept when quality changes
const breathe = () => new Promise((resolve) => setTimeout(resolve, 12))

const _x = new THREE.Vector3()
const _z = new THREE.Vector3()
const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()

// Orients local +Y along `dir`, with local +Z close to `up`.
function orient(matrix, position, dir, up, scale) {
  _x.crossVectors(dir, up).normalize()
  _z.crossVectors(_x, dir)
  matrix.makeBasis(_x, dir, _z)
  matrix.scale(new THREE.Vector3(scale, scale, scale))
  return matrix.setPosition(position)
}

function instanced(geometry, material, count, { cast = false, receive = true, depth } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.castShadow = cast
  mesh.receiveShadow = receive
  if (depth) mesh.customDepthMaterial = depth
  return mesh
}

function finish(mesh, margin = 1) {
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius += margin
  return mesh
}

const nearPlatform = (x, z, r) => Math.hypot(x - BUDDHA_SITE.x, z - BUDDHA_SITE.z) < r

function buildTerrain() {
  const rings = 100
  const segments = 140
  const position = []
  const normal = []
  const uv = []
  const color = []
  const index = []

  const soil = new THREE.Color('#5a4432')
  const moss = new THREE.Color('#4c5626')
  const meadow = new THREE.Color('#55602e')
  const c = new THREE.Color()
  const n = new THREE.Vector3()

  for (let i = 0; i <= rings; i++) {
    const r = TERRAIN_RADIUS * Math.pow(i / rings, 1.8)
    for (let j = 0; j <= segments; j++) {
      const a = (j / segments) * TAU
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const e = 0.12 + r * 0.01
      n.set(
        terrainHeight(x - e, z) - terrainHeight(x + e, z),
        2 * e,
        terrainHeight(x, z - e) - terrainHeight(x, z + e),
      ).normalize()
      position.push(x, terrainHeight(x, z), z)
      normal.push(n.x, n.y, n.z)
      uv.push(x * 0.32, z * 0.32)

      const patches = fbm(x * 0.22 + 4, 1.5, z * 0.22, 3)
      c.copy(soil)
        .lerp(moss, smoothstep(0.45, 0.65, patches) * 0.85)
        .lerp(
          meadow,
          smoothstep(4, 13, r) * smoothstep(0.3, 0.55, noise3(x * 0.1, 2.5, z * 0.1)) * 0.8,
        )
        .multiplyScalar(0.8 + 0.4 * noise3(x * 0.9, 5.5, z * 0.9))
      color.push(c.r, c.g, c.b)
    }
  }

  const row = segments + 1
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * row + j
      index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  geometry.setIndex(index)
  return geometry
}

function buildSlab() {
  const h = BUDDHA_SITE.slabHeight + 0.35
  const geometry = new THREE.CylinderGeometry(1.28, 1.42, h, 56, 6)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    const z = p.getZ(i)
    const a = Math.atan2(z, x)
    const edge = 0.88 + fbm(Math.cos(a) * 1.5 + 8, y * 1.8, Math.sin(a) * 1.5 + 8, 4) * 0.26
    p.setXYZ(i, x * edge, y > h * 0.49 ? h / 2 : y, z * edge * 0.94)
  }
  geometry.computeVertexNormals()
  return geometry
}

function buildLeaves(twigs, tier, m) {
  const rng = mulberry32(911)
  const count = tier.leaves
  const geometry = createLeafGeometry(tier.leafDetail)
  const data = new Float32Array(count * 4)
  const mesh = instanced(geometry, m.leaf, count, { cast: true, depth: m.leafDepth })
  const compensate = clamp(Math.sqrt(16000 / count), 1, 1.45)
  const spawn = []
  const dir = new THREE.Vector3()
  const up = new THREE.Vector3()

  for (let i = 0; i < count; i++) {
    const twig = twigs[Math.floor(rng() * twigs.length)]
    const t = lerp(twig.from, 1, rng())
    const p = twig.curve.getPoint(t)
    const a = rng() * TAU
    dir.copy(twig.curve.getTangent(t)).multiplyScalar(0.55)
    dir.x += Math.cos(a) * 0.75
    dir.y += -0.55 + rng() * 0.5
    dir.z += Math.sin(a) * 0.75
    dir.normalize()
    up.set((rng() - 0.5) * 0.6, 1, (rng() - 0.5) * 0.6)
    orient(_m, p, dir, up, range(rng, 0.31, 0.5) * compensate)
    mesh.setMatrixAt(i, _m)

    const shell = Math.hypot(p.x / 9, (p.y - 8.2) / 5.2, p.z / 9)
    data[i * 4] = twig.birth + twig.grow * t + 0.2 + rng() * 1.2
    data[i * 4 + 1] = twig.flex + twig.flexRange * t
    data[i * 4 + 2] = rng()
    data[i * 4 + 3] = clamp(0.25 + 0.8 * shell, 0.3, 1)
    if (i % 12 === 0) spawn.push(p)
  }

  geometry.setAttribute('aLeaf', new THREE.InstancedBufferAttribute(data, 4))
  return { mesh: finish(mesh, 2), spawn }
}

function looseData(rng, count) {
  const data = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) data.set([0, 1, rng(), 0.75 + rng() * 0.25], i * 4)
  return new THREE.InstancedBufferAttribute(data, 4)
}

function buildFalling(tier, m) {
  const geometry = createLeafGeometry(tier.leafDetail)
  geometry.setAttribute('aLeaf', looseData(mulberry32(31), tier.falling))
  const mesh = instanced(geometry, m.looseLeaf, tier.falling)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  return mesh
}

function buildFallen(tier, m) {
  const rng = mulberry32(47)
  const geometry = createLeafGeometry(0)
  geometry.setAttribute('aLeaf', looseData(rng, tier.fallen))
  const mesh = instanced(geometry, m.looseLeaf, tier.fallen)
  const p = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const up = new THREE.Vector3()

  for (let i = 0; i < tier.fallen; i++) {
    do {
      const a = rng() * TAU
      const r = 1.9 + 10 * Math.pow(rng(), 1.2)
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    } while (nearPlatform(p.x, p.z, 1.35))
    p.y = terrainHeight(p.x, p.z) + 0.035
    const a = rng() * TAU
    dir.set(Math.cos(a), range(rng, 0, 0.16), Math.sin(a)).normalize()
    up.set((rng() - 0.5) * 0.5, 1, (rng() - 0.5) * 0.5)
    orient(_m, p, dir, up, range(rng, 0.24, 0.4))
    mesh.setMatrixAt(i, _m)
  }

  return finish(mesh)
}

function tuftGeometry(rng, blades) {
  const position = []
  const normal = []
  const index = []

  for (let b = 0; b < blades; b++) {
    const a = rng() * TAU
    const c = Math.cos(a)
    const s = Math.sin(a)
    const lean = range(rng, 0.08, 0.26)
    const h = range(rng, 0.28, 0.5)
    const w = range(rng, 0.014, 0.024)
    const ox = (rng() - 0.5) * 0.18
    const oz = (rng() - 0.5) * 0.18
    const base = position.length / 3

    for (let k = 0; k <= 3; k++) {
      const t = k / 3
      const x = ox + c * lean * t * t
      const z = oz + s * lean * t * t
      const half = w * (1 - t * 0.8)
      if (k < 3) {
        position.push(x + s * half, h * t, z - c * half, x - s * half, h * t, z + c * half)
        normal.push(0, 1, 0, 0, 1, 0)
      } else {
        position.push(x, h, z)
        normal.push(0, 1, 0)
      }
    }

    for (let k = 0; k < 2; k++) {
      const i = base + k * 2
      index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
    index.push(base + 4, base + 5, base + 6)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  geometry.setIndex(index)
  return geometry
}

function buildGrass(tier, m) {
  const rng = mulberry32(83)
  const mesh = instanced(tuftGeometry(rng, 4), m.grass, tier.grass)
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()

  for (let i = 0; i < tier.grass; i++) {
    let r
    let tries = 0
    do {
      const a = rng() * TAU
      r = 2.8 + 25 * Math.pow(rng(), 0.75)
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
      tries++
    } while (
      tries < 12 &&
      (nearPlatform(p.x, p.z, 1.6) ||
        (noise3(p.x * 0.28, 1.5, p.z * 0.28) < 0.42 && rng() > 0.12))
    )
    p.y = terrainHeight(p.x, p.z) - 0.02
    let scale = range(rng, 0.65, 1.35) * lerp(0.45, 1, smoothstep(2.8, 6, r))
    if (Math.abs(p.x) < 1.5 && p.z > 3.5 && p.z < 9.5) scale *= 0.5
    if (nearPlatform(p.x, p.z, 1.6)) scale = 0.0001
    _q.setFromEuler(_e.set((rng() - 0.5) * 0.25, rng() * TAU, (rng() - 0.5) * 0.25))
    mesh.setMatrixAt(i, _m.compose(p, _q, s.setScalar(scale)))
  }

  return finish(mesh)
}

function buildPlants(tier, m) {
  const rng = mulberry32(127)
  const blade = createLeafGeometry(0)
  const parts = []
  const dir = new THREE.Vector3()
  const up = new THREE.Vector3()
  const origin = new THREE.Vector3()

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + (rng() - 0.5) * 0.5
    const rise = range(rng, 0.45, 1.15)
    dir.set(Math.cos(a) * Math.cos(rise), Math.sin(rise), Math.sin(a) * Math.cos(rise))
    up.set(-Math.cos(a) * 0.4, 1, -Math.sin(a) * 0.4)
    parts.push(blade.clone().applyMatrix4(orient(_m, origin, dir, up, range(rng, 0.5, 0.85))))
  }

  const geometry = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  blade.dispose()
  geometry.setAttribute('aLeaf', looseData(rng, tier.plants))

  const mesh = instanced(geometry, m.plant, tier.plants, { cast: false })
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()

  for (let i = 0; i < tier.plants; i++) {
    do {
      const a = rng() * TAU
      const r = 3.2 + 15 * Math.pow(rng(), 0.9)
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    } while (nearPlatform(p.x, p.z, 1.9) || (Math.abs(p.x) < 1.7 && p.z > 3.5))
    p.y = terrainHeight(p.x, p.z) - 0.03
    _q.setFromEuler(_e.set(0, rng() * TAU, 0))
    mesh.setMatrixAt(i, _m.compose(p, _q, s.setScalar(range(rng, 0.35, 0.85))))
  }

  return finish(mesh)
}

function buildStones(tier, m) {
  const rng = mulberry32(211)
  let geometry = new THREE.IcosahedronGeometry(1, 3)
  geometry.deleteAttribute('uv')
  geometry.deleteAttribute('normal')
  geometry = mergeVertices(geometry)

  const v = geometry.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i)
    const y = v.getY(i)
    const z = v.getZ(i)
    const k = 0.72 + fbm(x * 1.4 + 3, y * 1.4 + 3, z * 1.4 + 3, 3) * 0.55
    v.setXYZ(i, x * k, y * k * 0.7, z * k)
  }
  geometry.computeVertexNormals()

  const mesh = instanced(geometry, m.stone, tier.stones, { cast: true })
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()

  for (let i = 0; i < tier.stones; i++) {
    do {
      const a = rng() * TAU
      const r = 2.6 + 17 * rng()
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
    } while (nearPlatform(p.x, p.z, 1.5) || (Math.abs(p.x) < 1.2 && p.z > 3.5 && p.z < 10))
    const size = 0.05 + 0.34 * Math.pow(rng(), 3.2)
    p.y = terrainHeight(p.x, p.z) + size * 0.12
    _q.setFromEuler(_e.set(rng() * 0.5, rng() * TAU, rng() * 0.5))
    s.set(size * range(rng, 0.8, 1.3), size, size * range(rng, 0.8, 1.3))
    mesh.setMatrixAt(i, _m.compose(p, _q, s))
  }

  return finish(mesh)
}

function buildForest(tier, m) {
  const rng = mulberry32(307)
  const each = Math.floor(tier.forest / 3)
  return [0, 1, 2].map((variant) => {
    const planes = [0, 1, 2].map((k) => {
      const plane = new THREE.PlaneGeometry(1, 1)
      plane.translate(0, 0.5, 0)
      plane.rotateY((k * Math.PI) / 3)
      const uv = plane.attributes.uv
      for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + variant) / 3)
      return plane
    })
    const mesh = instanced(mergeGeometries(planes), m.forest, each, { receive: false })
    const p = new THREE.Vector3()
    const s = new THREE.Vector3()

    for (let i = 0; i < each; i++) {
      const a = rng() * TAU
      // Keep the side facing the opening camera position clear.
      const towardCamera =
        Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.75
      const r = (towardCamera ? 50 : 34) + 46 * Math.pow(rng(), 0.85)
      p.set(Math.cos(a) * r, 0, Math.sin(a) * r)
      p.y = terrainHeight(p.x, p.z) - 0.25
      const h = range(rng, 11, 19)
      _q.setFromEuler(_e.set(0, rng() * TAU, 0))
      mesh.setMatrixAt(i, _m.compose(p, _q, s.set(h * range(rng, 0.9, 1.15), h, h)))
    }
    return finish(mesh)
  })
}

async function loadStatueModel(onProgress) {
  const { url, height, rotationY } = ASSETS.buddha
  if (!url) return null
  try {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js'),
    ])
    const loader = new GLTFLoader()
    loader.setMeshoptDecoder(MeshoptDecoder)
    const { scene } = await loader.loadAsync(url, (e) => e.total && onProgress(e.loaded / e.total))
    const object = new THREE.Group()
    object.add(scene)
    scene.rotation.y = rotationY
    scene.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(scene)
    scene.scale.multiplyScalar(height / box.getSize(new THREE.Vector3()).y)
    scene.updateMatrixWorld(true)
    box.setFromObject(scene)
    const center = box.getCenter(new THREE.Vector3())
    scene.position.sub(new THREE.Vector3(center.x, box.min.y, center.z))
    const materials = new Set()
    scene.traverse((child) => {
      if (!child.isMesh) return
      child.castShadow = child.receiveShadow = true
      for (const material of [child.material].flat()) materials.add(material)
    })
    return { kind: 'model', object, materials: [...materials] }
  } catch (error) {
    console.warn(`Could not load ${url}; using the built-in sculpture instead.`, error)
    return null
  }
}

function buildStatue(tier, m) {
  const { body, head, curls } = sculptBuddha(tier.sculpt)
  const mesh = instanced(new THREE.IcosahedronGeometry(0.0215, 1), m.curls, curls.length, {
    cast: true,
  })
  curls.forEach((p, i) => mesh.setMatrixAt(i, _m.makeTranslation(...p)))
  return {
    kind: 'sculpted',
    body,
    head,
    curls: finish(mesh),
    materials: [m.statue, m.curls],
  }
}

export async function buildAssets(tierName, { onProgress, cancelled }) {
  const tier = TIERS[tierName]
  const out = { tier }
  let m

  const steps = [
    [
      'Weathering bark and soil',
      3,
      () => {
        getTextures()
        m = out.materials = getMaterials()
      },
    ],
    [
      'Growing the Bodhi tree',
      3,
      () => {
        const tree = generateTree({ detail: tier.wood })
        Object.assign(out, { trunk: tree.trunk, branches: tree.branches, roots: tree.roots })
        out.twigs = tree.twigs
      },
    ],
    [
      'Unfurling leaves',
      2,
      () => {
        const { mesh, spawn } = buildLeaves(out.twigs, tier, m)
        out.leaves = mesh
        out.spawn = spawn
        out.falling = buildFalling(tier, m)
        out.fallen = buildFallen(tier, m)
        delete out.twigs
      },
    ],
    [
      'Shaping the ground',
      2,
      () => {
        shared.terrain ??= buildTerrain()
        shared.slab ??= buildSlab()
      },
    ],
    [
      'Planting the clearing',
      2,
      () => {
        out.grass = buildGrass(tier, m)
        out.plants = buildPlants(tier, m)
        out.stones = buildStones(tier, m)
        out.forest = buildForest(tier, m)
      },
    ],
    [
      'Carving the statue',
      4,
      async (report) => {
        shared.statue ??= (await loadStatueModel(report)) ?? buildStatue(tier, m)
      },
    ],
  ]

  const total = steps.reduce((sum, [, weight]) => sum + weight, 0)
  let done = 0

  for (const [label, weight, run] of steps) {
    onProgress((done / total) * 0.95, label)
    await breathe()
    if (cancelled()) return null
    await run((fraction) => onProgress(((done + weight * fraction) / total) * 0.95, label))
    done += weight
  }

  if (cancelled()) return null
  onProgress(0.95, 'Opening the clearing')

  out.dispose = () => {
    for (const geometry of [out.trunk, out.branches, out.roots]) geometry.dispose()
    const meshes = [
      out.leaves,
      out.falling,
      out.fallen,
      out.grass,
      out.plants,
      out.stones,
      ...out.forest,
    ]
    for (const mesh of meshes) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
  }

  return Object.assign(out, shared)
}
