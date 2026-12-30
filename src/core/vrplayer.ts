import * as THREE from 'three';
import { Engine } from './engine'; import { spawn, part } from './assets'; import { input } from './input'; import { World } from './physics'; import { V, clamp, damp, vArr, qArr, r3 } from './util'; import { audio } from './audio';

export class Hand {
  pos = V(); quat = new THREE.Quaternion(); vel = V(); grip = false; trig = false; gripDown = false; gripUp = false; trigDown = false; trigUp = false; aDown = false; active = false;
  model: THREE.Object3D; visible = true; private f: THREE.Object3D[] = []; private g: THREE.Object3D[] = []; private curl = 0; private point = 0; private hist: { p: THREE.Vector3; t: number }[] = []; prev = V();
  /** Emulation am PC */ reach = .55; held = 0; roll = 0;
  constructor(public side: 0 | 1) { this.model = makeHand(side); for (let i = 0; i < 4; i++) { this.f.push(part(this.model, 'f' + i)); this.g.push(part(this.model, 'g' + i)); } }
  /** Blickrichtung des Fingers (Zeigerichtung) */
  aimQ = new THREE.Quaternion(); aimP = V();
  dir(o = V()) { return o.set(0, 0, -1).applyQuaternion(this.aimQ); }
  /** Haelt ein Objekt in Zeigerichtung (Taschenlampe, Staubsauger ...) */
  hold(o: THREE.Object3D) { o.position.copy(this.pos); o.quaternion.copy(this.aimQ); }
  buttons(grip: boolean, trig: boolean, a = false, pa = false) { this.gripDown = grip && !this.grip; this.gripUp = !grip && this.grip; this.trigDown = trig && !this.trig; this.trigUp = !trig && this.trig; this.grip = grip; this.trig = trig; this.aDown = a && !pa; }
  track(dt: number, t: number) { this.hist.push({ p: this.pos.clone(), t }); while (this.hist.length > 2 && this.hist[0].t < t - .1) this.hist.shift(); const a = this.hist[0], b = this.hist.at(-1)!; if (b.t - a.t > .001) this.vel.copy(b.p).sub(a.p).divideScalar(b.t - a.t); 
    this.curl += ((this.grip ? 1 : .12) - this.curl) * damp(22, dt); this.point += ((this.trig ? 1 : .08) - this.point) * damp(22, dt); curlHand(this.f, this.g, this.curl, Math.max(this.point, 0)); }
}
export function makeHand(side: 0 | 1) { const h = spawn('hand'); const g = new THREE.Group(); if (side === 0) h.scale.x = -1; g.add(h); return g; }
export function curlHand(f: THREE.Object3D[], g: THREE.Object3D[], c: number, index: number) { for (let i = 0; i < 4; i++) { const k = i === 0 ? index : c; f[i].rotation.z = -1.35 * k; g[i].rotation.z = -1.6 * k; } }

export interface VrOpt { scale?: number; speed?: number; world?: World; radius?: number; bounds?: (p: THREE.Vector3) => void; reach?: number; eye?: number; hideHands?: boolean; move?: boolean }
/** Spieler in der VR-Rolle: echtes Headset oder Emulation mit Maus und Tastatur. */
export class VrPlayer {
  hands: [Hand, Hand] = [new Hand(0), new Hand(1)]; head = V(); quat = new THREE.Quaternion(); yaw = 0; pitch = 0; scale: number; speed: number; world?: World; radius: number; canMove = true; private eye: number; private reach: number; private crouch = 0;
  private grips: THREE.Object3D[]; private rays: THREE.Object3D[]; private src: (XRInputSource | null)[]; private snap = false; private aim: THREE.Line; private tp: THREE.Vector3 | null = null; private pa = [false, false]; moved = 0; floor = 0; aimTargets: THREE.Object3D[] = []; private rc = new THREE.Raycaster();
  constructor(public e: Engine, public o: VrOpt = {}) {
    this.scale = o.scale ?? 1; this.speed = o.speed ?? 2.2; this.world = o.world; this.radius = o.radius ?? .25; this.eye = o.eye ?? 1.65; this.reach = o.reach ?? 1.1; this.canMove = o.move !== false;
    e.rig.scale.setScalar(this.scale); for (const h of this.hands) { h.model.scale.setScalar(this.scale); e.scene.add(h.model); }
    this.grips = e.grips; this.rays = e.rays; this.src = e.sources;
    this.aim = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V()]), new THREE.LineBasicMaterial({ color: '#7df3ff' })); this.aim.visible = false; this.aim.frustumCulled = false; e.scene.add(this.aim);
  }
  /** Stellt den Spieler so hin, dass der Kopf ueber (x,z) steht und nach yaw schaut (0 = -Z). */
  place(x: number, y: number, z: number, yaw = 0) {
    this.spot = [x, y, z, yaw];
    const r = this.e.rig; this.floor = y;
    if (this.e.inXR) { const c = this.e.camera; const f = V(0, 0, -1).applyQuaternion(c.quaternion); const hy = Math.atan2(-f.x, -f.z); r.rotation.y = yaw - hy; const o = V(c.position.x, 0, c.position.z).multiplyScalar(this.scale).applyAxisAngle(V(0, 1, 0), r.rotation.y); r.position.set(x - o.x, y, z - o.z); }
    else { r.rotation.y = 0; this.yaw = yaw; this.pitch = 0; r.position.set(x, y, z); }
    r.updateMatrixWorld(true); this.sync();
  }
  /** Bei laufender Sitzung ist die Kopfpose erst nach dem naechsten Bild gueltig */ private fresh = 3; private seen = [false, false];
  private spot: [number, number, number, number] = [0, 0, 0, 0];
  private sync() { const c = this.e.camera; if (!this.e.inXR) { c.position.set(0, this.eye - this.crouch, 0); c.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ')); } c.updateWorldMatrix(true, false); c.getWorldPosition(this.head); c.getWorldQuaternion(this.quat); }
  fwd(o = V()) { return o.set(0, 0, -1).applyQuaternion(this.quat); }
  /** Zeigestrahl: im Headset aus der Hand, am PC durchs Fadenkreuz */
  ray(h: Hand) { return this.e.inXR ? { o: h.aimP.clone(), d: h.dir() } : { o: this.head.clone(), d: this.fwd() }; }
  /** Nur Emulation: Spiele koennen die Greifweite vorgeben (z. B. Ebene eines Rads) */
  aimDist: ((o: THREE.Vector3, d: THREE.Vector3) => number | null) | null = null;
  /** Wo die Hand beim Zugreifen landet */
  reachPos(h: Hand) { return this.e.inXR || !h.grip ? h.pos.clone() : this.head.clone().addScaledVector(this.fwd(), h.held * this.scale); }
  haptic(i: number, a = .5, ms = 40) { const s = this.src.find(q => q?.handedness === (i ? 'right' : 'left')); void (s?.gamepad as any)?.hapticActuators?.[0]?.pulse?.(a, ms)?.catch?.(() => {}); }
  update(dt: number) {
    const e = this.e, rig = e.rig, xr = e.inXR; let mx = 0, mz = 0; this.moved = 0;
    if (xr) {
      const fresh = e.xrFrames < 5 || this.fresh > 0; this.fresh--; if (fresh) this.place(...this.spot); this.sync();
      for (const h of this.hands) h.active = false;
      this.src.forEach((s, i) => {
        if (!s || s.handedness === 'none') return; const si = s.handedness === 'right' ? 1 : 0, h = this.hands[si], g = this.grips[i], gp = s.gamepad; if (!gp) return; h.active = true;
        g.updateWorldMatrix(true, false); g.matrixWorld.decompose(h.pos, h.quat, _s); this.rays[i].updateWorldMatrix(true, false); this.rays[i].getWorldQuaternion(h.aimQ); this.rays[i].getWorldPosition(h.aimP); const b = gp.buttons; h.buttons(!!b[1] && b[1].value > .5, !!b[0] && b[0].value > .5, !!b[4]?.pressed, this.pa[si]); /* noch gedrueckt vom Menue: kein neuer Druck */ if (!this.seen[si]) h.gripDown = h.trigDown = h.aDown = false; this.seen[si] = true; this.pa[si] = !!b[4]?.pressed;
        const ax = gp.axes[2] ?? gp.axes[0] ?? 0, ay = gp.axes[3] ?? gp.axes[1] ?? 0;
        if (si === 0) { if (Math.hypot(ax, ay) > .15 && !settings.teleport) { mx = ax; mz = ay; } }
        else { if (Math.abs(ax) > .6 && !this.snap) { this.snap = true; this.turn(-Math.sign(ax) * Math.PI / 6); } if (Math.hypot(ax, ay) < .3) this.snap = false; this.teleport(h, ay); }
      });
    } else {
      const locked = input.locked || (window as any).__test; if (locked) { this.yaw -= input.mx * .0022 * input.sens; this.pitch = clamp(this.pitch - input.my * .0022 * input.sens, -1.5, 1.5); }
      const a = input.axis(); mx = a.x; mz = -a.y; const cr = input.is('KeyC') ? .75 : 0; this.crouch += (cr - this.crouch) * damp(12, dt); this.sync();
      const q = this.quat, right = V(1, 0, 0).applyQuaternion(q), up = V(0, 1, 0).applyQuaternion(q), f = this.fwd();
      for (const h of this.hands) {
        const b = h.side ? 'M0' : 'M2', on = input.is(b) || input.pressed(b), s = this.scale; if (on && !h.grip) { let d = this.reach; if (this.aimTargets.length) { this.rc.set(this.head, f); this.rc.far = this.reach * s; const r = this.rc.intersectObjects(this.aimTargets, true)[0]; if (r) d = r.distance / s; } if (this.world) d = Math.min(d, this.world.ray(this.head, f, this.reach * s) / s); const ad = this.aimDist?.(this.head, f); if (ad) d = ad / s; h.held = clamp(d, .25, this.reach); }
        h.buttons(on, on, input.pressed('KeyX') && h.side === 1); if (on) { h.held = clamp(h.held - input.wheel * .06, .22, this.reach); h.roll += (+input.is('KeyQ') - +input.is('KeyE')) * dt * 2.2; } else h.roll *= 1 - damp(8, dt);
        const rest = this.head.clone().addScaledVector(f, .5 * s).addScaledVector(right, (h.side ? .26 : -.26) * s).addScaledVector(up, -.25 * s), tgt = on ? this.head.clone().addScaledVector(f, h.held * s) : rest;
        if (!h.active) { h.pos.copy(tgt); h.active = true; } if (!h.gripUp) h.pos.lerp(tgt, damp(on ? 26 : 14, dt)); h.aimQ.copy(q); h.quat.copy(q).multiply(_q.setFromAxisAngle(_x, Math.PI / 2)).premultiply(_q.setFromAxisAngle(f, h.roll));
      }
    }
    if (this.canMove && (mx || mz)) {
      const f = this.fwd(); const y = Math.atan2(-f.x, -f.z), l = Math.min(1, Math.hypot(mx, mz)), sp = this.speed * (!xr && input.is('ShiftLeft') ? 1.35 : 1), d = V(mx, 0, mz).normalize().multiplyScalar(l * sp * dt).applyAxisAngle(V(0, 1, 0), y); if (xr) this.slide(d); rig.position.add(d); this.moved = l * sp;
    }
    // Im Headset haelt nur auf, was auf Kopfhoehe ist: Ueber Tische beugen schiebt nicht weg. Am PC gilt der ganze Koerper.
    this.sync(); const p = V(this.head.x, this.floor, this.head.z), a = p.clone(); if (xr) { p.y = this.head.y - .1 * this.scale; this.world?.pushOut(p, .1 * this.scale, .2 * this.scale, 0); } else this.solve(p); rig.position.x += p.x - a.x; rig.position.z += p.z - a.z; this.sync();
    if (xr) this.src.forEach((s, i) => { if (!s || s.handedness === 'none') return; const h = this.hands[s.handedness === 'right' ? 1 : 0]; this.grips[i].updateWorldMatrix(true, false); this.grips[i].matrixWorld.decompose(h.pos, h.quat, _s); });
    for (const h of this.hands) { h.track(dt, e.time); h.model.position.copy(h.pos); h.model.quaternion.copy(h.quat); h.model.visible = h.active && h.visible && !this.o.hideHands; }
  }
  /** Schiebt den ganzen Koerper aus Hindernissen und in die erlaubte Flaeche */
  private solve(p: THREE.Vector3) { this.world?.pushOut(p, this.radius * Math.max(1, this.scale * .5), Math.max(.5, this.head.y - this.floor)); this.o.bounds?.(p); return p; }
  /** Laufen mit dem Stick: nie tiefer in ein Hindernis, aber immer wieder heraus, auch wenn man sich gerade darueber beugt */
  private slide(d: THREE.Vector3) { const h = V(this.head.x, this.floor, this.head.z), q = h.clone().add(d), a = this.solve(h.clone()), b = this.solve(q.clone()), l = d.length(); if (b.distanceTo(q) > a.distanceTo(h) + 1e-6) d.copy(b.sub(a)).clampLength(0, l); }
  turn(a: number) { const r = this.e.rig, h = V(this.head.x, r.position.y, this.head.z); r.position.sub(h).applyAxisAngle(V(0, 1, 0), a).add(h); r.rotation.y += a; r.updateMatrixWorld(true); }
  private teleport(h: Hand, ay: number) {
    if (!settings.teleport || !this.canMove) { this.aim.visible = false; return; }
    if (ay < -.6) { const d = h.dir(), v = d.clone().multiplyScalar(6 * this.scale), p = h.pos.clone(), pts = [p.clone()]; this.tp = null; for (let i = 0; i < 40; i++) { v.y -= 9.8 * .05 * this.scale; const n = p.clone().addScaledVector(v, .05), s = n.clone().sub(p), l = s.length(); if (this.world && this.world.ray(p, s.clone().divideScalar(l), l) < l && n.y > this.floor + .1) break; p.copy(n); pts.push(p.clone()); if (p.y <= this.floor) { p.y = this.floor; this.tp = p.clone(); break; } } this.aim.geometry.dispose(); this.aim.geometry = new THREE.BufferGeometry().setFromPoints(pts); this.aim.visible = true; }
    else if (this.aim.visible && ay > -.3) { this.aim.visible = false; if (this.tp) { this.solve(this.tp); this.e.rig.position.x += this.tp.x - this.head.x; this.e.rig.position.z += this.tp.z - this.head.z; audio.play('teleport', { vol: .4 }); this.e.rig.updateMatrixWorld(true); } this.tp = null; }
  }
  /** Netzformat: Kopf, linke Hand, rechte Hand, Griffbits */
  net() { const [l, r] = this.hands; return [...vArr(this.head), ...qArr(this.quat), ...vArr(l.pos), ...qArr(l.quat), ...vArr(r.pos), ...qArr(r.quat), +l.grip + 2 * +r.grip + 4 * +l.trig + 8 * +r.trig, r3(this.scale)]; }
  dispose() { for (const h of this.hands) h.model.removeFromParent(); this.aim.removeFromParent(); this.aim.geometry.dispose(); this.e.rig.scale.setScalar(1); this.e.rig.position.set(0, 0, 0); this.e.rig.rotation.set(0, 0, 0); }
}
export const settings = { teleport: localStorage.getItem('teleport') === '1' };
const _s = V(), _x = V(1, 0, 0), _q = new THREE.Quaternion();
