# The Bodhi Tree

An interactive 3D scene built with React, Three.js and custom GLSL.

## Run

Requires Node 20.19 or newer.

```bash
npm install
npm run dev
npm run build
npm run preview
```

## Controls

- Drag or one finger: rotate. Scroll or pinch: zoom. Click the statue: meditation view.
- Arrow keys: rotate and zoom. Space: pause. R: reset. M: sound. F: fullscreen.
- Dragging or scrolling during a camera sequence hands control back to you.

## Assets

Nothing external is required. Textures, plants, forest, statue and audio are generated in code. To use your own files, put them in `public/` and set the path in `src/config/assets.js`:

- `buddha.url`: a GLB facing +Z. It is scaled and centred automatically. Meshopt compression is supported; Draco is not configured. If loading fails, the built-in sculpture is used.
- `audio.*`: looping MP3 or OGG files for wind, forest, birds, bells and music. Missing layers are synthesised.

Only use files whose licence covers your use (for example CC0, CC BY with credit, or a purchased licence) and keep a record of the source.

## How it works

- `utils/generateTree.js`: seeded trunk, limbs, branches, twigs and roots. Change `seed` for another tree.
- Every wood vertex stores its ring centre and birth time. The shader opens each ring when the growth clock passes, so the tree extends along its branches instead of scaling up.
- `shaders/wind.vert.glsl` moves wood, leaves, grass and plants with one function.
- `store/runtime.js` holds shared uniforms and live lighting values. No React state changes per frame.
- `utils/sculptBuddha.js` turns a distance field into the placeholder statue.

## Performance

- Leaves, grass, plants, stones, forest and falling leaves are instanced.
- Low, Medium and High change counts, shadow size, pixel ratio and effects (`utils/performance.js`).
- Auto lowers resolution first, then the tier, when the frame rate drops.
- Lower tiers refresh shadows every second or third frame.

## Versions

Three.js is pinned to 0.180.0 with @react-three/postprocessing 3.0.4. Upgrade them together: later releases change shadow map types and raise the minimum Three.js version.
