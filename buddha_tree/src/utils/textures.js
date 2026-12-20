import * as THREE from 'three'
import { clamp, lerp, mulberry32, range, smoothstep, tileFbm, tileNoise } from './random.js'

function dataTexture(data, size, srgb) {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

// Builds a tileable colour map and matching normal map from a height function.
function surface(size, heightAt, colorAt, strength) {
  const height = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) height[y * size + x] = heightAt(x / size, y / size)
  }

  const color = new Uint8Array(size * size * 4)
  const normal = new Uint8Array(size * size * 4)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const k = y * size + x
      const rgb = colorAt(height[k], x / size, y / size)
      const dx =
        (height[y * size + ((x + 1) % size)] - height[y * size + ((x - 1 + size) % size)]) *
        strength
      const dy =
        (height[((y + 1) % size) * size + x] - height[((y - 1 + size) % size) * size + x]) *
        strength
      const inv = 1 / Math.hypot(dx, dy, 1)

      for (let c = 0; c < 3; c++) color[k * 4 + c] = clamp(rgb[c], 0, 255)
      normal[k * 4] = (-dx * inv * 0.5 + 0.5) * 255
      normal[k * 4 + 1] = (-dy * inv * 0.5 + 0.5) * 255
      normal[k * 4 + 2] = (inv * 0.5 + 0.5) * 255
      color[k * 4 + 3] = normal[k * 4 + 3] = 255
    }
  }

  return { map: dataTexture(color, size, true), normalMap: dataTexture(normal, size, false) }
}

const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

function barkTexture(size) {
  const height = (u, v) => {
    const warp = tileFbm(u * 4, v * 3, 4, 3, 3, 11) - 0.5
    const plates = 1 - Math.abs(2 * tileNoise(u * 11 + warp * 2.4, v * 3, 11, 3, 5) - 1)
    const cross = 1 - Math.abs(2 * tileNoise(u * 6, v * 9 + warp * 2, 6, 9, 23) - 1)
    const cracks = smoothstep(0.7, 0.98, plates)
    const splits = smoothstep(0.82, 0.99, cross) * 0.45
    const grain = tileFbm(u * 28, v * 10, 28, 10, 3, 41)
    return 0.72 - cracks * 0.55 - splits * 0.35 + (grain - 0.5) * 0.35
  }

  const color = (h, u, v) => {
    const age = tileFbm(u * 5, v * 5, 5, 5, 3, 71)
    const body = mix3([112, 92, 72], [158, 148, 132], smoothstep(0.35, 0.7, age))
    return mix3([38, 29, 22], body, smoothstep(0.1, 0.75, h))
  }

  return surface(size, height, color, 3.2)
}

function groundTexture(size) {
  const height = (u, v) => {
    const soil = tileFbm(u * 8, v * 8, 8, 8, 5, 101)
    const pebbles = smoothstep(0.72, 0.9, tileNoise(u * 34, v * 34, 34, 34, 131))
    return soil * 0.8 + pebbles * 0.25
  }

  const color = (h, u, v) => {
    const litter = tileFbm(u * 16, v * 16, 16, 16, 3, 151)
    const base = mix3([120, 112, 102], [214, 204, 188], smoothstep(0.2, 0.75, h))
    return mix3(base, [168, 138, 104], smoothstep(0.55, 0.75, litter) * 0.6)
  }

  return surface(size, height, color, 2.6)
}

// Three painted deciduous trees in one strip, used for distant forest cards.
function forestTexture(size) {
  const canvas = document.createElement('canvas')
  canvas.width = size * 3
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.lineCap = 'round'

  for (let variant = 0; variant < 3; variant++) {
    const rng = mulberry32(700 + variant * 37)
    const tips = []
    ctx.save()
    ctx.beginPath()
    ctx.rect(variant * size, 0, size, size)
    ctx.clip()

    const limb = (x, y, angle, length, width, depth) => {
      const x2 = x + Math.cos(angle) * length
      const y2 = y - Math.sin(angle) * length
      const shade = 40 + rng() * 22
      ctx.strokeStyle = `rgb(${shade + 16}, ${shade + 6}, ${shade - 8})`
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo((x + x2) / 2 + (rng() - 0.5) * length * 0.3, (y + y2) / 2, x2, y2)
      ctx.stroke()

      if (depth <= 2) tips.push([x2, y2])
      if (depth === 0) return

      const n = depth > 3 && rng() > 0.4 ? 3 : 2
      for (let k = 0; k < n; k++) {
        const spread = (k - (n - 1) / 2) * range(rng, 0.55, 0.9) + range(rng, -0.2, 0.2)
        limb(
          x2,
          y2,
          angle + spread,
          length * range(rng, 0.68, 0.84),
          width * 0.62,
          depth - 1,
        )
      }
    }

    limb(
      (variant + 0.5) * size,
      size * 0.998,
      Math.PI / 2 + range(rng, -0.08, 0.08),
      size * 0.19,
      size * 0.036,
      5,
    )

    for (const pass of [0, 1]) {
      for (const [tx, ty] of tips) {
        for (let i = 0; i < 20; i++) {
          const a = rng() * Math.PI * 2
          const r = Math.sqrt(rng()) * size * 0.052
          const x = tx + Math.cos(a) * r
          const y = ty + Math.sin(a) * r * 0.75 - pass * size * 0.012
          const light = (1 - y / size) * 46 + rng() * 34 + pass * 30
          ctx.fillStyle = `rgb(${34 + light * 0.62}, ${52 + light * 0.82}, ${24 + light * 0.3})`
          ctx.beginPath()
          ctx.ellipse(x, y, size * 0.0085, size * 0.005, rng() * Math.PI, 0, Math.PI * 2)
          ctx.fill()
        }
      }
    }
    ctx.restore()
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

let cache

export function getTextures() {
  cache ??= {
    bark: barkTexture(512),
    ground: groundTexture(512),
    forest: forestTexture(512),
  }
  return cache
}
