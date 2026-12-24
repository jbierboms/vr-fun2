import * as THREE from 'three';
import type { Game } from './game'; import type { Hand } from './vrplayer'; import { V, damp, r3 } from './util'; import { audio } from './audio';
export interface Item { id: number; o: THREE.Object3D; r: number; pr: number; held: Hand | null; vel: THREE.Vector3; awake: boolean; on: boolean; fixed: boolean; kind: string; data: any; onGrab?: (h: Hand) => void; onDrop?: (h: Hand) => void; onHit?: (v: number) => void; upright: boolean; dirty: boolean; hold?: (i: Item, h: Hand, dt: number) => void }
/** Greifbare Gegenstaende: VR simuliert, alle anderen zeigen die gemeldeten Positionen. */
export class Grab {
  items: Item[] = []; private off = new Map<Item, { p: THREE.Vector3; q: THREE.Quaternion }>(); private to = new Map<number, number[]>(); gravity = 9.8; private hoverT = [null, null] as (Item | null)[]; allow: (h: Hand) => boolean = () => true;
  constructor(private g: Game) { g.on('it', (d: number[][]) => { if (!g.isVr) for (const a of d) this.to.set(a[0], a); }); }
  add(o: THREE.Object3D, kind: string, p: Partial<Item> = {}): Item { const it: Item = { id: this.items.length, o, kind, r: .16, pr: .08, held: null, vel: V(), awake: false, on: true, fixed: false, data: {}, upright: false, dirty: false, ...p }; this.items.push(it); if (!o.parent) this.g.scene.add(o); return it; }
  find(h: Hand): Item | null {
    const vr = this.g.vr!, s = vr.scale; let best: Item | null = null, bd = 1e9; const xr = this.g.e.inXR, ray = xr ? null : vr.ray(h), t = V();
    for (const i of this.items) { if (!i.on || i.held) continue; i.o.getWorldPosition(t); let d: number; if (ray) { const v = t.clone().sub(ray.o), a = v.dot(ray.d); if (a < 0 || a > (vr.o.reach ?? 1.1) * s + i.r) continue; d = v.addScaledVector(ray.d, -a).length(); if (d > i.r + .03 * s) continue; if (this.g.world.ray(ray.o, ray.d, a, true) < a - i.r - .25 * s) continue; d += a * .02; } else { d = t.distanceTo(h.pos); if (d > i.r + .06 * s) continue; } if (d < bd) { bd = d; best = i; } } return best;
  }
  grab(i: Item, h: Hand) { const s = this.g.vr!.scale; if (!this.g.e.inXR) h.held = Math.max(.25, i.o.getWorldPosition(V()).distanceTo(this.g.vr!.head) / s); i.held = h; i.awake = false; const inv = h.quat.clone().invert(), hp = this.g.vr!.reachPos(h), p = this.g.e.inXR ? i.o.position.clone().sub(hp).applyQuaternion(inv) : V(); if (p.length() > i.r) p.setLength(i.r); this.off.set(i, { p, q: inv.multiply(i.o.quaternion) }); audio.play('grab', { pos: i.o.position, vol: .6, ref: 2 * s }); this.g.vr!.haptic(h.side, .5, 40); i.onGrab?.(h); }
  drop(i: Item, thrown = true) { const h = i.held; if (!h) return; i.held = null; i.vel.copy(thrown ? h.vel : V()); i.awake = !i.fixed; i.dirty = true; i.onDrop?.(h); }
  heldBy(h: Hand) { return this.items.find(i => i.held === h) ?? null; }
  update(dt: number) {
    const g = this.g;
    if (!g.isVr) { for (const [id, a] of this.to) { const o = this.items[id]?.o; if (!o) continue; const k = damp(20, dt); if (o.position.distanceTo(_v.set(a[1], a[2], a[3])) > 6) o.position.copy(_v); o.position.lerp(_v, k); o.quaternion.slerp(_q.set(a[4], a[5], a[6], a[7]).normalize(), k); } return; }
    for (const h of g.vr!.hands) {
      if (!h.active) continue; const held = this.heldBy(h);
      if (held) { if (!h.grip) this.drop(held); } else if (this.allow(h)) { const n = this.find(h); if (n !== this.hoverT[h.side]) { this.hoverT[h.side] = n; if (n && g.e.inXR) g.vr!.haptic(h.side, .15, 15); } if (n && h.gripDown) this.grab(n, h); if (!g.e.inXR && h.side === 1) g.hud.prompt(n ? 'Linke Maustaste halten: greifen' : ''); }
    }
    for (const i of this.items) {
      if (i.held) { const f = this.off.get(i)!, h = i.held; if (i.hold) i.hold(i, h, dt); else { i.o.position.copy(f.p).applyQuaternion(h.quat).add(h.pos); if (i.upright && !g.e.inXR) i.o.quaternion.slerp(_q.identity(), damp(10, dt)); else i.o.quaternion.copy(h.quat).multiply(f.q); } i.dirty = true; }
      else if (i.awake) { const v = i.vel, off = i.pr, p = i.o.position; p.y += 0; const hit = g.world.ball(p, v, off, dt, this.gravity); if (hit > 1 * g.vr!.scale ** .5) { audio.play('drop', { pos: p, vol: Math.min(.7, hit * .15), ref: 2 * g.vr!.scale }); i.onHit?.(hit); } if (v.length() > .3) i.o.rotateX(dt * Math.min(5, v.length() * 1.5)); i.dirty = true; if (hit > 0 && v.length() < .25 * g.vr!.scale ** .5) { i.awake = false; if (i.upright) { const y = new THREE.Euler().setFromQuaternion(i.o.quaternion, 'YXZ').y; i.o.quaternion.setFromEuler(new THREE.Euler(0, y, 0)); } } }
    }
  }
  /** In netTick aufrufen */
  net(all = false) { if (!this.g.isVr) return; const d = this.items.filter(i => i.dirty || all).map(i => { i.dirty = false; const p = i.o.position, q = i.o.quaternion; return [i.id, r3(p.x), r3(p.y), r3(p.z), r3(q.x), r3(q.y), r3(q.z), r3(q.w)]; }); if (d.length) this.g.send('it', d); }
}
const _v = V(), _q = new THREE.Quaternion();
