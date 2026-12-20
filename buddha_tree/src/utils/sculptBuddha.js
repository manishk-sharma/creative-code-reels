import * as THREE from 'three'
import { polygonize } from './surfaceNets.js'
import { clamp, fbm, smoothstep } from './random.js'

// PLACEHOLDER SCULPTURE: a seated figure in dhyana mudra, facing +Z, about
// 2.05 units tall. Set ASSETS.buddha.url to replace it with a licensed GLB.

const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

const smax = (a, b, k) => -smin(-a, -b, k)

function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx
  const py = (y - cy) / ry
  const pz = (z - cz) / rz
  const k0 = Math.sqrt(px * px + py * py + pz * pz)
  if (k0 < 1e-5) return -Math.min(rx, ry, rz)
  const qx = px / rx
  const qy = py / ry
  const qz = pz / rz
  return (k0 * (k0 - 1)) / Math.sqrt(qx * qx + qy * qy + qz * qz)
}

function cap(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const dx = bx - ax
  const dy = by - ay
  const dz = bz - az
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz))
  const ex = x - ax - dx * t
  const ey = y - ay - dy * t
  const ez = z - az - dz * t
  return Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t)
}

function body(x, y, z) {
  const ax = Math.abs(x)

  // Torso
  let d = ell(x, y, z, 0, 0.27, -0.08, 0.46, 0.27, 0.36)
  d = smin(d, ell(x, y, z, 0, 0.62, 0, 0.31, 0.38, 0.225), 0.16)
  d = smin(d, ell(x, y, z, 0, 1, 0, 0.385, 0.32, 0.235), 0.16)
  d = smin(d, cap(ax, y, z, 0.05, 1.25, -0.02, 0.36, 1.2, -0.02, 0.13, 0.135), 0.12)

  // Arms
  let arm = cap(ax, y, z, 0.45, 1.17, -0.03, 0.575, 0.73, 0.02, 0.118, 0.1)
  arm = smin(arm, cap(ax, y, z, 0.575, 0.73, 0.02, 0.15, 0.47, 0.42, 0.1, 0.066), 0.06)
  d = smin(d, arm, 0.05)

  // Crossed legs: left shin below, right shin above
  d = smin(d, cap(ax, y, z, 0.24, 0.24, 0.02, 0.8, 0.17, 0.3, 0.2, 0.15), 0.1)
  const left = cap(x, y, z, 0.8, 0.15, 0.32, -0.22, 0.16, 0.6, 0.145, 0.085)
  const right = cap(x, y, z, -0.8, 0.16, 0.32, 0.26, 0.26, 0.5, 0.145, 0.085)
  d = smin(d, smin(left, right, 0.03), 0.05)
  d = smin(d, ell(x, y, z, 0, 0.05, 0.26, 0.86, 0.1, 0.5), 0.08)

  // Robe folds: arcs around the left shoulder, then across the lap
  const cover = smoothstep(-0.02, 0.07, (x - 0.28) * 0.71 - (y - 1.32) * 0.7)
  const upper = smoothstep(0.34, 0.5, y)
  const fromShoulder = Math.hypot(x - 0.42, y - 1.38, z + 0.05)
  const fromLap = Math.hypot(x * 0.8, y - 0.5, z - 0.1)
  d -= (upper * cover * Math.sin(fromShoulder * 52) + (1 - upper) * Math.sin(fromLap * 46)) * 0.0085

  // Robe edge from the left shoulder to the right side
  let hem = cap(x, y, z, 0.28, 1.32, 0.07, 0.05, 1.1, 0.225, 0.022, 0.022)
  hem = Math.min(hem, cap(x, y, z, 0.05, 1.1, 0.225, -0.22, 0.85, 0.17, 0.022, 0.022))
  hem = Math.min(hem, cap(x, y, z, -0.22, 0.85, 0.17, -0.33, 0.7, 0.04, 0.022, 0.02))
  d = smin(d, hem, 0.025)

  // Neck, upturned foot, and hands resting in the lap
  d = smin(d, cap(x, y, z, 0, 1.25, -0.01, 0, 1.4, 0, 0.1, 0.098), 0.07)
  d = smin(d, ell(x, y, z, 0.38, 0.35, 0.4, 0.17, 0.05, 0.075), 0.03)
  d = smin(d, ell(x, y, z, 0.02, 0.4, 0.44, 0.2, 0.045, 0.11), 0.02)
  d = smin(d, ell(x, y, z, -0.02, 0.455, 0.43, 0.185, 0.04, 0.1), 0.012)
  d = smin(d, cap(ax, y, z, 0.15, 0.47, 0.42, 0.012, 0.545, 0.45, 0.026, 0.022), 0.02)

  return Math.max(d, -y)
}

const aboveHairline = (y, z) => y - 1.815 > (z - 0.15) * 1.1

function head(x, y, z) {
  const ax = Math.abs(x)

  let d = ell(x, y, z, 0, 1.7, 0.03, 0.19, 0.235, 0.21)
  d = smin(d, ell(x, y, z, 0, 1.585, 0.07, 0.135, 0.145, 0.145), 0.06)
  d = smin(d, ell(x, y, z, 0, 1.505, 0.145, 0.055, 0.045, 0.05), 0.04)
  d = smin(d, cap(x, y, z, 0, 1.28, -0.01, 0, 1.5, 0.01, 0.105, 0.1), 0.05)

  // Eyes: shallow sockets with lowered lids, and brows
  d = smax(d, -ell(ax, y, z, 0.078, 1.705, 0.262, 0.055, 0.028, 0.04), 0.03)
  d = smin(d, ell(ax, y, z, 0.077, 1.69, 0.205, 0.044, 0.022, 0.028), 0.012)
  d = smin(d, cap(ax, y, z, 0.018, 1.738, 0.226, 0.125, 1.742, 0.178, 0.012, 0.008), 0.025)

  // Nose
  d = smin(d, cap(x, y, z, 0, 1.725, 0.228, 0, 1.642, 0.25, 0.013, 0.024), 0.02)
  d = smin(d, ell(ax, y, z, 0.02, 1.638, 0.238, 0.016, 0.013, 0.018), 0.01)

  // Lips with a faint smile
  d = smin(d, cap(ax, y, z, 0, 1.588, 0.226, 0.042, 1.594, 0.212, 0.0115, 0.005), 0.008)
  d = smin(d, cap(ax, y, z, 0, 1.57, 0.224, 0.034, 1.581, 0.212, 0.012, 0.006), 0.008)

  // Long ears
  d = smin(d, ell(ax, y, z, 0.192, 1.665, 0, 0.022, 0.075, 0.04), 0.015)
  d = smin(d, cap(ax, y, z, 0.19, 1.62, 0.005, 0.178, 1.53, 0.012, 0.018, 0.014), 0.015)

  // Hair, ushnisha and urna
  const hair = Math.max(
    ell(x, y, z, 0, 1.725, 0.005, 0.203, 0.232, 0.215),
    ((z - 0.15) * 1.1 - (y - 1.815)) * 0.67,
  )
  d = smin(d, hair, 0.01)
  d = smin(d, ell(x, y, z, 0, 1.96, -0.01, 0.1, 0.085, 0.1), 0.03)
  return smin(d, Math.hypot(x, y - 1.772, z - 0.236) - 0.01, 0.004)
}

// Vertex colour = sandstone x baked occlusion x mottling.
function weather(geometry, sdf) {
  const p = geometry.attributes.position.array
  const n = geometry.attributes.normal.array
  const color = new Float32Array(p.length)
  for (let i = 0; i < p.length; i += 3) {
    const open = (r) =>
      clamp(sdf(p[i] + n[i] * r, p[i + 1] + n[i + 1] * r, p[i + 2] + n[i + 2] * r) / r)
    const ao = open(0.07) * 0.6 + open(0.2) * 0.4
    const tone =
      (0.32 + 0.68 * ao) * (0.8 + 0.4 * fbm(p[i] * 6 + 9, p[i + 1] * 6, p[i + 2] * 6 + 9, 4))
    color[i] = 0.47 * tone
    color[i + 1] = 0.385 * tone
    color[i + 2] = 0.275 * tone
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  geometry.computeBoundingSphere()
  return geometry
}

function curlPositions() {
  const spots = []
  const scatter = (count, cx, cy, cz, rx, ry, rz, keep) => {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.399963
      const p = [cx + Math.cos(a) * r * rx, cy + y * ry, cz + Math.sin(a) * r * rz]
      if (keep(p)) spots.push(p)
    }
  }
  scatter(
    620,
    0,
    1.725,
    0.005,
    0.203,
    0.232,
    0.215,
    ([x, y, z]) => aboveHairline(y, z) && y > 1.56 && Math.hypot(x, z + 0.01) > 0.08,
  )
  scatter(130, 0, 1.96, -0.01, 0.1, 0.085, 0.1, ([, y]) => y > 1.95)
  return spots
}

export function sculptBuddha(coarseness = 1) {
  return {
    body: weather(polygonize(body, [-1.02, -0.04, -0.52], [1.02, 1.5, 0.82], 0.02 * coarseness), body),
    head: weather(polygonize(head, [-0.25, 1.2, -0.26], [0.25, 2.08, 0.32], 0.0085 * coarseness), head),
    curls: curlPositions(),
  }
}
