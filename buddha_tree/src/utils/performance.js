export const TIER_ORDER = ['low', 'medium', 'high']

export const TIERS = {
  low: {
    name: 'low',
    leaves: 5000,
    leafDetail: 0,
    wood: 0.7,
    grass: 3500,
    plants: 40,
    stones: 50,
    fallen: 160,
    falling: 36,
    dust: 140,
    fireflies: 40,
    rising: 24,
    orbit: 40,
    rays: 6,
    mist: 5,
    forest: 66,
    shadow: 1024,
    shadowEvery: 3,
    dpr: 1.25,
    post: false,
    ao: false,
    sculpt: 1.4,
  },
  medium: {
    name: 'medium',
    leaves: 10000,
    leafDetail: 0,
    wood: 0.85,
    grass: 9000,
    plants: 90,
    stones: 80,
    fallen: 280,
    falling: 70,
    dust: 280,
    fireflies: 70,
    rising: 40,
    orbit: 70,
    rays: 10,
    mist: 8,
    forest: 111,
    shadow: 1536,
    shadowEvery: 2,
    dpr: 1.5,
    post: true,
    ao: false,
    sculpt: 1.15,
  },
  high: {
    name: 'high',
    leaves: 17000,
    leafDetail: 1,
    wood: 1,
    grass: 15000,
    plants: 150,
    stones: 120,
    fallen: 420,
    falling: 110,
    dust: 480,
    fireflies: 110,
    rising: 60,
    orbit: 110,
    rays: 14,
    mist: 10,
    forest: 150,
    shadow: 2048,
    shadowEvery: 1,
    dpr: 1.75,
    post: true,
    ao: true,
    sculpt: 1,
  },
}

export function detectTier() {
  if (typeof window === 'undefined') return 'medium'
  const mobile = matchMedia('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency || 4
  const memory = navigator.deviceMemory || (mobile ? 4 : 8)
  if (mobile) return cores >= 8 && memory >= 6 ? 'medium' : 'low'
  if (cores >= 8 && memory >= 8) return 'high'
  return cores >= 4 ? 'medium' : 'low'
}

export function hasWebGL2() {
  try {
    return Boolean(document.createElement('canvas').getContext('webgl2'))
  } catch {
    return false
  }
}
