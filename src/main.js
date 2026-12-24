import * as THREE from 'three';
import { MapControls } from 'three/addons/controls/MapControls.js';
import { createTerrain, createWater, paintTerrain } from './world.js';
import { loadNature } from './assets.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0, 220, 480);
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 600);
camera.position.set(120, 100, 120);

const controls = new MapControls(camera, renderer.domElement);
Object.assign(controls, { enableDamping: true, minZoom: .6, maxZoom: 6, minPolarAngle: .6, maxPolarAngle: 1.15 });

const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x46603a, 1);
const sun = new THREE.DirectionalLight(0xfff0d4, 2.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, far: 400 });
const terrain = createTerrain(), water = createWater();
scene.add(hemi, sun, terrain, water);

function resize() {
  const a = innerWidth / innerHeight, h = 30;
  Object.assign(camera, { left: -h * a, right: h * a, top: h, bottom: -h });
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

const SEASONS = ['🌸 بهار', '☀️ تابستان', '🍂 پاییز', '❄️ زمستان'];
let season = 0, high = true;
paintTerrain(terrain, season);
$('season').onclick = e => { season = (season + 1) % 4; e.target.textContent = SEASONS[season]; paintTerrain(terrain, season); };
$('quality').onclick = e => {
  high = !high;
  renderer.setPixelRatio(high ? Math.min(devicePixelRatio, 2) : 1);
  sun.castShadow = high;
  e.target.textContent = 'کیفیت: ' + (high ? 'بالا' : 'پایین');
};
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

const night = new THREE.Color(0x14213d), day = new THREE.Color(0xa9d4ea), clock = new THREE.Clock();
let hour = 9;
renderer.setAnimationLoop(() => {
  hour = (hour + Math.min(clock.getDelta(), .1) / 10) % 24;   // هر ساعت بازی ۱۰ ثانیه
  const a = (hour - 6) / 12 * Math.PI, light = THREE.MathUtils.clamp(Math.sin(a) * 2 + .3, 0, 1);
  sun.position.set(Math.cos(a) * 140, Math.max(20, Math.sin(a) * 160), 60);
  sun.intensity = .15 + light * 2.4;
  hemi.intensity = .35 + light * .8;
  scene.background.copy(night).lerp(day, light);
  scene.fog.color.copy(scene.background);
  water.position.y = -1.1 + Math.sin(clock.elapsedTime) * .05;
  $('clock').textContent = `ساعت ${Math.floor(hour).toLocaleString('fa')}`;
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -90, 90);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -90, 90);
  controls.update();
  renderer.render(scene, camera);
});

loadNature(scene).then(p => { $('note').textContent = p.join(' | ') || 'همه‌ی مدل‌ها بارگذاری شدند'; });
