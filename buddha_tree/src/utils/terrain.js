import { fbm, noise3, smoothstep } from './random.js'

export const TERRAIN_RADIUS = 120

export function terrainHeight(x, z) {
  const r = Math.hypot(x, z)
  const mound = 0.55 * Math.exp(-(r * r) / 16)
  const rolling = (fbm(x * 0.06 + 10, 0.5, z * 0.06 - 4, 3) - 0.5) * 2.4 * smoothstep(4, 18, r)
  const detail = (noise3(x * 0.55, 3.5, z * 0.55) - 0.5) * 0.16 * smoothstep(1.5, 5, r)
  const hills = smoothstep(34, 100, r) * (2 + fbm(x * 0.02, 7.5, z * 0.02, 3) * 8)
  return mound + rolling + detail + hills
}

const slabHeight = 0.34
export const BUDDHA_SITE = { x: 0, z: 3.7, y: terrainHeight(0, 3.7) + slabHeight, slabHeight }
