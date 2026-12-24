import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const GROUPS = ['common', 'museum', 'living', 'god', 'village', 'heist', 'dungeon', 'party', 'magic', 'city'];
const templates = new Map<string, THREE.Object3D>();
/** Zwei Materialien fuer alles: haelt die Draw Calls auf dem Headset niedrig. */
export const matSolid = new THREE.MeshLambertMaterial({ vertexColors: true });
export const matGlow = new THREE.MeshBasicMaterial({ vertexColors: true });

export async function loadAssets(onProgress: (f: number) => void) {
  const loader = new GLTFLoader(); let n = 0;
  await Promise.all(GROUPS.map(async g => {
    const gltf = await loader.loadAsync(`models/${g}.glb`);
    for (const root of [...gltf.scene.children]) {
      root.position.set(0, 0, 0);
      root.traverse(o => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const glow = (m.material as THREE.Material).name === 'Glow';
        (m.material as THREE.Material).dispose(); m.material = glow ? matGlow : matSolid;
        m.castShadow = !glow; m.receiveShadow = !glow;
      });
      templates.set(root.userData.asset ?? root.name, root);
    }
    onProgress(++n / GROUPS.length);
  }));
}
export const hasAsset = (n: string) => templates.has(n);
export function spawn(name: string, parent?: THREE.Object3D, x = 0, y = 0, z = 0, ry = 0, s = 1): THREE.Object3D {
  const t = templates.get(name); if (!t) throw new Error(`Modell fehlt: ${name}`);
  const o = t.clone(true); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); parent?.add(o); return o;
}
export function part(o: THREE.Object3D, name: string): THREE.Object3D {
  let r: THREE.Object3D | undefined; o.traverse(c => { if (!r && c.userData.part === name) r = c; });
  if (!r) throw new Error(`Teil ${name} fehlt in ${o.userData.asset ?? o.name}`); return r;
}
export function boundsOf(o: THREE.Object3D) { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o); }

/** Fasst alle Meshes einer statischen Gruppe zu einem Mesh pro Material zusammen. */
export function bake(group: THREE.Object3D): THREE.Group {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(); const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  group.traverse(o => {
    const m = o as THREE.Mesh; if (!m.isMesh) return;
    let g = m.geometry.clone(); if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    const c = g.getAttribute('color');          // einheitlich Float RGB, damit alles zusammenpasst
    const arr = new Float32Array(c.count * 3); for (let i = 0; i < c.count; i++) { arr[i * 3] = c.getX(i); arr[i * 3 + 1] = c.getY(i); arr[i * 3 + 2] = c.getZ(i); }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3)); g.morphAttributes = {};
    const mat = m.matrixWorld.clone().premultiply(inv); g.applyMatrix4(mat);
    if (mat.determinant() < 0) { const p = g.getAttribute('position'), nn = g.getAttribute('normal'); for (let i = 0; i < p.count; i += 3) for (const a of [p, nn, g.getAttribute('color')]) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)); a.setXYZ(i + 1, x, y, z); } }
    const key = m.material as THREE.Material; if (!by.has(key)) by.set(key, []); by.get(key)!.push(g);
  });
  const out = new THREE.Group(); out.position.copy(group.position); out.quaternion.copy(group.quaternion); out.scale.copy(group.scale);
  for (const [mat, gs] of by) { const m = new THREE.Mesh(mergeGeometries(gs), mat); m.castShadow = m.receiveShadow = mat === matSolid; m.userData.owned = true; out.add(m); }
  if (group.parent) { group.parent.add(out); group.removeFromParent(); }
  return out;
}
const colorMats = new Map<string, THREE.Material>();
export function flat(color: string, glow = false, opacity = 1): THREE.Material {
  const k = color + glow + opacity; let m = colorMats.get(k);
  if (!m) { const p = { color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 }; m = glow ? new THREE.MeshBasicMaterial(p) : new THREE.MeshLambertMaterial(p); colorMats.set(k, m); }
  return m;
}
export function boxMesh(w: number, h: number, d: number, color: string, parent?: THREE.Object3D, x = 0, y = 0, z = 0, glow = false, opacity = 1) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), flat(color, glow, opacity)); m.position.set(x, y, z); m.receiveShadow = !glow; m.userData.owned = true; parent?.add(m); return m;
}
/** Boxen mit Vertexfarbe, damit sie sich mit den Modellen zusammenbacken lassen. */
export function slab(w: number, h: number, d: number, color: string, parent: THREE.Object3D, x: number, y: number, z: number, glow = false) {
  const g = new THREE.BoxGeometry(w, h, d); const c = new THREE.Color(color), n = g.getAttribute('position').count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); const m = new THREE.Mesh(g, glow ? matGlow : matSolid); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !glow; m.userData.owned = true; parent.add(m); return m;
}
export function disposeTree(o: THREE.Object3D) { o.traverse(c => { if (c.userData.owned) (c as THREE.Mesh).geometry?.dispose(); if (c.userData.tex) c.userData.tex.dispose(); }); o.removeFromParent(); }
