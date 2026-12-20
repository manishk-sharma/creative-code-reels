import * as THREE from 'three'
import { WoodBuilder, growPath, perpendicular } from './generateBranches.js'
import { clamp, fbm, lerp, mulberry32, range, smoothstep } from './random.js'
import { terrainHeight } from './terrain.js'

const TAU = Math.PI * 2
const GOLDEN = 2.39996

// 1 primary, 2 secondary, 3 small branch, 4 twig. `start` is in growth seconds.
const LEVELS = [
  null,
  { rings: 15, sides: 12, tip: 0.42, wobble: 0.16, lift: 0.05, droop: 0.05, start: 8.8, grow: 2.2, flex: 0.05, children: [6, 7], from: 0.28, childLength: [2.5, 3.5] },
  { rings: 9, sides: 8, tip: 0.4, wobble: 0.2, lift: 0.04, droop: 0.05, start: 10.6, grow: 1.7, flex: 0.12, children: [5, 6], from: 0.25, childLength: [1.25, 1.9] },
  { rings: 6, sides: 5, tip: 0.4, wobble: 0.22, lift: 0, droop: 0.08, start: 13, grow: 1, flex: 0.16, children: [4, 5], from: 0.3, childLength: [0.6, 1] },
  { rings: 4, sides: 4, tip: 0.25, wobble: 0.2, lift: 0, droop: 0.16, start: 14.2, grow: 0.7, flex: 0.22 },
]

const trunkRadius = (t) => lerp(1.12, 0.34, Math.pow(t, 0.85)) + 0.75 * Math.exp(-t * 9)
const trunkBirth = (t) => 4.6 + 3.9 * Math.pow(t, 0.9)

function buildTrunk(curve, detail) {
  const wood = new WoodBuilder()
  const rings = Math.round(70 * detail)
  const points = []
  const radii = []
  const births = []
  const flexes = []
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    points.push(curve.getPoint(t))
    radii.push(trunkRadius(t))
    births.push(trunkBirth(t))
    flexes.push(0.015 * t * t)
  }

  // Twisted flutes that deepen toward the buttressed base, plus irregular lumps.
  const shape = (t, a) => {
    const twist = t * 2.4
    const flutes =
      Math.sin(a * 5 + twist * 1.3 + 0.6) * 0.1 +
      Math.sin(a * 9 - twist * 2 + 2.1) * 0.045 +
      Math.sin(a * 3 + twist + 4) * 0.07
    const lumps = (fbm(Math.cos(a) * 1.6 + 5, t * 9, Math.sin(a) * 1.6 + 5, 3) - 0.5) * 0.28
    return 1 + flutes * (0.55 + 0.9 * Math.exp(-t * 6)) + lumps
  }

  wood.addTube({ points, radii, births, flexes, sides: Math.round(72 * detail), shape })
  return wood.build()
}

function buildBranches(rng, trunk, detail) {
  const wood = new WoodBuilder()
  const twigs = []

  const grow = (level, start, direction, length, radius, birth, flex) => {
    const L = LEVELS[level]
    const born = Math.max(birth, L.start)
    const curve = growPath(rng, start, direction, length, Math.max(4, L.rings >> 1), L)
    const radiusAt = (t) =>
      Math.max(0.006, radius * lerp(1, L.tip, Math.pow(t, 0.85)) * (1 + 0.4 * Math.exp(-t * 13)))

    const points = []
    const radii = []
    const births = []
    const flexes = []
    for (let k = 0; k <= L.rings; k++) {
      const t = k / L.rings
      points.push(curve.getPoint(t))
      radii.push(radiusAt(t))
      births.push(born + L.grow * t)
      flexes.push(flex + L.flex * t)
    }

    const phase = rng() * TAU
    const shape =
      level <= 2
        ? (t, a) => 1 + 0.09 * Math.sin(a * 3 + t * 5 + phase) + 0.06 * Math.sin(a * 5 - t * 8)
        : undefined
    const sides = Math.max(4, Math.round(L.sides * detail))
    wood.addTube({ points, radii, births, flexes, sides, shape })

    if (level >= 3) {
      twigs.push({
        curve,
        flex,
        flexRange: L.flex,
        birth: born,
        grow: L.grow,
        from: level === 3 ? 0.35 : 0.12,
      })
    }
    if (level === 4) return

    const [min, max] = L.children
    const count = min + Math.floor(rng() * (max - min + 1))
    const spin = rng() * TAU

    for (let c = 0; c < count; c++) {
      const t = Math.min(0.98, lerp(L.from, 1, (c + 0.35 + rng() * 0.5) / count))
      const p = curve.getPoint(t)
      const tangent = curve.getTangent(t)
      const side = perpendicular(tangent, spin + c * GOLDEN + rng() * 0.5)
      const angle = range(rng, 0.6, 1.05)
      const dir = tangent.multiplyScalar(Math.cos(angle)).addScaledVector(side, Math.sin(angle))
      dir.y += level === 1 ? 0.12 : 0.04
      if (p.y < 5) dir.y += 0.3
      grow(
        level + 1,
        p,
        dir,
        range(rng, ...L.childLength) * (1.1 - 0.35 * t),
        radiusAt(t) * 0.6,
        born + L.grow * t + 0.1,
        flex + L.flex * t,
      )
    }
  }

  const limbs = 9
  for (let i = 0; i < limbs; i++) {
    const k = i / (limbs - 1)
    const t = lerp(0.5, 1, k)
    const elevation = lerp(0.34, 1.25, Math.pow(k, 1.3))
    const azimuth = i * GOLDEN + 0.7 + (rng() - 0.5) * 0.5
    const dir = new THREE.Vector3(
      Math.cos(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.sin(azimuth) * Math.cos(elevation),
    )
    grow(
      1,
      trunk.getPoint(t),
      dir,
      lerp(7, 4.6, k) * range(rng, 0.9, 1.1),
      trunkRadius(t) * lerp(0.52, 0.8, k),
      trunkBirth(t) + 0.2,
      0.015 * t * t,
    )
  }

  return { geometry: wood.build(), twigs }
}

function buildRoots(rng, detail) {
  const wood = new WoodBuilder()

  const addRoot = (angle, from, length, radius, birth, arch) => {
    const steps = 10
    const control = []
    const phase = rng() * TAU
    let a = angle
    const radiusAt = (t) => Math.max(0.02, radius * Math.pow(1 - t * 0.94, 0.9))

    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      if (i) a += (rng() - 0.5) * 0.24
      const r = from + length * t
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const y =
        terrainHeight(x, z) +
        radiusAt(t) * (0.45 - 1.15 * t) +
        arch * (1 - smoothstep(0, 0.28, t)) +
        Math.sin(t * 9 + phase) * 0.05 * (1 - t)
      control.push(new THREE.Vector3(x, y, z))
    }

    const curve = new THREE.CatmullRomCurve3(control)
    const rings = Math.round(24 * detail)
    const points = []
    const radii = []
    const births = []
    const flexes = []
    for (let i = 0; i <= rings; i++) {
      const t = i / rings
      points.push(curve.getPoint(t))
      radii.push(radiusAt(t))
      births.push(birth + 2.4 * t)
      flexes.push(0)
    }

    wood.addTube({
      points,
      radii,
      births,
      flexes,
      sides: Math.max(6, Math.round(11 * detail)),
      shape: (t, th) => 1 + 0.16 * Math.sin(th * 2 + phase) + 0.09 * Math.sin(th * 5 + t * 9),
    })

    return curve
  }

  const count = 15
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TAU + (rng() - 0.5) * 0.28
    const front = Math.abs(Math.atan2(Math.sin(angle - Math.PI / 2), Math.cos(angle - Math.PI / 2)))
    if (front < 0.42) continue // leave room for the meditation platform
    const length = range(rng, 3.4, 7.6)
    const radius = range(rng, 0.2, 0.46)
    const curve = addRoot(angle, 0.7, length, radius, 2, 0.55)
    for (let f = 0; f < 2; f++) {
      const t = range(rng, 0.3, 0.65)
      const p = curve.getPoint(t)
      const turn = (f ? 1 : -1) * range(rng, 0.22, 0.42)
      addRoot(
        Math.atan2(p.z, p.x) + turn * 0.4,
        Math.hypot(p.x, p.z) - 0.15,
        length * range(rng, 0.3, 0.45),
        radius * clamp(1 - t, 0.3, 0.6),
        2 + 2.4 * t,
        0.04,
      )
    }
  }

  return wood.build()
}

export function generateTree({ seed = 2600, detail = 1 } = {}) {
  const trunkCurve = new THREE.CatmullRomCurve3(
    [
      [0, -0.4, 0],
      [0.12, 0.8, 0.05],
      [-0.1, 2.2, -0.12],
      [0.22, 3.6, 0.05],
      [0.05, 5, 0.18],
      [0.35, 6.4, 0],
      [0.2, 7.6, -0.1],
    ].map((p) => new THREE.Vector3(...p)),
  )
  const branches = buildBranches(mulberry32(seed), trunkCurve, detail)
  return {
    trunk: buildTrunk(trunkCurve, detail),
    branches: branches.geometry,
    twigs: branches.twigs,
    roots: buildRoots(mulberry32(seed + 1), detail),
  }
}
