import * as THREE from 'three';
import type { Engine } from './engine'; import { Hand } from './vrplayer'; import { input } from './input'; import { V, angDiff } from './util';
/** Tastenbelegung der PC-Rolle im Headset. [Hand, Knopf, Tasten] */
const MAP: [0 | 1, number, string[]][] = [[1, 0, ['M0']], [1, 1, ['KeyE']], [0, 1, ['KeyE']], [0, 0, ['ShiftLeft', 'M2']], [1, 4, ['Space']], [1, 5, ['KeyF', 'KeyQ']]];
export const XRKEYS = 'Linker Stick: laufen · Rechter Stick: drehen\nTrigger rechts: schießen · links: rennen, zoomen\nGreiftaste: nehmen und benutzen\nA: springen · B: F und Q · X: Gesten 1–4';
/** Tastennamen in Hinweisen durch Controllertasten ersetzen */
export const xrKeys = (t: string) => t.replace(/Linke Maustaste|\bKlick\b/g, 'Trigger rechts').replace(/Rechte Maustaste/g, 'Trigger links').replace(/Leertaste/g, 'A').replace(/Umschalt/g, 'Trigger links').replace(/\bE(?= halten|:)/g, 'Greiftaste').replace(/\b[QF](?=:)/g, 'B').replace(/1 trinken, 2 reden, 3 tanzen, 4 winken/g, 'X wechselt sie durch');
/** PC-Rolle im Headset (z. B. nach dem Rollentausch): Controller speisen input, die Spielkamera bestimmt, wo der Kopf steht. */
export class XrPc {
  hands: [Hand, Hand] = [new Hand(0), new Hand(1)]; head = V(); quat = new THREE.Quaternion(); scale = 1; private wait = 3; private yaw = 0; private pitch = 0; private off = 0; private anchor = V(); private lp = V(); private lq = new THREE.Quaternion(); private snap = false; private digit = 0; private x = false; private held = new Set<string>(); private armed = false;
  constructor(private e: Engine) { e.rig.scale.setScalar(1); }
  fwd(o = V()) { return o.set(0, 0, -1).applyQuaternion(this.quat); }
  ray(h: Hand) { return { o: h.aimP.clone(), d: h.dir() }; }
  /** Vor dem Spielschritt: Kopfdrehung und Controller an input uebergeben */
  before() {
    const e = this.e, c = e.camera; if (e.xrFrames < 5 || this.wait > 0) { this.wait--; return; }
    this.lp.copy(c.position); this.lq.copy(c.quaternion); const r = _e.setFromQuaternion(this.lq, 'YXZ'), first = !this.on; if (first) { this.on = true; this.anchor.copy(this.lp); this.yaw = r.y; }
    input.look = { yaw: first ? 0 : angDiff(this.yaw, r.y), pitch: r.x, used: false }; this.yaw = r.y; this.pitch = r.x;
    const down = new Set<string>(); let any = false; input.stick.x = input.stick.y = 0; for (const h of this.hands) h.active = false;
    e.sources.forEach((s, i) => {
      const gp = s?.gamepad; if (!s || s.handedness === 'none' || !gp) return; const si = s.handedness === 'right' ? 1 : 0, h = this.hands[si], b = gp.buttons, is = (k: number) => !!b[k] && (b[k].pressed || b[k].value > .5), ax = gp.axes[2] ?? gp.axes[0] ?? 0, ay = gp.axes[3] ?? gp.axes[1] ?? 0; any ||= is(0) || is(1);
      e.grips[i].updateWorldMatrix(true, false); e.grips[i].matrixWorld.decompose(h.pos, h.quat, _s); e.rays[i].updateWorldMatrix(true, false); e.rays[i].getWorldQuaternion(h.aimQ); e.rays[i].getWorldPosition(h.aimP); h.active = true; if (this.armed) h.buttons(is(1), is(0));
      for (const [side, k, keys] of MAP) if (side === si && is(k)) keys.forEach(q => down.add(q));
      if (si === 0) { if (Math.hypot(ax, ay) > .15) { input.stick.x = ax; input.stick.y = -ay; } const x = is(4); if (x && !this.x) { this.digit = this.digit % 4 + 1; input.press('Digit' + this.digit); } this.x = x; }
      else { if (Math.abs(ax) > .6 && !this.snap) { this.snap = true; input.look!.yaw -= Math.sign(ax) * Math.PI / 6; } if (Math.abs(ax) < .3) this.snap = false; }
    });
    // Der Druck auf "Rollen tauschen" soll in der neuen Runde nichts ausloesen
    if (!this.armed) { if (!any) this.armed = true; return; }
    for (const k of down) if (!this.held.has(k)) input.hold(k, true); for (const k of this.held) if (!down.has(k)) input.hold(k, false); this.held = down;
  }
  private on = false;
  /** Nach dem Spielschritt: Rig so stellen, dass der Kopf an der Spielkamera sitzt. Kopfbewegungen bleiben frei. */
  after() {
    if (!this.on) return; const c = this.e.camera, g = this.e.rig, y = _e.setFromQuaternion(c.quaternion, 'YXZ').y, d = angDiff(this.off + this.yaw, y); if (input.look?.used || Math.abs(d) > .5) this.off += d;
    g.scale.setScalar(1); g.rotation.set(0, this.off, 0); g.position.copy(c.position).sub(_v.copy(this.anchor).applyAxisAngle(_y, this.off)); c.position.copy(this.lp); c.quaternion.copy(this.lq); g.updateMatrixWorld(true); c.getWorldPosition(this.head); c.getWorldQuaternion(this.quat);
  }
  dispose() { for (const k of this.held) input.hold(k, false); input.stick.x = input.stick.y = 0; input.look = null; const g = this.e.rig; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.updateMatrixWorld(true); }
}
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _v = V(), _s = V(), _y = V(0, 1, 0);
