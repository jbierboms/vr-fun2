import * as THREE from 'three';
import { Engine } from './engine'; import { World, Body } from './physics'; import { input } from './input'; import { V, clamp, damp, r3 } from './util'; import { audio } from './audio';
export interface PcOpt { third?: boolean; speed?: number; jump?: number; r?: number; h?: number; eye?: number; dist?: number; gravity?: number; step?: string; sprint?: number }
/** Spieler am PC: Ego- oder Verfolgerkamera mit einfacher Physik. */
export class PcPlayer implements Body {
  pos = V(); vel = V(); r: number; h: number; ground = true; on: Body['on'] = null; yaw = 0; pitch = 0; face = 0; canMove = true; canLook = true; speedMul = 1; anim = 0; o: Required<PcOpt>; private dist: number; private stepT = 0; private coyote = 0; private eyeY = 0; landed = 0; jumped = false; shake = 0;
  constructor(public e: Engine, public world: World, o: PcOpt = {}) { this.o = { third: false, speed: 3.6, jump: 0, r: .3, h: 1.7, eye: 1.6, dist: 5, gravity: 18, step: 'step', sprint: 1.4, ...o }; this.r = this.o.r; this.h = this.o.h; this.dist = this.o.dist; }
  place(x: number, y: number, z: number, yaw = 0) { this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = this.face = yaw; this.pitch = this.o.third ? -.35 : 0; this.eyeY = y; }
  update(dt: number) {
    const o = this.o, locked = input.locked || (window as any).__test, look = input.look; if (look) { look.used = true; if (this.canLook) { this.yaw += look.yaw; this.pitch = clamp(look.pitch, -1.45, 1.45); } } else if (locked && this.canLook) { this.yaw -= input.mx * .0022 * input.sens; this.pitch = clamp(this.pitch - input.my * .0022 * input.sens, -1.45, o.third ? .6 : 1.45); }
    const a = this.canMove ? input.axis() : { x: 0, y: 0 }, l = Math.hypot(a.x, a.y), sp = o.speed * this.speedMul * (input.is('ShiftLeft') ? o.sprint : 1), d = V(a.x, 0, -a.y); if (l) d.divideScalar(l).multiplyScalar(sp).applyAxisAngle(_y, this.yaw);
    const k = damp(this.ground ? 14 : 5, dt); this.vel.x += (d.x - this.vel.x) * k; this.vel.z += (d.z - this.vel.z) * k; this.coyote = this.ground ? .1 : this.coyote - dt; this.jumped = false;
    if (o.jump && this.canMove && this.coyote > 0 && input.pressed('Space')) { this.vel.y = o.jump; this.coyote = 0; this.ground = false; this.jumped = true; audio.play('jump', { vol: .4 }); }
    if (o.jump && this.vel.y > 2 && !input.is('Space')) this.vel.y -= o.gravity * dt; this.vel.y -= o.gravity * dt; const vy = this.vel.y, was = this.ground; this.world.move(this, dt); this.landed = !was && this.ground ? -vy : 0; if (this.landed > 4) audio.play('land', { vol: .5 });
    this.anim = Math.hypot(this.vel.x, this.vel.z); if (o.third) { if (l) { const t = Math.atan2(d.x, d.z); this.face += Math.atan2(Math.sin(t - this.face), Math.cos(t - this.face)) * damp(14, dt); } } else this.face = this.yaw + Math.PI;
    if (this.ground && this.anim > .6) { this.stepT += this.anim * dt; if (this.stepT > (o.h > 1.2 ? 1.5 : 1)) { this.stepT = 0; audio.play(o.step, { vol: .25 }); } }
    this.camera(dt);
  }
  camera(dt: number) {
    const c = this.e.camera, o = this.o; this.e.rig.position.set(0, 0, 0); this.e.rig.rotation.set(0, 0, 0); c.quaternion.setFromEuler(_e.set(this.pitch, this.yaw, 0)); this.eyeY += (this.pos.y - this.eyeY) * damp(18, dt); if (Math.abs(this.eyeY - this.pos.y) > 1.5) this.eyeY = this.pos.y;
    const p = V(this.pos.x, this.eyeY + o.eye, this.pos.z);
    if (o.third) { const b = V(0, 0, 1).applyQuaternion(c.quaternion), m = Math.max(.6, this.world.ray(p, b, o.dist + .3) - .3); this.dist = m < this.dist ? m : this.dist + (m - this.dist) * damp(5, dt); p.addScaledVector(b, this.dist); }
    if (this.shake > .01) { this.shake *= 1 - damp(6, dt); p.x += (Math.random() - .5) * this.shake * .15; p.y += (Math.random() - .5) * this.shake * .15; } c.position.copy(p);
  }
  dir(o = V()) { return o.set(0, 0, -1).applyEuler(_e.set(this.pitch, this.yaw, 0)); }
  net() { return [r3(this.pos.x), r3(this.pos.y), r3(this.pos.z), r3(this.face), r3(this.anim), +!this.ground, r3(this.pitch)]; }
}
const _y = V(0, 1, 0), _e = new THREE.Euler(0, 0, 0, 'YXZ');
