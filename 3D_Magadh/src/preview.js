import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import * as models from './models.js';
import * as gaya from './models-gaya.js';

const single = (geometry) => new THREE.Mesh(geometry, models.M.tinted);

const CHOICES = {
  'Vishwa Shanti Stupa': models.buildStupa,
  'Ghora Katora Buddha': models.buildBuddha,
  'Glass Bridge': models.buildGlassBridge,
  'Son Bhandar Caves': models.buildSonBhandar,
  'Nalanda Temple 3': () => models.buildTemple3(),
  'Cyclopean Wall': () => models.buildWall([0, 10, 20, 30].map((z) => new THREE.Vector3(Math.sin(z / 9) * 2, 0, z - 15))),
  'Ropeway tower': models.buildTower,
  'Ropeway station': models.buildStation,
  'Ropeway chair': () => single(models.chairGeometry()),
  'Ropeway cabin': () => single(models.cabinGeometry()),
  'Vishnupad Mandir': gaya.buildVishnupad,
  'Mahabodhi Temple': gaya.buildMahabodhi,
  'Sacred Bodhi Tree': gaya.buildBodhiTree,
  'Great Buddha': gaya.buildGreatBuddha,
  Tree: () => single(models.treeGeometry()),
  Bamboo: () => single(models.bambooGeometry()),
};

const $ = (id) => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
const sun = new THREE.DirectionalLight('#fff1d0', 2.6);
sun.position.set(-1, 1.2, 0.7);
scene.add(sun, new THREE.HemisphereLight('#ffffff', '#8c8f72', 1.7), new THREE.GridHelper(100, 50));

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 2000);
const controls = new OrbitControls(camera, renderer.domElement);

let model;

function show() {
  if (model) scene.remove(model);
  model = CHOICES[$('model').value]();
  scene.add(model);

  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  let triangles = 0;
  model.traverse((part) => {
    if (!part.isMesh) return;
    const { index, attributes } = part.geometry;
    triangles += ((index ?? attributes.position).count / 3) * (part.count ?? 1);
  });

  $('facts').value = `${size.x.toFixed(1)} × ${size.y.toFixed(1)} × ${size.z.toFixed(1)} m\n${Math.round(triangles).toLocaleString()} triangles`;
  box.getCenter(controls.target);
  camera.position.copy(controls.target).add(new THREE.Vector3(0.7, 0.45, 1).multiplyScalar(size.length()));
}

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

$('model').append(...Object.keys(CHOICES).map((name) => new Option(name)));
$('model').addEventListener('change', show);
$('wire').addEventListener('change', (e) => {
  for (const material of Object.values(models.M)) material.wireframe = e.target.checked;
});
$('save').addEventListener('click', async () => {
  const glb = await new GLTFExporter().parseAsync(model, { binary: true });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
  link.download = `${$('model').value.toLowerCase().replaceAll(' ', '-')}.glb`;
  link.click();
  URL.revokeObjectURL(link.href);
});

addEventListener('resize', resize);
resize();
show();

renderer.setAnimationLoop(() => {
  controls.autoRotate = $('spin').checked;
  controls.update();
  renderer.render(scene, camera);
});
