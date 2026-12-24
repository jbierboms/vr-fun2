import * as THREE from 'three';
import { spawn, part } from './assets'; import { makeHand, curlHand } from './vrplayer'; import { V, angDiff, damp, lerp } from './util';
export type Gesture = 'none' | 'wave' | 'drink' | 'dance' | 'talk' | 'point' | 'carry' | 'attack' | 'cover' | 'reach' | 'sneak' | 'fall' | 'use' | 'struggle' | 'cheer';
/** Figur mit prozeduraler Animation. */
export class Humanoid {
  o: THREE.Object3D; b: THREE.Object3D; head; aL; aR; lL; lR; ph = Math.random() * 6; g: Gesture = 'none'; gt = 0; private cur = [0, 0, 0, 0, 0, 0, 0, 0]; y0: number; air = false;
  constructor(public name: string, parent?: THREE.Object3D) { this.o = new THREE.Group(); this.b = spawn(name, this.o); this.head = part(this.b, 'head'); this.aL = part(this.b, 'arm_L'); this.aR = part(this.b, 'arm_R'); this.lL = part(this.b, 'leg_L'); this.lR = part(this.b, 'leg_R'); this.y0 = this.lL.position.y; parent?.add(this.o); }
  gesture(g: Gesture) { if (g !== this.g) { this.g = g; this.gt = 0; } }
  update(dt: number, speed: number, k = 12) {
    this.gt += dt; const s = Math.min(1, speed / 1.5), f = 2.2 + speed * 2.1 / Math.max(.6, this.y0 * 1.5); this.ph += dt * (s > .05 ? f * 2 : 1.5); const w = Math.sin(this.ph) * s, br = Math.sin(this.ph) * .03 * (1 - s), t = this.gt;
    // aLx aLz aRx aRz lL lR headX headY
    let T = [w * .8, .06 + br, -w * .8, -.06 - br, -w * .75, w * .75, 0, 0], bob = Math.abs(Math.cos(this.ph)) * .04 * s, lean = s * .08, sway = 0;
    if (this.air) { T[0] = T[2] = -2.4; T[4] = -.6; T[5] = .5; }
    switch (this.g) {
      case 'wave': T[2] = -2.7; T[3] = -.25 + Math.sin(t * 11) * .35; break;
      case 'drink': T[2] = -1.1 - 1 * Math.max(0, Math.sin(Math.min(t * 1.6, Math.PI))); T[3] = .25; T[6] = -.2 * Math.max(0, Math.sin(Math.min(t * 1.6, Math.PI))); break;
      case 'dance': T[0] = -1.5 + Math.sin(t * 7.7) * .9; T[2] = -1.5 - Math.sin(t * 7.7) * .9; T[4] = Math.sin(t * 7.7) * .25; T[5] = -T[4]; bob = Math.abs(Math.sin(t * 7.7)) * .08; sway = Math.sin(t * 3.85) * .2; break;
      case 'talk': T[2] = -.7 + Math.sin(t * 4) * .3; T[3] = -.2 + Math.sin(t * 2.7) * .2; T[0] = -.5 + Math.sin(t * 3.1 + 1) * .25; T[7] = Math.sin(t * 1.7) * .15; T[6] = Math.sin(t * 5) * .06; break;
      case 'point': T[2] = -1.5; break; case 'use': T[2] = -1.2 + Math.sin(t * 9) * .15; T[6] = .2; break;
      case 'carry': T[0] = T[2] = -2.9; T[1] = -.1; T[3] = .1; break; case 'cheer': T[0] = T[2] = -2.8 + Math.sin(t * 10) * .3; bob = Math.abs(Math.sin(t * 9)) * .12; break;
      case 'attack': { const q = Math.min(t / .75, 1); T[2] = q < .55 ? lerp(-.3, -2.9, q / .55) : lerp(-2.9, -.5, (q - .55) / .2); lean = q < .55 ? -.12 : .3; k = 30; break; }
      case 'cover': T[0] = T[2] = -2.1; T[1] = -.35; T[3] = .35; T[6] = .35; break;
      case 'reach': T[0] = T[2] = -1.55; T[1] = -.08; T[3] = .08; T[6] = -.1; lean = .22; break;
      case 'sneak': T[0] = T[2] = -.9; T[1] = .1; T[3] = -.1; lean = .3; T[6] = -.2; break;
      case 'struggle': T = [-2 + Math.sin(t * 23), .5, -2 + Math.cos(t * 21), -.5, Math.sin(t * 25) * .8, Math.cos(t * 25) * .8, 0, Math.sin(t * 15) * .4]; break;
      case 'fall': lean = -1.5 * Math.min(1, t * 2.5); T[0] = T[2] = -1; break;
    }
    const q = damp(k, dt); for (let i = 0; i < 8; i++) this.cur[i] += (T[i] - this.cur[i]) * q; const c = this.cur;
    this.aL.rotation.set(c[0], 0, c[1]); this.aR.rotation.set(c[2], 0, c[3]); this.lL.rotation.x = c[4]; this.lR.rotation.x = c[5]; this.head.rotation.set(c[6], c[7] + this.look, 0); this.b.position.y = bob; this.b.rotation.x += (lean - this.b.rotation.x) * q; this.b.rotation.z += (sway - this.b.rotation.z) * q;
  }
  look = 0;
}
/** Glaettet Netzpositionen: laeuft der letzten Meldung ~80 ms hinterher. */
export class Smooth {
  pos = V(); yaw = 0; a: number[] = []; private buf: { t: number; a: number[] }[] = []; fresh = true;
  push(a: number[], t: number) { if (this.fresh) { this.pos.set(a[0], a[1], a[2]); this.yaw = a[3]; this.fresh = false; } this.a = a; this.buf.push({ t, a }); if (this.buf.length > 12) this.buf.shift(); }
  step(t: number) {
    const b = this.buf; if (!b.length) return; const q = t - .1; let i = b.length - 1; while (i > 0 && b[i].t > q) i--; const x = b[i], y = b[Math.min(i + 1, b.length - 1)], f = y.t > x.t ? Math.min(1, Math.max(0, (q - x.t) / (y.t - x.t))) : 1;
    if (Math.hypot(y.a[0] - x.a[0], y.a[1] - x.a[1], y.a[2] - x.a[2]) > 4) this.pos.set(y.a[0], y.a[1], y.a[2]); else this.pos.set(lerp(x.a[0], y.a[0], f), lerp(x.a[1], y.a[1], f), lerp(x.a[2], y.a[2], f)); this.yaw = x.a[3] + angDiff(x.a[3], y.a[3]) * f;
  }
}
/** Darstellung des VR-Spielers bei den anderen: Kopf, Koerper und Haende. */
export class VrAvatar {
  o = new THREE.Group(); head: THREE.Object3D; body: THREE.Object3D; hands: THREE.Object3D[]; private f: THREE.Object3D[][]; private g: THREE.Object3D[][]; private to: number[] | null = null; private c = [0, 0, 0, 0]; hp = V(); hq = new THREE.Quaternion(); first = true; bits = 0;
  constructor(parent: THREE.Object3D, giant = false) { this.head = spawn(giant ? 'giant_head' : 'player_head', this.o); this.body = spawn(giant ? 'giant_body' : 'player_body', this.o); this.hands = [makeHand(0), makeHand(1)]; this.o.add(...this.hands); this.f = this.hands.map(h => [0, 1, 2, 3].map(i => part(h, 'f' + i))); this.g = this.hands.map(h => [0, 1, 2, 3].map(i => part(h, 'g' + i))); this.o.visible = false; parent.add(this.o); }
  set(a: number[]) { this.to = a; this.bits = a[21]; }
  update(dt: number) {
    const a = this.to; if (!a) return; this.o.visible = true; const k = this.first ? 1 : damp(18, dt), s = a[22]; this.first = false;
    this.hp.lerp(_v.set(a[0], a[1], a[2]), k); this.hq.slerp(_q.set(a[3], a[4], a[5], a[6]).normalize(), k); this.head.position.copy(this.hp); this.head.quaternion.copy(this.hq).multiply(_flip); this.head.scale.setScalar(s); this.body.position.copy(this.hp); const f = _v.set(0, 0, -1).applyQuaternion(this.hq); this.body.rotation.y = Math.atan2(f.x, f.z); this.body.scale.setScalar(s);
    for (let i = 0; i < 2; i++) { const j = 7 + i * 7, h = this.hands[i]; h.position.lerp(_v.set(a[j], a[j + 1], a[j + 2]), k); h.quaternion.slerp(_q.set(a[j + 3], a[j + 4], a[j + 5], a[j + 6]).normalize(), k); h.scale.setScalar(s); this.c[i] += (+!!(a[21] & (1 << i)) - this.c[i]) * k; this.c[i + 2] += (+!!(a[21] & (4 << i)) - this.c[i + 2]) * k; curlHand(this.f[i], this.g[i], this.c[i], this.c[i + 2]); }
  }
}
const _v = V(), _q = new THREE.Quaternion(), _flip = new THREE.Quaternion(0, 1, 0, 0);
