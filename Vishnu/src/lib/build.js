// Sheshnag and the lotus are generated here, so they need no GLB files or Blender scripts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const C = (hex) => new THREE.Color(hex)
const mix = (a, b, t) => a + (b - a) * t
const smooth = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return x * x * (3 - 2 * x)
}

function geometry(P, K, I, UV) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3))
  if (UV) g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}

// Sweeps a changing cross-section along a curve: one continuous skin, no joined parts
function sweep(points, [seg, rad], profile, side, color, origin) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  curve.arcLengthDivisions = Math.max(200, points.length * 12)
  const P = [],
    K = [],
    UV = [],
    I = []
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      p = curve.getPointAt(t),
      T = curve.getTangentAt(t)
    const S = side.clone().addScaledVector(T, -side.dot(T)).normalize(),
      N = T.clone().cross(S)
    const [w, h] = profile(t)
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a)
      const q = p.clone().addScaledVector(S, c * w).addScaledVector(N, s * h)
      if (origin) q.sub(origin)
      const k = color(t, c, s)
      P.push(q.x, q.y, q.z)
      K.push(k.r, k.g, k.b)
      UV.push(j / rad, t)
      if (i < seg && j < rad) {
        const A = i * (rad + 1) + j,
          B = A + rad + 1
        I.push(A, A + 1, B, B, A + 1, B + 1)
      }
    }
  }
  const g = geometry(P, K, I, UV),
    n = g.attributes.normal
  for (let i = 0; i <= seg; i++) {
    // hide the seam
    const a = i * (rad + 1),
      b = a + rad
    const v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize()
    n.setXYZ(a, v.x, v.y, v.z)
    n.setXYZ(b, v.x, v.y, v.z)
  }
  return { geometry: g, curve }
}

function scaleTexture(u, v) {
  const el = document.createElement('canvas')
  el.width = el.height = 64
  const x = el.getContext('2d')
  x.fillRect(0, 0, 64, 64)
  for (const [a, b] of [
    [0, 0],
    [64, 0],
    [32, 32],
    [0, 64],
    [64, 64],
  ]) {
    const g = x.createRadialGradient(a, b - 4, 2, a, b, 33)
    g.addColorStop(0, '#fff')
    g.addColorStop(0.75, '#999')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    x.fillStyle = g
    x.beginPath()
    x.arc(a, b, 33, 0, 7)
    x.fill()
  }
  const t = new THREE.CanvasTexture(el)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(u, v)
  t.anisotropy = 8
  return t
}

const skin = (u, v) =>
  new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.36,
    metalness: 0.28,
    bumpMap: scaleTexture(u, v),
    bumpScale: 2,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
    iridescence: 0.35,
    iridescenceIOR: 1.3,
  })

const shadow = (m) => {
  m.castShadow = m.receiveShadow = true
  return m
}

export function buildSheshnag(q) {
  const emerald = C('#1b6a58'),
    teal = C('#0b3138'),
    gold = C('#d4af37'),
    belly = C('#c9b878')
  const group = new THREE.Group(),
    necks = []
  // Tail in the water -> spiral inward below -> spiral outward on top -> rises behind the bed
  const pts = [],
    turns = 4.6,
    end = -2.3
  for (let i = 0; i <= 230; i++) {
    const s = i / 230,
      th = end - Math.PI * 2 * turns * (1 - s)
    const d = s < 0.5 ? mix(-0.75, 1.95, (s * 2) ** 0.8) : mix(1.95, 0, (s - 0.5) * 2)
    const out = s < 0.5 ? 0.3 * (1 - s * 2) : 0
    const y = mix(0.08, 0.92, smooth(0.44, 0.56, s)) - Math.max(0, 0.06 - s) * 6
    pts.push(V(Math.cos(th) * (3.8 + out - d), y, Math.sin(th) * (2.1 + out - d)))
  }
  pts.push(V(-1.45, 1.1, -2.3), V(-1.2, 1.45, -2.35))
  const body = sweep(
    pts,
    q.body,
    (t) => {
      const r = 0.5 * smooth(-0.01, 0.26, t) ** 0.7 + 0.015
      return [r, r]
    },
    V(0, 1, 0),
    (t, c, s) => {
      const mark = Math.max(0, Math.sin(t * 520) * 0.5 + 0.5) ** 6 * Math.max(0, 1 - Math.abs(s) * 1.5) ** 2
      return teal
        .clone()
        .lerp(emerald, 0.5 + 0.5 * c)
        .lerp(gold, c > 0 ? mark * 0.75 : 0)
    },
  )
  group.add(shadow(new THREE.Mesh(body.geometry, skin(15, 330))))

  const hoodSkin = skin(16, 40)
  const eye = new THREE.MeshPhysicalMaterial({
    color: '#ffb52e',
    emissive: '#8a4a00',
    emissiveIntensity: 0.7,
    roughness: 0.1,
    clearcoat: 1,
  })
  const pupil = new THREE.MeshBasicMaterial({ color: '#050505' })

  for (let i = -3; i <= 3; i++) {
    const a = i / 3,
      z = 1 - 0.13 * Math.abs(i),
      h = 5.35 - 1.75 * a * a,
      cx = -1.3,
      back = -0.2 * Math.abs(i)
    const root = V(cx + a * 0.36, 1.15, -2.3)
    const { geometry: g, curve } = sweep(
      [
        root.clone(),
        V(cx + a, 2.2, -2.65 + back / 2),
        V(cx + a * 1.85, h * 0.7, -2.6 + back),
        V(cx + a * 2.3, h * 0.93, -2.2 + back),
        V(cx + a * 2.4, h, -1.7 + back),
        V(cx + a * 2.42, h - 0.16, -1 + back),
      ],
      q.neck,
      (t) => {
        const hood = Math.exp(-(((t - 0.66) / 0.155) ** 2)),
          head = Math.exp(-(((t - 0.925) / 0.06) ** 2))
        const k = (t > 0.94 ? Math.sqrt(Math.max(0, 1 - ((t - 0.94) / 0.06) ** 2)) : 1) * mix(1, z, t)
        return [(0.23 + 0.8 * z * hood + 0.1 * z * head) * k + 0.002, (0.23 - 0.115 * hood + 0.02 * head) * k + 0.002]
      },
      V(-1, 0, 0),
      (t, c, s) => {
        const front = smooth(0.05, 0.5, s) * (t < 0.93 ? 1 : 0.5),
          band = 0.5 + 0.5 * Math.sin(t * 210)
        const k = emerald.clone().lerp(teal, 0.5 + 0.5 * Math.sin(t * 95) * Math.abs(c))
        k.lerp(belly.clone().lerp(gold, band), front * 0.72 * (1 - 0.45 * Math.abs(c)))
        const ring = Math.hypot((Math.abs(c) - 0.42) / 0.26, (t - 0.7) / 0.085) // hood markings
        if (s > 0) k.lerp(teal, 0.85 * Math.max(0, 1 - Math.abs(ring - 0.72) / 0.28))
        if (s > 0 && ring < 0.4) k.lerp(gold, 0.9)
        if (Math.abs(c) > 0.93 && t > 0.4 && t < 0.88) k.lerp(gold, 0.7)
        return k
      },
      root,
    )
    const neck = new THREE.Group()
    neck.position.copy(root)
    neck.userData.i = i
    neck.add(shadow(new THREE.Mesh(g, hoodSkin)))

    const p = curve.getPointAt(0.945),
      T = curve.getTangentAt(0.945)
    const S = V(-1, 0, 0).addScaledVector(T, T.x).normalize(),
      N = T.clone().cross(S)
    for (const m of [-1, 1]) {
      const at = p.clone().addScaledVector(S, m * 0.215 * z).addScaledVector(N, -0.1 * z).sub(root)
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.058 * z, 20, 14), eye)
      e.position.copy(at)
      const u = new THREE.Mesh(new THREE.SphereGeometry(0.03 * z, 12, 10), pupil)
      u.scale.set(0.55, 1.25, 0.9)
      u.position.copy(at).addScaledVector(S, m * 0.032 * z).addScaledVector(T, 0.02 * z)
      neck.add(e, u)
    }
    group.add(neck)
    necks.push(neck)
  }
  return { group, necks }
}

function petal(len, wid, curl) {
  const P = [],
    K = [],
    I = [],
    nu = 8,
    nv = 14,
    pale = C('#fff0f3'),
    pink = C('#e0457f')
  for (let i = 0; i <= nv; i++) {
    const v = i / nv,
      w = wid * Math.sin(Math.PI * Math.min(0.999, v ** 0.72 * 0.97 + 0.03)) ** 0.85
    for (let j = 0; j <= nu; j++) {
      const u = (j / nu) * 2 - 1,
        cup = w * u * u
      P.push(
        u * w,
        len * (Math.cos(curl) * v + 0.1 * v * v) + 0.35 * cup * Math.sin(curl),
        len * (Math.sin(curl) * v - 0.18 * v * v) + 0.06 - 0.45 * cup * Math.cos(curl),
      )
      const k = pale.clone().lerp(pink, smooth(0.25, 1, v) * 0.9)
      K.push(k.r, k.g, k.b)
      if (i < nv && j < nu) {
        const A = i * (nu + 1) + j,
          B = A + nu + 1
        I.push(A, A + 1, B, B, A + 1, B + 1)
      }
    }
  }
  return geometry(P, K, I)
}

let parts
export function buildLotus() {
  if (!parts) {
    const list = [
      [8, 0.62, 0.17, 0.22],
      [10, 0.78, 0.21, 0.55],
      [12, 0.9, 0.23, 0.92],
      [14, 0.94, 0.24, 1.28],
    ].flatMap(([n, l, w, c], k) =>
      Array.from({ length: n }, (_, i) => petal(l, w, c).rotateY(((i + k * 0.5) / n) * Math.PI * 2)),
    )
    const pod = [
      [0, 0],
      [0.07, 0],
      [0.13, 0.1],
      [0.19, 0.24],
      [0.18, 0.27],
      [0, 0.26],
    ].map((a) => new THREE.Vector2(...a))
    parts = [
      [
        mergeGeometries(list),
        new THREE.MeshPhysicalMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
          roughness: 0.5,
          emissive: '#ff8fb5',
          emissiveIntensity: 0.1,
        }),
      ],
      [
        new THREE.LatheGeometry(pod, 28),
        new THREE.MeshStandardMaterial({
          color: '#e9c24a',
          emissive: '#ffb938',
          emissiveIntensity: 0.8,
          roughness: 0.5,
        }),
      ],
    ]
  }
  const g = new THREE.Group()
  parts.forEach(([geo, mat]) => g.add(new THREE.Mesh(geo, mat)))
  return g
}

export function buildStem() {
  const { geometry: g } = sweep(
    [
      V(0.35, 1.35, 0.25),
      V(0.55, 2.1, 0.45),
      V(1.35, 2.6, 0.5),
      V(1.95, 3.2, 0.25),
      V(2.15, 4.08, 0.1),
    ],
    [90, 12],
    () => [0.055, 0.055],
    V(0, 0, 1),
    () => C('#4f8a4a'),
  )
  return shadow(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })))
}
