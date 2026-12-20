import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Every model is in metres, y up, with its front facing +z and the ground at y = 0.
// They are simplified approximations built to published dimensions where those exist.
const UP = new THREE.Vector3(0, 1, 0);

// Seeded, so every visit shows the same stones and trees.
export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Textures and materials ----------

function paint(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  draw(canvas.getContext('2d'), 512, random(7));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const speckle = (ctx, size, rand, count, largest, dark) => {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.22)' : `rgba(40,30,20,${dark})`;
    const s = 1 + rand() * largest;
    ctx.fillRect(rand() * size, rand() * size, s, s);
  }
};

const grain = paint((ctx, size, rand) => {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rand, 2500, 3, 0.07);
});

const weathered = paint((ctx, size, rand) => {
  ctx.fillStyle = '#e4ddd0';
  ctx.fillRect(0, 0, size, size);
  speckle(ctx, size, rand, 500, 46, 0.06);
  speckle(ctx, size, rand, 2500, 4, 0.2);
});

const bricks = paint((ctx, size, rand) => {
  ctx.fillStyle = '#b89d86';
  ctx.fillRect(0, 0, size, size);
  const w = size / 8;
  const h = size / 20;
  for (let row = 0; row < 20; row++) {
    for (let column = -1; column < 8; column++) {
      ctx.fillStyle = `hsl(${9 + rand() * 11} ${38 + rand() * 14}% ${33 + rand() * 13}%)`;
      ctx.fillRect((column + (row % 2) / 2) * w + 1.5, row * h + 1.5, w - 3, h - 3);
    }
  }
  speckle(ctx, size, rand, 2000, 4, 0.2);
});

const standard = (options) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...options });

export const M = {
  white: standard({ color: '#f5f3ec', map: grain, roughness: 0.6 }),
  gold: standard({ color: '#e6ab30', metalness: 0.35, roughness: 0.3, emissive: '#3d2600' }),
  pink: standard({ color: '#dba591', map: grain }),
  paving: standard({ color: '#cbc3b1', map: weathered }),
  stone: standard({ color: '#a3957f', map: weathered }),
  cave: standard({ color: '#75634f', map: weathered, side: THREE.BackSide }),
  brick: standard({ map: bricks }),
  block: standard({ map: weathered, flatShading: true }),
  steel: standard({ color: '#8d9a96', metalness: 0.4, roughness: 0.45 }),
  tinted: standard({ vertexColors: true, flatShading: true }),
  glass: standard({
    color: '#c3e9f0',
    roughness: 0.05,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
};

export const WATER = new THREE.ShaderMaterial({
  polygonOffset: true, // keeps the surface from flickering against the terrain
  polygonOffsetFactor: -2,
  polygonOffsetUnits: -2,
  uniforms: {
    time: { value: 0 },
    deep: { value: new THREE.Color('#1f5a68') },
    sky: { value: new THREE.Color('#b4d3e2') },
  },
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform float time;
    uniform vec3 deep;
    uniform vec3 sky;
    varying vec3 vWorld;

    vec2 wave(vec2 direction, float span, float speed) {
      return direction * cos(dot(vWorld.xz, direction) * 6.2832 / span + time * speed);
    }

    void main() {
      vec3 toEye = cameraPosition - vWorld;
      float strength = 0.09 / (1.0 + length(toEye) * 0.0015);
      vec2 slope = strength * (
        wave(vec2(0.8, 0.6), 9.0, 1.1) +
        wave(vec2(-0.5, 0.87), 5.3, 1.6) +
        wave(vec2(0.97, -0.26), 2.9, 2.2)
      );
      vec3 normal = normalize(vec3(-slope.x, 1.0, -slope.y));
      vec3 view = normalize(toEye);
      float fresnel = 0.08 + 0.92 * pow(1.0 - max(dot(normal, view), 0.0), 4.0);
      vec3 sun = normalize(vec3(-1.0, 1.2, 0.7));
      float glint = pow(max(dot(reflect(-sun, normal), view), 0.0), 180.0);
      gl_FragColor = vec4(mix(deep, sky, fresnel) + glint, 1.0);
      #include <colorspace_fragment>
    }`,
});

// ---------- Building blocks ----------

const at = (x, y, z, turn = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(UP, turn),
    new THREE.Vector3(sx, sy, sz),
  );

const loose = (geometry) => (geometry.index ? geometry.toNonIndexed() : geometry.clone());

// A round bar, already in position, between two points.
function rod(a, b, radius, sides = 8) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize());
  return new THREE.CylinderGeometry(radius, radius, from.distanceTo(to), sides).applyMatrix4(
    new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1)),
  );
}

function rock(seed, detail = 3) {
  const geometry = new THREE.IcosahedronGeometry(1, detail);
  const p = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(
      1 +
        0.16 * Math.sin(v.x * 4 + seed) +
        0.13 * Math.sin(v.y * 5.3 + seed * 2.1) +
        0.1 * Math.sin(v.z * 7.1 + seed * 0.7),
    );
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// One texture tile covers 2 m on every face, so bricks stay brick-sized.
function textureInMetres(geometry) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const facing = (axis, i) => Math.abs(n[axis](i) + n[axis](i + 1) + n[axis](i + 2));
  for (let i = 0; i < p.count; i += 3) {
    const x = facing('getX', i);
    const y = facing('getY', i);
    const z = facing('getZ', i);
    for (let j = i; j < i + 3; j++) {
      uv[j * 2] = (x > y && x > z ? p.getZ(j) : p.getX(j)) / 2;
      uv[j * 2 + 1] = (y > x && y > z ? p.getZ(j) : p.getY(j)) / 2;
    }
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// Collects pieces and merges them by material, so a model costs only a few draw calls.
class Kit {
  parts = new Map();

  add(geometry, material, matrix) {
    const piece = loose(geometry);
    if (matrix) piece.applyMatrix4(matrix);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(piece);
  }

  box(w, h, d, material, x, y, z, turn = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), material, at(x, y, z, turn));
  }

  drum(top, bottom, height, material, x, y, z, sides = 72) {
    this.add(new THREE.CylinderGeometry(top, bottom, height, sides), material, at(x, y, z));
  }

  build() {
    const group = new THREE.Group();
    for (const [material, pieces] of this.parts) {
      const geometry = mergeGeometries(pieces);
      textureInMetres(geometry);
      group.add(new THREE.Mesh(geometry, material));
    }
    return group;
  }
}

// One geometry with a colour per part, for things drawn hundreds of times.
const tinted = (parts) =>
  mergeGeometries(
    parts.map(([geometry, colour, matrix]) => {
      const piece = loose(geometry);
      if (matrix) piece.applyMatrix4(matrix);
      piece.deleteAttribute('uv');
      const { r, g, b } = new THREE.Color(colour);
      const colours = new Float32Array(piece.attributes.position.count * 3);
      for (let i = 0; i < colours.length; i += 3) colours.set([r, g, b], i);
      return piece.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    }),
  );

// Circular railing with an opening at the front.
function railing(kit, radius, y, opening = 0) {
  const gap = opening ? 2 * Math.asin(opening / 2 / radius) : 0;
  const start = Math.PI / 2 + gap / 2;
  const arc = Math.PI * 2 - gap;
  const posts = Math.round(radius * 3);
  for (let i = 0; i <= posts; i++) {
    const a = start + (i / posts) * arc;
    kit.box(0.14, 1, 0.14, M.white, Math.cos(a) * radius, y + 0.5, Math.sin(a) * radius, -a);
  }
  for (const height of [0.5, 1]) {
    const rail = new THREE.TorusGeometry(radius, 0.07, 6, 96, arc).rotateX(Math.PI / 2);
    kit.add(rail, M.white, at(0, y + height, 0, -start));
  }
}

// Seated Buddha, hands at the chest in the teaching gesture. One unit tall before scaling.
function addBuddha(kit, material, base, lap = false) {
  const ball = new THREE.SphereGeometry(1, 24, 16);
  const blob = (x, y, z, sx, sy, sz) =>
    kit.add(ball, material, base.clone().multiply(at(x, y, z, 0, sx, sy, sz)));
  const limb = (a, b, radius) => {
    kit.add(rod(a, b, radius, 12), material, base);
    blob(...b, radius, radius, radius);
  };

  blob(0, 0.12, 0.07, 0.36, 0.1, 0.24); // crossed legs
  blob(0, 0.4, 0, 0.19, 0.28, 0.135); // torso
  blob(0, 0.575, 0, 0.25, 0.1, 0.12); // shoulders
  limb([0, 0.62, 0], [0, 0.72, 0.005], 0.05); // neck
  blob(0, 0.81, 0.012, 0.092, 0.118, 0.1); // head
  blob(0, 0.85, -0.008, 0.097, 0.095, 0.1); // hair
  blob(0, 0.95, -0.01, 0.045, 0.045, 0.045); // topknot
  blob(0, 0.8, 0.112, 0.014, 0.028, 0.016); // nose

  for (const s of [-1, 1]) {
    blob(s * 0.29, 0.1, 0.08, 0.17, 0.095, 0.2); // knee
    limb([s * 0.235, 0.585, 0], [s * 0.3, 0.36, 0.07], 0.055); // upper arm
    limb([s * 0.3, 0.36, 0.07], [s * 0.045, lap ? 0.24 : 0.47, lap ? 0.2 : 0.17], 0.042); // forearm
    blob(s * 0.035, lap ? 0.24 : 0.49, lap ? 0.22 : 0.18, lap ? 0.07 : 0.04, lap ? 0.03 : 0.055, lap ? 0.045 : 0.035); // hand
    blob(s * 0.096, 0.79, 0, 0.014, 0.055, 0.026); // ear
  }
}

// ---------- Landmarks ----------

// 36.6 m tall and 31.4 m across, as published.
export function buildStupa() {
  const kit = new Kit();
  kit.drum(23, 23, 8, M.paving, 0, -3.85, 0);
  kit.drum(15.7, 15.7, 2.5, M.white, 0, 1.25, 0);
  kit.drum(14, 14, 2.5, M.white, 0, 3.75, 0);
  kit.drum(12.2, 12.2, 3, M.white, 0, 6.5, 0);
  railing(kit, 22.6, 0.15, 6);
  railing(kit, 15.3, 2.5, 4.6);
  railing(kit, 13.7, 5, 4.6);

  const dome = [];
  for (let degrees = 0; degrees <= 90; degrees += 5) {
    const a = THREE.MathUtils.degToRad(degrees);
    dome.push(new THREE.Vector2(11.4 * Math.cos(a), 8 + 12 * Math.sin(a)));
  }
  kit.add(new THREE.LatheGeometry(dome, 72), M.white);

  for (const [radius, y, tube] of [
    [11.7, 8.1, 0.35],
    [11.45, 9.4, 0.14],
  ]) {
    kit.add(new THREE.TorusGeometry(radius, tube, 8, 96).rotateX(Math.PI / 2), M.white, at(0, y, 0));
  }

  kit.box(4.2, 2.6, 4.2, M.white, 0, 21.1, 0);
  kit.box(5, 0.3, 5, M.gold, 0, 22.55, 0);
  kit.add(rod([0, 22.6, 0], [0, 35.8, 0], 0.28), M.gold);
  for (let i = 0; i < 9; i++) {
    kit.drum(1.75 - i * 0.16, 1.9 - i * 0.16, 0.45, M.gold, 0, 23.5 + i * 1.15, 0, 32);
  }
  kit.add(new THREE.SphereGeometry(0.5, 16, 12), M.gold, at(0, 36.1, 0));

  for (let i = 0; i < 4; i++) {
    const side = at(0, 0, 0, (i * Math.PI) / 2);
    const on = (...place) => side.clone().multiply(at(...place));
    kit.add(new THREE.BoxGeometry(5, 5.4, 2), M.white, on(0, 7.7, 11.4));
    kit.add(new THREE.CylinderGeometry(2.5, 2.5, 2, 32).rotateX(Math.PI / 2), M.white, on(0, 10.4, 11.4));
    kit.add(new THREE.BoxGeometry(4, 1, 1.8), M.white, on(0, 5.5, 13));
    addBuddha(kit, M.gold, on(0, 6, 13, 0, 4.4));
  }

  for (let i = 0; i < 20; i++) {
    const height = (i + 1) * 0.25;
    kit.box(4.2, height + 3, 0.36, M.paving, 0, (height - 3) / 2, 20.6 - i * 0.33);
  }

  return kit.build();
}

// 21.3 m (70 ft) statue on a pedestal of 16 m radius, as published. Pedestal height is an estimate.
export function buildBuddha() {
  const kit = new Kit();
  kit.drum(16, 16, 10, M.paving, 0, -3, 0);
  kit.drum(13.5, 14, 2, M.pink, 0, 3, 0);
  kit.drum(11, 12.5, 1.8, M.pink, 0, 4.9, 0);
  railing(kit, 15.6, 2);

  const petal = new THREE.SphereGeometry(1, 12, 10);
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    kit.add(petal, M.pink, at(Math.sin(a) * 11, 5.9, Math.cos(a) * 11, a, 1.3, 1.4, 0.7));
  }
  addBuddha(kit, M.pink, at(0, 5.8, 0, 0, 21.3));
  return kit.build();
}

// 39.6 m (130 ft) walkway, the last 25.9 m (85 ft) in glass, 1.83 m (6 ft) wide.
export function buildGlassBridge() {
  const kit = new Kit();
  const width = 1.83;
  const length = 39.6;
  const glass = 25.9;
  const solid = length - glass;
  const edge = width / 2 + 0.11;

  kit.box(9, 14, 8, M.stone, 0, -7, -4);
  kit.box(width, 0.12, solid, M.paving, 0, 0, solid / 2);
  kit.box(3.8, 0.35, 0.35, M.steel, 0, 3.2, -0.4);

  for (let i = 0; i < 13; i++) {
    kit.box(width, 0.06, glass / 13 - 0.05, M.glass, 0, 0.03, solid + ((i + 0.5) * glass) / 13);
  }
  for (let z = 0; z <= length; z += length / 20) {
    kit.box(width + 0.4, 0.22, 0.16, M.steel, 0, -0.25, z);
    for (const s of [-1, 1]) kit.box(0.07, 1.2, 0.07, M.steel, s * edge, 0.6, z);
  }
  for (const s of [-1, 1]) {
    const x = s * edge;
    kit.box(0.35, 3.2, 0.35, M.steel, s * 1.7, 1.6, -0.4);
    kit.box(0.22, 0.7, length, M.steel, x, -0.4, length / 2);
    kit.box(0.03, 0.95, length, M.glass, x, 0.6, length / 2);
    kit.add(rod([x, 1.22, 0], [x, 1.22, length], 0.05), M.steel);
    kit.add(rod([x, -11, 0], [x, -0.8, length * 0.55], 0.24), M.steel);
    kit.add(rod([x, -6, 0], [x, -0.8, length * 0.28], 0.18), M.steel);
  }
  return kit.build();
}

// Chambers of 10.4 x 5.2 m and 6.7 x 5.2 m, about 9 m apart. The second has lost its front.
export function buildSonBhandar() {
  const kit = new Kit();
  const front = new THREE.Shape([[-8, -3], [8, -3], [8, 6], [-8, 6]].map((p) => new THREE.Vector2(...p)));
  const hole = (points) => front.holes.push(new THREE.Path(points.map((p) => new THREE.Vector2(...p))));

  hole([[-3.5, 0.05], [-2.4, 0.05], [-2.48, 2.05], [-3.42, 2.05]]); // door, narrower at the top
  hole([[2.5, 0.9], [3.4, 0.9], [3.4, 1.8], [2.5, 1.8]]); // window
  kit.add(new THREE.ExtrudeGeometry(front, { depth: 1, bevelEnabled: false }), M.stone, at(0, 0, -1));

  const vault = new THREE.Shape();
  vault.moveTo(-2.6, 0);
  vault.lineTo(-2.6, 2.06);
  vault.quadraticCurveTo(-1.6, 3.2, 0, 3.5);
  vault.quadraticCurveTo(1.6, 3.2, 2.6, 2.06);
  vault.lineTo(2.6, 0);

  const chamber = (span, x) =>
    kit.add(
      new THREE.ExtrudeGeometry(vault, { depth: span, bevelEnabled: false }).translate(0, 0, -span / 2),
      M.cave,
      at(x, 0, -3.6, Math.PI / 2),
    );
  chamber(10.4, 0);
  chamber(6.7, 17.5);

  const boulders = [
    [0, 9.4, -7.5, 11, 4.6, 6.5],
    [-12.5, 3, -5.5, 5, 6, 5.5],
    [9.8, 3, -5.5, 4, 6, 5],
    [24.8, 3, -5.5, 4, 6, 5.5],
    [17.5, 8.4, -7, 7, 4, 5.5],
    [6, 5, -14, 20, 8, 6],
  ];
  boulders.forEach(([x, y, z, ...scale], i) => kit.add(rock(i * 1.7 + 1), M.stone, at(x, y, z, 0, ...scale)));
  kit.box(34, 3, 7, M.paving, 6, -1.4, 3.5);
  return kit.build();
}

// Stepped brick mass 30.5 m tall with the stair on the north side, as published.
// The base size comes from OpenStreetMap when mapped; tiers and towers are approximate.
export function buildTemple3(size = 40) {
  const kit = new Kit();
  let y = 0;
  [
    [1, 6],
    [0.8, 6],
    [0.62, 6.5],
    [0.46, 6],
    [0.3, 6],
  ].forEach(([k, height], i) => {
    const buried = i ? 0 : 3;
    kit.box(size * k, height + buried, size * k, M.brick, 0, y + (height - buried) / 2, 0);
    kit.box(size * k + 0.6, 0.5, size * k + 0.6, M.stone, 0, y + height - 0.25, 0);
    y += height;
  });

  const ball = new THREE.SphereGeometry(1, 20, 12);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * size * 0.42;
      const z = sz * size * 0.42;
      kit.box(5, 15, 5, M.brick, x, 7.5, z);
      for (const level of [7.8, 11.8]) kit.box(3, 2.6, 5.2, M.paving, x, level, z);
      for (const level of [7.8, 11.8]) kit.box(5.2, 2.6, 3, M.paving, x, level, z);
      kit.add(ball, M.brick, at(x, 15, z, 0, 2.5, 2.2, 2.5));
    }
  }

  const steps = 70;
  const foot = size / 2 + 9;
  const run = foot - size * 0.15;
  for (let i = 0; i < steps; i++) {
    const height = ((i + 1) / steps) * y;
    kit.box(6.5, height, run / steps + 0.05, M.brick, 0, height / 2, -(foot - (i * run) / steps));
  }

  const rand = random(19);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 1.5 - Math.PI * 0.25; // leaves the stair side clear
    const r = size * 0.78 + rand() * 5;
    const s = 0.8 + rand() * 0.7;
    const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
    kit.box(3 * s, 1.2 * s, 3 * s, M.brick, x, 0.5 * s, z);
    kit.drum(1.2 * s, 1.2 * s, 1 * s, M.brick, x, 1.6 * s, z, 20);
    kit.add(ball, M.brick, at(x, 2.1 * s, z, 0, 1.15 * s));
  }

  return kit.build();
}

// Low broken brick walls along real mapped outlines. Wall height and thickness are estimates.
export function buildRuins(outlines) {
  const kit = new Kit();
  const rand = random(41);
  for (const outline of outlines) {
    for (let i = 1; i < outline.length; i++) {
      const [a, b] = [outline[i - 1], outline[i]];
      const length = a.distanceTo(b);
      const pieces = Math.max(1, Math.round(length / 4));
      const turn = Math.atan2(b.x - a.x, b.z - a.z);
      for (let k = 0; k < pieces; k++) {
        const middle = a.clone().lerp(b, (k + 0.5) / pieces);
        const height = 1.4 + rand() * 1.8;
        kit.box(1.8, height + 2, length / pieces + 0.1, M.brick, middle.x, height / 2 - 1, middle.z, turn);
      }
    }
  }
  return kit.build();
}

const roughBlock = (() => {
  const geometry = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const rand = random(3);
  const corners = Array.from({ length: 8 }, () => [rand(), rand(), rand()].map((v) => (v - 0.5) * 0.3));
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const shift = corners[(x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)];
    p.setXYZ(i, x + shift[0], y + shift[1], z + shift[2]);
  }
  geometry.computeVertexNormals();
  return geometry;
})();

// Dry-stone wall about 5 m thick and 2.5 m high along a line of points on the ground.
export function buildWall(points) {
  const rand = random(Math.round(points[0].x * 13 + points.at(-1).z * 7));
  const stones = [];
  const axis = new THREE.Vector3();

  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const run = Math.hypot(b.x - a.x, b.z - a.z);
    if (!run) continue;
    const side = new THREE.Vector3(-(b.z - a.z) / run, 0, (b.x - a.x) / run);

    for (let s = 0; s < run; s += 1.3) {
      for (const lane of [-1.9, -0.65, 0.65, 1.9]) {
        for (let course = 0; course < 3; course++) {
          if (rand() < [0, 0.1, 0.45][course]) continue; // worn away towards the top
          const place = a
            .clone()
            .lerp(b, s / run)
            .addScaledVector(side, lane + (rand() - 0.5) * 0.4);
          place.y += 0.2 + course * 0.85;
          axis.set(rand() - 0.5, 3, rand() - 0.5).normalize();
          stones.push(
            new THREE.Matrix4().compose(
              place,
              new THREE.Quaternion().setFromAxisAngle(axis, Math.atan2(b.x - a.x, b.z - a.z) + (rand() - 0.5) * 0.5),
              new THREE.Vector3(1.2 + rand() * 0.4, 0.9 + rand() * 0.25, 1.2 + rand() * 0.5),
            ),
          );
        }
      }
    }
  }

  const wall = new THREE.InstancedMesh(roughBlock, M.block, stones.length);
  const colour = new THREE.Color();
  stones.forEach((matrix, i) => {
    wall.setMatrixAt(i, matrix);
    wall.setColorAt(i, colour.setHSL(0.08 + rand() * 0.03, 0.14, 0.4 + rand() * 0.22));
  });
  wall.frustumCulled = false;
  return wall;
}

// ---------- Ropeway parts ----------

export const TOWER = 14;

export function buildTower() {
  const kit = new Kit();
  kit.drum(0.35, 0.75, TOWER + 2, M.steel, 0, TOWER / 2 - 1, 0, 10);
  kit.box(2.6, 1.5, 2.6, M.paving, 0, 0, 0);
  kit.box(6.4, 0.4, 0.5, M.steel, 0, TOWER - 0.7, 0);
  for (const x of [-2.5, 2.5]) {
    kit.box(0.2, 0.2, 2.6, M.steel, x, TOWER - 0.45, 0);
    for (const z of [-1, -0.35, 0.35, 1]) {
      kit.add(new THREE.TorusGeometry(0.22, 0.07, 6, 14).rotateY(Math.PI / 2), M.steel, at(x, TOWER - 0.28, z));
    }
  }
  return kit.build();
}

export function buildStation() {
  const kit = new Kit();
  kit.box(10, 5, 16, M.paving, 0, -1.9, 0);
  for (const x of [-4.6, 4.6]) {
    for (const z of [-7, 0, 7]) kit.box(0.4, 6.4, 0.4, M.steel, x, 3.6, z);
  }
  kit.box(11.5, 0.4, 17.5, M.steel, 0, 7, 0);
  kit.box(3, 2.8, 3.4, M.white, 0, 2, 0);
  kit.add(new THREE.TorusGeometry(2.5, 0.16, 8, 40).rotateX(Math.PI / 2), M.steel, at(0, 5.5, 0));
  kit.add(rod([0, 5.5, 0], [0, 7, 0], 0.25), M.steel);
  return kit.build();
}

// Both hang from the cable at y = 0 and are drawn 1.6 times life size so they can be seen.
export const chairGeometry = () =>
  tinted([
    [rod([0, 0, 0], [0, -1.5, -0.3], 0.04, 6), '#8d9a96'],
    [new THREE.BoxGeometry(0.6, 0.07, 0.5), '#c8402a', at(0, -2.2, 0)],
    [new THREE.BoxGeometry(0.6, 0.75, 0.07), '#c8402a', at(0, -1.85, -0.27)],
    [rod([-0.32, -1.9, 0.25], [0.32, -1.9, 0.25], 0.03, 6), '#8d9a96'],
    [rod([0, -2.2, 0.2], [0, -2.7, 0.42], 0.03, 6), '#8d9a96'],
  ]).scale(1.6, 1.6, 1.6);

export const cabinGeometry = () =>
  tinted([
    [rod([0, 0, 0], [0, -1.1, 0], 0.07, 6), '#8d9a96'],
    [new THREE.BoxGeometry(1.8, 0.12, 2), '#e9ece8', at(0, -1.15, 0)],
    [new THREE.BoxGeometry(1.7, 0.95, 1.9), '#27434c', at(0, -1.7, 0)],
    [new THREE.BoxGeometry(1.8, 0.85, 2), '#c8402a', at(0, -2.55, 0)],
    ...[-0.87, 0.87].flatMap((x) =>
      [-0.97, 0.97].map((z) => [new THREE.BoxGeometry(0.1, 1.8, 0.1), '#e9ece8', at(x, -2.05, z)]),
    ),
  ]).scale(1.6, 1.6, 1.6);

// ---------- Plants ----------

export const treeGeometry = () =>
  tinted([
    [new THREE.CylinderGeometry(0.16, 0.3, 3.6, 5), '#5e4a35', at(0, 1.6, 0)],
    [rock(1, 0), '#4c6a34', at(0, 5.2, 0, 0, 2.7, 2.1, 2.7)],
    [rock(2, 0), '#5b7a3b', at(1.4, 4.2, 0.7, 1, 1.9, 1.4, 1.9)],
    [rock(5, 0), '#435d2e', at(-1.2, 4.4, -0.8, 2, 1.9, 1.5, 1.8)],
  ]);

export const bambooGeometry = () => {
  const rand = random(11);
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const foot = [Math.sin(a) * 0.5 * rand(), 0, Math.cos(a) * 0.5 * rand()];
    const height = 6 + rand() * 3;
    const tip = [Math.sin(a) * (1.1 + rand()), height, Math.cos(a) * (1.1 + rand())];
    parts.push([rod(foot, tip, 0.06, 5), '#8ea34b']);
    parts.push([rock(i, 0), i % 2 ? '#7d9a40' : '#93ad52', at(tip[0], height - 0.5, tip[2], a, 0.9, 1.1, 0.9)]);
  }
  return tinted(parts);
};

export { Kit, addBuddha, at, rod, standard };
