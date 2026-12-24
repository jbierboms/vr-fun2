import * as THREE from 'three';
import { Engine } from './core/engine'; import { spawn, bake, disposeTree } from './core/assets'; import { Humanoid } from './core/avatar'; import { label, Panel } from './core/panel'; import { VrPlayer } from './core/vrplayer'; import { audio } from './core/audio'; import { V, damp } from './core/util'; import type { Player } from './core/net'; import { GAMES } from './games';
const ICON: Record<string, [string, number]> = { statue: ['statue', .55], zimmer: ['ghost', 1.3], hand: ['flag', .45], riese: ['house_a', .24], einbruch: ['safe', .6], dungeon: ['chest', .75], mensch: ['guest_5', .55], duell: ['mage_1', .55], falke: ['drone', .8] };
const CHARS = ['guest_1', 'guest_2', 'hero', 'guest_4', 'guest_5', 'guest_6', 'wichtel'];
/** Schwebende Insel mit einem Sockel pro Spiel. Dient als Lobby und Hintergrund. */
export class Lobby3D {
  g = new THREE.Group(); private icons: { o: THREE.Object3D; id: string }[] = []; private chars = new Map<string, Humanoid>(); private a = 0; vr: VrPlayer | null = null; panel = new Panel(2.6, 1.7, 1100); private beam: THREE.Mesh; onPick = (_: string) => {}; selected = ''; clouds: THREE.Object3D[] = [];
  constructor(private e: Engine) {
    e.scene.add(this.g); e.mood({ top: '#4aa3d8', bottom: '#d9f1f7', fog: [30, 90], sun: 2.4, amb: 1.6, shadow: 9 });
    const s = new THREE.Group(); this.g.add(s); spawn('island', s); GAMES.forEach((g, i) => { const a = -Math.PI / 2 + (i - (GAMES.length - 1) / 2) * (3.4 / GAMES.length), x = Math.cos(a) * 4.3, z = Math.sin(a) * 4.3; spawn('pedestal', s, x, 0, z, 0, .8); const [m, k] = ICON[g.id]; const o = spawn(m, this.g, x, .78, z, Math.atan2(-x, -z), k); this.icons.push({ o, id: g.id }); });
    for (const [n, x, z, k] of [['tree', 5, 2.4, 1.1], ['tree', -5, 2.2, 1], ['pine', -5.5, .4, 1], ['pine', 5.6, .3, .9], ['bush', 4.2, 3.6, 1], ['rock', -4, 3.8, .8], ['pine', 3.2, 4.7, .8]] as const) spawn(n, s, x, 0, z, x, k); bake(s);
    for (let i = 0; i < 9; i++) { const c = spawn('cloud', this.g, Math.cos(i * 2.4) * (16 + i * 2), -4 + (i * 37 % 9), Math.sin(i * 2.4) * (16 + i * 2), i, 1.6 + i % 3); this.clouds.push(c); }
    this.panel.mesh.position.set(0, 1.75, -2.6); this.panel.mesh.visible = false; this.g.add(this.panel.mesh); this.beam = new THREE.Mesh(new THREE.BoxGeometry(.006, .006, 1), new THREE.MeshBasicMaterial({ color: '#7df3ff' })); this.beam.visible = false; this.g.add(this.beam);
  }
  players(ps: Player[], me: string) { const ids = new Set(ps.map(p => p.id)); for (const [id, h] of this.chars) if (!ids.has(id)) { h.o.removeFromParent(); this.chars.delete(id); }
    ps.forEach((p, i) => { let h = this.chars.get(p.id); if (!h) { h = new Humanoid(CHARS[i % CHARS.length], this.g); if (h.name === 'hero' || h.name === 'wichtel') h.o.scale.setScalar(1.5); h.gesture('wave'); this.chars.set(p.id, h); const l = label(p.name, .26); l.position.y = 2.15 / h.o.scale.y; l.scale.divideScalar(h.o.scale.x); h.o.add(l); } const x = (i - (ps.length - 1) / 2) * 1.3; h.o.position.set(x, 0, .4 + Math.abs(x) * .2); h.o.visible = !(p.id === me && this.e.inXR); }); }
  update(dt: number) {
    const t = this.e.time; for (const { o, id } of this.icons) { const on = id === this.selected; o.position.y += ((on ? 1.05 + Math.sin(t * 3) * .08 : .76) - o.position.y) * damp(8, dt); if (on) o.rotation.y += dt * 1.2; }
    this.clouds.forEach((c, i) => { c.position.x += dt * .15 * (1 + i % 3); if (c.position.x > 45) c.position.x = -45; });
    for (const h of this.chars.values()) { if (h.g === 'wave' && h.gt > 2.5) h.gesture('none'); else if (h.g === 'none' && Math.random() < dt * .12) h.gesture(Math.random() < .5 ? 'dance' : 'wave'); else if (h.g === 'dance' && h.gt > 4) h.gesture('none'); h.update(dt, 0); }
    if (this.e.inXR) {
      if (!this.vr) { this.vr = new VrPlayer(this.e, { bounds: p => { const l = Math.hypot(p.x, p.z); if (l > 3.4) p.multiplyScalar(3.4 / l); } }); this.vr.place(0, 0, .6); }
      this.vr.update(dt); this.panel.mesh.visible = true; this.beam.visible = false; const h = this.vr.hands[1].active ? this.vr.hands[1] : this.vr.hands[0], y = this.vr.ray(h), r = this.panel.hit(y.o, y.d); if (r) { this.beam.visible = true; this.beam.position.copy(y.o).lerp(r.p, .5); this.beam.scale.z = y.o.distanceTo(r.p); this.beam.lookAt(r.p); if ((h.trigDown || h.gripDown) && r.id) { audio.play('click'); this.onPick(r.id); } }
    } else { if (this.vr) { this.vr.dispose(); this.vr = null; } this.panel.mesh.visible = this.beam.visible = false; this.a = Math.sin(t * .12) * .35; this.e.camera.position.set(Math.sin(this.a) * 10.5, 4.6, Math.cos(this.a) * 10.5); this.e.camera.lookAt(V(-1.2, .2, -.6)); }
  }
  dispose() { this.vr?.dispose(); this.vr = null; disposeTree(this.g); }
}
