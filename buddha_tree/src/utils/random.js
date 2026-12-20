export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t

export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt))

export function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const range = (rng, a, b) => a + (b - a) * rng()

const hash = (x, y, z) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}

const fade = (t) => t * t * (3 - 2 * t)

export function noise3(x, y, z) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const u = fade(x - xi)
  const v = fade(y - yi)
  const w = fade(z - zi)

  const layer = (k) =>
    lerp(
      lerp(hash(xi, yi, k), hash(xi + 1, yi, k), u),
      lerp(hash(xi, yi + 1, k), hash(xi + 1, yi + 1, k), u),
      v,
    )

  return lerp(layer(zi), layer(zi + 1), w)
}

export function fbm(x, y, z, octaves = 4) {
  let sum = 0
  let total = 0
  let amp = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise3(x, y, z)
    total += amp
    amp *= 0.5
    x = x * 2.03 + 17.1
    y = y * 2.03 + 5.7
    z = z * 2.03 + 31.3
  }
  return sum / total
}

const wrap = (v, period) => ((v % period) + period) % period

export function tileNoise(x, y, px, py, seed = 0) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = fade(x - xi)
  const v = fade(y - yi)
  const at = (i, j) => hash(wrap(i, px), wrap(j, py), seed)
  return lerp(
    lerp(at(xi, yi), at(xi + 1, yi), u),
    lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u),
    v,
  )
}

export function tileFbm(x, y, px, py, octaves, seed) {
  let sum = 0
  let total = 0
  let amp = 0.5
  for (let i = 0; i < octaves; i++) {
    sum += amp * tileNoise(x, y, px, py, seed + i)
    total += amp
    amp *= 0.5
    x *= 2
    y *= 2
    px *= 2
    py *= 2
  }
  return sum / total
}
