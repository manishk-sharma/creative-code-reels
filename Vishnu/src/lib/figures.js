import * as THREE from 'three'
import { buildLotus } from './build'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const C = (hex) => new THREE.Color(hex)
const PI = Math.PI, UP = [0, 1, 0], ZERO = [0, 0, 0]
const gold3 = C(0xd4af37)
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) }
const both = (fn) => [-1, 1].forEach(fn)

/* ---------- vector helpers (plain arrays) ---------- */
// at(p, dirA, 0.2, dirB, -0.1) = p + dirA * 0.2 + dirB * -0.1
const at = (p, ...a) => { const r = p.slice(); for (let i = 0; i < a.length; i += 2) for (let j = 0; j < 3; j++) r[j] += a[i][j] * a[i + 1]; return r }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const nrm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const mid = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
const neg = (a) => a.map((v) => -v)
const orth = (a, b) => nrm(at(a, b, -dot(a, b)))
const vec = (p) => V(p[0], p[1], p[2])

/* ---------- sculpting: smoothly blended volumes turned into one skin ---------- */
const cap = (a, b, r, s, k = 0.05) => ({ c: 1, a, b, r, s, k })
const ell = (a, r, k = 0.05, m) => ({ a, r: Array.isArray(r) ? r : [r, r, r], k, m })

function field(parts) {
  const L = parts.map((p) => {
    if (!p.c) return p
    const d = sub(p.b, p.a)
    return { ...p, dx: d[0], dy: d[1], dz: d[2], i: 1 / (dot(d, d) || 1) }
  })
  return (x, y, z) => {
    let d = 9
    for (let n = 0; n < L.length; n++) {
      const p = L[n], X = x - p.a[0], Y = y - p.a[1], Z = z - p.a[2]
      let q
      if (p.c) {
        let t = (X * p.dx + Y * p.dy + Z * p.dz) * p.i
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const a = X - p.dx * t, b = Y - p.dy * t, c = Z - p.dz * t
        q = Math.sqrt(a * a + b * b + c * c) - (p.r + (p.s - p.r) * t)
      } else {
        const R = p.r, a = X / R[0], b = Y / R[1], c = Z / R[2], k0 = Math.sqrt(a * a + b * b + c * c)
        const u = a / R[0], v = b / R[1], w = c / R[2], k1 = Math.sqrt(u * u + v * v + w * w)
        q = k1 < 1e-6 ? -Math.min(R[0], R[1], R[2]) : (k0 * (k0 - 1)) / k1
      }
      if (p.m) { const h = Math.max(p.k - Math.abs(d + q), 0) / p.k; d = Math.max(d, -q) + (h * h * p.k) / 4 }
      else { const h = Math.max(p.k - Math.abs(d - q), 0) / p.k; d = Math.min(d, q) - (h * h * p.k) / 4 }
    }
    return d
  }
}

function bounds(parts, pad) {
  const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
  parts.forEach((p) => {
    if (p.m) return
    ;(p.c ? [p.a, p.b] : [p.a]).forEach((q) => {
      for (let i = 0; i < 3; i++) {
        const r = p.c ? Math.max(p.r, p.s) : p.r[i]
        lo[i] = Math.min(lo[i], q[i] - r - pad); hi[i] = Math.max(hi[i], q[i] + r + pad)
      }
    })
  })
  return [lo, hi]
}

function geometry(P, I, K, N) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  if (K?.length) g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3))
  g.setIndex(I)
  if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals()
  return g
}

const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
// Surface nets: f = volume, h = detail size, col = optional colour per point
function net(f, lo, hi, h, col) {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / h) + 1)
  const xy = nx * ny, D = new Float32Array(xy * nz), B = 5, far = 3.5 * h + 0.05
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(lo[0] + (i + 2) * h, lo[1] + (j + 2) * h, lo[2] + (k + 2) * h), skip = Math.abs(d) > far
    for (let c = k; c < Math.min(k + B, nz); c++) for (let b = j; b < Math.min(j + B, ny); b++) for (let a = i; a < Math.min(i + B, nx); a++)
      D[a + nx * b + xy * c] = skip ? d : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c * h)
  }
  const O = [0, 1, nx, nx + 1, xy, xy + 1, xy + nx, xy + nx + 1], Q = new Int32Array(D.length).fill(-1)
  const P = [], N = [], K = [], I = []
  let n = 0
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + nx * j + xy * k
    let m = 0
    for (let c = 0; c < 8; c++) if (D[o + O[c]] < 0) m |= 1 << c
    if (m === 0 || m === 255) continue
    let X = 0, Y = 0, Z = 0, w = 0
    for (const [a, b] of EDGES) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue
      const da = D[o + O[a]], t = da / (da - D[o + O[b]])
      X += (a & 1) + ((b & 1) - (a & 1)) * t
      Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t
      Z += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t
      w++
    }
    const x = lo[0] + (i + X / w) * h, y = lo[1] + (j + Y / w) * h, z = lo[2] + (k + Z / w) * h, e = h * 0.6
    const g = nrm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)])
    P.push(x, y, z); N.push(g[0], g[1], g[2])
    if (col) { const c = col(x, y, z); K.push(c.r, c.g, c.b) }
    Q[o] = n++
  }
  const quad = (a, b, c, d, s) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (s) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * j + xy * k, s = D[o] < 0
    if (D[o + 1] < 0 !== s) quad(Q[o - nx - xy], Q[o - xy], Q[o], Q[o - nx], s)
    if (D[o + nx] < 0 !== s) quad(Q[o - xy - 1], Q[o - 1], Q[o], Q[o - xy], s)
    if (D[o + xy] < 0 !== s) quad(Q[o - 1 - nx], Q[o - nx], Q[o], Q[o - 1], s)
  }
  return geometry(P, I, K, N)
}

/* ---------- surfaces, tubes and ornaments ---------- */
function sweep(points, seg, rad, profile, side) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal'), P = [], I = []
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, p = curve.getPointAt(t), T = curve.getTangentAt(t)
    const S = side.clone().addScaledVector(T, -side.dot(T)).normalize(), N = T.clone().cross(S), [w, h] = profile(t)
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * PI * 2, q = p.clone().addScaledVector(S, Math.cos(a) * w).addScaledVector(N, Math.sin(a) * h)
      P.push(q.x, q.y, q.z)
      if (i < seg && j < rad) { const A = i * (rad + 1) + j, B = A + rad + 1; I.push(A, A + 1, B, B, A + 1, B + 1) }
    }
  }
  return geometry(P, I)
}

function patch(fn, nu, nv, col) {
  const P = [], K = [], I = []
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) {
    const u = (j / nu) * 2 - 1, v = (i / nv) * 2 - 1
    P.push(...fn(u, v))
    if (col) { const k = col(u, v); K.push(k.r, k.g, k.b) }
    if (i < nv && j < nu) { const A = i * (nu + 1) + j, B = A + nu + 1; I.push(A, A + 1, B, B, A + 1, B + 1) }
  }
  return geometry(P, I, K)
}

// Turned profile [radius, height] with optional fluting
function turn(profile, flute, zs = 1) {
  const c = new THREE.CatmullRomCurve3(profile.map((p) => V(p[0], p[1], 0))), nt = profile.length * 7, na = 72, P = [], I = []
  for (let i = 0; i <= nt; i++) {
    const t = i / nt, p = c.getPoint(t)
    for (let j = 0; j <= na; j++) {
      const a = (j / na) * PI * 2 - PI / 2, r = Math.max(0, p.x) * (1 + (flute ? flute(t, a) : 0))
      P.push(r * Math.cos(a), p.y, r * Math.sin(a) * zs)
      if (i < nt && j < na) { const A = i * (na + 1) + j, B = A + na + 1; I.push(A, B, A + 1, A + 1, B, B + 1) }
    }
  }
  return geometry(P, I)
}

const std = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshPhysicalMaterial({ color: C(color), roughness, metalness, ...extra })
const cloth = () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.08, clearcoat: 0.18, clearcoatRoughness: 0.5, side: THREE.DoubleSide })
const gold = std(0xe0b040, 0.26, 1)
const goldGlow = std(0xf0c050, 0.3, 1, { emissive: C(0xb07010), emissiveIntensity: 0.55 })
const ruby = std(0xb01030, 0.08, 0, { clearcoat: 1, emissive: C(0x600010), emissiveIntensity: 0.5 })
const emerald = std(0x0f7a4c, 0.12, 0, { clearcoat: 1 })
const pearl = std(0xf6efe4, 0.25, 0, { clearcoat: 0.8 })
const black = std(0x0d0a10, 0.5), white = std(0xf4f0e6, 0.75), red = std(0xc01828, 0.5)
const hairMat = std(0x120d14, 0.42, 0, { clearcoat: 0.25 })
const eyeWhite = std(0xf4efe8, 0.3, 0, { side: THREE.DoubleSide })
const iris = std(0x24130c, 0.12, 0, { clearcoat: 1, side: THREE.DoubleSide })

const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o }
const tube = (G, pts, r, m, closed = false) => {
  const c = new THREE.CatmullRomCurve3(pts.map(vec), closed)
  G.add(mesh(new THREE.TubeGeometry(c, closed ? 80 : Math.max(16, pts.length * 5), r, 8, closed), m))
  return c
}
const taper = (G, pts, profile, m) => G.add(mesh(sweep(pts.map(vec), 40, 10, profile, V(0, 1, 0)), m))
const ball = (G, p, r, m, s) => { const o = mesh(new THREE.SphereGeometry(r, 20, 14), m); o.position.set(...p); if (s) o.scale.set(...s); G.add(o); return o }
const beads = (G, curve, n, r, mats) => {
  const pts = curve.getSpacedPoints(n), t = new THREE.Matrix4()
  mats.forEach((m, k) => {
    const q = pts.filter((_, i) => i % mats.length === k), o = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 8), m, q.length)
    q.forEach((p, i) => o.setMatrixAt(i, t.makeTranslation(p.x, p.y, p.z)))
    o.frustumCulled = false; G.add(o)
  })
}
// Walk from p along d until the body surface, so ornaments sit on the skin
const hit = (f, p, d) => {
  let q = p.slice(), best = q, bestS = Infinity, dist = 0
  for (let i = 0; i < 90 && dist < 0.9; i++) {
    const s = f(...q)
    if (s < bestS) { bestS = s; best = q }
    if (s < 0.002) return q
    const step = Math.max(s * 0.85, 0.001)
    q = at(q, d, step)
    dist += step
  }
  return best
}
const ringOn = (f, c, X, Y, r, off) => Array.from({ length: 40 }, (_, i) => {
  const t = (i / 40) * PI * 2, d = nrm(at(ZERO, X, Math.cos(t), Y, Math.sin(t)))
  return at(hit(f, at(c, d, r), neg(d)), d, off)
})
const bands = (G, f, a, b, ts, r) => {
  const d = nrm(sub(b, a)), X = nrm(crs(d, Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), Y = crs(d, X)
  ts.forEach((t) => tube(G, ringOn(f, mid(a, b, t), X, Y, 0.3, r * 0.5), r, gold, true))
}
const necklace = (f, N, R, A, F, w, d, off) => Array.from({ length: 25 }, (_, i) => {
  const p = (i / 12 - 1) * 1.66
  return at(hit(f, at(N, R, w * Math.sin(p), A, 0.03 - d * Math.cos(p), F, 0.7), neg(F)), F, off)
})

/* ---------- arms, hands, feet ---------- */
const arm = (S, E, W, r) => { const m = mid(E, W, 0.35); return [cap(S, E, 0.112 * r, 0.082 * r), cap(E, m, 0.08 * r, 0.084 * r, 0.04), cap(m, W, 0.084 * r, 0.05 * r, 0.04)] }

function hand(G, w, dir, palm, curl, s, thumb, mat) {
  dir = nrm(dir)
  const n = orth(palm, dir), e = crs(dir, n), parts = [cap(at(w, dir, -0.06 * s), at(w, dir, 0.05 * s), 0.05 * s, 0.046 * s, 0.03)]
  both((q) => parts.push(cap(at(w, dir, 0.04 * s, e, q * 0.022 * s), at(w, dir, 0.165 * s, e, q * 0.04 * s), 0.038 * s, 0.03 * s, 0.03 * s)))
  ;[0.88, 1, 0.94, 0.74].forEach((l, i) => {
    const o = thumb * (0.057 - 0.038 * i), b = at(w, dir, 0.165 * s, e, o * s)
    const d1 = at(ZERO, dir, Math.cos(curl), n, Math.sin(curl), e, o * 0.8), d2 = at(ZERO, dir, Math.cos(curl * 2.1), n, Math.sin(curl * 2.1), e, o * 0.5)
    const k = at(b, d1, 0.095 * l * s)
    parts.push(cap(b, k, 0.0215 * s, 0.0185 * s, 0.018 * s), cap(k, at(k, d2, 0.085 * l * s), 0.0185 * s, 0.0135 * s, 0.012 * s))
  })
  const a = at(w, dir, 0.045 * s, e, thumb * 0.045 * s), b = at(a, dir, 0.06 * s, e, thumb * 0.05 * s, n, 0.025 * s)
  parts.push(cap(a, b, 0.03 * s, 0.023 * s, 0.025 * s), cap(b, at(b, dir, 0.065 * s, e, thumb * 0.012 * s, n, 0.02 * s), 0.022 * s, 0.015 * s, 0.012 * s))
  const [lo, hi] = bounds(parts, 0.03)
  G.add(mesh(net(field(parts), lo, hi, 0.0085 * s), mat))
}

function foot(G, knee, ankle, dir, mat) {
  dir = nrm(dir)
  const up = orth([-1, 0.5, 0], dir), e = crs(dir, up), heel = at(ankle, up, -0.07, dir, -0.03), b = at(ankle, dir, 0.22, up, -0.075), shin = mid(knee, ankle, 0.7)
  const parts = [cap(shin, ankle, 0.078, 0.06, 0.04), cap(ankle, heel, 0.062, 0.055), cap(heel, at(b, e, 0.025), 0.05, 0.042, 0.06),
    cap(heel, at(b, e, -0.025), 0.05, 0.04, 0.06), cap(ankle, b, 0.055, 0.035, 0.07)]
  for (let i = 0; i < 5; i++) { const t = at(b, e, 0.055 - 0.0275 * i, dir, 0.02); parts.push(cap(t, at(t, dir, 0.085 - 0.011 * i), i ? 0.0185 : 0.026, i ? 0.016 : 0.023, 0.016)) }
  const [lo, hi] = bounds(parts, 0.03), f = field(parts)
  G.add(mesh(net(f, lo, hi, 0.0105), mat))
  bands(G, f, shin, ankle, [0.78, 0.9], 0.013)
}

/* ---------- head, hair, crown ---------- */
const headCache = {}
function head(o) {
  const g = new THREE.Group()
  const parts = [ell([0, 0.12, -0.06], [0.345, 0.38, 0.41], 0.1), ell([0, -0.14, 0.06], [o.jaw, 0.34, 0.3], 0.12), ell([0, -0.41, 0.2], 0.083, 0.1)]
  both((s) => parts.push(ell([s * 0.15, -0.12, 0.2], 0.12, 0.1), cap([s * 0.05, 0.082, 0.3], [s * 0.2, 0.085, 0.25], 0.044, 0.034, 0.06)))
  both((s) => parts.push(ell([s * 0.135, 0.012, 0.39], [0.085, 0.06, 0.085], 0.05, 1), ell([s * 0.135, 0.01, 0.245], [0.085, 0.075, 0.086], 0.015)))
  parts.push(cap([0, 0.045, 0.325], [0, -0.1, 0.4], 0.031, 0.037), ell([0, -0.115, 0.408], [0.043, 0.038, 0.044], 0.03))
  both((s) => parts.push(ell([s * 0.042, -0.125, 0.375], [0.03, 0.024, 0.035], 0.028), ell([s * 0.345, -0.02, -0.02], [0.04, 0.115, 0.07], 0.03), ell([s * 0.352, -0.15, 0], [0.028, 0.05, 0.032], 0.03)))
  parts.push(cap([0, -0.3, -0.07], [0, -0.95, -0.12], 0.16, 0.185, 0.08))
  const f = field(parts)
  const z = (x, y, e) => { let q = 0.7; for (let i = 0; i < 60; i++) { const d = f(x, y, q); if (d < 0.0008) break; q -= d * 0.9 } return q + e }
  const on = (x, y, e) => [x, y, z(x, y, e)]
  headCache[o.jaw] ??= net(f, [-0.46, -0.95, -0.56], [0.46, 0.56, 0.52], 0.0145)
  g.add(mesh(headCache[o.jaw], o.skin))

  both((s) => {                                                        // eyes, brows, earrings
    const cx = s * 0.135, cy = 0.008
    const hi = (u) => o.open * Math.max(0, 1 - u * u) ** 0.7, lo = (u) => -0.5 * o.open * (1 - u * u)
    g.add(new THREE.Mesh(patch((u, v) => on(cx + 0.076 * u, cy + lo(u) + (hi(u) - lo(u)) * (v * 0.5 + 0.5), 0.004), 14, 6), eyeWhite))
    g.add(new THREE.Mesh(patch((u, v) => {
      const x = 0.031 * u, w = x / 0.076, c = 0.031 * Math.sqrt(Math.max(0, 1 - u * u)), a = Math.max(lo(w), -c), b = Math.min(hi(w), c)
      return on(cx + x, cy + a + (b - a) * (v * 0.5 + 0.5), 0.0065)
    }, 12, 6), iris))
    taper(g, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((u) => on(cx + 0.08 * u, cy + hi(u) + 0.002, 0.005)), (t) => { const r = 0.002 + 0.006 * Math.sin(PI * t); return [r, r] }, black)
    taper(g, [[0.052, 0.094], [0.11, 0.122], [0.175, 0.125], [0.245, 0.09]].map((a) => on(s * a[0], a[1], 0.003)),
      (t) => { const r = 0.002 + 0.009 * Math.sin(PI * t ** 0.75); return [r, r * 0.7] }, o.beard ? white : black)
    const ring = mesh(new THREE.TorusGeometry(0.05, 0.012, 10, 28), gold); ring.position.set(s * 0.365, -0.235, 0); ring.rotation.y = 0.6 * s; g.add(ring)
    ball(g, [s * 0.365, -0.31, 0], 0.026, ruby); ball(g, [s * 0.365, -0.185, 0.01], 0.022, gold)
  })

  const lip = std(o.lip, 0.35, 0, { clearcoat: 0.3 }), X = [-1, -0.6, -0.25, 0, 0.25, 0.6, 1]
  taper(g, X.map((u) => on(0.084 * u, -0.243 + 0.012 * u * u + (Math.abs(u) === 0.25 ? 0.004 : 0), -0.004)), (t) => { const r = 0.003 + 0.015 * Math.sin(PI * t); return [r, r] }, lip)
  taper(g, X.map((u) => on(0.074 * u, -0.268 + 0.03 * u * u, -0.004)), (t) => { const r = 0.003 + 0.018 * Math.sin(PI * t); return [r, r] }, lip)

  const line = (a, r, m) => tube(g, a.map((p) => on(p[0], p[1], 0.002)), r, m)
  if (o.mark === 'tilak') {
    line([[-0.036, 0.205], [-0.033, 0.14], [-0.018, 0.095], [0, 0.083], [0.018, 0.095], [0.033, 0.14], [0.036, 0.205]], 0.0075, white)
    line([[0, 0.205], [0, 0.16], [0, 0.112]], 0.0075, red)
  } else ball(g, on(0, 0.115, 0), 0.02, red, [1, 1, 0.4])

  const locks = [cap([0, 0, -0.33], [0, -0.75 - o.long, -0.34], 0.17, 0.09, 0.06)]
  both((s) => locks.push(cap([s * 0.2, 0, -0.28], [s * 0.26, -0.5, -0.27], 0.14, 0.12), cap([s * 0.26, -0.5, -0.27], [s * 0.24, -0.85 - o.long, -0.22], 0.12, 0.05)))
  const lf = field(locks), shell = field([ell([0, 0.14, -0.09], [0.375, 0.4, 0.425])])
  g.add(mesh(net((x, y, q) => {
    const a = Math.abs(x)
    let d = Math.max(shell(x, y, q), -0.35 * y + 0.94 * q - 0.12)      // hairline
    d = Math.max(d, 0.13 - Math.hypot(a - 0.4, y + 0.07, q - 0.03))     // clear the ears
    return Math.min(d, lf(x, y, q)) + 0.006 * Math.sin(a * 75 + y * 14 + q * 30)
  }, [-0.52, -1.1 - o.long, -0.64], [0.52, 0.62, 0.36], 0.021), hairMat))

  const h = o.crown, crown = new THREE.Group()
  const profile = [[0.385, 0], [0.408, 0.03], [0.408, 0.08], [0.385, 0.11], [0.38, 0.25], [0.362, 0.41], [0.3, 0.57], [0.2, 0.71], [0.15, 0.76], [0.185, 0.8], [0.13, 0.85], [0.07, 0.9], [0.085, 0.95], [0.04, 1], [0, 1.07]]
  crown.add(mesh(turn(profile.map((p) => [p[0], p[1] * h]), (t, a) => (t > 0.22 && t < 0.62 ? 0.028 * Math.cos(a * 18) : 0), 1.12), gold))
  const band = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * PI * 2; return V(0.415 * Math.cos(a), 0.055 * h, 0.465 * Math.sin(a)) })
  beads(crown, new THREE.CatmullRomCurve3(band, true), 28, 0.02, [ruby, pearl, emerald, pearl])
  ball(crown, [0, 0.25 * h, 0.415], 0.085, goldGlow, [0.8, 1.35, 0.35]); ball(crown, [0, 0.235 * h, 0.445], 0.034, ruby, [0.9, 1.2, 0.6])
  both((s) => ball(crown, [s * 0.2, 0.2 * h, 0.36], 0.055, goldGlow, [0.8, 1.3, 0.5]))
  crown.position.set(0, 0.185, -0.06); crown.rotation.x = -0.12; g.add(crown)

  if (o.beard) {
    const bp = [cap([0, -0.37, 0.2], [0, -0.82, 0.24], 0.135, 0.03, 0.06)]
    both((s) => bp.push(cap([s * 0.16, -0.28, 0.17], [s * 0.06, -0.5, 0.22], 0.07, 0.07, 0.08), cap([0, -0.195, 0.375], [s * 0.12, -0.235, 0.31], 0.022, 0.01, 0.02)))
    const b = field(bp), [lo, hi] = bounds(bp, 0.04)
    g.add(mesh(net((x, y, q) => b(x, y, q) + 0.006 * Math.sin(x * 110 + y * 9), lo, hi, 0.0165), white))
  }
  return g
}

// Places a head: position, crown direction, facing direction, size. Returns the facing used.
function place(g, p, up, facing, s) {
  up = nrm(up)
  const f = orth(facing, up), x = crs(up, f)
  g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(vec(x), vec(up), vec(f)))
  g.position.set(...p); g.scale.setScalar(s)
  return f
}

let glowMap
function halo(G, p, f, r) {
  if (!glowMap) {
    const el = document.createElement('canvas'); el.width = el.height = 128
    const x = el.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,215,130,.75)'); g.addColorStop(0.55, 'rgba(255,180,70,.25)'); g.addColorStop(1, 'rgba(255,160,40,0)')
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); glowMap = new THREE.CanvasTexture(el)
  }
  const h = new THREE.Group()
  h.add(new THREE.Mesh(new THREE.PlaneGeometry(r * 3, r * 3), new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })))
  h.add(new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.018, 8, 80), goldGlow))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2, o = new THREE.Mesh(new THREE.ConeGeometry(r * 0.035, r * (i % 2 ? 0.12 : 0.2), 6), goldGlow)
    o.position.set(Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0); o.rotation.z = a - PI / 2; h.add(o)
  }
  const w = new THREE.Group(); w.add(h); w.position.set(...p); w.quaternion.setFromUnitVectors(V(0, 0, 1), vec(f)); G.add(w)
  G.userData.halos.push(h)
}
const newGroup = () => { const g = new THREE.Group(); g.userData = { halos: [], chakra: null }; return g }

/* ---------- bedding ---------- */
function bedding(G) {
  const crimson = C(0x7c1730), col = (x, y, z) => crimson.clone().lerp(gold3, Math.max(0, Math.sin(x * 13) * Math.sin(z * 13)) ** 10 * 0.8), m = cloth()
  const slab = (x, y, z) => {
    const a = Math.abs(x - 0.72) - 1.9, b = Math.abs(y - 1.455) - 0.045, c = Math.abs(z - 0.15) - 0.72
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - 0.06
  }
  G.add(mesh(net(slab, [-1.35, 1.3, -0.75], [2.8, 1.62, 1.05], 0.026, col), m))
  tube(G, Array.from({ length: 60 }, (_, i) => {
    const a = (i / 60) * PI * 2, c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 9 + Math.abs(s) ** 9) ** (-1 / 9)
    return [0.72 + 1.965 * c * k, 1.455, 0.15 + 0.785 * s * k]
  }), 0.026, gold, true)
  ;[cap([-0.74, 1.75, -0.4], [-0.74, 1.75, 0.42], 0.2, 0.2), cap([-0.15, 1.62, -0.35], [-0.15, 1.62, 0.42], 0.15, 0.15)].forEach((p) => {
    const [lo, hi] = bounds([p], 0.03)
    G.add(mesh(net(field([p]), lo, hi, 0.026, col), m))
    ;[p.a, p.b].forEach((q) => ball(G, [q[0], q[1], q[2] + (q[2] > 0 ? 1 : -1) * p.r * 0.98], 0.05, gold))
  })
}

/* ---------- Lord Vishnu ---------- */
function buildVishnu() {
  const G = newGroup(), skin = std(0x5a96d2, 0.46, 0, { clearcoat: 0.12, emissive: C(0x17406e), emissiveIntensity: 0.16 })
  bedding(G)
  // A = toward the head, F = chest direction, R = his right
  const A = nrm([-1, 0.34, 0]), F = nrm([0.193, 0.568, 0.8]), R = crs(F, A), P = [0.55, 1.85, 0.1], N = at(P, A, 1.16)
  const Sr = at(N, A, -0.08, R, 0.33), Sl = at(N, A, -0.08, R, -0.33), torso = []
  both((s) => torso.push(cap(at(P, A, 0.1, R, 0.08 * s), at(P, A, 0.52, R, 0.082 * s), 0.185, 0.152, 0.12),
    cap(at(P, A, 0.5, R, 0.1 * s), at(P, A, 0.96, R, 0.17 * s, F, -0.01), 0.16, 0.2, 0.12), ell(at(P, A, 0.92, R, 0.155 * s, F, 0.1), 0.132, 0.1)))
  torso.push(cap(at(N, A, -0.05), at(N, A, 0.13), 0.11, 0.09, 0.1))
  ;[Sr, Sl].forEach((S) => torso.push(cap(at(N, A, 0.08), S, 0.095, 0.1, 0.12), ell(S, 0.138, 0.08)))

  const arms = [                                                        // shoulder, elbow, wrist
    [Sr, [-1.05, 1.665, 0.7], [-1.11, 2.11, 0.36]],                     // supports the head
    [Sl, [0.2, 2.68, 0.02], [0.74, 2.33, 0.2]],                         // lotus
    [at(Sr, F, -0.1, A, 0.04), [-1.3, 2, -0.1], [-1.8, 2.4, 0.1]],      // chakra
    [at(Sl, F, -0.1, A, 0.03), [0.05, 2.85, -0.35], [0, 3.42, -0.1]],   // conch
  ]
  const armParts = arms.map((a) => arm(...a, 1)), body = [...torso, ...armParts.flat()], [lo, hi] = bounds(body, 0.04)
  G.add(mesh(net(field(body), lo, hi, 0.023), skin))
  hand(G, arms[0][2], [-0.1, 0.88, -0.42], [0.78, 0.62, -0.06], 0.22, 1, 1, skin)
  hand(G, arms[1][2], [0.9, -0.08, 0.42], [0, 0.9, 0.35], 0.4, 1, -1, skin)
  hand(G, arms[2][2], [-0.5, 0.8, 0.15], [0, 0, 1], 0.16, 1, 1, skin)
  hand(G, arms[3][2], [0, 0.95, 0.3], [0, -0.3, 0.95], 0.55, 1, -1, skin)
  arms.forEach((a, i) => { const f = field(armParts[i]); bands(G, f, a[0], a[1], [0.5, 0.58], 0.018); bands(G, f, a[1], a[2], [0.8, 0.88, 0.96], 0.013) })

  // Pitambara
  const kr = [1.5, 1.7, 0.35], kl = [1.52, 2, 0.18], ar = [2.42, 1.66, 0.3], al = [2.42, 1.8, 0.1], dhoti = []
  both((s) => dhoti.push(cap(at(P, A, 0.2, R, 0.085 * s), at(P, A, -0.02, R, 0.13 * s), 0.195, 0.225, 0.1)))
  dhoti.push(cap(at(P, R, 0.14), kr, 0.215, 0.155, 0.13), cap(kr, mid(kr, ar, 0.82), 0.155, 0.125, 0.12),
    cap(at(P, R, -0.14), kl, 0.215, 0.155, 0.13), cap(kl, mid(kl, al, 0.82), 0.155, 0.125, 0.12))
  const df = field(dhoti), [dl, dh] = bounds(dhoti, 0.06), bright = C(0xe9a813), deep = C(0xb8740a)
  const fold = (x, y, z) => Math.sin(40 * (y * 0.6 + z * 0.8) + 4 * x + 1.5 * Math.sin(4 * x))
  G.add(mesh(net((x, y, z) => df(x, y, z) + 0.011 * fold(x, y, z) + 0.005 * Math.sin(74 * (y - z * 0.5) + 9 * x), dl, dh, 0.0195,
    (x, y, z) => x > 2.22 ? gold3.clone().lerp(C(0x9c2a22), x > 2.25 && x < 2.29 ? 1 : 0) : bright.clone().lerp(deep, 0.5 + 0.5 * fold(x, y, z))), cloth()))
  foot(G, kr, ar, [0.5, 0.35, 0.78], skin); foot(G, kl, al, [0.5, 0.4, 0.76], skin)

  // Belt, sash, necklaces, Vaijayanti mala, Kaustubha
  const tf = field(torso), cf = (x, y, z) => Math.min(tf(x, y, z), df(x, y, z))
  ;[[0.2, 0.02], [0.245, 0.026], [0.29, 0.018]].forEach(([t, r]) => tube(G, ringOn(cf, at(P, A, t), R, F, 0.6, 0.012), r, gold, true))
  const buckle = hit(cf, at(P, A, 0.245, F, 0.7), neg(F))
  ball(G, at(buckle, F, 0.03), 0.06, goldGlow, [1, 1, 0.6]); ball(G, at(buckle, F, 0.065), 0.028, ruby)
  taper(G, [at(buckle, F, 0.02), [0.62, 1.86, 0.5], [0.7, 1.64, 0.7], [0.82, 1.565, 0.84]], (t) => [0.012, 0.05 + 0.05 * t], std(0xd98c12, 0.5))
  tube(G, necklace(tf, N, R, A, F, 0.135, 0.13, 0.014), 0.016, gold)
  beads(G, tube(G, necklace(tf, N, R, A, F, 0.16, 0.25, 0.014), 0.012, gold), 34, 0.02, [pearl, goldGlow])
  beads(G, new THREE.CatmullRomCurve3(necklace(tf, N, R, A, F, 0.215, 0.74, 0.022).map(vec)), 66, 0.028, [0xf2b01c, 0xd0302c, 0xf6f0e4, 0x2f8a45].map((c) => std(c, 0.6)))
  const gem = at(hit(tf, at(N, A, -0.27, F, 0.7), neg(F)), F, 0.03)
  ball(G, gem, 0.058, gold, [1, 1, 0.6]); ball(G, at(gem, F, 0.03), 0.036, std(0xff3a5c, 0.05, 0, { clearcoat: 1, emissive: C(0xc01038), emissiveIntensity: 0.9 }))

  const H = [-0.9, 2.53, 0.18], up = [-0.622, 0.783, 0], hd = head({ jaw: 0.272, open: 0.027, skin, lip: 0x9a4a70, mark: 'tilak', crown: 1, long: 0.05 })
  const hf = place(hd, H, up, [0.12, -0.05, 1], 0.5)
  G.add(hd); halo(G, at(H, hf, -0.3, up, 0.1), hf, 0.66)

  // Sudarshana Chakra
  const chakra = new THREE.Group()
  chakra.add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.024, 12, 64), goldGlow), new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.01, 8, 48), goldGlow), new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), goldGlow))
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2
    if (i % 2 === 0) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.011, 0.17, 8), goldGlow); s.position.set(Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0); s.rotation.z = a - PI / 2; chakra.add(s) }
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.06, 6), goldGlow); c.position.set(Math.cos(a) * 0.245, Math.sin(a) * 0.245, 0); c.rotation.z = a - PI / 2 - 0.45; chakra.add(c)
  }
  chakra.position.set(...at(arms[2][2], nrm([-0.5, 0.8, 0.15]), 0.64)); G.add(chakra); G.userData.chakra = chakra

  // Panchajanya, Kaumodaki, Padma
  const shell = Array.from({ length: 13 }, (_, i) => { const q = i / 12; return [0.125 * Math.sin(PI * Math.min(0.995, q ** 0.62 * 0.98 + 0.015)) ** 0.9, -0.2 + 0.42 * q] })
  const conch = mesh(turn(shell, (q, a) => 0.075 * Math.sin(q * 34 + a)), std(0xfbf4e8, 0.22, 0, { clearcoat: 0.8 })); conch.position.set(0, 3.69, 0.07); conch.rotation.set(0.15, 0, -0.2); G.add(conch)
  const gada = mesh(turn([[0, 0], [0.055, 0.02], [0.032, 0.07], [0.03, 0.5], [0.03, 0.95], [0.07, 1], [0.15, 1.08], [0.175, 1.2], [0.14, 1.32], [0.07, 1.39], [0.04, 1.42], [0.05, 1.46], [0, 1.52]],
    (q, a) => (q > 0.45 && q < 0.8 ? 0.06 * Math.cos(a * 10) : 0)), gold)
  gada.position.set(-0.72, 1.6, 0.8); gada.rotation.z = -PI / 2 + 0.1; G.add(gada)
  const padma = buildLotus(); padma.scale.setScalar(0.2); padma.position.set(0.97, 2.385, 0.33); G.add(padma)

  // Lotus stem from the navel
  const nv = hit(tf, at(P, A, 0.36, F, 0.7), neg(F))
  G.add(mesh(sweep([vec(nv), V(nv[0] + 0.16, nv[1] + 0.3, 0.62), V(1.1, 3, 0.6), V(1.8, 3.5, 0.3), V(2.15, 4.08, 0.1)], 90, 12, () => [0.042, 0.042], V(0, 0, 1)), std(0x4f8a4a, 0.55)))
  return G
}

/* ---------- Goddess Lakshmi ---------- */
function buildLakshmi() {
  const G = newGroup(), skin = std(0xdba27c, 0.48, 0, { clearcoat: 0.1, emissive: C(0x6a3018), emissiveIntensity: 0.1 })
  const F = nrm([-0.72, 0, 0.694]), R = crs(F, UP), Q = [3.55, 1.67, -0.1]
  const Sr = at(Q, UP, 0.8, R, 0.24), Sl = at(Q, UP, 0.8, R, -0.24), Er = [3.05, 2.02, -0.1], Wr = [2.82, 2.08, 0.27], El = [3.45, 2.05, 0.42], Wl = [3, 1.96, 0.62]
  const torso = [], lap = []
  both((s) => torso.push(cap(at(Q, UP, 0.2, R, 0.07 * s), at(Q, UP, 0.68, R, 0.095 * s), 0.132, 0.132, 0.1), ell(at(Q, UP, 0.6, F, 0.085, R, 0.08 * s), 0.095, 0.1)))
  torso.push(cap(at(Q, UP, 0.76), Sr, 0.085, 0.088, 0.1), cap(at(Q, UP, 0.76), Sl, 0.085, 0.088, 0.1))
  const kr = at(Q, F, 0.5, R, 0.4, UP, -0.03), kl = at(Q, F, 0.45, R, -0.5, UP, -0.03)
  both((s) => lap.push(cap(at(Q, R, 0.1 * s, UP, -0.02), at(Q, R, 0.085 * s, UP, 0.2), 0.2, 0.15, 0.12)))
  lap.push(cap(at(Q, R, 0.12, F, 0.05), kr, 0.195, 0.145, 0.14), cap(at(Q, R, -0.12, F, 0.05), kl, 0.195, 0.145, 0.14),
    cap(kr, at(Q, F, 0.5, R, -0.14, UP, -0.09), 0.14, 0.1, 0.12), cap(kl, at(Q, F, 0.56, R, 0.08, UP, -0.09), 0.14, 0.1, 0.12))
  const sleeves = [cap(Sr, mid(Sr, Er, 0.5), 0.094, 0.084), cap(Sl, mid(Sl, El, 0.5), 0.094, 0.084)]

  const saree = [...lap, ...torso, ...sleeves], f = field(saree), [lo, hi] = bounds(saree, 0.05), silk = C(0xa51c30), shade = C(0x6d0d20)
  const fold = (x, y, z) => Math.sin(44 * ((x - Q[0]) * R[0] + (z - Q[2]) * R[2]) + 10 * y + 3 * Math.sin(5 * x))
  G.add(mesh(net((x, y, z) => f(x, y, z) + (y < 1.95 ? 0.01 * fold(x, y, z) : 0.002 * Math.sin(90 * y)), lo, hi, 0.0195,
    (x, y, z) => y < 1.56 ? gold3 : silk.clone().lerp(shade, y < 1.95 ? 0.5 + 0.5 * fold(x, y, z) : 0.25).lerp(gold3, Math.max(0, Math.sin(x * 42) * Math.sin(y * 42) * Math.sin(z * 42)) ** 5)), cloth()))

  const armR = arm(Sr, Er, Wr, 0.84), armL = arm(Sl, El, Wl, 0.84), bare = [...armR, ...armL, cap(at(Q, UP, 0.74, F, 0.03), at(Q, UP, 0.92), 0.112, 0.08, 0.06)], [bl, bh] = bounds(bare, 0.04)
  G.add(mesh(net(field(bare), bl, bh, 0.021), skin))
  hand(G, Wr, [-0.82, -0.3, 0.4], [-0.2, -0.95, 0], 0.2, 0.84, 1, skin); hand(G, Wl, [-0.85, -0.42, -0.12], [-0.3, -0.9, 0], 0.2, 0.84, -1, skin)
  bands(G, field(sleeves), Sr, Er, [0.5], 0.014); bands(G, field(sleeves), Sl, El, [0.5], 0.014)
  bands(G, field(armR), Er, Wr, [0.66, 0.74, 0.82, 0.9], 0.011); bands(G, field(armL), El, Wl, [0.66, 0.74, 0.82, 0.9], 0.011)

  // Pallu from the left shoulder to the right hip
  const tf = field(torso), cf = field([...torso, ...lap.slice(0, 2)]), c0 = at(Q, UP, 0.86, R, -0.2), c1 = at(Q, UP, 0.2, R, 0.19), across = nrm(at(ZERO, R, 0.86, UP, 0.51))
  G.add(mesh(patch((u, v) => at(hit(cf, at(mid(c0, c1, v * 0.5 + 0.5), across, u * 0.115, F, 0.6), neg(F)), F, 0.016 + 0.007 * Math.sin(u * 13)), 26, 40,
    (u, v) => Math.abs(u) > 0.8 ? gold3 : C(0xc8283c).lerp(gold3, Math.max(0, Math.sin(u * 14) * Math.sin(v * 26)) ** 6)), cloth()))
  const N = at(Q, UP, 0.86)
  tube(G, ringOn(cf, at(Q, UP, 0.21), R, F, 0.5, 0.02), 0.02, gold, true)
  tube(G, necklace(field([...torso, ...bare]), N, R, UP, F, 0.1, 0.09, 0.02), 0.013, gold)
  beads(G, tube(G, necklace(tf, N, R, UP, F, 0.12, 0.22, 0.034), 0.01, gold), 28, 0.017, [goldGlow, ruby, pearl])

  const H = at(Q, UP, 1.21, F, 0.05), up = nrm(at(UP, F, 0.14)), hd = head({ jaw: 0.256, open: 0.036, skin, lip: 0xb8323f, mark: 'bindi', crown: 0.8, long: 0.45 })
  const hf = place(hd, H, up, at(F, [0, 0, 1], 0.6, UP, -0.12), 0.44)
  G.add(hd); halo(G, at(H, hf, -0.28, up, 0.06), hf, 0.5)
  return G
}

/* ---------- Lord Brahma ---------- */
function buildBrahma() {
  const G = newGroup(), skin = std(0xd98c62, 0.48, 0, { clearcoat: 0.1, emissive: C(0x6a2c10), emissiveIntensity: 0.1 })
  const F = [0, 0, 1], R = crs(F, UP), Q = ZERO, torso = []
  both((s) => torso.push(cap(at(Q, UP, 0.15, R, 0.08 * s), at(Q, UP, 0.7, R, 0.12 * s), 0.15, 0.165, 0.12), ell(at(Q, UP, 0.66, F, 0.08, R, 0.11 * s), 0.11, 0.1), cap(at(Q, UP, 0.82), at(Q, UP, 0.8, R, 0.28 * s), 0.09, 0.1, 0.1)))
  torso.push(cap(at(Q, UP, 0.8), at(Q, UP, 0.95), 0.1, 0.09, 0.08))
  const [k1, k2] = [1, -1].map((s) => at(Q, R, 0.5 * s, F, 0.36, UP, -0.05))
  const robe = [cap(at(Q, R, 0.1), at(Q, R, 0.08, UP, 0.2), 0.2, 0.16, 0.12), cap(at(Q, R, -0.1), at(Q, R, -0.08, UP, 0.2), 0.2, 0.16, 0.12), cap(at(Q, R, 0.12), k1, 0.19, 0.14, 0.13), cap(at(Q, R, -0.12), k2, 0.19, 0.14, 0.13),
    cap(k1, at(Q, F, 0.5, R, -0.2, UP, -0.09), 0.135, 0.1, 0.12), cap(k2, at(Q, F, 0.56, R, 0.2, UP, -0.09), 0.135, 0.1, 0.12)]
  const rf = field(robe), [rl, rh] = bounds(robe, 0.05), o1 = C(0xd2571e), o2 = C(0x9a3010), fold = (x, z) => Math.sin(42 * x + 12 * z + 3 * Math.sin(5 * z))
  G.add(mesh(net((x, y, z) => rf(x, y, z) + 0.01 * fold(x, z), rl, rh, 0.023, (x, y, z) => y < -0.12 ? gold3 : o1.clone().lerp(o2, 0.5 + 0.5 * fold(x, z))), cloth()))

  const arms = [
    [at(Q, UP, 0.8, R, 0.28), at(Q, UP, 0.42, R, 0.5, F, 0.14), at(Q, UP, 0.72, R, 0.4, F, 0.42)],           // rosary, blessing
    [at(Q, UP, 0.8, R, -0.28), at(Q, UP, 0.4, R, -0.5, F, 0.14), at(Q, UP, 0.26, R, -0.34, F, 0.5)],         // kamandalu
    [at(Q, UP, 0.8, R, 0.27, F, -0.08), at(Q, UP, 0.66, R, 0.7, F, -0.14), at(Q, UP, 1.1, R, 0.76, F, 0.02)],   // Vedas
    [at(Q, UP, 0.8, R, -0.27, F, -0.08), at(Q, UP, 0.66, R, -0.7, F, -0.14), at(Q, UP, 1.1, R, -0.76, F, 0.02)], // lotus
  ]
  const armParts = arms.map((a) => arm(...a, 0.88)), body = [...torso, ...armParts.flat()], [lo, hi] = bounds(body, 0.04)
  G.add(mesh(net(field(body), lo, hi, 0.025), skin))
  hand(G, arms[0][2], [0, 1, 0.1], F, 0.12, 0.9, -1, skin); hand(G, arms[1][2], [0.3, 0, 1], UP, 0.4, 0.9, -1, skin)
  hand(G, arms[2][2], UP, F, 0.5, 0.9, -1, skin); hand(G, arms[3][2], UP, F, 0.5, 0.9, 1, skin)
  arms.forEach((a, i) => { const f = field(armParts[i]); bands(G, f, a[0], a[1], [0.5], 0.018); bands(G, f, a[1], a[2], [0.86, 0.94], 0.014) })

  const tf = field(torso), N = at(Q, UP, 0.86)
  tube(G, ringOn(field([...torso, ...robe]), at(Q, UP, 0.2), R, F, 0.5, 0.015), 0.026, gold, true)
  tube(G, necklace(tf, N, R, UP, F, 0.13, 0.13, 0.014), 0.016, gold)
  beads(G, new THREE.CatmullRomCurve3(necklace(tf, N, R, UP, F, 0.17, 0.46, 0.02).map(vec)), 40, 0.024, [std(0x7a3b1c, 0.6), goldGlow])

  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2, h = head({ jaw: 0.272, open: 0.034, skin, lip: 0xa03c34, mark: 'bindi', crown: 0.62, long: -0.35, beard: true })
    h.position.set(Math.sin(a) * 0.13, 1.21, Math.cos(a) * 0.1); h.rotation.y = a; h.scale.setScalar(0.43); G.add(h)
  }
  halo(G, [0, 1.3, -0.3], F, 0.6)

  const [bx, by] = [arms[2][2][0], arms[2][2][1] + 0.22], book = mesh(new THREE.BoxGeometry(0.3, 0.1, 0.1), std(0x8a2a1c, 0.6)); book.position.set(bx, by, 0.12); G.add(book)
  both((s) => { const strap = mesh(new THREE.BoxGeometry(0.02, 0.108, 0.108), gold); strap.position.set(bx + s * 0.1, by, 0.12); G.add(strap) })
  const padma = buildLotus(); padma.scale.setScalar(0.2); padma.position.set(arms[3][2][0], arms[3][2][1] + 0.2, 0.1); G.add(padma)
  const pot = mesh(turn([[0, 0], [0.06, 0], [0.12, 0.07], [0.125, 0.14], [0.07, 0.21], [0.045, 0.24], [0.075, 0.28], [0.03, 0.3], [0, 0.33]]), gold)
  pot.position.set(arms[1][2][0] - 0.04, arms[1][2][1] + 0.06, arms[1][2][2] + 0.15); G.add(pot)
  const w = arms[0][2], rosary = Array.from({ length: 24 }, (_, i) => { const q = (i / 24) * PI * 2; return V(w[0] + 0.07 * Math.cos(q), w[1] + 0.12 * Math.sin(q), w[2] + 0.09) })
  beads(G, new THREE.CatmullRomCurve3(rosary, true), 24, 0.015, [pearl])

  G.scale.setScalar(0.46); G.rotation.y = -0.2; G.position.set(2.15, 4.42, 0.1)
  return G
}

/* ---------- open lotus that seats Brahma ---------- */
export function buildOpenLotus() {
  const G = new THREE.Group(), pale = C(0xfff0f3), pink = C(0xe0457f)
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, emissive: C(0xff8fb5), emissiveIntensity: 0.1 })
  ;[[12, 0.9, 0.23, 0.92], [14, 0.94, 0.24, 1.28]].forEach(([n, len, wid, curl], k) => {
    const petal = patch((u, q) => {
      const v = q * 0.5 + 0.5, w = wid * Math.sin(PI * Math.min(0.999, v ** 0.72 * 0.97 + 0.03)) ** 0.85, c = w * u * u
      return [u * w, len * (Math.cos(curl) * v + 0.1 * v * v) + 0.35 * c * Math.sin(curl), len * (Math.sin(curl) * v - 0.18 * v * v) + 0.06 - 0.45 * c * Math.cos(curl)]
    }, 8, 14, (u, q) => pale.clone().lerp(pink, smooth(0.25, 1, q * 0.5 + 0.5) * 0.9))
    for (let i = 0; i < n; i++) { const p = new THREE.Mesh(petal, m); p.rotation.y = ((i + k * 0.5) / n) * PI * 2; G.add(p) }
  })
  const pod = new THREE.Mesh(turn([[0, 0], [0.07, 0], [0.13, 0.1], [0.19, 0.24], [0.18, 0.27], [0, 0.26]]), std(0xe9c24a, 0.5, 0, { emissive: C(0xffb938), emissiveIntensity: 0.5 }))
  pod.scale.set(2, 0.9, 2); G.add(pod); G.scale.setScalar(1.1)
  return G
}

/* ---------- each figure is built once and reused ---------- */
const builders = { vishnu: buildVishnu, lakshmi: buildLakshmi, brahma: buildBrahma }, cache = {}
export const getFigure = (id) => (cache[id] ??= builders[id]())
