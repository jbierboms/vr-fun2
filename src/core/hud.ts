import * as THREE from 'three';
import { Panel } from './panel'; import { V, damp } from './util'; import type { VrPlayer } from './vrplayer';
export const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
export const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** Anzeige: HTML am Bildschirm, im Headset eine Tafel ueber der linken Hand und Einblendungen vor dem Blick. */
export class Hud {
  private wrist = new Panel(.26, .16, 520); private toastP = new Panel(1.1, .3, 880, false, true); private fade: THREE.Mesh; private toastT = 0; private goal = ''; private time = ''; private stat = ''; private lastToast = ''; private fadeV = 0; private fadeTo = 0;
  constructor(private scene: THREE.Object3D, private cam: THREE.Object3D, private vr: () => VrPlayer | null, private xr: () => boolean) {
    this.wrist.mesh.visible = this.toastP.mesh.visible = false; scene.add(this.wrist.mesh, this.toastP.mesh); this.fade = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthTest: false, fog: false })); this.fade.renderOrder = 998; this.fade.position.z = -.3; this.fade.visible = false; cam.add(this.fade);
  }
  frozen = false;
  set(goal?: string, stat?: string) { if (this.frozen) return; if (goal !== undefined && goal !== this.goal) { this.goal = goal; $('#goal').innerHTML = esc(goal).replace(/\n/g, '<br>'); } if (stat !== undefined && stat !== this.stat) { this.stat = stat; $('#stat').innerHTML = esc(stat).replace(/\n/g, '<br>'); } }
  timer(t: string) { if (t !== this.time) { this.time = t; $('#timer').textContent = t; } }
  toast(t: string, sec = 2.6) { this.lastToast = t; this.toastT = sec; const e = $('#toast'); e.textContent = t; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); e.style.animationDuration = sec + 's'; }
  prompt(t: string) { const e = $('#prompt'); if (e.textContent !== t) { e.textContent = t; e.style.display = t ? 'block' : 'none'; } }
  crosshair(on: boolean) { $('#cross').style.display = on ? 'block' : 'none'; }
  black(v: number) { this.fadeTo = v; }
  update(dt: number) {
    const v = this.vr(), xr = this.xr(); this.toastT -= dt; this.fadeV += (this.fadeTo - this.fadeV) * damp(9, dt); this.fade.visible = this.fadeV > .01; (this.fade.material as THREE.MeshBasicMaterial).opacity = this.fadeV;
    this.wrist.mesh.visible = xr && !!v && v.hands[0].active; this.toastP.mesh.visible = xr && !!v && this.toastT > 0; if (!xr || !v) return; const s = v.scale;
    const m = this.wrist.mesh, h = v.hands[0]; m.scale.setScalar(s); m.position.copy(h.pos).add(V(0, .15 * s, 0)); m.lookAt(v.head);
    this.wrist.draw(this.goal + this.time + this.stat, () => { this.wrist.bg(); this.wrist.text(this.time, 492, 22, 46, '#f5c84c', 'right', 800); const y = this.wrist.text(this.goal, 26, 26, 30, '#fff', 'left', 700, this.time ? 350 : 460); this.wrist.text(this.stat, 26, Math.max(y + 8, 150), 27, '#9ad3ea', 'left', 700, 470); });
    const t = this.toastP.mesh; if (t.visible) { const p = v.head.clone().addScaledVector(v.fwd(), 1.6 * s).add(V(0, .16 * s, 0)); if (t.position.distanceTo(p) > 3 * s) t.position.copy(p); t.position.lerp(p, damp(7, dt)); t.scale.setScalar(s); t.lookAt(v.head); this.toastP.draw(this.lastToast, () => { this.toastP.bg('rgba(35,38,58,.85)', 40); const n = this.lastToast.length; this.toastP.text(this.lastToast, 440, n > 80 ? 30 : n > 38 ? 58 : 92, n > 80 ? 44 : 50, '#fff', 'center', 800, 820); }); }
  }
  clear() { this.frozen = false; this.set('', ''); this.timer(''); this.prompt(''); this.crosshair(false); this.black(0); this.toastT = 0; $('#toast').classList.remove('show'); $('#gameui').innerHTML = ''; }
  dispose() { this.clear(); this.wrist.mesh.removeFromParent(); this.toastP.mesh.removeFromParent(); this.fade.removeFromParent(); }
}
