import * as THREE from 'three';
export const SIZE = 240;
const riverX = z => Math.sin(z * 0.035) * 22 + 28;
export function heightAt(x, z) {
  const hills = Math.sin(x * .045) * Math.cos(z * .038) * 3 + Math.sin(x * .13 + z * .09) * .8;
  const edge = Math.max(0, Math.hypot(x, z) - 75) * .28;           // کوه‌های حاشیه
  const bed = Math.max(0, 1 - Math.abs(x - riverX(z)) / 9);        // بستر رود
  return (hills + edge) * (1 - bed) - bed * 3;
}
export function createTerrain() {
  const g = new THREE.PlaneGeometry(SIZE, SIZE, 240, 240).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }));
  mesh.receiveShadow = true;
  return mesh;
}
const GRASS = [0x4f7f35, 0x66862f, 0x8d7132, 0xdfe6ea];
export function paintTerrain(mesh, season) {
  const { position: p, color, normal } = mesh.geometry.attributes, c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    c.set(y < -.6 ? 0xb9a173 : y > 14 ? 0xdde3e6 : normal.getY(i) < .85 ? 0x77736a : GRASS[season]);
    c.offsetHSL(0, 0, Math.sin(i * 12.9898) * .025);
    color.setXYZ(i, c.r, c.g, c.b);
  }
  color.needsUpdate = true;
}
export function createWater() {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x25647d, metalness: .6, roughness: .12, transparent: true, opacity: .85 }));
  w.position.y = -1.1;
  return w;
}
