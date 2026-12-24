import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Bildratenunabhaengiges Annaehern */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export type Rng = () => number;
export function makeRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle<T>(a: T[], r: Rng): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const pick = <T>(a: T[], r: Rng = Math.random) => a[Math.floor(r() * a.length)];
export const r3 = (x: number) => Math.round(x * 1000) / 1000;
export const vArr = (v: THREE.Vector3) => [r3(v.x), r3(v.y), r3(v.z)];
export const qArr = (q: THREE.Quaternion) => [r3(q.x), r3(q.y), r3(q.z), r3(q.w)];
export const fmtTime = (s: number) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
