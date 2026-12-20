import * as THREE from 'three'

const PETIOLE = 0.28
const TIP = 1.04

// Right half of a Ficus religiosa leaf: lobed base, broad shoulder, long drip tip.
const OUTLINES = [
  [[0.2, -0.07], [0.4, 0.14], [0.29, 0.46], [0.09, 0.7]],
  [
    [0.11, -0.07],
    [0.25, -0.055],
    [0.365, 0.04],
    [0.41, 0.17],
    [0.375, 0.33],
    [0.27, 0.49],
    [0.155, 0.62],
    [0.07, 0.73],
    [0.028, 0.86],
  ],
]

export function createLeafGeometry(detail = 1) {
  const outline = OUTLINES[detail]
  const position = []
  const uv = []
  const index = []

  const add = (x, y) => {
    position.push(x, y + PETIOLE, Math.abs(x) * 0.28 - y * y * 0.16)
    uv.push(x, y)
    return position.length / 3 - 1
  }

  const firstUpper = outline.findIndex(([, y]) => y > 0.1)

  for (const side of [1, -1]) {
    const tri = (a, b, c) => (side > 0 ? index.push(a, b, c) : index.push(a, c, b))
    const base = add(0, 0)
    const tip = add(0, TIP)
    const edge = outline.map(([x, y]) => add(x * side, y))
    const rib = outline.map(([, y], i) => (i >= firstUpper ? add(0, y) : -1))

    for (let i = 0; i < firstUpper; i++) tri(base, edge[i], edge[i + 1])
    tri(base, edge[firstUpper], rib[firstUpper])
    for (let i = firstUpper; i < outline.length - 1; i++) {
      tri(rib[i], edge[i], edge[i + 1])
      tri(rib[i], edge[i + 1], rib[i + 1])
    }
    tri(rib[outline.length - 1], edge[outline.length - 1], tip)
  }

  // Petiole. uv.y = -1 marks it as stem for the fragment shader.
  const s = position.length / 3
  position.push(-0.012, 0, 0, 0.012, 0, 0, 0.009, PETIOLE, 0, -0.009, PETIOLE, 0)
  uv.push(0, -1, 0, -1, 0, -1, 0, -1)
  index.push(s, s + 1, s + 2, s, s + 2, s + 3)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
