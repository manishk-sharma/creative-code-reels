import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MercatorCoordinate } from 'maplibre-gl';
import {
  M,
  TOWER,
  WATER,
  bambooGeometry,
  buildBuddha,
  buildGlassBridge,
  buildRuins,
  buildSonBhandar,
  buildStation,
  buildStupa,
  buildTemple3,
  buildTower,
  buildWall,
  cabinGeometry,
  chairGeometry,
  random,
  treeGeometry,
} from './models.js';
import { buildBodhiTree, buildGreatBuddha, buildMahabodhi, buildVishnupad } from './models-gaya.js';

// To swap in a sculpted model, save it in public/models and list it here, for example
// { 'ghora-katora': '/models/buddha.glb' }. Use metres, y up, front facing +z, base at 0.
const MODEL_FILES = {};

// "lift" moves a model up or down in metres if the terrain data leaves it sunk or floating.
const LANDMARKS = [
  { id: 'shanti-stupa', coords: [85.44459, 25.0045], build: buildStupa, lift: 0 },
  // Facing the visitors' track is an assumption.
  { id: 'ghora-katora', coords: [85.49827, 25.01801], build: buildBuddha, facing: [85.4961, 25.0166], lift: 0.5 },
  // The real bearing is not published, so the bridge points down the steepest slope.
  { id: 'glass-bridge', coords: [85.37819, 24.96981], build: buildGlassBridge, downhill: true, lift: 1.5 },
  { id: 'son-bhandar', coords: [85.41692, 25.00416], build: buildSonBhandar, lift: 0 },
  { id: 'vishnupad', coords: [85.00925, 24.7774], build: buildVishnupad, turn: Math.PI / 2 },
  { id: 'mahabodhi', coords: [84.99139, 24.69593], build: buildMahabodhi, turn: Math.PI / 2 },
  { id: 'bodhi-tree', coords: [84.99122, 24.69593], build: buildBodhiTree, turn: Math.PI / 2 },
  // Facing south is an assumption. Change turn if it looks wrong.
  { id: 'great-buddha', coords: [84.98181, 24.69047], build: buildGreatBuddha, turn: 0 },
];

// Local space: metres from the stupa. x is east, y is up, z is south.
const ORIGIN = [85.44459, 25.0045];
const origin = MercatorCoordinate.fromLngLat(ORIGIN);
const unit = origin.meterInMercatorCoordinateUnits();
const ROTATE_X = new THREE.Matrix4().makeRotationX(Math.PI / 2);

const toLocal = (lngLat) => {
  const p = MercatorCoordinate.fromLngLat(lngLat);
  return new THREE.Vector3((p.x - origin.x) / unit, 0, (p.y - origin.y) / unit);
};

const toLngLat = (x, z) => new MercatorCoordinate(origin.x + x * unit, origin.y + z * unit, 0).toLngLat();
const between = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

// Terrain sharpens as tiles load, so everything re-checks the ground it stands on.
const moved = (before, now) => !before || now.some((h, i) => Math.abs(h - before[i]) > 0.5);

class Placed {
  constructor({ id, coords, build, turn = 0, facing, downhill, lift = 0 }, scene) {
    Object.assign(this, { id, coords, build, downhill, lift });
    this.object = new THREE.Group();
    this.object.position.copy(toLocal(coords));
    this.object.rotation.y = turn;
    if (facing) {
      const d = toLocal(facing).sub(this.object.position);
      this.object.rotation.y = Math.atan2(d.x, d.z);
    }
    scene.add(this.object);
  }

  // Each model is made only when the camera first comes near it.
  furnish() {
    this.model = this.build();
    this.object.add(this.model);
    if (!MODEL_FILES[this.id]) return;
    new GLTFLoader().load(
      MODEL_FILES[this.id],
      ({ scene: imported }) => this.object.clear().add(imported),
      undefined,
      () => console.warn(`${MODEL_FILES[this.id]} did not load. Keeping the generated model.`),
    );
  }

  settle(ground, eye) {
    const { position, rotation } = this.object;
    this.object.visible = eye.distanceTo(position) < 9000;
    if (!this.object.visible) return;
    if (!this.model) this.furnish();
    position.y = ground(this.coords) + this.lift;
    if (!this.downhill) return;
    let lowest = Infinity;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const height = ground(toLngLat(position.x + Math.sin(a) * 40, position.z + Math.cos(a) * 40));
      if (height < lowest) [lowest, rotation.y] = [height, a];
    }
  }

  move(seconds) {
    if (this.object.visible) this.model?.userData.move?.(seconds);
  }
}

class Water {
  constructor(ring, scene) {
    this.ring = ring;
    const start = toLocal(ring[0]);
    const shape = new THREE.Shape(
      ring.map((c) => {
        const p = toLocal(c).sub(start);
        return new THREE.Vector2(p.x, -p.z);
      }),
    );
    this.mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), WATER);
    this.mesh.position.copy(start);
    scene.add(this.mesh);
  }

  settle(ground) {
    // Shore points often sit on the bank, so use a low one rather than the average.
    const shore = this.ring.map((c) => ground(c)).sort((a, b) => a - b);
    this.mesh.position.y = shore[Math.floor(shore.length / 4)] + 0.4;
  }

  move(seconds) {
    WATER.uniforms.time.value = seconds;
  }
}

// About 150 m of wall, built only when the camera comes near.
class WallPiece {
  constructor(coords, scene) {
    Object.assign(this, { coords, scene });
    this.points = coords.map(toLocal);
  }

  settle(ground, eye) {
    const near = eye.distanceTo(this.points[0]) < 1600;
    if (this.mesh) this.mesh.visible = near;
    if (!near) return;
    const heights = this.coords.map((c) => ground(c));
    if (!moved(this.heights, heights)) return;
    this.heights = heights;
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.dispose();
    }
    const [start] = this.points;
    this.mesh = buildWall(
      this.points.map((p, i) => new THREE.Vector3(p.x - start.x, heights[i], p.z - start.z)),
    );
    this.mesh.position.set(start.x, 0, start.z);
    this.scene.add(this.mesh);
  }
}

function wallPieces(line, scene) {
  const dense = [line[0]];
  for (let i = 1; i < line.length; i++) {
    const steps = Math.ceil(toLocal(line[i - 1]).distanceTo(toLocal(line[i])) / 10);
    for (let s = 1; s <= steps; s++) dense.push(between(line[i - 1], line[i], s / steps));
  }
  const pieces = [];
  for (let i = 0; i < dense.length - 1; i += 15) pieces.push(new WallPiece(dense.slice(i, i + 16), scene));
  return pieces;
}

const inside = ([x, y], ring) =>
  ring.reduce((odd, [x2, y2], i) => {
    const [x1, y1] = ring[(i || ring.length) - 1];
    return y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !odd : odd;
  }, false);

class Grove {
  constructor(ring, ponds, scene) {
    const rand = random(23);
    const [west, east] = [Math.min(...ring.map((c) => c[0])), Math.max(...ring.map((c) => c[0]))];
    const [south, north] = [Math.min(...ring.map((c) => c[1])), Math.max(...ring.map((c) => c[1]))];
    this.clumps = [];
    for (let tries = 0; tries < 2500 && this.clumps.length < 220; tries++) {
      const c = [west + rand() * (east - west), south + rand() * (north - south)];
      if (inside(c, ring) && !ponds.some((pond) => inside(c, pond))) this.clumps.push(c);
    }
    this.mesh = new THREE.InstancedMesh(bambooGeometry(), M.tinted, this.clumps.length);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  settle(ground) {
    const heights = this.clumps.map((c) => ground(c));
    if (!moved(this.heights, heights)) return;
    this.heights = heights;
    const slot = new THREE.Object3D();
    this.clumps.forEach((c, i) => {
      slot.position.copy(toLocal(c)).setY(heights[i]);
      slot.rotation.y = i * 2.4;
      slot.scale.setScalar(0.8 + (i % 5) * 0.1);
      slot.updateMatrix();
      this.mesh.setMatrixAt(i, slot.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// The route is real. Support height, speed and spacing are estimates.
class Ropeway {
  constructor({ geometry, properties }, scene) {
    const line = geometry.coordinates;
    const hasPylons = line.length > 2;
    // With only two stations mapped, the cable follows the ground and no pylons are invented.
    this.coords = hasPylons
      ? line
      : Array.from({ length: 13 }, (_, i) => between(line[0], line[1], i / 12));
    this.last = this.coords.length - 1;

    const run = toLocal(line.at(-1)).sub(toLocal(line[0]));
    this.heading = Math.atan2(run.x, run.z);
    this.side = new THREE.Vector3(-run.z, 0, run.x).normalize().multiplyScalar(2.5);

    this.supports = this.coords.map((c, i) => {
      const station = i === 0 || i === this.last;
      if (!station && !hasPylons) return null;
      const support = station ? buildStation() : buildTower();
      support.position.copy(toLocal(c));
      support.rotation.y = this.heading;
      scene.add(support);
      return support;
    });

    this.cables = [-1, 1].map(() => {
      const cable = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#1d2422' }));
      cable.frustumCulled = false;
      scene.add(cable);
      return cable;
    });

    const chair = properties.kind === 'chair_lift';
    this.count = Math.max(2, Math.floor((2 * run.length()) / (chair ? 25 : 70)));
    this.carriers = new THREE.InstancedMesh(chair ? chairGeometry() : cabinGeometry(), M.tinted, this.count);
    this.carriers.frustumCulled = false;
    scene.add(this.carriers);
    this.slot = new THREE.Object3D();
  }

  settle(ground) {
    const heights = this.coords.map((c) => ground(c));
    if (!moved(this.heights, heights)) return;
    this.heights = heights;

    // Raise the towers where a hill between two of them would touch a carrier.
    const tall = heights.map((_, i) => (i === 0 || i === this.last ? 5.5 : TOWER));
    for (let i = 0; i < this.last; i++) {
      for (const t of [0.25, 0.5, 0.75]) {
        const cable = (1 - t) * (heights[i] + tall[i]) + t * (heights[i + 1] + tall[i + 1]);
        const short = ground(between(this.coords[i], this.coords[i + 1], t)) + 7 - cable;
        if (short <= 0) continue;
        if (i > 0) tall[i] += short;
        if (i + 1 < this.last) tall[i + 1] += short;
      }
    }

    this.supports.forEach((support, i) => {
      if (!support) return;
      support.position.y = heights[i];
      if (i > 0 && i < this.last) support.scale.y = tall[i] / TOWER;
    });

    const tops = this.coords.map((c, i) => toLocal(c).setY(heights[i] + tall[i]));
    this.path = new THREE.CurvePath();
    for (let i = 0; i < this.last; i++) {
      const sag = tops[i].clone().lerp(tops[i + 1], 0.5);
      sag.y -= tops[i].distanceTo(tops[i + 1]) * 0.03;
      this.path.add(new THREE.QuadraticBezierCurve3(tops[i], sag, tops[i + 1]));
    }
    this.length = this.path.getLength();
    const points = Array.from({ length: 241 }, (_, i) => this.path.getPoint(i / 240));
    this.cables.forEach((cable, i) =>
      cable.geometry.setFromPoints(points.map((p) => p.clone().addScaledVector(this.side, i ? 1 : -1))),
    );
  }

  move(seconds) {
    const loop = 2 * this.length;
    for (let i = 0; i < this.count; i++) {
      const travelled = ((i * loop) / this.count + seconds * 2.5) % loop;
      const up = travelled < this.length;
      const point = this.path.getPoint((up ? travelled : loop - travelled) / this.length);
      this.slot.position.copy(point).addScaledVector(this.side, up ? 1 : -1);
      this.slot.rotation.set(0, this.heading + (up ? 0 : Math.PI), Math.sin(seconds * 1.3 + i) * 0.04);
      this.slot.updateMatrix();
      this.carriers.setMatrixAt(i, this.slot.matrix);
    }
    this.carriers.instanceMatrix.needsUpdate = true;
  }
}

// Plants trees around the view, only where OpenStreetMap shows forest
// and never on roads, water, buildings or landmarks.
const REACH = 900;
const SPACING = 18;
const MOST = 6000;
const PIXELS = 512;

class Forest {
  constructor(map, scene, keepClear, makeGround) {
    Object.assign(this, { map, keepClear, makeGround });
    this.mesh = new THREE.InstancedMesh(treeGeometry(), M.tinted, MOST);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PIXELS;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });

    const soon = () => this.wait(400);
    map.on('moveend', soon);
    map.on('terrain', soon);
    map.on('remove', () => clearTimeout(this.timer));
    soon();
  }

  wait(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.plant(), ms);
  }

  // White where trees may grow, black everywhere else.
  mask(centre) {
    const { ctx, map } = this;
    const px = (v) => (v / REACH + 1) * (PIXELS / 2);
    const each = (sourceLayer, filter, draw) => {
      for (const { geometry } of map.querySourceFeatures('osm', { sourceLayer, filter })) {
        const lines =
          { LineString: [geometry.coordinates], MultiPolygon: geometry.coordinates.flat() }[geometry.type] ??
          geometry.coordinates;
        if (geometry.type.endsWith('Point')) continue;
        ctx.beginPath();
        for (const line of lines) {
          line.forEach((c, i) => {
            const p = toLocal(c).sub(centre);
            ctx[i ? 'lineTo' : 'moveTo'](px(p.x), px(p.z));
          });
        }
        draw();
      }
    };

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, PIXELS, PIXELS);
    ctx.fillStyle = '#ffffff';
    each('landcover', ['==', ['get', 'class'], 'wood'], () => ctx.fill('evenodd'));
    ctx.fillStyle = ctx.strokeStyle = '#000000';
    ctx.lineWidth = (12 * PIXELS) / (2 * REACH);
    each('water', undefined, () => ctx.fill('evenodd'));
    each('building', undefined, () => {
      ctx.fill();
      ctx.stroke();
    });
    each('transportation', undefined, () => ctx.stroke());
    for (const coords of this.keepClear) {
      const p = toLocal(coords).sub(centre);
      ctx.beginPath();
      ctx.arc(px(p.x), px(p.z), (45 * PIXELS) / (2 * REACH), 0, Math.PI * 2);
      ctx.fill();
    }

    const { data } = ctx.getImageData(0, 0, PIXELS, PIXELS);
    return (x, z) => data[(Math.floor(px(z)) * PIXELS + Math.floor(px(x))) * 4] > 128;
  }

  plant() {
    const { map, mesh } = this;
    if (map.getZoom() < 14.3) {
      mesh.count = 0;
      return map.triggerRepaint();
    }
    if (!map.areTilesLoaded()) return this.wait(500);

    const centre = toLocal(map.getCenter());
    const grows = this.mask(centre);
    const ground = this.makeGround();
    const slot = new THREE.Object3D();
    const tint = new THREE.Color();
    const from = (v) => Math.ceil((v - REACH) / SPACING);
    let n = 0;

    for (let ix = from(centre.x); ix * SPACING < centre.x + REACH; ix++) {
      for (let iz = from(centre.z); iz * SPACING < centre.z + REACH && n < MOST; iz++) {
        const rand = random((ix * 73856093) ^ (iz * 19349663));
        const x = (ix + rand() * 0.8) * SPACING;
        const z = (iz + rand() * 0.8) * SPACING;
        if (Math.hypot(x - centre.x, z - centre.z) > REACH || !grows(x - centre.x, z - centre.z)) continue;
        slot.position.set(x, ground(toLngLat(x, z)), z);
        slot.rotation.y = rand() * 6.3;
        slot.scale.setScalar(0.8 + rand() * 0.7);
        slot.updateMatrix();
        mesh.setMatrixAt(n, slot.matrix);
        mesh.setColorAt(n, tint.setScalar(0.75 + rand() * 0.45));
        n++;
      }
    }

    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    map.triggerRepaint();
  }
}

export function monumentsLayer({ ropeways, sites, animate }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const world = new THREE.Matrix4();
  const scratch = new THREE.Matrix4();
  const corner = new THREE.Vector4();
  const pieces = [];
  let map;
  let renderer;
  let frame = 0;

  const makeGround = () => (p) => map.queryTerrainElevation(p) ?? 0;

  function furnish() {
    const of = (kind) => sites.filter((f) => f.properties.kind === kind);
    const rings = (kind) => of(kind).map((f) => f.geometry.coordinates[0]);
    const [statue] = of('statue');
    const landmarks = LANDMARKS.map((l) =>
      l.id === 'ghora-katora' && statue ? { ...l, coords: statue.geometry.coordinates } : l,
    );

    const [temple] = of('temple-3');
    if (temple) {
      const size = THREE.MathUtils.clamp(temple.properties.size || 40, 25, 60);
      landmarks.push({ id: 'temple-3', coords: temple.geometry.coordinates, build: () => buildTemple3(size) });
    }

    const ruins = rings('ruin');
    if (ruins.length) {
      const start = toLocal(ruins[0][0]);
      const outlines = ruins.map((ring) => ring.map((c) => toLocal(c).sub(start)));
      landmarks.push({ id: 'nalanda', coords: ruins[0][0], build: () => buildRuins(outlines) });
    }

    pieces.push(
      ...landmarks.map((l) => new Placed(l, scene)),
      ...rings('water').map((ring) => new Water(ring, scene)),
      ...rings('grove').map((ring) => new Grove(ring, rings('water'), scene)),
      ...of('wall').flatMap((f) => wallPieces(f.geometry.coordinates, scene)),
      ...ropeways.map((f) => new Ropeway(f, scene)),
    );

    new Forest(map, scene, landmarks.map((l) => l.coords), makeGround);
  }

  return {
    id: 'monuments',
    type: 'custom',
    renderingMode: '3d',
    onAdd(owner, gl) {
      map = owner;
      const sun = new THREE.DirectionalLight('#fff1d0', 2.6);
      sun.position.set(-1, 1.2, 0.7);
      scene.add(sun, new THREE.HemisphereLight('#ffffff', '#8c8f72', 1.7));
      furnish();
      renderer = new THREE.WebGLRenderer({ canvas: map.getCanvas(), context: gl, antialias: true });
      renderer.autoClear = false;
    },
    render(gl, args) {
      const ground = makeGround();
      const anchor = origin;
      world
        .fromArray(args.defaultProjectionData.mainMatrix)
        .multiply(scratch.makeTranslation(anchor.x, anchor.y, anchor.z))
        .multiply(scratch.makeScale(unit, -unit, unit))
        .multiply(ROTATE_X);

      // MapLibre gives one combined matrix. Recovering the eye point from it
      // lets metal, glass and water catch the light correctly.
      corner.set(0, 0, 1, 0).applyMatrix4(scratch.copy(world).invert());
      camera.position.set(corner.x / corner.w, corner.y / corner.w, corner.z / corner.w);
      const { x, y, z } = camera.position;
      camera.projectionMatrix.copy(world).multiply(scratch.makeTranslation(x, y, z));

      if (frame++ % 20 === 0) pieces.forEach((p) => p.settle(ground, camera.position));
      const seconds = animate ? performance.now() / 1000 : 0;
      pieces.forEach((p) => p.move?.(seconds));

      renderer.resetState();
      renderer.render(scene, camera);
      if (animate) map.triggerRepaint();
    },
  };
}
