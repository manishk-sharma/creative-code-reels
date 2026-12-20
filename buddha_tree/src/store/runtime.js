import * as THREE from 'three'
import { MODES, cloneEnv } from '../utils/modes.js'

export const GROWTH_END = 20

// Live environment values. Mutated in place and read inside the frame loop.
export const env = cloneEnv(MODES.sunrise)

// Uniform objects shared by reference across every material.
export const uniforms = {
  uTime: { value: 0 },
  uWind: { value: 0.5 },
  uGust: { value: 0 },
  uGrow: { value: GROWTH_END },
  uEnergy: { value: 1 },
  uViewH: { value: 1080 },
  uSunDir: { value: env.sunDir },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uLeafTint: { value: env.leafTint },
  uTranslucency: { value: 1 },
}
