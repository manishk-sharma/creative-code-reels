// 'combined': one GLB with Vishnu, Lakshmi and Sheshnag together
// 'separate': vishnu.glb + lakshmi.glb on the Sheshnag built in code
export const MODE = 'combined'

// size = longest side in scene units; rotation in radians
export const ASSETS = {
  combined: {
    label: 'Vishnu, Lakshmi and Sheshnag',
    url: '/models/ananta-shayana.glb',
    size: 9,
    position: [0, -0.3, 0],
    rotation: [0, 0, 0],
  },
  vishnu: {
    label: 'Lord Vishnu',
    url: '/models/vishnu.glb',
    size: 4.2,
    position: [0.1, 1.35, 0.1],
    rotation: [0, 0, 0],
  },
  lakshmi: {
    label: 'Goddess Lakshmi',
    url: '/models/lakshmi.glb',
    size: 1.9,
    position: [2.5, 1.35, 0.5],
    rotation: [0, -0.9, 0],
  },
  brahma: {
    label: 'Lord Brahma',
    url: '/models/brahma.glb',
    size: 0.9,
    position: [2.15, 4.3, 0.1],
    rotation: [0, 0, 0],
    optional: true,
  },
}

export const REQUIRED = MODE === 'combined' ? ['combined'] : ['vishnu', 'lakshmi']

export async function checkAssets() {
  const rows = await Promise.all(
    [...REQUIRED, 'brahma'].map(async (id) => {
      try {
        const res = await fetch(ASSETS[id].url, { method: 'HEAD' })
        // Vite answers a missing file with index.html and status 200
        const html = (res.headers.get('content-type') || '').includes('text/html')
        return [id, res.ok && !html]
      } catch {
        return [id, false]
      }
    }),
  )
  return Object.fromEntries(rows)
}

export const VIEWS = {
  full: { label: 'Full scene', target: [0.5, 2.7, -0.2], position: [1.6, 5.35, 13.5] },
  vishnu: { label: 'Lord Vishnu', target: [-0.45, 2.35, 0.1], position: [-0.15, 3.54, 5.15] },
  lakshmi: { label: 'Goddess Lakshmi', target: [3.1, 2.35, 0.15], position: [1.75, 3.27, 4.23] },
  brahma: { label: 'Lotus and Brahma', target: [2.15, 4.75, 0.1], position: [2.22, 5.25, 3.36] },
  sheshnag: { label: 'Sheshnag', target: [-1.3, 3.9, -1.8], position: [-0.5, 4.94, 6.1] },
  ocean: { label: 'Ocean', target: [0, 1.4, 0], position: [-15.7, 2.9, 13.8] },
  top: { label: 'Top', target: [0.4, 1.4, 0], position: [0.45, 14.2, 2.1] },
}
