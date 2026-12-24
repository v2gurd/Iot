import * as THREE from 'three';
import { heightAt } from './world.js';

const NAMES = ['احسان','سارا','کیان','مینا','رضا','نیلوفر','امیر','الناز','سامان','پریا'];
const JOBS = { player: 'تو', food: 'جمع‌آورنده', wood: 'هیزم‌شکن', stone: 'معدنچی', build: 'بنّا' };
const COLORS = { player: 0xffd23f, food: 0x8bc34a, wood: 0x9c4a32, stone: 0x8a949c, build: 0xf08a24 };
const mat = c => new THREE.MeshStandardMaterial({ color: c });
const mesh = (geo, c, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x, y, z); m.castShadow = true; return m; };
const riverX = z => Math.sin(z * .035) * 22 + 28;

export function createSociety(scene, say) {
  let S = { store: { food: 20, wood: 10, stone: 0 }, houses: [], site: null, people: [] };
  try { const d = JSON.parse(localStorage.getItem('fc2')); if (d?.people?.length) S = d; } catch {}
  const bodies = [], houses = [];

  function body(p) {              // مدل موقت آدم
    const g = new THREE.Group();
    g.add(mesh(new THREE.CapsuleGeometry(.3, .7), COLORS[p.job], 0, 1), mesh(new THREE.SphereGeometry(.24), 0xd9a47e, 0, 1.85));
    g.position.set(p.x, 0, p.z); g.userData.p = p; scene.add(g); bodies.push(g);
  }
  function addPerson(job, age = 20) {
    const id = S.people.length + 1;
    const p = { id, name: NAMES[id % NAMES.length], job, age, x: id % 5, z: id % 3, hunger: 0, thirst: 0, energy: 100 };
    S.people.push(p); body(p);
  }
  function house(h, done = true) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(3, 2, 3), 0xc9a277, 0, 1), mesh(new THREE.ConeGeometry(2.6, 1.6, 4).rotateY(Math.PI / 4), 0x9b4433, 0, 2.8));
    g.position.set(h.x, heightAt(h.x, h.z), h.z); g.scale.y = done ? 1 : .2; scene.add(g);
    return g;
  }
  if (S.people.length) S.people.forEach(body); else addPerson('player');
  S.houses.forEach(h => houses.push(house(h)));
  let siteMesh = S.site && house(S.site, false), timer = 0, age = 0;

  function goal(p, night) {
    if (p.thirst > 70) return { x: riverX(p.z) - 7, z: p.z, do: 'drink' };
    if (p.hunger > 70 && S.store.food >= 1) return { x: 0, z: 0, do: 'eat' };
    if (night || p.energy < 15) return { ...(S.houses[(p.id - 1) % S.houses.length | 0] ?? { x: 2, z: 2 }), do: 'sleep' };
    if (p.job === 'build' && S.site) return { ...S.site, do: 'build' };
    const a = Math.random() * 6.28, r = 14 + Math.random() * 16;
    return { x: Math.cos(a) * r, z: Math.sin(a) * r, do: p.job === 'build' ? 'wood' : p.job };
  }
  function finish(p, what) {
    if (what === 'drink') p.thirst = 0;
    else if (what === 'eat') { S.store.food--; p.hunger = 0; }
    else if (what === 'sleep') p.energy = 100;
    else if (what === 'build' && S.site) {
      S.site.progress += 20;
      siteMesh.scale.y = Math.max(.2, S.site.progress / 100);
      if (S.site.progress >= 100) { S.houses.push(S.site); houses.push(siteMesh); S.site = null; say('🏠 یک خانه کامل شد'); }
    } else if (what in S.store) S.store[what] += what === 'food' ? 4 : 3;
  }
  function plan() {
    const n = S.people.length, cap = 1 + S.houses.length * 3;
    if (!S.site && n >= cap && S.store.wood >= 20 && n < 60) {
      const i = S.houses.length, a = i * 2.4, r = 6 + Math.sqrt(i) * 3;
      S.store.wood -= 20; S.site = { x: Math.cos(a) * r, z: Math.sin(a) * r, progress: 0 }; siteMesh = house(S.site, false);
    }
    if (n < cap && S.store.food > n * 2) {
      const birth = S.people.filter(p => p.age >= 18 && p.age < 45).length >= 2 && Math.random() < .4;
      addPerson(['food', 'wood', 'build', 'food', 'stone'][n % 5], birth ? 0 : 18 + n % 20);
      say(birth ? '👶 بچه‌ای به دنیا آمد' : '🧳 ساکن تازه‌ای رسید');
    }
  }

  const keys = new Set();
  addEventListener('keydown', e => keys.add(e.code));
  addEventListener('keyup', e => keys.delete(e.code));
  let target = null;

  function walk(g, x, z, step) {
    const dx = x - g.position.x, dz = z - g.position.z, d = Math.hypot(dx, dz);
    if (d > .01) g.rotation.y = Math.atan2(dx, dz);
    const k = d > step ? step / d : 1;
    g.position.x += dx * k; g.position.z += dz * k;
    return d <= step;
  }

  return {
    state: S, bodies,
    get player() { return bodies[0]; },
    moveTo(point) { target = point; },
    gather() { S.store.food += 2; S.store.wood += 2; },
    describe(p) { return `${p.name}، ${Math.floor(p.age)} ساله، ${JOBS[p.job]} | گرسنگی ${p.hunger | 0} | تشنگی ${p.thirst | 0} | انرژی ${p.energy | 0}`; },
    update(dt, hour, forward) {
      const night = hour < 6 || hour > 21;
      bodies.forEach((g, i) => {
        const p = S.people[i];
        p.age += dt / 240;
        g.scale.setScalar(p.age < 16 ? .5 + p.age / 32 : 1);
        if (i === 0) {
          const f = (keys.has('KeyW') || keys.has('ArrowUp')) - (keys.has('KeyS') || keys.has('ArrowDown'));
          const r = (keys.has('KeyD') || keys.has('ArrowRight')) - (keys.has('KeyA') || keys.has('ArrowLeft'));
          if (f || r) { target = null; walk(g, g.position.x + forward.x * f - forward.z * r, g.position.z + forward.z * f + forward.x * r, dt * 7); }
          else if (target && walk(g, target.x, target.z, dt * 7)) target = null;
        } else {
          p.hunger = Math.min(100, p.hunger + dt * .8); p.thirst = Math.min(100, p.thirst + dt); p.energy = Math.max(0, p.energy - dt * .5);
          if (p.age >= 10) {
            const task = g.userData.task ??= goal(p, night);
            if (walk(g, task.x, task.z, dt * 3) && (g.userData.wait = (g.userData.wait ?? 3) - dt) <= 0) {
              finish(p, task.do); g.userData.task = null; g.userData.wait = 3;
            }
          }
        }
        p.x = g.position.x; p.z = g.position.z;
        g.position.y = Math.max(-1.1, heightAt(p.x, p.z));
      });
      if ((timer += dt) > 8) { timer = 0; plan(); try { localStorage.setItem('fc2', JSON.stringify(S)); } catch {} }
    }
  };
}
