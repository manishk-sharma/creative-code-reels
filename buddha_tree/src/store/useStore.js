import { create } from 'zustand'
import { TIER_ORDER, detectTier } from '../utils/performance.js'

export const MODE_LIST = [
  { id: 'sunrise', label: 'Sunrise' },
  { id: 'daylight', label: 'Daylight' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'moonlight', label: 'Moonlight' },
]

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const reducedMotion = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

let shotId = 0

export const useStore = create((set, get) => ({
  phase: 'loading', // loading -> intro -> experience
  progress: 0,
  status: 'Preparing',
  error: null,
  assets: null,

  reducedMotion,
  mode: 'sunrise',
  paused: false,
  autoRotate: !reducedMotion,
  wind: 0.5,
  gusts: !reducedMotion,
  sound: false,
  volume: 0.6,
  particles: 1,
  parallax: !reducedMotion,
  dof: true,
  settingsOpen: false,
  quality: 'auto',
  autoTier: detectTier(),
  dprScale: 1,
  veil: false,
  cinematic: false,
  growing: false,
  growthRun: 0,
  camera: { type: 'intro', id: 0 },

  update: set,
  shot: (type) => set({ camera: { type, id: ++shotId } }),

  ready() {
    if (get().phase === 'loading') set({ progress: 1, phase: 'intro' })
  },

  async throughVeil(action) {
    if (get().veil) return
    set({ veil: true })
    await wait(700)
    action()
    await wait(160)
    set({ veil: false })
  },

  begin() {
    set({ phase: 'experience' })
    if (get().reducedMotion) get().shot('home')
    else get().throughVeil(() => get().shot('opening'))
  },

  replayGrowth() {
    get().throughVeil(() => {
      set((s) => ({ growing: true, paused: false, growthRun: s.growthRun + 1 }))
      get().shot(get().reducedMotion ? 'home' : 'growth')
    })
  },

  // Auto quality: reduce resolution first, then step down a tier.
  decline() {
    const { dprScale, autoTier } = get()
    if (dprScale > 0.72) return set({ dprScale: dprScale - 0.15 })
    const index = TIER_ORDER.indexOf(autoTier)
    if (index > 0) set({ autoTier: TIER_ORDER[index - 1], dprScale: 1 })
  },

  incline() {
    set((s) => ({ dprScale: Math.min(1, s.dprScale + 0.1) }))
  },
}))

export const selectTier = (s) => (s.quality === 'auto' ? s.autoTier : s.quality)
