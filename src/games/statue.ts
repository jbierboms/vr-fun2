import * as THREE from 'three';
import { Game, Ctx, GameDef } from '../core/game'; import { spawn, slab, part } from '../core/assets'; import { Grab, Item } from '../core/grab'; import { Gesture, Humanoid } from '../core/avatar'; import { Panel } from '../core/panel'; import { audio, Loop } from '../core/audio'; import { input } from '../core/input'; import { V, shuffle, vArr, r3 } from '../core/util';
const POSES: Gesture[] = ['cover', 'reach', 'point', 'sneak'], NAMES = ['Weinen', 'Greifen', 'Zeigen', 'Anschleichen'];
interface St { shown: THREE.Vector3; yaw: number; seen: boolean; pose: number; h: Humanoid; tgt: number[] | null; moved: number; loop: Loop | null; was: boolean }

/** Steinblick: Statuen bewegen sich nur, wenn der Besucher nicht hinsieht. */
class Statue extends Game {
  grab = new Grab(this); st = new Map<string, St>(); door!: THREE.Object3D; code = ''; typed = ''; keypad = new Panel(.3, .44, 300); done = [false, false, false]; lamps: THREE.Mesh[] = []; slots: { p: THREE.Vector3; used: boolean }[] = []; light = new THREE.SpotLight('#fff0c8', 14, 24, .46, .6, 1); torch!: THREE.Object3D; dark = 0; cd = 15; seen = false; pose = 0; open = 0; lockPos = V(.35, 1.2, -10.65); doorBox!: ReturnType<Game['world']['box']>; grace = 8; flicker = 25;
  constructor(c: Ctx) {
    super(c); const r = this.rng, W = 8, D = 11, w = this.world, g = new THREE.Group();
    // --- Raum
    for (let x = -W + 1; x < W; x += 2) for (let z = -D + 1; z < D; z += 2) slab(1.98, .1, 1.98, ((x + z) / 2) & 1 ? '#5d6480' : '#79809c', g, x, -.05, z);
    const wall = (x: number, z: number, ww: number, d: number) => { slab(ww, 4.2, d, '#7a6f8e', g, x, 2.1, z); slab(ww + .06, .35, d + .06, '#4a4468', g, x, .17, z); slab(ww + .06, .16, d + .06, '#d8b25a', g, x, 3.5, z); w.box(x, 0, z, ww, 4.2, d); };
    wall(-W - .2, 0, .4, 2 * D + .8); wall(W + .2, 0, .4, 2 * D + .8); wall(0, D + .2, 2 * W, .4); wall(-W / 2 - .65, -D - .2, W - 1.3, .4); wall(W / 2 + .65, -D - .2, W - 1.3, .4); slab(2.7, .9, .4, '#7a6f8e', g, 0, 3.75, -D - .2); slab(3, .1, 4, '#8f9ad0', g, 0, -.05, -D - 2, true); w.box(0, -1, 0, 60, 1, 60);
    for (const [x, z] of [[-3.4, -5.5], [3.4, -5.5], [-3.4, 0], [3.4, 0], [-3.4, 5.5], [3.4, 5.5]]) { spawn('column', g, x, 0, z); w.box(x, 0, z, .8, 4, .8); }
    spawn('plinth', g, 0, 0, 1.6, 0, 1.6); spawn('skull', g, 0, 1.2, 1.7, .5, 1.5); w.box(0, 0, 1.6, 1.5, 2.6, 1.5); for (const s of [-1, 1]) { spawn('rope', g, 0, 0, 1.6 + s * 1.7); spawn('rope', g, s * 1.7, 0, 1.6, Math.PI / 2); }
    for (const [x, z] of [[-6.2, -9.6], [6.2, 9.6], [-6.2, 9.6]]) { spawn('bench', g, x, 0, z); w.box(x, 0, z, 1.5, .45, .45); }
    // --- Bilder, drei davon mit Zahl
    this.code = Array.from({ length: 3 }, () => 1 + Math.floor(r() * 9)).join(''); const spots = shuffle([[-W, -7, 1], [-W, 3.5, 1], [-W, 8, 1], [W, -8, -1], [W, 1.5, -1], [W, 6.5, -1], [-4.5, D, 0], [0, D, 0], [4.5, D, 0]], r);
    spots.forEach(([x, z, s], i) => { const ry = s === 0 ? Math.PI : s * Math.PI / 2, o = spawn('painting', i < 3 ? this.scene : g, x + s * .06, 1.45, z - (s === 0 ? .06 : 0), ry); if (i < 3) { const p = new Panel(1.1, .8, 330); p.draw('x', () => { p.bg(['#cf4a46', '#3fa7a0', '#e0a92e'][i], 4); p.text(this.code[i], 165, 60, 130, '#fff', 'center', 800); p.text(['I', 'II', 'III'][i], 165, 14, 40, '#fff', 'center', 800); }); p.mesh.position.set(0, .5, .06); o.add(p.mesh); } });
    this.bake(g);
    // --- Sicherungskasten
    const fz = -2.5; spawn('fusebox', this.scene, -W + .1, 1, fz, Math.PI / 2, 1.1); this.slots = [-.17, .17].map(k => ({ p: V(-W + .25, 1.38, fz + k), used: false }));
    // --- Zahlenfeld
    spawn('keypad', this.scene, W - .05, 1.15, -4, -Math.PI / 2); this.keypad.mesh.position.set(W - .1, 1.4, -4); this.keypad.mesh.rotation.y = -Math.PI / 2; this.scene.add(this.keypad.mesh); this.keypad.btns = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n, i) => ({ id: String(n), text: String(n), x: 18 + (i % 3) * 91, y: 120 + Math.floor(i / 3) * 80, w: 82, h: 72, color: '#5b6377' })); this.keypad.btns.push({ id: 'c', text: 'Löschen', x: 18, y: 362, w: 264, h: 60, color: '#cf4a46' });
    // --- Vasen auf Sockeln; unter einer liegt der Schluessel, zwei Sicherungen liegen offen
    const pl = shuffle([[-6.8, -9.2], [6.8, -9.4], [-6.6, 5.6], [6.6, 3.6], [-1.6, 7], [1.8, -3], [6.8, 8], [-6.6, 1.2]], r); const top = .82;
    pl.forEach(([x, z], i) => { const q = new THREE.Group(); spawn('plinth', q, x, 0, z, 0, 1.05); this.bake(q); w.box(x, 0, z, .95, top, .95); if (i < 5) { const v = spawn('vase', this.scene, x, top, z); this.grab.add(v, 'vase', { r: .34, pr: .02, upright: true, data: { c: .28 } }); } else if (i < 7) { const f = spawn('fuse', this.scene, x, top + .04, z, r() * 6, 1.5); f.rotation.z = Math.PI / 2; this.grab.add(f, 'fuse', { r: .16, pr: .05 }); } });
    const k = spawn('key', this.scene, pl[0][0], top + .03, pl[0][1], 0, 1.2); k.rotation.x = Math.PI / 2; this.grab.add(k, 'key', { r: .16, pr: .04 });
    // --- Tuer
    this.door = spawn('bigdoor', this.scene, 0, 0, -D + .02); this.doorBox = w.box(0, 0, -D, 1.9, 3, .5); for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a55' })); l.position.set(-.5 + i * .5, 3.18, -D + .36); this.scene.add(l); this.lamps.push(l); }
    // --- Licht und Rollen
    this.e.mood({ top: '#141a33', bottom: '#232b4d', fog: [14, 40], sun: this.isVr ? .8 : 1.2, sunColor: '#9fb4ff', sunDir: [.4, 1, .3], amb: this.isVr ? 1.15 : 1.9, ambSky: '#8fa2e0', ambGround: '#4b4468', shadow: 15 });
    this.scene.add(this.light, this.light.target); this.torch = spawn('flashlight', this.scene); this.loop('amb_museum', { vol: .55 }); const starts = shuffle([[-6.8, -7], [6.6, -6.4], [0, -8.6], [-6.8, 3.3]], r); this.timeLeft = 300;
    this.pcIds.forEach((id, i) => { const [x, z] = starts[i % 4]; const h = new Humanoid('statue', this.scene); h.gesture('cover'); this.st.set(id, { shown: V(x, 0, z), yaw: 0, seen: false, pose: 0, h, tgt: null, moved: 0, loop: this.isVr ? this.loop('stone_drag', { pos: V(x, 0, z), vol: 0, ref: 2.5 }) : null, was: false }); if (id === this.me) { this.makePc({ speed: 2.05 / Math.sqrt(this.pcIds.length), eye: 1.62, h: 1.9, r: .34, sprint: 1, step: 'step_stone' }).place(x, 0, z, Math.PI); h.o.visible = false; } });
    if (this.isVr) { const v = this.makeVr({ speed: 2.3, radius: .28 }); v.place(0, 0, 9, 0); this.grab.allow = h => h.side === 1; } this.showVr(); input.lock(true); this.hud.crosshair(!this.e.inXR);
    this.on('seen', d => { if (this.me !== d[0]) { const s = this.st.get(d[0]); if (s) s.seen = !!d[1]; return; } if (d[1] && !this.seen) { this.pc!.place(d[2], 0, d[4], this.pc!.yaw); this.pc!.vel.set(0, 0, 0); audio.play('thud', { vol: .3 }); } this.seen = !!d[1]; });
    this.on('done', (i: number) => { if (this.done[i]) return; this.done[i] = true; (this.lamps[i].material as THREE.MeshBasicMaterial).color.set('#8cff9a'); audio.play(['fuse', 'success', 'key'][i], { vol: .9 }); this.hud.toast(['Strom ist an!', 'Code stimmt!', 'Schlüssel steckt!'][i]); if (this.done.every(x => x)) { this.doorBox.on = false; audio.play('door_open', { pos: V(0, 1.5, -D), vol: 1, ref: 6 }); this.hud.toast('Die Tür geht auf! Raus hier!'); } });
    this.on('dark', () => { this.dark = 2; audio.play('lights_out', { vol: .7 }); }); this.on('askdark', () => { if (this.dark <= 0 && this.running) this.cast('dark'); }); this.on('caught', (id: string) => this.scare(id));
  }
  private scare(id: string) { const s = this.st.get(id); audio.play('scare', { vol: .9 }); if (s && this.vr) { const f = this.vr.fwd(); f.y = 0; f.normalize(); s.shown.copy(this.vr.head).addScaledVector(f, .75); s.shown.y = 0; s.h.gesture('reach'); s.h.o.position.copy(s.shown); s.h.o.rotation.y = Math.atan2(-f.x, -f.z); this.vr.canMove = false; } }
  onPcPose(id: string, a: number[]) { const s = this.st.get(id); if (s) s.tgt = a; } pcNet() { return [...this.pc!.net(), this.pose]; }
  placeOther() {}
  /** Prueft auf dem VR-Geraet, ob die Statue sichtbar ist */
  private visible(s: St) {
    const v = this.vr!, f = v.fwd(), side = V(-f.z, 0, f.x).normalize(); for (const [y, k] of [[1.75, 0], [1.1, 0], [1.1, .32], [1.1, -.32], [.3, 0]]) { const p = V(s.shown.x, y, s.shown.z).addScaledVector(side, k), d = p.clone().sub(v.head), l = d.length(), a = Math.acos(Math.min(1, d.dot(f) / l)); if (a > .87) continue; if (this.dark > 0 && Math.acos(Math.min(1, p.clone().sub(this.light.position).normalize().dot(v.hands[0].dir()))) > .4) continue; if (this.world.clear(v.head, p)) return true; } return false;
  }
  update(dt: number) {
    this.dark = Math.max(0, this.dark - dt); this.e.hemi.intensity = (this.isVr ? 1.15 : 1.9) * (this.dark > 0 ? .06 : 1); this.e.sun.intensity = (this.isVr ? .8 : 1.2) * (this.dark > 0 ? 0 : 1); this.grab.update(dt);
    if (this.done.every(x => x)) { this.open = Math.min(1, this.open + dt * .8); part(this.door, 'left').rotation.y = this.open * 1.7; part(this.door, 'right').rotation.y = -this.open * 1.7; }
    if (this.vr) this.visitor(dt); else this.stone(dt);
    const lp = this.light, av = this.vrAvatar; if (av) { lp.position.copy(av.hands[0].position); const f = V(0, 0, -1).applyQuaternion(av.hq); lp.target.position.copy(lp.position).add(f); this.torch.position.copy(lp.position); this.torch.quaternion.copy(av.hq); }
    this.keypad.draw(this.typed + this.done[1], g => { this.keypad.bg('#3a3f52', 16); this.keypad.text(this.done[1] ? 'OFFEN' : this.typed.padEnd(3, '–').split('').join(' '), 150, 34, 56, this.done[1] ? '#8cff9a' : '#f5c84c', 'center', 800); void g; });
  }
  private visitor(dt: number) {
    const v = this.vr!, L = v.hands[0]; L.hold(this.torch); this.light.position.copy(L.pos); this.light.target.position.copy(L.pos).add(L.dir()); this.flicker -= dt; if (this.flicker < 0) this.flicker = 18 + Math.random() * 22; this.light.intensity = this.flicker < .7 && Math.sin(this.e.time * 60) > 0 ? 1.5 : 14; this.grace -= this.running ? dt : 0;
    for (const [id, s] of this.st) {
      const vis = this.running ? this.visible(s) : true; let sp = 0; if (!vis && s.tgt) { const n = V(s.tgt[0], 0, s.tgt[2]); sp = n.distanceTo(s.shown) / Math.max(dt, .001); const max = 4.5 * dt; if (n.distanceTo(s.shown) > max) s.shown.add(n.sub(s.shown).setLength(max)); else s.shown.copy(n); s.yaw = s.tgt[3]; if (s.pose !== s.tgt[7]) { s.pose = s.tgt[7]; } s.h.gesture(POSES[s.pose]); s.h.update(1, 0); }
      s.moved += (Math.min(sp, 2) - s.moved) * Math.min(1, dt * 6); if (!this.over) { s.h.o.position.copy(s.shown); s.h.o.rotation.y = s.yaw; } s.loop?.at(s.shown); s.loop?.vol(this.running ? Math.min(.8, s.moved * .6) : 0);
      if (vis !== s.seen) { s.seen = vis; this.send('seen', [id, +vis, ...vArr(s.shown)]); if (vis && this.running && s.shown.distanceTo(v.head) < 4.2 && !s.was) { v.haptic(0, .8, 120); audio.play('thud', { vol: .5, pos: s.shown }); } s.was = vis; }
      if (this.running && this.grace <= 0 && !vis && Math.hypot(s.shown.x - v.head.x, s.shown.z - v.head.z) < .95) { this.cast('caught', id); this.finish('pc', `${this.nameOf(id)} hat den Besucher erwischt.`); return; }
    }
    if (this.running) {
      for (const i of this.grab.items) if (i.held) { if (i.kind === 'fuse') this.tryFuse(i); if (i.kind === 'key' && i.o.position.distanceTo(this.lockPos) < .42 && !this.done[2]) { this.grab.drop(i, false); i.on = false; i.awake = false; i.o.position.copy(this.lockPos); i.o.rotation.set(-Math.PI / 2, 0, 0); i.dirty = true; this.cast('done', 2); } }
      for (const h of v.hands) { const { o, d } = v.ray(h), r = this.keypad.hit(o, d); if (r && r.p.distanceTo(v.head) < 1.7 && r.id && !this.done[1] && (h.trigDown || h.gripDown)) { audio.play('beep', { vol: .5 }); v.haptic(h.side, .4, 25); this.typed = r.id === 'c' ? '' : this.typed + r.id; if (this.typed.length === 3) { if (this.typed === this.code) this.cast('done', 1); else { audio.play('error', { vol: .6 }); this.typed = ''; } } break; } }
      if (this.done.every(x => x) && v.head.z < -11.4) this.finish('vr', 'Der Besucher ist aus dem Museum entkommen.');
    }
    const f = this.slots.filter(s => s.used).length, k = this.done; this.hud.set(this.running ? 'Öffne die Museumstür und behalte die Statuen im Auge.' : 'Gleich geht es los …', `${k[0] ? '✓' : '○'} Sicherungen ${f}/2\n${k[1] ? '✓' : '○'} Code aus den Bildern I II III\n${k[2] ? '✓' : '○'} Schlüssel unter einer Vase`);
  }
  private tryFuse(i: Item) { const s = this.slots.find(q => !q.used && q.p.distanceTo(i.o.position) < .3); if (!s) return; s.used = true; this.grab.drop(i, false); i.on = false; i.awake = false; i.o.position.copy(s.p); i.o.rotation.set(0, 0, 0); i.dirty = true; audio.play('fuse', { pos: s.p, vol: .6 }); this.vr!.haptic(1, .7, 80); if (this.slots.every(q => q.used)) this.cast('done', 0); }
  private stone(dt: number) {
    const p = this.pc!; p.canMove = this.running && !this.seen; if (!p.canMove) { p.vel.x = p.vel.z = 0; } this.cd -= this.running ? dt : 0;
    for (let i = 0; i < 4; i++) if (input.pressed('Digit' + (i + 1)) && !this.seen) { this.pose = i; this.hud.toast('Pose: ' + NAMES[i], 1); } if (input.pressed('KeyF') && this.cd <= 0) { this.cd = 40; this.ask('askdark'); }
    for (const [id, s] of this.st) if (id !== this.me && s.tgt) { s.h.o.position.set(s.tgt[0], 0, s.tgt[2]); s.h.o.rotation.y = s.tgt[3]; s.h.gesture(POSES[s.tgt[7]]); s.h.update(dt, 0); }
    this.hud.set(!this.running ? 'Gleich geht es los …' : this.seen ? 'Du wirst gesehen und bist erstarrt.' : 'Schleich dich an und berühre den Besucher!', `Pose (1–4): ${NAMES[this.pose]}\nLicht aus (F): ${this.cd > 0 ? Math.ceil(this.cd) + ' s' : 'bereit'}\nTür: ${this.done.filter(x => x).length}/3 gelöst`);
  }
  netTick() { this.grab.net(); }
  onTimeout() { this.finish('pc', 'Es ist Mitternacht. Der Besucher kam nicht rechtzeitig raus.'); }
}
export const statue: GameDef = { id: 'statue', title: 'Steinblick', kind: 'Gegeneinander', icon: '🗿', color: '#8d93a1', blurb: 'Eine Statue kommt näher, aber nur, wenn niemand hinsieht.',
  vrRole: { name: 'Der Besucher', goal: 'Löse drei Rätsel und entkomme durch die Tür. Lass die Statuen nicht aus den Augen!', keys: 'Maus: umsehen · WASD: gehen · C: ducken\nLinke Maustaste: greifen und Tasten drücken\nMausrad: Gegenstand heranholen\n\nIm Headset: linker Stick gehen, rechter Stick drehen, Greiftaste greifen, Trigger drücken' },
  pcRole: { name: 'Die Statue', goal: 'Berühre den Besucher. Du kannst dich nur bewegen, wenn er dich nicht sieht.', keys: 'Maus: umsehen · WASD: gehen\n1–4: Pose wählen\nF: Licht für 2 Sekunden ausschalten' }, make: c => new Statue(c) };
void r3;
