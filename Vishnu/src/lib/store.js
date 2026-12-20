import { create } from 'zustand'

export const QUALITY = {
  low: {
    label: 'Low',
    dpr: 1,
    sea: 110,
    dust: 150,
    shadow: 0,
    post: false,
    octaves: 3,
    body: [600, 14],
    neck: [90, 22],
  },
  medium: {
    label: 'Medium',
    dpr: [1, 1.5],
    sea: 220,
    dust: 500,
    shadow: 1024,
    post: true,
    octaves: 5,
    body: [1100, 22],
    neck: [150, 36],
  },
  ultra: {
    label: 'Ultra',
    dpr: [1, 2],
    sea: 380,
    dust: 1200,
    shadow: 2048,
    post: true,
    octaves: 6,
    body: [1800, 32],
    neck: [240, 56],
  },
}

export const useScene = create((set) => ({
  quality: /Mobi|Android/i.test(navigator.userAgent) ? 'low' : 'medium',
  playing: true,
  effects: true,
  brahma: true,
  audio: false,
  ui: true,
  autoRotate: false,
  found: null,
  failed: [],
  ready: false,
  shot: { name: 'intro', id: 0 },
  patch: set,
  toggle: (key) => set((s) => ({ [key]: !s[key] })),
  go: (name) => set((s) => ({ shot: { name, id: s.shot.id + 1 } })),
  fail: (id) => set((s) => ({ failed: [...new Set([...s.failed, id])] })),
}))

// One clock shared by every shader and animation, so Pause stops everything
export const time = { value: 0 }
