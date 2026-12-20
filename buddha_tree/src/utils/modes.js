import { Color, Vector3 } from 'three'

const presets = {
  sunrise: {
    sunDir: [-0.74, 0.42, -0.4],
    sun: '#ffbe82',
    sunI: 3.4,
    hemiSky: '#ffdcb8',
    hemiGround: '#4b3c28',
    hemiI: 0.85,
    fill: '#ffcf9e',
    fillI: 0.75,
    rim: '#ffd9a0',
    rimI: 0.6,
    fog: '#dcb592',
    fogD: 0.0125,
    skyTop: '#6d93b5',
    skyMid: '#e9c39c',
    skyLow: '#f3b27c',
    mount: '#8f7a7c',
    forest: '#b79a78',
    leafTint: '#fff1d2',
    trans: 1,
    stars: 0,
    clouds: 0.5,
    mist: 1,
    rays: 1,
    dust: 0.85,
    fireflies: 0.12,
    halo: 0.8,
    glow: 5,
    envI: 0.4,
  },
  daylight: {
    sunDir: [0.42, 0.86, 0.34],
    sun: '#fff3df',
    sunI: 3.3,
    hemiSky: '#cfe4f5',
    hemiGround: '#55603a',
    hemiI: 1.05,
    fill: '#dfeaf2',
    fillI: 0.45,
    rim: '#ffffff',
    rimI: 0.35,
    fog: '#c3d5dc',
    fogD: 0.0075,
    skyTop: '#4d86ba',
    skyMid: '#9cc3dc',
    skyLow: '#d5e4e6',
    mount: '#7c95a0',
    forest: '#c8d2c0',
    leafTint: '#ffffff',
    trans: 0.75,
    stars: 0,
    clouds: 0.75,
    mist: 0.2,
    rays: 0.5,
    dust: 0.4,
    fireflies: 0,
    halo: 0.5,
    glow: 2.6,
    envI: 0.55,
  },
  sunset: {
    sunDir: [0.78, 0.33, -0.36],
    sun: '#ff9550',
    sunI: 3.7,
    hemiSky: '#f2b48a',
    hemiGround: '#43301f',
    hemiI: 0.7,
    fill: '#ffb27a',
    fillI: 0.65,
    rim: '#ffab66',
    rimI: 0.8,
    fog: '#c98a62',
    fogD: 0.0115,
    skyTop: '#4b5f86',
    skyMid: '#d98f63',
    skyLow: '#f5a055',
    mount: '#77575c',
    forest: '#b07c58',
    leafTint: '#ffe0b0',
    trans: 1.15,
    stars: 0.1,
    clouds: 0.8,
    mist: 0.5,
    rays: 1,
    dust: 1,
    fireflies: 0.3,
    halo: 0.9,
    glow: 6,
    envI: 0.35,
  },
  moonlight: {
    sunDir: [-0.42, 0.8, 0.36],
    sun: '#9fbdf0',
    sunI: 1.25,
    hemiSky: '#38517e',
    hemiGround: '#10151c',
    hemiI: 0.6,
    fill: '#5f7db5',
    fillI: 0.2,
    rim: '#8fb0ea',
    rimI: 0.55,
    fog: '#16243b',
    fogD: 0.0145,
    skyTop: '#050b1a',
    skyMid: '#0e1c34',
    skyLow: '#1b2e4b',
    mount: '#101c30',
    forest: '#26364f',
    leafTint: '#b9cdf0',
    trans: 0.35,
    stars: 1,
    clouds: 0.25,
    mist: 0.6,
    rays: 0.28,
    dust: 0.45,
    fireflies: 1,
    halo: 1,
    glow: 7,
    envI: 0.12,
  },
}

export const MODES = Object.fromEntries(
  Object.entries(presets).map(([id, preset]) => [
    id,
    Object.fromEntries(
      Object.entries(preset).map(([key, value]) => {
        if (Array.isArray(value)) return [key, new Vector3(...value).normalize()]
        if (typeof value === 'string') return [key, new Color(value)]
        return [key, value]
      }),
    ),
  ]),
)

export const cloneEnv = (source) =>
  Object.fromEntries(Object.entries(source).map(([k, v]) => [k, v.clone ? v.clone() : v]))

export function mixEnv(out, a, b, t) {
  for (const key in out) {
    const value = out[key]
    if (value.isColor) value.lerpColors(a[key], b[key], t)
    else if (value.isVector3) value.lerpVectors(a[key], b[key], t).normalize()
    else out[key] = a[key] + (b[key] - a[key]) * t
  }
}
