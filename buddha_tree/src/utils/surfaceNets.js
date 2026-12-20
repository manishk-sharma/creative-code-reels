import * as THREE from 'three'

const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
]

// Naive surface nets: turns a signed distance function into a smooth mesh.
export function polygonize(sdf, min, max, step) {
  const nx = Math.ceil((max[0] - min[0]) / step) + 1
  const ny = Math.ceil((max[1] - min[1]) / step) + 1
  const nz = Math.ceil((max[2] - min[2]) / step) + 1
  const sy = nx
  const sz = nx * ny
  const field = new Float32Array(nx * ny * nz)

  // Sample in 4-cell blocks and skip blocks that are far from the surface.
  const B = 4
  const reach = step * 5
  for (let bz = 0; bz < nz; bz += B) {
    for (let by = 0; by < ny; by += B) {
      for (let bx = 0; bx < nx; bx += B) {
        const d = sdf(
          min[0] + (bx + 1.5) * step,
          min[1] + (by + 1.5) * step,
          min[2] + (bz + 1.5) * step,
        )
        const far = Math.abs(d) > reach
        for (let z = bz; z < Math.min(bz + B, nz); z++) {
          for (let y = by; y < Math.min(by + B, ny); y++) {
            for (let x = bx; x < Math.min(bx + B, nx); x++) {
              field[x + y * sy + z * sz] = far
                ? d
                : sdf(min[0] + x * step, min[1] + y * step, min[2] + z * step)
            }
          }
        }
      }
    }
  }

  const cell = new Int32Array(field.length)
  const position = []
  const corner = new Float32Array(8)

  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const i = x + y * sy + z * sz
        let mask = 0
        for (let c = 0; c < 8; c++) {
          corner[c] = field[i + (c & 1) + ((c >> 1) & 1) * sy + ((c >> 2) & 1) * sz]
          if (corner[c] < 0) mask |= 1 << c
        }
        if (mask === 0 || mask === 255) continue

        let n = 0
        let px = 0
        let py = 0
        let pz = 0
        for (const [a, b] of EDGES) {
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue
          const t = corner[a] / (corner[a] - corner[b])
          px += (a & 1) + ((b & 1) - (a & 1)) * t
          py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
          pz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
          n++
        }

        position.push(
          min[0] + (x + px / n) * step,
          min[1] + (y + py / n) * step,
          min[2] + (z + pz / n) * step,
        )
        cell[i] = position.length / 3
      }
    }
  }

  const index = []
  const quad = (a, b, c, d, flip) => {
    if (flip) index.push(a - 1, c - 1, b - 1, a - 1, d - 1, c - 1)
    else index.push(a - 1, b - 1, c - 1, a - 1, c - 1, d - 1)
  }

  for (let z = 0; z < nz - 1; z++) {
    for (let y = 0; y < ny - 1; y++) {
      for (let x = 0; x < nx - 1; x++) {
        const i = x + y * sy + z * sz
        const inside = field[i] < 0
        if (y && z && inside !== field[i + 1] < 0)
          quad(cell[i - sy - sz], cell[i - sz], cell[i], cell[i - sy], !inside)
        if (x && z && inside !== field[i + sy] < 0)
          quad(cell[i - 1 - sz], cell[i - 1], cell[i], cell[i - sz], !inside)
        if (x && y && inside !== field[i + sz] < 0)
          quad(cell[i - 1 - sy], cell[i - sy], cell[i], cell[i - 1], !inside)
      }
    }
  }

  // Normals come from the field gradient, which is smoother than face averages.
  const normal = new Float32Array(position.length)
  const e = step * 0.5
  for (let i = 0; i < position.length; i += 3) {
    const x = position[i]
    const y = position[i + 1]
    const z = position[i + 2]
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z)
    const gy = sdf(x, y + e, z) - sdf(x, y - e, z)
    const gz = sdf(x, y, z + e) - sdf(x, y, z - e)
    const inv = 1 / (Math.hypot(gx, gy, gz) || 1)
    normal[i] = gx * inv
    normal[i + 1] = gy * inv
    normal[i + 2] = gz * inv
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  geometry.setIndex(index)
  return geometry
}
