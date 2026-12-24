import * as THREE from 'three';
import { V, clamp } from './util';
export interface Box { min: THREE.Vector3; max: THREE.Vector3; on: boolean; tag?: string; vel?: THREE.Vector3; see?: boolean }
export interface Body { pos: THREE.Vector3; vel: THREE.Vector3; r: number; h: number; ground: boolean; on?: Box | null }

/** Kleine Kollisionswelt aus achsparallelen Boxen. Reicht fuer alle Level und kostet kaum Zeit. */
export class World {
  boxes: Box[] = [];
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, tag?: string): Box {
    const b: Box = { min: V(cx - w / 2, y0, cz - d / 2), max: V(cx + w / 2, y0 + h, cz + d / 2), on: true, tag }; this.boxes.push(b); return b;
  }
  from(o: THREE.Object3D, shrink = 0, tag?: string): Box { o.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(o); b.min.x += shrink; b.min.z += shrink; b.max.x -= shrink; b.max.z -= shrink; const r: Box = { min: b.min, max: b.max, on: true, tag }; this.boxes.push(r); return r; }
  remove(b: Box) { const i = this.boxes.indexOf(b); if (i >= 0) this.boxes.splice(i, 1); }
  /** Bewegt einen stehenden Koerper (Fusspunkt pos) mit Stufensteigen. */
  move(b: Body, dt: number, step = .3) {
    b.r = Math.max(b.r, .001);
    if (b.ground && b.on?.vel) b.pos.addScaledVector(b.on.vel, dt);
    const n = Math.max(1, Math.ceil(Math.hypot(b.vel.x, b.vel.z) * dt / (b.r * .8))), h = dt / n;
    for (let i = 0; i < n; i++) { b.pos.x += b.vel.x * h; b.pos.z += b.vel.z * h; this.pushOut(b.pos, b.r, b.h, b.ground ? step : .02); }
    const y0 = b.pos.y; b.pos.y += b.vel.y * dt; b.ground = false; b.on = null;
    const rr = b.r * .75;
    for (const q of this.boxes) {
      if (!q.on || b.pos.x + rr <= q.min.x || b.pos.x - rr >= q.max.x || b.pos.z + rr <= q.min.z || b.pos.z - rr >= q.max.z) continue;
      if (b.vel.y <= 0 && y0 >= q.max.y - step - .05 && b.pos.y <= q.max.y + (b.vel.y > -.5 ? .02 : 0)) { if (!b.ground || q.max.y > b.pos.y) { b.pos.y = q.max.y; b.ground = true; b.on = q; } }
      else if (b.vel.y > 0 && y0 + b.h <= q.min.y + .05 && b.pos.y + b.h > q.min.y) { b.pos.y = q.min.y - b.h; b.vel.y = 0; }
    }
    if (b.ground) b.vel.y = 0;
  }
  /** Schiebt einen Kreis waagerecht aus allen Boxen, die er in der Hoehe beruehrt. */
  pushOut(p: THREE.Vector3, r: number, h: number, step = .3) {
    for (const q of this.boxes) {
      if (!q.on || p.y + h <= q.min.y || p.y + step >= q.max.y) continue;
      const cx = clamp(p.x, q.min.x, q.max.x), cz = clamp(p.z, q.min.z, q.max.z); let dx = p.x - cx, dz = p.z - cz; const d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); p.x = cx + dx / d * r; p.z = cz + dz / d * r; }
      else { const l = p.x - q.min.x, R = q.max.x - p.x, f = p.z - q.min.z, k = q.max.z - p.z, m = Math.min(l, R, f, k); if (m === l) p.x = q.min.x - r; else if (m === R) p.x = q.max.x + r; else if (m === f) p.z = q.min.z - r; else p.z = q.max.z + r; }
    }
  }
  /** Entfernung bis zum ersten Treffer, sonst max. */
  ray(o: THREE.Vector3, d: THREE.Vector3, max: number, sight = false): number {
    let best = max;
    for (const q of this.boxes) {
      if (!q.on || (sight && q.see)) continue; let a = 0, b = best, ok = true;
      for (const k of ['x', 'y', 'z'] as const) {
        if (Math.abs(d[k]) < 1e-9) { if (o[k] < q.min[k] || o[k] > q.max[k]) { ok = false; break; } continue; }
        let t0 = (q.min[k] - o[k]) / d[k], t1 = (q.max[k] - o[k]) / d[k]; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a > b) { ok = false; break; }
      }
      if (ok && a < best) best = a;
    }
    return best;
  }
  clear(a: THREE.Vector3, b: THREE.Vector3) { const d = b.clone().sub(a), l = d.length(); return l < 1e-6 || this.ray(a, d.divideScalar(l), l, true) >= l - .01; }
  /** Wurfobjekt: Schwerkraft und Abprallen. Liefert die Aufprallgeschwindigkeit (0 = kein Aufprall). */
  ball(p: THREE.Vector3, v: THREE.Vector3, r: number, dt: number, g = 9.8, bounce = .3): number {
    v.y -= g * dt; const n = Math.max(1, Math.ceil(v.length() * dt / Math.max(r, .02))), h = dt / Math.min(n, 12); let hit = 0;
    for (let i = 0; i < Math.min(n, 12); i++) {
      p.addScaledVector(v, h);
      for (const q of this.boxes) {
        if (!q.on) continue; const c = V(clamp(p.x, q.min.x, q.max.x), clamp(p.y, q.min.y, q.max.y), clamp(p.z, q.min.z, q.max.z)), d = p.clone().sub(c); let l = d.length(); if (l >= r) continue;
        if (l < 1e-6) { d.set(0, 1, 0); l = 1; p.y = q.max.y + r; } else { d.divideScalar(l); p.copy(c).addScaledVector(d, r); }
        const vn = v.dot(d); if (vn < 0) { hit = Math.max(hit, -vn); v.addScaledVector(d, -vn * (1 + bounce)); v.multiplyScalar(.82); }
      }
    }
    return hit;
  }
}
