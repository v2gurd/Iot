import * as THREE from 'three';
import { heightAt } from './world.js';

const TECH = { irrigation: ['آبیاری', 40], tools: ['ابزار آهنی', 70], medicine: ['پزشکی', 100] };
const mesh = (geo, color) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color })); m.castShadow = true; return m; };

export function createSystems(scene, society, say, ui) {
  const S = society.state;
  const X = S.extra ??= { coins: 0, tech: {}, tax: 1, crop: 0, relation: 50, sheep: 4, day: 0 };

  // مزرعه
  const crops = [];
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) {
    const c = mesh(new THREE.ConeGeometry(.2, 1, 5), 0xd9b84a), px = -24 + x, pz = -4 + z;
    c.position.set(px, heightAt(px, pz) + .3, pz); scene.add(c); crops.push(c);
  }
  // حیوانات (مدل موقت)
  const animals = [];
  function animal(color, home, range) {
    const g = new THREE.Group(), b = mesh(new THREE.CapsuleGeometry(.3, .5).rotateX(Math.PI / 2), color), h = mesh(new THREE.SphereGeometry(.2), color);
    b.position.y = .6; h.position.set(0, .9, .55); g.add(b, h);
    g.position.set(home.x, 0, home.z); g.userData = { home, range, to: home }; scene.add(g); animals.push(g);
  }
  for (let i = 0; i < X.sheep; i++) animal(0xf1eee6, { x: -18, z: 14 }, 6);
  for (let i = 0; i < 8; i++) animal(0x9a6a3f, { x: -45, z: -35 }, 25);

  const rain = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 6000 }, (_, i) => i % 3 === 1 ? Math.random() * 40 : Math.random() * 140 - 70), 3)),
    new THREE.PointsMaterial({ color: 0xaed4ee, size: 2 }));
  rain.visible = false; scene.add(rain);

  let audio, dayTime = 0, chirp = 0;
  function tone(freq, len = .15) {
    if (!audio) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.frequency.value = freq; g.gain.setValueAtTime(.06, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    o.connect(g).connect(audio.destination); o.start(); o.stop(t + len);
  }

  const button = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(b); ui.append(b); return b; };
  button('🔇 صدا', b => { audio = audio ? (audio.close(), null) : new AudioContext(); b.textContent = audio ? '🔊 صدا' : '🔇 صدا'; });
  button('مالیات: کم', b => { X.tax = X.tax === 1 ? 3 : 1; b.textContent = 'مالیات: ' + (X.tax === 1 ? 'کم' : 'زیاد'); });
  button('هدیه به همسایه', () => {
    if (S.store.food < 20) return say('غذای کافی برای هدیه نیست');
    S.store.food -= 20; X.relation = Math.min(100, X.relation + 15); say('🤝 رابطه با همسایه: ' + X.relation);
  });
  for (const [key, [name, price]] of Object.entries(TECH)) button(`${name} (${price} سکه)`, b => {
    if (X.tech[key] || X.coins < price) return say(X.tech[key] ? 'قبلاً کشف شده' : 'سکه کافی نیست');
    X.coins -= price; X.tech[key] = true; b.disabled = true; say('🔬 کشف شد: ' + name);
  }).disabled = !!X.tech[key];

  function newDay(season) {
    X.day++;
    const people = S.people;
    X.coins += Math.floor(people.length * X.tax * .5);
    if (S.store.wood > 40) { S.store.wood -= 20; X.coins += 10; }
    if (X.tech.tools) { S.store.wood += 5; S.store.stone += 3; }
    if (X.tax === 3 && Math.random() < .2) say('😠 مردم از مالیات زیاد ناراضی‌اند');
    S.store.food += Math.floor(X.sheep / 2);
    if (X.sheep < 12 && season === 0) { X.sheep++; animal(0xf1eee6, { x: -18, z: 14 }, 6); say('🐑 بره‌ای به دنیا آمد'); }
    const single = people.filter(p => p.age >= 18 && p.age < 50 && !p.spouse);
    if (single.length > 1) { const [a, b] = single; a.spouse = b.id; b.spouse = a.id; say(`💍 ${a.name} و ${b.name} ازدواج کردند`); }
    const old = people.find((p, i) => i && p.age > (X.tech.medicine ? 85 : 70));
    if (old) {
      say(`🕯️ ${old.name} درگذشت؛ نسل تازه‌ای به دنیا آمد`);
      people.forEach(p => { if (p.spouse === old.id) delete p.spouse; });
      delete old.spouse; old.age = 0;
    }
    const roll = Math.random();
    if (roll < .08) { S.store.wood = Math.floor(S.store.wood * .6); say('🔥 انبار آتش گرفت'); tone(200, .8); }
    else if (roll < .16 && season === 1) { X.crop = 0; say('🥵 خشکسالی محصول را سوزاند'); }
    else if (roll < .24) { S.store.stone += 10; X.coins += 15; say('🐫 کاروان تاجران رسید'); }
    else if (roll < .3 && X.relation < 40) { S.store.food = Math.floor(S.store.food * .7); say('⚔️ همسایه به انبار حمله کرد'); tone(150, 1); }
    X.relation = Math.max(0, X.relation - 2);
    rain.visible = season !== 1 && Math.random() < .35;
  }

  return {
    update(dt, season) {
      if ((dayTime += dt) > 60) { dayTime = 0; newDay(season); }
      if (season !== 3) X.crop += dt / 90 * (rain.visible ? 2 : 1) * (X.tech.irrigation ? 2 : 1);
      if (X.crop >= 1) { X.crop = 0; S.store.food += 30; say('🌾 محصول برداشت شد'); }
      for (const c of crops) { c.visible = season !== 3; c.scale.setScalar(.2 + X.crop); }
      for (const a of animals) {
        const u = a.userData, dx = u.to.x - a.position.x, dz = u.to.z - a.position.z, d = Math.hypot(dx, dz);
        if (d < .5) u.to = { x: u.home.x + (Math.random() - .5) * u.range * 2, z: u.home.z + (Math.random() - .5) * u.range * 2 };
        else { a.position.x += dx / d * dt; a.position.z += dz / d * dt; a.rotation.y = Math.atan2(dx, dz); }
        a.position.y = heightAt(a.position.x, a.position.z);
      }
      if (rain.visible) { rain.material.color.set(season === 3 ? 0xffffff : 0xaed4ee); rain.position.y -= dt * (season === 3 ? 3 : 25); if (rain.position.y < -20) rain.position.y = 0; }
      if ((chirp -= dt) < 0) { chirp = 1 + Math.random() * 3; tone(rain.visible ? 300 : 2200 + Math.random() * 1200, .1); }
      return X;
    }
  };
}
