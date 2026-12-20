import * as THREE from 'three'

const TAU = Math.PI * 2

// Collects swept tubes into one geometry. Each vertex also stores its ring
// centre, birth time and flexibility, which drive growth and wind on the GPU.
export class WoodBuilder {
  position = []
  normal = []
  uv = []
  center = []
  grow = []
  index = []

  addTube({ points, radii, births, flexes, sides, shape }) {
    const rings = points.length
    const last = rings - 1
    const first = this.position.length / 3

    const tangents = points.map((_, i) =>
      new THREE.Vector3()
        .subVectors(points[Math.min(i + 1, last)], points[Math.max(i - 1, 0)])
        .normalize(),
    )

    const steep = Math.abs(tangents[0].y) > 0.9
    const N = new THREE.Vector3(steep ? 1 : 0, steep ? 0 : 1, 0)
    const B = new THREE.Vector3()
    const grid = []

    for (let i = 0; i < rings; i++) {
      const T = tangents[i]
      N.addScaledVector(T, -N.dot(T)).normalize()
      B.crossVectors(T, N)
      for (let j = 0; j < sides; j++) {
        const theta = (j / sides) * TAU
        const r = radii[i] * (shape ? shape(i / last, theta) : 1)
        grid.push(
          points[i]
            .clone()
            .addScaledVector(N, Math.cos(theta) * r)
            .addScaledVector(B, Math.sin(theta) * r),
        )
      }
    }

    const around = new THREE.Vector3()
    const up = new THREE.Vector3()
    const n = new THREE.Vector3()
    const repeat = Math.max(1, Math.round(radii[0] * 4))
    let along = 0

    for (let i = 0; i < rings; i++) {
      if (i) along += points[i].distanceTo(points[i - 1])
      for (let j = 0; j <= sides; j++) {
        const jj = j % sides
        const p = grid[i * sides + jj]
        around.subVectors(
          grid[i * sides + ((jj + 1) % sides)],
          grid[i * sides + ((jj - 1 + sides) % sides)],
        )
        up.subVectors(
          grid[Math.min(i + 1, last) * sides + jj],
          grid[Math.max(i - 1, 0) * sides + jj],
        )
        n.crossVectors(around, up).normalize()
        this.position.push(p.x, p.y, p.z)
        this.normal.push(n.x, n.y, n.z)
        this.uv.push((j / sides) * repeat, along / 1.8)
        this.center.push(points[i].x, points[i].y, points[i].z)
        this.grow.push(births[i], flexes[i])
      }
    }

    const row = sides + 1
    for (let i = 0; i < last; i++) {
      for (let j = 0; j < sides; j++) {
        const a = first + i * row + j
        const b = a + 1
        const c = a + row
        const d = c + 1
        this.index.push(a, b, c, b, d, c)
      }
    }
  }

  build() {
    const geometry = new THREE.BufferGeometry()
    const set = (name, array, size) =>
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(array, size))
    set('position', this.position, 3)
    set('normal', this.normal, 3)
    set('uv', this.uv, 2)
    set('aCenter', this.center, 3)
    set('aGrow', this.grow, 2)
    geometry.setIndex(this.index)
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius += 1
    return geometry
  }
}

// A wandering path whose curvature changes every other segment.
export function growPath(rng, start, direction, length, segments, { wobble, lift, droop }) {
  const points = [start.clone()]
  const dir = direction.clone().normalize()
  const p = start.clone()
  const bend = new THREE.Vector3()
  for (let i = 1; i <= segments; i++) {
    const t = i / segments
    if (i % 2 === 1) bend.set(rng() - 0.5, (rng() - 0.5) * 0.7, rng() - 0.5).multiplyScalar(2)
    dir.addScaledVector(bend, wobble)
    dir.y += lift * (1 - t) - droop * t
    dir.normalize()
    p.addScaledVector(dir, length / segments)
    points.push(p.clone())
  }
  return new THREE.CatmullRomCurve3(points)
}

export function perpendicular(tangent, angle) {
  const ref = Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)
  const u = new THREE.Vector3().crossVectors(tangent, ref).normalize()
  const v = new THREE.Vector3().crossVectors(tangent, u)
  return u.multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
}
