import * as THREE from 'three';
import { Kit, M, addBuddha, at, random, rod, standard } from './models.js';

// Metres, y up, front facing +z. Simplified approximations built to published heights.
const UP = new THREE.Vector3(0, 1, 0);

const granite = standard({ color: '#7b7973', map: M.stone.map, roughness: 0.7 });
const plaster = standard({ color: '#c8b899', map: M.stone.map });
const redGranite = standard({ color: '#a05c4e', map: M.stone.map });
const bark = standard({ color: '#77634c', map: M.stone.map });
const shade = standard({ color: '#2b241c' });
const ball = new THREE.SphereGeometry(1, 20, 14);

// Skins a stack of [height, radius] rings. A section is a list of [angle, radius factor].
function loft(profile, section) {
  const rings = profile.map(([y, r]) => section.map(([a, k]) => [Math.sin(a) * r * k, y, Math.cos(a) * r * k]));
  const points = [];
  for (let i = 1; i < rings.length; i++) {
    for (let j = 0; j < section.length; j++) {
      const n = (j + 1) % section.length;
      const [a, b, c, d] = [rings[i - 1][j], rings[i - 1][n], rings[i][n], rings[i][j]];
      points.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  return geometry;
}

const circle = (n) => Array.from({ length: n }, (_, i) => [(i / n) * Math.PI * 2, 1]);
const ribbed = (n, depth) => Array.from({ length: n * 2 }, (_, i) => [(i / n) * Math.PI, i % 2 ? depth : 1]);

// Octagon whose faces step forward in the middle and back at the corners.
const octagon = (recess) =>
  Array.from({ length: 8 }).flatMap((_, i) =>
    [
      [-0.5, recess],
      [-0.3, recess],
      [-0.3, 1],
      [0.3, 1],
      [0.3, recess],
    ].map(([f, k]) => {
      const offset = (f * Math.PI) / 4;
      return [(i * Math.PI) / 4 + offset, (k * Math.cos(Math.PI / 8)) / Math.cos(offset)];
    }),
  );

// ---------- Vishnupad Mandir ----------

// Octagonal shrine with a 30.5 m (100 ft) tower, a two-storey hall of 42 pillars
// and a 24.4 m (80 ft) corbelled dome. Plan size and carving are estimates.
export function buildVishnupad() {
  const kit = new Kit();
  const faces = octagon(0.88);
  kit.box(40, 4, 50, M.paving, 0, -1.95, 8);
  kit.add(
    loft(
      [
        [0, 7],
        [1.2, 7],
        [1.2, 6.5],
        [8, 6.5],
        [8, 7.2],
        [8.7, 7.2],
        [8.7, 6.6],
        [9.2, 6.6],
      ],
      faces,
    ),
    granite,
  );
  kit.box(2, 3.8, 0.25, shade, 0, 3.1, 6.05);

  const width = (t) => 1.1 + 5.2 * (1 - t ** 1.6);
  const tower = [];
  for (let i = 0; i < 12; i++) {
    const y = 9.2 + (16.6 * i) / 12;
    const next = width((i + 1) / 12);
    tower.push([y, width(i / 12)], [y + 1.05, next], [y + 1.05, next * 0.93], [y + 16.6 / 12, next * 0.93]);
  }
  kit.add(loft(tower, faces), granite);

  // Smaller peaks gathered against the tower.
  const peak = loft(
    [
      [0, 1],
      [0.3, 0.97],
      [0.6, 0.78],
      [0.85, 0.45],
      [1, 0.1],
    ],
    octagon(0.9),
  );
  for (const [y, height, radius, out] of [
    [9.2, 10, 1.8, 5.2],
    [14.5, 8, 1.35, 4.2],
  ]) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      kit.add(peak, granite, at(Math.sin(a) * out, y, Math.cos(a) * out, a, radius, height, radius));
    }
  }

  kit.add(ball, granite, at(0, 26.2, 0, 0, 1.9, 0.7, 1.9));
  kit.add(ball, M.gold, at(0, 27.4, 0, 0, 0.75));
  kit.add(new THREE.ConeGeometry(0.4, 1.2, 16), M.gold, at(0, 28.5, 0));
  kit.add(rod([0, 27, 0], [0, 30.5, 0], 0.07), M.gold);

  const middle = 15.2;
  const pillar = (x, y, z, height) => {
    kit.box(0.95, 0.5, 0.95, granite, x, y + 0.25, z);
    kit.drum(0.32, 0.38, height - 1, granite, x, y + height / 2, z, 8);
    kit.box(1, 0.5, 1, granite, x, y + height - 0.25, z);
  };
  kit.box(19.5, 1.2, 19.5, granite, 0, 0.6, middle);
  for (const [y, height] of [
    [1.2, 5.4],
    [7.1, 4.1],
  ]) {
    for (let i = 0; i < 6; i++) {
      for (let j = 0; j < 6; j++) {
        if (i > 0 && i < 5 && j > 0 && j < 5) continue; // pillars stand around the edge
        pillar(-8 + i * 3.2, y, middle - 8 + j * 3.2, height);
      }
    }
    kit.box(19.8, 0.18, 19.8, granite, 0, y + height + 0.05, middle);
    kit.box(18.4, 0.5, 18.4, granite, 0, y + height + 0.3, middle);
  }
  for (const x of [-1.8, 1.8]) pillar(x, 1.2, middle + 11, 4.4);
  kit.box(5.4, 1.2, 4, granite, 0, 0.6, middle + 11);
  kit.box(5.8, 0.4, 4.2, granite, 0, 5.8, middle + 11);
  for (let i = 0; i < 4; i++) {
    kit.box(4.4, 1.2 - i * 0.3, 0.45, granite, 0, (1.2 - i * 0.3) / 2, middle + 13.2 + i * 0.45);
  }

  const dome = [];
  for (let i = 0; i < 13; i++) {
    const [a, b] = [(i / 13) * (Math.PI / 2), ((i + 1) / 13) * (Math.PI / 2)];
    const radius = 7.6 * Math.cos(a);
    dome.push([11.7 + 11 * Math.sin(a), radius], [11.7 + 11 * Math.sin(b), radius * 0.985]);
  }
  kit.add(loft(dome, circle(40)), granite, at(0, 0, middle));
  kit.add(ball, M.gold, at(0, 23.1, middle, 0, 0.55));
  kit.add(new THREE.ConeGeometry(0.25, 0.9, 12), M.gold, at(0, 23.95, middle));

  const group = kit.build();
  const flag = new THREE.Mesh(
    new THREE.ShapeGeometry(new THREE.Shape([[0, 0], [1.7, -0.45], [0, -0.9]].map((p) => new THREE.Vector2(...p)))),
    standard({
      color: '#e6ab30',
      metalness: 0.35,
      roughness: 0.3,
      emissive: '#3d2600',
      side: THREE.DoubleSide,
    }),
  );
  flag.position.y = 30.4;
  group.add(flag);
  group.userData.move = (s) => {
    flag.rotation.y = Math.sin(s * 1.9) * 0.35 + Math.sin(s * 3.1) * 0.12;
  };
  return group;
}

// ---------- Mahabodhi Temple ----------

function niche(kit, width, height, place) {
  kit.add(new THREE.BoxGeometry(width, height, 0.3), plaster, place(0, height / 2, 0.15));
  kit.add(new THREE.BoxGeometry(width * 0.5, height * 0.5, 0.36), shade, place(0, height * 0.35, 0.15));
  const arch = new THREE.CylinderGeometry(width * 0.25, width * 0.25, 0.36, 12).rotateX(Math.PI / 2);
  kit.add(arch, shade, place(0, height * 0.6, 0.15));
}

function row(kit, [x, y, z], width, height, count, skipFront) {
  for (let side = 0; side < 4; side++) {
    const face = at(x, y, z, (side * Math.PI) / 2);
    for (let i = 0; i < count; i++) {
      const across = ((i + 0.5) / count - 0.5) * width * 0.92;
      if (skipFront && side === 0 && Math.abs(across) < 4.6) continue;
      niche(kit, (width * 0.66) / count, height, (px, py, pz) =>
        face.clone().multiply(at(across + px, py, width / 2 + pz)),
      );
    }
  }
}

function steppedTower(kit, [x, y, z], width, top, tiers, height, across) {
  const h = height / tiers;
  for (let i = 0; i < tiers; i++) {
    const w = width + ((top - width) * i) / tiers;
    const base = y + i * h;
    kit.box(w, h, w, plaster, x, base + h / 2, z);
    kit.box(w * 1.04, h * 0.14, w * 1.04, plaster, x, base + h * 0.93, z);
    row(kit, [x, base + h * 0.05, z], w, h * 0.78, Math.max(1, Math.round((across * w) / width)));
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        kit.drum(h * 0.18, h * 0.18, h * 0.45, plaster, x + (sx * w) / 2, base + h * 0.5, z + (sz * w) / 2, 12);
      }
    }
  }
}

// Neck, ribbed disc, bell and spire: 11 m tall at full size.
function crown(kit, x, y, z, scale) {
  const place = at(x, y, z, 0, scale);
  kit.add(new THREE.BoxGeometry(4.6, 1.2, 4.6), plaster, place.clone().multiply(at(0, 0.5, 0)));
  kit.add(
    loft(
      [
        [1, 2.2],
        [1.5, 3.1],
        [2.5, 3.1],
        [3, 2.2],
      ],
      ribbed(28, 0.9),
    ),
    M.gold,
    place,
  );
  const bell = [
    [3, 2.3],
    [3.6, 2.4],
    [5, 1.9],
    [5.8, 1],
  ];
  for (let i = 0; i < 7; i++) bell.push([5.8 + i * 0.6, 1.35 - i * 0.16], [6.2 + i * 0.6, 1.25 - i * 0.16]);
  bell.push([11, 0.05]);
  kit.add(loft(bell, circle(24)), M.gold, place);
}

// 55 m (180 ft) tall on a main tower 15.2 m (50 ft) square, with four corner towers.
// The terrace width and height are estimates.
export function buildMahabodhi() {
  const kit = new Kit();
  kit.box(34, 3, 42, M.paving, 0, -1.45, 4);
  kit.box(24, 10, 24, plaster, 0, 3, 0);
  for (const y of [0.4, 4, 7.8]) kit.box(24.7, 0.45, 24.7, plaster, 0, y, 0);
  row(kit, [0, 0.8, 0], 24, 2.8, 11, true);
  row(kit, [0, 4.4, 0], 24, 2.9, 11, true);
  steppedTower(kit, [0, 8, 0], 15.2, 5.4, 13, 36, 7);
  crown(kit, 0, 44, 0, 1);

  for (const x of [-9.7, 9.7]) {
    for (const z of [-9.7, 9.7]) {
      steppedTower(kit, [x, 8, z], 4.4, 1.8, 7, 10.5, 2);
      crown(kit, x, 18.5, z, 0.4);
    }
  }

  // Tall pointed opening above the entrance.
  const opening = new THREE.Shape([[-2.1, 0], [2.1, 0], [2.1, 3], [0, 10], [-2.1, 3]].map((p) => new THREE.Vector2(...p)));
  const prism = new THREE.ExtrudeGeometry(opening, { depth: 0.8, bevelEnabled: false });
  kit.add(prism, plaster, at(0, 8, 7.4, 0, 1.3, 1.15, 1));
  kit.add(prism, shade, at(0, 8, 7.55));
  kit.box(8.5, 8.5, 6, plaster, 0, 4.25, 14.5);
  kit.box(9.2, 0.5, 6.6, plaster, 0, 8.4, 14.5);
  kit.box(3, 4.2, 0.4, shade, 0, 2.6, 17.4);
  kit.add(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 24).rotateX(Math.PI / 2), shade, at(0, 4.7, 17.4));
  for (let i = 0; i < 3; i++) kit.box(5, 0.5 - i * 0.16, 0.5, plaster, 0, (0.5 - i * 0.16) / 2, 17.8 + i * 0.5);
  return kit.build();
}

// ---------- Sacred Bodhi Tree ----------

const wind = { value: 0 };
const leafMaterial = standard({ side: THREE.DoubleSide, roughness: 0.6 });
leafMaterial.onBeforeCompile = (shader) => {
  shader.uniforms.time = wind;
  shader.vertexShader = `uniform float time;\n${shader.vertexShader}`.replace(
    '#include <begin_vertex>',
    `#include <begin_vertex>
    #ifdef USE_INSTANCING
      float sway = sin(time * 1.7 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.9);
      transformed.xz += vec2(0.16, 0.1) * sway * (0.3 - position.y);
    #endif`,
  );
};

function leafGeometry() {
  const leaf = new THREE.Shape();
  leaf.moveTo(0, 0);
  leaf.bezierCurveTo(0.3, 0.25, 0.65, -0.05, 0.45, -0.4);
  leaf.quadraticCurveTo(0.28, -0.72, 0.03, -0.85);
  leaf.lineTo(0, -1.2); // the long drip tip of Ficus religiosa
  leaf.lineTo(-0.03, -0.85);
  leaf.quadraticCurveTo(-0.28, -0.72, -0.45, -0.4);
  leaf.bezierCurveTo(-0.65, -0.05, -0.3, 0.25, 0, 0);
  return new THREE.ShapeGeometry(leaf, 4);
}

function taper(from, to, thick, thin) {
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize());
  return new THREE.CylinderGeometry(thin, thick, from.distanceTo(to), 7).applyMatrix4(
    new THREE.Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), turn, new THREE.Vector3(1, 1, 1)),
  );
}

// About 25 m tall, with the Vajrasana slab on its temple side.
// Branching is generated. Leaves are larger than life so they can be seen.
export function buildBodhiTree() {
  const rand = random(88);
  const wood = new Kit();
  const tips = [];

  const grow = (from, heading, length, radius, depth) => {
    const to = from.clone().addScaledVector(heading, length);
    wood.add(taper(from, to, radius, radius * 0.7), bark);
    if (depth < 3) tips.push(to, from.clone().lerp(to, 0.5));
    if (!depth) return;
    const forks = depth > 4 ? 4 : rand() > 0.45 ? 3 : 2;
    const spin = rand() * 6.3;
    for (let i = 0; i < forks; i++) {
      const a = spin + (i / forks) * Math.PI * 2 + rand() * 0.5;
      const spread = 0.55 + rand() * 0.35;
      const next = heading
        .clone()
        .multiplyScalar(0.7)
        .add(new THREE.Vector3(Math.cos(a) * spread, 0.12 + rand() * 0.2, Math.sin(a) * spread))
        .normalize();
      grow(to, next, length * (0.7 + rand() * 0.14), radius * 0.6, depth - 1);
    }
  };

  grow(new THREE.Vector3(0, -0.5, 0), UP, 5, 0.95, 6);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
    const out = 2 + rand();
    const end = new THREE.Vector3(Math.cos(a) * out, -0.3, Math.sin(a) * out);
    wood.add(taper(new THREE.Vector3(Math.cos(a) * 0.5, 1.1, Math.sin(a) * 0.5), end, 0.34, 0.12), bark);
  }

  const tall = 24 / Math.max(...tips.map((t) => t.y));
  const wide = 10.5 / Math.max(...tips.map((t) => Math.hypot(t.x, t.z)));
  const group = wood.build();
  group.children.forEach((mesh) => mesh.scale.set(wide, tall, wide));

  const geometry = leafGeometry();
  const slot = new THREE.Object3D();
  const colour = new THREE.Color();
  const canopy = new THREE.InstancedMesh(geometry, leafMaterial, 9000);
  for (let i = 0; i < canopy.count; i++) {
    const tip = tips[Math.floor(rand() * tips.length)];
    slot.position.set(
      tip.x * wide + (rand() - 0.5) * 2.2,
      tip.y * tall + (rand() - 0.5) * 2,
      tip.z * wide + (rand() - 0.5) * 2.2,
    );
    slot.rotation.set((rand() - 0.5) * 1.2, rand() * 6.3, (rand() - 0.5) * 1.2);
    slot.scale.setScalar(0.34 + rand() * 0.2);
    slot.updateMatrix();
    canopy.setMatrixAt(i, slot.matrix);
    canopy.setColorAt(i, colour.setHSL(0.24 + rand() * 0.07, 0.45, 0.24 + rand() * 0.18));
  }

  const falling = new THREE.InstancedMesh(geometry, leafMaterial, 36);
  canopy.frustumCulled = falling.frustumCulled = false;

  const stone = new Kit();
  stone.box(2.8, 0.9, 1.8, M.paving, 0, 0.45, 3.1);
  stone.box(2.39, 0.15, 1.4, M.stone, 0, 0.975, 3.1); // the published slab size
  for (const x of [-1.6, 1.6]) for (const z of [2, 4.2]) stone.add(rod([x, 0, z], [x, 3.2, z], 0.07), M.gold);
  stone.box(3.6, 0.18, 2.6, M.gold, 0, 3.25, 3.1);
  stone.add(new THREE.ConeGeometry(2.1, 0.8, 4).rotateY(Math.PI / 4), M.gold, at(0, 3.7, 3.1, 0, 1, 1, 0.7));
  for (let side = 0; side < 4; side++) {
    const edge = at(0, 0, 0, (side * Math.PI) / 2);
    const on = (...p) => edge.clone().multiply(at(...p));
    for (let i = 0; i <= 9; i++) stone.add(new THREE.BoxGeometry(0.2, 1.5, 0.2), M.stone, on(-4.6 + i * 1.022, 0.75, 4.6));
    for (const y of [0.45, 0.9, 1.4]) stone.add(new THREE.BoxGeometry(9.2, 0.14, 0.12), M.stone, on(0, y, 4.6));
  }

  group.add(canopy, falling, stone.build());

  const move = (s) => {
    wind.value = s;
    for (let i = 0; i < falling.count; i++) {
      const t = (s * 0.05 + i / falling.count) % 1;
      const a = i * 2.4;
      const out = 2 + (i % 8);
      slot.position.set(
        Math.cos(a) * out + Math.sin(s + i) * 0.7,
        14 * (1 - t),
        Math.sin(a) * out + Math.cos(s * 0.8 + i) * 0.7,
      );
      slot.rotation.set(s + i, s * 0.7 + i, 0);
      slot.scale.setScalar(0.34);
      slot.updateMatrix();
      falling.setMatrixAt(i, slot.matrix);
    }
    falling.instanceMatrix.needsUpdate = true;
  };
  move(0);
  group.userData.move = move;
  return group;
}

// ---------- Great Buddha ----------

// 19.5 m statue, 1.8 m lotus and 3 m pedestal, 24.4 m in all, with ten disciples.
// The height of the disciples and the size of the court are estimates.
export function buildGreatBuddha() {
  const kit = new Kit();
  kit.box(34, 3, 48, M.paving, 0, -1.45, 11);
  kit.box(21, 2.65, 17, redGranite, 0, 1.32, 0);
  kit.box(21.8, 0.4, 17.8, redGranite, 0, 2.85, 0);
  kit.add(new THREE.CylinderGeometry(1, 1, 1.83, 48), M.pink, at(0, 3.96, 0.5, 0, 9.3, 1, 7.4));
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    kit.add(ball, M.pink, at(Math.sin(a) * 9.5, 4, Math.cos(a) * 7.5 + 0.5, a, 1.25, 1.1, 0.8));
  }
  addBuddha(kit, M.pink, at(0, 4.88, 0, 0, 19.5), true);

  const robe = loft(
    [
      [0, 0.75],
      [0.4, 0.8],
      [2.2, 0.55],
      [3.1, 0.62],
      [3.4, 0.25],
    ],
    circle(16),
  );
  for (const x of [-13, 13]) {
    for (let i = 0; i < 5; i++) {
      const z = 8 + i * 5.5;
      kit.box(1.8, 1, 1.8, redGranite, x, 0.5, z);
      kit.add(robe, M.pink, at(x, 1, z));
      kit.add(ball, M.pink, at(x, 4.7, z, 0, 0.3, 0.38, 0.32));
    }
  }
  return kit.build();
}
