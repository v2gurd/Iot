import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { heightAt } from './world.js';

const KINDS = { tree: { count: 900, height: 5 }, bush: { count: 500, height: 1 }, rock: { count: 180, height: 1.2 } };

// مدل موقت: فقط تا وقتی فایل GLB در manifest ثبت نشده
function placeholder(kind) {
  const geo = kind === 'tree' ? new THREE.ConeGeometry(.3, 1, 8).translate(0, .5, 0)
    : new THREE.IcosahedronGeometry(.6, 1).translate(0, .4, 0);
  const color = { tree: 0x2f6b34, bush: 0x4d8a3a, rock: 0x87847c }[kind];
  return new THREE.Group().add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, flatShading: true })));
}

function points(count) {
  const out = [];
  for (let tries = 0; out.length < count && tries < count * 10; tries++) {
    const x = (Math.random() - .5) * 220, z = (Math.random() - .5) * 220, y = heightAt(x, z);
    if (y > -.6 && y < 13 && Math.hypot(x, z) > 12) out.push({ x, y, z, r: Math.random() * 6.28, s: .7 + Math.random() * .6 });
  }
  return out;
}

function scatter(model, spots, height) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), k = height / (box.max.y - box.min.y || 1);
  const group = new THREE.Group(), o = new THREE.Object3D(), m = new THREE.Matrix4();
  model.traverse(part => {
    if (!part.isMesh) return;
    const inst = new THREE.InstancedMesh(part.geometry, part.material, spots.length);
    spots.forEach((s, i) => {
      o.position.set(s.x, s.y - box.min.y * k * s.s, s.z); o.rotation.y = s.r; o.scale.setScalar(k * s.s); o.updateMatrix();
      inst.setMatrixAt(i, m.multiplyMatrices(o.matrix, part.matrixWorld));
    });
    inst.castShadow = inst.receiveShadow = true;
    group.add(inst);
  });
  return group;
}

export async function loadNature(scene) {
  let manifest = {};
  const problems = [];
  try { manifest = await (await fetch('./assets/manifest.json')).json(); }
  catch { problems.push('manifest.json خوانده نشد'); }
  const loader = new GLTFLoader();
  for (const [kind, { count, height }] of Object.entries(KINDS)) {
    const models = [];
    for (const file of manifest[kind] ?? []) {
      try { models.push((await loader.loadAsync('./assets/' + file)).scene); }
      catch { problems.push('خطا در ' + file); }
    }
    if (!models.length) { models.push(placeholder(kind)); problems.push('مدل موقت: ' + kind); }
    const spots = points(count);
    models.forEach((model, n) => scene.add(scatter(model, spots.filter((_, i) => i % models.length === n), height)));
  }
  return problems;
}
