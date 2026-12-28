import * as THREE from 'three';
import { Game, Ctx, GameDef } from '../core/game'; import { spawn, part, slab, flat } from '../core/assets'; import { Grab, Item } from '../core/grab'; import { Box } from '../core/physics'; import { audio } from '../core/audio'; import { input } from '../core/input'; import { $ } from '../core/hud'; import { V, clamp, damp, shuffle, vArr, r3 } from '../core/util';
/** Massstab des Riesen, seine Standhoehe (er watet huefttief durch die Stadt), halbe Stadtgroesse */
const S = 10, FLOOR = -5.5, HX = 33, HZ = 23;
/** Tunnelring: Mittellinie, halbe Breite, Bodenhoehe, Deckenhoehe; Treppen fuehren an den vier Ecken nach aussen hinauf */
const TX = 24, TZ = 17, TW = 1.4, TY = -3.4, TC = -.8, STEPS = 12, STEP = .42, HOLE = TX + TW + (STEPS - 1) * STEP;
const HITS = 5, NEED = 2, SPEED = 55, G = 9.8, RESPAWN = 10, PARTS = ['part_wheel', 'part_beam', 'part_rope', 'part_bucket', 'part_weight'];
const SITES = [[0, 0], [-15.5, 0], [15.5, 0], [0, -12.5], [0, 12.5]], DEPOTS = [[-27, 0, 0], [27, 0, 0], [-14.4, 0, 21], [14.4, 0, -21], [0, TY, -TZ], [0, TY, TZ]];
/** x, z, Vierteldrehungen: aussen zwei Reihen mit Tueren zur Strasse, innen vier Haeuser */
const HOUSES = [...[-18, -10.8, -3.6, 3.6, 10.8, 18].flatMap(x => [[x, -17.5, 0], [x, 17.5, 2]]), ...[-20.5, -9, 9, 20.5].flatMap(x => [[x, -7.5, 2], [x, 7.5, 0]])];
const KINDS: [string, number, number, number][] = [['house_a', 3.6, 3.2, 2.2], ['house_b', 4.4, 3.4, 2.3], ['house_c', 3, 3, 2.7]];
interface Part { o: THREE.Object3D; p: THREE.Vector3; by: string; done: boolean }
interface Site { p: THREE.Vector3; n: number; load: boolean; by: string; cool: number; armT: number; yaw: number; o: THREE.Object3D; arm: THREE.Object3D; stone: THREE.Object3D; ring: THREE.Mesh; beam: THREE.Mesh }
interface Depot { p: THREE.Vector3; t: number; o: THREE.Object3D }
interface Shot { id: string; o: THREE.Object3D; p: THREE.Vector3; v: THREE.Vector3; live: boolean; t: number }
/** out: 0 = frei, sonst Hand + 1, die ihn erwischt hat */
interface Man { out: number; outT: number; carry: number; rock: boolean; stun: number }
/** Riese gegen Mensch: Der Riese muss den Menschen greifen, der Mensch schiesst mit Katapulten zurueck. */
class Riese extends Game {
  grab = new Grab(this); parts: Part[] = []; roofs: { it: Item; box: Box; home: THREE.Vector3; off: boolean }[] = []; sites: Site[] = []; depots: Depot[] = []; shots: Shot[] = []; hits = 0; w = new Map<string, Man>(); self: ReturnType<Game['showPc']> | null = null; aim = -1; prep = 8; /** Benommen nach einem Treffer: kann kurz nicht greifen */ daze = 0;
  /** Kulanz: kurz nach dem Zugreifen zaehlt es noch */ late = [0, 0]; miss = [0, 0]; stepT = 0; lastG = V(0, 0, HZ + 5); private wait = 0; private shotN = 0; private map: { c: HTMLCanvasElement; bg: HTMLCanvasElement; t: number } | null = null;
  constructor(c: Ctx) {
    super(c); this.timeLeft = 480; this.e.mood({ top: '#58acdc', bottom: '#f7ead0', fog: [80, 230], sun: 2.7, sunColor: '#ffe6bd', amb: 1.6, shadow: 38 }); this.buildCity();
    const r = this.rng, spots = shuffle(this.roofs.map((_, i) => this.inside(i)), r); for (let i = 0; i < SITES.length * NEED; i++) this.parts.push({ o: spawn(PARTS[i % PARTS.length], this.scene, spots[i].x, spots[i].y, spots[i].z, r() * 6, .9), p: spots[i].clone(), by: '', done: false });
    for (const [x, z] of SITES) {
      const o = spawn('catapult', this.scene, x, 0, z, 0, 1.15), arm = part(o, 'arm'), stone = spawn('rock', arm, -2.1, .1, 0); o.visible = stone.visible = false;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, .08, 4, 28).rotateX(Math.PI / 2), flat('#f5c84c', true)), beam = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 14, 8, 1, true), flat('#f5c84c', true, .3)); ring.userData.owned = beam.userData.owned = true; ring.position.set(x, .12, z); beam.position.set(x, 7, z); beam.visible = !this.isVr; this.scene.add(ring, beam);
      this.sites.push({ p: V(x, 0, z), n: 0, load: false, by: '', cool: 0, armT: 1, yaw: 0, o, arm, stone, ring, beam });
    }
    for (const [x, y, z] of DEPOTS) this.depots.push({ p: V(x, y, z), t: 0, o: spawn('rock', this.scene, x, y + .55, z) });
    const sp = shuffle([[-23, -12.5], [23, -12.5], [-23, 12.5], [23, 12.5]], r); this.pcIds.forEach((id, i) => { this.w.set(id, { out: 0, outT: 0, carry: -1, rock: false, stun: 0 }); const h = this.showPc(id, 'hero', 1.75); if (id === this.me) { this.makePc({ third: true, speed: 5.6, jump: 7.4, gravity: 20, r: .3, h: .95, eye: 1, dist: 5.5, sprint: 1.3 }).place(sp[i % 4][0], .1, sp[i % 4][1], sp[i % 4][0] > 0 ? Math.PI / 2 : -Math.PI / 2); this.self = h; h.tag.visible = false; } });
    if (this.isVr) { const v = this.makeVr({ scale: S, speed: .95 * S, reach: 1.5, bounds: p => { p.x = clamp(p.x, -HX - 6, HX + 6); p.z = clamp(p.z, -HZ - 6, HZ + 6); } }); v.world = undefined; v.place(0, FLOOR, HZ + 5, 0); v.pitch = -.6; this.grab.allow = h => !this.near(h) && !this.holding(h.side) && this.daze <= 0; } else this.makeMap();
    this.showVr(true); input.lock(true); this.hud.crosshair(!this.e.inXR); this.loop('amb_meadow', { vol: .5 }); this.listen();
  }
  /** Boden mit vier Treppenloechern, Tunnelring darunter, Strassen, Haeuser */
  private buildCity() {
    const g = new THREE.Group(), w = this.world, IN = TX + TW, a = TZ - TW, b = TZ + TW;
    const solid = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, col: string) => { slab(x1 - x0, y1 - y0, z1 - z0, col, g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); w.box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0); };
    const ground = (x0: number, x1: number, z0: number, z1: number) => { slab(x1 - x0, .3, z1 - z0, '#6fb45a', g, (x0 + x1) / 2, -.15, (z0 + z1) / 2); slab(x1 - x0, .5, z1 - z0, '#7d7468', g, (x0 + x1) / 2, -.55, (z0 + z1) / 2); w.box((x0 + x1) / 2, TC, (z0 + z1) / 2, x1 - x0, -TC, z1 - z0); };
    slab(160, .2, 160, '#7fbd74', g, 0, FLOOR - .1, 0); ground(-HX, HX, -a, a); solid(-HX, HX, TY - .6, TY, -HZ, HZ, '#6b6259'); solid(-TX + TW, TX - TW, TY, TC, -a, a, '#8d8375');
    for (const s of [-1, 1]) {
      const zz = (p: number, q: number): [number, number] => s > 0 ? [p, q] : [-q, -p], xx = zz; ground(-HX, HX, ...zz(b, HZ)); ground(-IN, IN, ...zz(a, b)); solid(-HX, HX, TY, TC, ...zz(b, HZ), '#8d8375'); solid(...xx(IN, HX), TY, TC, -a, a, '#8d8375');
      for (const t of [-1, 1]) {
        const x2 = (p: number, q: number): [number, number] => t > 0 ? [p, q] : [-q, -p]; ground(...x2(HOLE, HX), ...zz(a, b)); solid(...x2(HOLE, HX), TY, TC, ...zz(a, b), '#8d8375');
        for (let k = 0; k < STEPS - 1; k++) solid(...x2(IN + k * STEP, IN + (k + 1) * STEP), TY, TY * (1 - (k + 1) / STEPS), ...zz(a, b), k % 2 ? '#a89d8c' : '#978c7c');
        for (const z of [a - .15, b + .15]) { slab(HOLE - IN + .3, .2, .3, '#c9bfae', g, t * (IN + HOLE) / 2, .1, s * z); slab(.3, 1.5, .3, '#6d4a2f', g, t * (HOLE + .1), .75, s * z); slab(.4, .35, .4, '#ffd98a', g, t * (HOLE + .1), 1.65, s * z, true); } slab(.3, .2, 2 * TW + .6, '#c9bfae', g, t * (IN - .15), .1, s * TZ);
      }
      for (let x = -20; x <= 20; x += 5) { slab(.35, .3, .12, '#ffd98a', g, x, -1.7, s * (b - .06), true); slab(.12, 2.6, .3, '#6d4a2f', g, x + 2.5, -2.1, s * (a + .15)); } for (let z = -12; z <= 12; z += 6) slab(.12, .3, .35, '#ffd98a', g, s * (IN - .06), -1.7, z, true);
    }
    for (const z of [-12.5, 12.5]) slab(54, .06, 2.6, '#d3a269', g, 0, .02, z); slab(54, .06, 3, '#d3a269', g, 0, .02, 0); for (const x of [-27, 0, 27]) slab(2.4, .06, 27.6, '#d3a269', g, x, .025, 0); for (const [x, z] of SITES) slab(5.4, .08, 5.4, '#c79257', g, x, .04, z);
    for (const [x, z, d, e] of [[0, -HZ, 2 * HX, .3], [0, HZ, 2 * HX, .3], [-HX, 0, .3, 2 * HZ], [HX, 0, .3, 2 * HZ]]) w.box(x, 0, z, d, 9, e, 'edge').see = true;
    // Zaun aus einfachen Boxen statt Modellen: spart im Headset viele Dreiecke
    for (const s of [-1, 1]) { for (const y of [.3, .6]) { slab(2 * HX, .12, .06, '#8a5a34', g, 0, y, s * (HZ - .1)); slab(.06, .12, 2 * HZ, '#8a5a34', g, s * (HX - .1), y, 0); } for (let x = -HX + .5; x < HX; x += 1.6) slab(.14, .85, .14, '#b98552', g, x, .42, s * (HZ - .1)); for (let z = -HZ + .5; z < HZ; z += 1.6) slab(.14, .85, .14, '#b98552', g, s * (HX - .1), .42, z); }
    HOUSES.forEach(([x, z, q], i) => {
      const [n, W, D, h] = KINDS[i * 2 % 3], o = spawn(n, g, x, 0, z, q * Math.PI / 2), roof = part(o, 'roof'), sn = q ? -1 : 1, t = .2, dw = .9, sw = (W - dw) / 2, wall = (lx: number, lz: number, a: number, b: number, y = 0, hh = h) => w.box(x + lx * sn, y, z + lz * sn, a, hh, b);
      wall(0, -D / 2 + t / 2, W, t); wall(W / 2 - t / 2, 0, t, D); wall(-W / 2 + t / 2, 0, t, D); wall(dw / 2 + sw / 2, D / 2 - t / 2, sw, t); wall(-dw / 2 - sw / 2, D / 2 - t / 2, sw, t); wall(0, D / 2 - t / 2, dw, t, 1.5, h - 1.5);
      o.updateMatrixWorld(true); const wq = roof.getWorldQuaternion(new THREE.Quaternion()), wp = roof.getWorldPosition(V()); this.scene.add(roof); roof.position.copy(wp); roof.quaternion.copy(wq);
      const box = w.box(x, h, z, W, h * .45, D, 'roof'); box.see = true; const it = this.grab.add(roof, 'roof', { r: 2.2, pr: .35, upright: true }), R = { it, box, home: wp.clone(), off: false }; this.roofs.push(R); it.onGrab = () => { if (!R.off) this.cast('roof', i); };
    });
    for (const [x, z] of [[-14.8, 7.5], [14.8, -7.5]]) { spawn('tower', g, x, 0, z); w.box(x, 0, z, 2.1, 6, 2.1); } for (const z of [-7, 7]) { spawn('well', g, 0, 0, z); w.box(0, 0, z, 1.4, .8, 1.4); }
    for (const [x, z] of [[-24, -21], [24, 21], [-29.5, -9], [29.5, 9], [4.5, 7.5], [-4.5, -7.5], [-7, 21.2], [7, -21.2], [14.8, 8], [-14.8, -8]]) { spawn('tree', g, x, 0, z, x, 1.3); w.box(x, 0, z, .4, 2, .4); }
    for (const [x, z] of [[-24.5, 7], [24.5, -7], [5, -4], [-5, 4], [22, 20.8], [-22, -20.8], [-30, 5], [30, -5]]) spawn('bush', g, x, 0, z, x, 1.2);
    for (const [x, z] of [[-7.2, -14.7], [7.2, 14.7], [-14.4, 14.7], [14.4, -14.7], [-7, 2.4], [7, -2.4], [-24, 2.4], [24, -2.4]]) { spawn('streetlamp', g, x, 0, z, z > 0 ? 0 : Math.PI); w.box(x, 0, z, .3, 4, .3); }
    for (const [x, z] of [[7, -10], [-7, 10]]) { spawn('cart', g, x, 0, z, .3); w.box(x, 0, z, 1.6, 1, 1.4); } for (const [x, y, z] of DEPOTS) for (const [i, j] of [[-.8, .3], [.7, .5], [0, -.8]]) spawn('rock', g, x + i, y, z + j, x + i * 4, .8);
    this.bake(g);
    for (const [k, x, z] of [['barrel', -11.5, -4], ['barrel', 5.6, -11], ['barrel', 23.6, 4], ['barrel', -5.6, 14.4], ['haybale', -18, 10.4], ['haybale', 12, 14.2], ['haybale', 6, 3], ['barrel', 18, -10.2], ['haybale', -24, -4], ['barrel', -8, -20.8], ['haybale', 8, 20.8], ['barrel', -20, 3]] as const) this.grab.add(spawn(k, this.scene, x, 0, z, x), 'throw', { r: .8, pr: .02, upright: true });
  }
  private inside(i: number) { const [x, z, q] = HOUSES[i], s = q ? -1 : 1; return V(x - .9 * s, .1, z - .7 * s); }
  private listen() {
    this.on('roof', (i: number) => { const r = this.roofs[i]; r.box.on = false; r.off = true; audio.play('wood', { pos: r.home, vol: 1, ref: 8 }); });
    this.on('take', (i: number, f) => { const p = this.parts[i]; if (this.authority && this.free(f) && !p.by && !p.done) this.cast('taken', [i, f]); });
    this.on('taken', ([i, f]: any[]) => { this.parts[i].by = f; const q = this.w.get(f); if (q) q.carry = i; audio.play('pickup', { pos: this.parts[i].p, vol: .6, ref: 4 }); });
    this.on('put', ([i, x, y, z]: number[], f) => { const p = this.parts[i], q = this.w.get(f); if (p.done || p.by !== f) return; if (q) q.carry = -1; p.by = ''; p.p.set(x, y, z); });
    this.on('build', (s: number, f) => { const q = this.w.get(f); if (this.authority && q && !q.out && q.carry >= 0 && this.sites[s].n < NEED) this.cast('built', [s, q.carry, f]); });
    this.on('built', ([s, i, f]: any[]) => { const p = this.parts[i], k = this.sites[s], q = this.w.get(f); p.done = true; p.by = ''; p.o.visible = false; if (q) q.carry = -1; k.n++; k.o.visible = true; audio.play('build', { pos: k.p, vol: 1, ref: 10 }); if (k.n >= NEED) { audio.play('success', { vol: .6 }); this.hud.toast(this.isVr ? 'Ein Katapult steht! Pass auf Steine auf!' : 'Katapult steht! Jetzt fehlt Munition.'); } });
    this.on('rock', (i: number, f) => { if (this.authority && this.free(f) && this.depots[i].t <= 0) this.cast('rocked', [i, f]); });
    this.on('rocked', ([i, f]: any[]) => { this.depots[i].t = RESPAWN; const q = this.w.get(f); if (q) q.rock = true; audio.play('pickup', { pos: this.depots[i].p, vol: .6, ref: 4 }); });
    this.on('load', (s: number, f) => { const q = this.w.get(f), k = this.sites[s]; if (this.authority && q?.rock && !q.out && k.n >= NEED && !k.load) this.cast('loaded', [s, f]); });
    this.on('loaded', ([s, f]: any[]) => { const q = this.w.get(f); if (q) q.rock = false; this.sites[s].load = true; audio.play('reload', { pos: this.sites[s].p, vol: 1, ref: 8 }); });
    this.on('man', ([s, id]: any[]) => { this.sites[s].by = id; }); this.on('aim', ([s, y]: number[]) => { this.sites[s].yaw = y; });
    this.on('fire', ([s, id, ...d]: any[]) => { const k = this.sites[s], p = V(d[0], d[1], d[2]); k.load = false; k.cool = 1.5; k.armT = 0; this.shots.push({ id, o: spawn('rock', this.scene, p.x, p.y, p.z, 0, 1.3), p, v: V(d[3], d[4], d[5]), live: true, t: 0 }); audio.play('catapult', { pos: k.p, vol: 1, ref: 16 }); });
    this.on('boom', ([id, x, y, z, k]: any[]) => {
      const s = this.shots.find(q => q.id === id); if (s) { s.live = false; s.p.set(x, y, z); s.v.multiplyScalar(-.15); } audio.play('impact', { pos: V(x, y, z), vol: 1, ref: 14 }); if (k !== 1) { if (k === 2 && !this.isVr) this.hud.toast('Der Riese hat den Stein abgewehrt!'); return; }
      this.hits++; this.daze = 1.8; audio.play('roar', { vol: .8 }); this.hud.toast(this.isVr ? `Autsch! Treffer ${this.hits}/${HITS}` : `Treffer ${this.hits}/${HITS}!`); this.vr?.haptic(0, 1, 300); this.vr?.haptic(1, 1, 300); if (this.authority && this.hits >= HITS) this.finish('pc', 'Fünf Treffer! Der Riese ist besiegt.');
    });
    this.on('caught', ([id, side]: any[]) => { const q = this.w.get(id); if (!q || q.out) return; if (id === this.me) { this.dropPart(); this.leaveAim(); } q.out = side; q.outT = 0; q.rock = false; audio.play('caught', { vol: .8 }); if (this.pcIds.length > 1) this.hud.toast(`${this.nameOf(id)} wurde gefangen!`); });
    this.on('stun', (id: string) => { const q = this.w.get(id); if (q) { q.stun = 2; q.rock = false; } if (id === this.me) { this.dropPart(); this.leaveAim(); this.pc!.shake = 2; audio.play('hurt', { vol: .7 }); } });
  }
  private free(id: string) { const q = this.w.get(id); return !!q && !q.out && q.carry < 0 && !q.rock; }
  private get allOut() { return this.pcIds.length > 0 && this.pcIds.every(id => this.w.get(id)?.out); }
  private dropPart() { const q = this.w.get(this.me), p = this.pc; if (q && q.carry >= 0 && p) this.cast('put', [q.carry, r3(p.pos.x), r3(p.ground || p.pos.y < 0 ? Math.max(TY, p.pos.y) + .1 : .1), r3(p.pos.z)]); }
  private leaveAim() { if (this.aim >= 0) this.cast('man', [this.aim, '']); this.aim = -1; }
  private holding(side: number) { return [...this.w.values()].some(q => q.out === side + 1 && q.outT < 1.2); }
  /** Unter der Erde oder unter einem Dach ist man vor der Hand sicher */
  covered(p: THREE.Vector3) { return p.y < -1.2 || this.roofs.some(r => !r.off && p.x > r.box.min.x && p.x < r.box.max.x && p.z > r.box.min.z && p.z < r.box.max.z && p.y < r.box.min.y); }
  private near(h: { side: number }) { const v = this.vr!, hp = v.reachPos(v.hands[h.side]); let b = '', d = 1.35; const ray = this.e.inXR ? null : v.ray(v.hands[h.side]); for (const [id, o] of this.others) { const q = this.w.get(id); if (!q || q.out || this.covered(o.s.pos)) continue; const c = o.s.pos.clone().add(V(0, .5, 0)); let e = c.distanceTo(hp); if (ray) { const a = c.clone().sub(ray.o).dot(ray.d); if (a < 0 || a > 1.5 * S) continue; e = c.clone().sub(ray.o).addScaledVector(ray.d, -a).length(); if (this.world.ray(ray.o, ray.d, a, true) < a - 1.4) continue; } if (e < d) { d = e; b = id; } } return b; }
  update(dt: number) {
    this.grab.update(dt); this.daze -= dt; this.wait -= dt; if (this.running) this.prep -= dt; for (const q of this.w.values()) { q.stun -= dt; if (q.out) q.outT += dt; }
    for (const k of this.sites) {
      k.cool -= dt; k.armT = Math.min(1, k.armT + dt * (k.armT < .25 ? 4 : .6)); k.arm.rotation.z = k.armT < .25 ? -k.armT * 5 : -(1 - k.armT) * 1.25 / .75; k.arm.visible = k.n >= NEED; k.stone.visible = k.load; k.o.rotation.y += Math.atan2(Math.sin(k.yaw + Math.PI / 2 - k.o.rotation.y), Math.cos(k.yaw + Math.PI / 2 - k.o.rotation.y)) * damp(15, dt);
      const col = k.n < NEED ? '#f5c84c' : k.load ? '#5fe08a' : '#6fc3ff'; k.ring.material = flat(col, true); k.beam.material = flat(col, true, .3); if (!this.isVr) k.beam.visible = !this.isAiming(k);
    }
    for (const d of this.depots) { d.t -= dt; d.o.visible = d.t <= 0; d.o.rotation.y += dt; }
    this.parts.forEach((p, i) => { if (p.done) return; const c = p.by ? (p.by === this.me ? this.pc!.pos : this.others.get(p.by)?.s.pos) : null; if (c) { p.o.position.set(c.x, c.y + 1.35, c.z); p.p.copy(c); } else { p.o.position.copy(p.p); p.o.position.y = p.p.y + .08 + Math.sin(this.e.time * 2.5 + i) * .06; p.o.rotation.y += dt; } });
    for (const s of this.shots) { s.t += dt; if (this.vr && s.live && this.running && !this.allOut) this.strike(s, dt); s.v.y -= G * dt; s.p.addScaledVector(s.v, dt); s.o.position.copy(s.p); s.o.rotation.x += dt * 9; }
    this.shots = this.shots.filter(s => { const keep = s.p.y > FLOOR && s.t < 6; if (!keep) s.o.removeFromParent(); return keep; });
    for (const [id, q] of this.w) { let r = this.rocks.get(id); if (q.rock && !r) this.rocks.set(id, r = spawn('rock', this.scene, 0, 0, 0, 0, .55)); if (!r) continue; r.visible = q.rock; const c = id === this.me ? this.pc?.pos : this.others.get(id)?.s.pos; if (c) r.position.set(c.x, c.y + 1.1, c.z); }
    if (this.vr) this.giant(dt); else this.human(dt);
    if (this.vrAvatar) { const p = this.vrAvatar.hp; this.stepT += dt; if (Math.hypot(p.x - this.lastG.x, p.z - this.lastG.z) > 5.5) { this.lastG.copy(p); audio.play('giant_step', { pos: p, vol: 1, ref: 14 }); if (this.pc) this.pc.shake = Math.max(this.pc.shake, 7 / Math.max(4, this.pc.pos.distanceTo(p))); } }
  }
  private rocks = new Map<string, THREE.Object3D>();
  private isAiming(k: Site) { return this.aim >= 0 && this.sites[this.aim] === k; }
  /** Tastet den Weg dieses Bildes ab, damit nichts durchfliegt. Am PC wehrt nur eine geschlossene Hand ab. */
  private strike(s: Shot, dt: number) {
    const v = this.vr!, b = v.head, l = s.v.length() * dt, n = Math.max(1, Math.ceil(l / .6)), stop = this.world.ray(s.p, s.v.clone().normalize(), l, true);
    for (let i = 1; i <= n; i++) {
      const q = s.p.clone().addScaledVector(s.v, dt * i / n), at = l * i / n, block = v.hands.some(h => h.active && (this.e.inXR || h.grip) && h.pos.distanceTo(q) < 1.7), hit = q.distanceTo(b) < 2.3 || (Math.hypot(q.x - b.x, q.z - b.z) < 2.6 && q.y < b.y && q.y > b.y - 10), wall = stop < l && at >= stop;
      if (!block && !hit && !wall) continue; this.cast('boom', [s.id, ...vArr(q), block ? 2 : hit ? 1 : 0]); if (block) { v.haptic(0, .7, 80); v.haptic(1, .7, 80); this.hud.toast('Abgewehrt!'); } return;
    }
  }
  /** Gefangene haengen kurz an der Hand, danach verschwinden sie */
  private pose(id: string, o: THREE.Object3D) { const q = this.w.get(id); if (!q?.out) return; o.visible = q.outT < 1.2; const h = this.vr ? this.vr.hands[q.out - 1].pos : this.vrAvatar?.hands[q.out - 1].position; if (h) o.position.set(h.x, h.y - .4, h.z); }
  private gest(q: Man) { return q.out ? 'struggle' : q.stun > 0 ? 'fall' : q.carry >= 0 || q.rock ? 'carry' : 'none'; }
  protected placeOther(o: any, dt: number) { super.placeOther(o, dt); for (const [id, q] of this.w) if (this.others.get(id) === o) { o.h.gesture(this.gest(q)); this.pose(id, o.h.o); } o.tag.visible = !this.isVr; }
  private giant(dt: number) {
    const v = this.vr!, act = this.running && this.prep <= 0; this.hud.black(this.running && this.prep > .2 ? 1 : 0); v.canMove = act; v.speed = S * (this.daze > 0 ? .35 : .95);
    if (act && this.daze <= 0) for (const h of v.hands) {
      if (!h.active) continue; this.miss[h.side] -= dt; this.late[h.side] = h.grip ? this.late[h.side] - dt : 0;
      if (this.holding(h.side) || this.grab.heldBy(h) || !(h.gripDown ? this.miss[h.side] <= 0 : h.grip && this.late[h.side] > 0)) continue; if (h.gripDown) this.late[h.side] = .25;
      const id = this.near(h); if (id) { this.late[h.side] = 0; if (!this.e.inXR) h.held = this.others.get(id)!.s.pos.distanceTo(v.head) / S; this.cast('caught', [id, h.side + 1]); v.haptic(h.side, 1, 200); } else if (!this.grab.find(h)) this.miss[h.side] = .7;
    }
    if (this.running && this.allOut && [...this.w.values()].every(q => q.outT > 1)) this.finish('vr', this.pcIds.length > 1 ? 'Der Riese hat alle Menschen gefangen.' : 'Der Riese hat den Menschen gefangen.');
    for (const i of this.grab.items) if (i.kind === 'throw' && i.awake && i.vel.length() > 5) for (const [id, o] of this.others) { const q = this.w.get(id)!; if (q.stun <= 0 && !q.out && o.s.pos.distanceTo(i.o.position) < 1.2) { q.stun = 2; this.cast('stun', id); } }
    const free = this.pcIds.filter(id => !this.w.get(id)?.out).length; this.hud.set(this.running && this.prep > 0 ? `Augen zu! Es geht los in ${Math.ceil(this.prep)} s` : this.daze > 0 ? 'Getroffen! Du bist kurz benommen.' : 'Greif den Menschen! Heb Dächer ab und wehr Steine mit der Hand ab.', `Treffer ${this.hits}/${HITS} · Katapulte ${this.sites.filter(k => k.n >= NEED).length}/${SITES.length}${this.pcIds.length > 1 ? `\nNoch frei: ${free}` : ''}`);
  }
  private human(dt: number) {
    const p = this.pc!, q = this.w.get(this.me)!, m = this.self!, flatD = (a: THREE.Vector3) => p.pos.y > -1 ? Math.hypot(p.pos.x - a.x, p.pos.z - a.z) : 99; let tip = '', goal = '';
    p.canMove = this.running && !q.out && q.stun <= 0 && this.aim < 0; p.speedMul = q.carry >= 0 ? .75 : q.rock ? .85 : 1; if (p.pos.y < -8) p.place(0, .2, 4, 0);
    if (q.out) { goal = 'Der Riese hat dich erwischt!'; if (q.outT > 1.2) { p.place(0, TY, -TZ, 0); const c = this.e.camera; c.position.set(0, 24, 40); c.lookAt(this.vrAvatar?.hp ?? V()); } }
    else if (this.running && q.stun <= 0) {
      const si = this.sites.findIndex(k => flatD(k.p) < 2.8), k = this.sites[si], ask = (n: string, d: number) => { if (this.wait <= 0) { this.wait = .3; this.ask(n, d); } };
      if (this.aim >= 0) { const a = this.sites[this.aim]; if (input.pressed('KeyE') || a.by !== this.me) { if (a.by === this.me) this.leaveAim(); else this.aim = -1; } else tip = a.load ? 'Linke Maustaste: Feuer! · E: absteigen' : 'Kein Stein geladen · E: absteigen'; }
      else if (q.carry >= 0) { goal = 'Trag das Teil zu einem gelben Bauplatz.'; if (k && k.n < NEED) ask('build', si); else { tip = 'Q: Bauteil ablegen'; if (input.pressed('KeyQ')) this.dropPart(); } }
      else {
        const i = this.parts.findIndex(a => !a.done && !a.by && a.p.distanceTo(p.pos) < 1.3), d = this.depots.findIndex(a => a.t <= 0 && a.p.distanceTo(p.pos) < 1.9);
        if (q.rock) { if (k && k.n >= NEED && !k.load) ask('load', si); } else if (i >= 0) { tip = 'E: Bauteil nehmen'; if (input.pressed('KeyE')) this.ask('take', i); } else if (d >= 0) { tip = 'E: Stein nehmen'; if (input.pressed('KeyE')) this.ask('rock', d); }
        if (!tip && k && k.n >= NEED && (k.load || !q.rock)) { tip = k.by ? 'Katapult ist besetzt' : k.load ? 'E: Katapult bedienen' : 'Hol einen Stein als Munition'; if (k.load && !k.by && input.pressed('KeyE')) { this.aim = si; this.cast('man', [si, this.me]); } }
      }
    }
    if (this.aim >= 0) this.shoot(this.sites[this.aim]); this.hud.crosshair(this.aim >= 0);
    m.h.o.position.copy(p.pos); m.h.o.rotation.y = p.face; m.h.air = !p.ground && !q.out; m.h.gesture(this.gest(q)); this.pose(this.me, m.h.o); m.h.update(dt, p.anim); this.hud.prompt(tip);
    const up = this.sites.some(k => k.n >= NEED), hot = this.sites.some(k => k.load); this.hud.set(goal || (this.aim >= 0 ? 'Ziel auf den Riesen!' : q.rock ? up ? 'Lade den Stein in ein blaues Katapult.' : 'Du brauchst erst ein Katapult.' : hot ? 'Ein Katapult ist geladen (grün). Schieß!' : up ? 'Hol Steine, sie liegen auch im Tunnel.' : 'Hol zwei Bauteile aus den Häusern für ein Katapult.'), `Treffer ${this.hits}/${HITS} · Katapulte ${this.sites.filter(k => k.n >= NEED).length}/${SITES.length}${p.pos.y < -1.2 ? '\nIm Tunnel bist du sicher' : ''}`); this.drawMap(dt);
  }
  /** Kamera hinter dem Katapult. Der Stein fliegt genau durchs Fadenkreuz, auf die Entfernung des Riesen gerechnet. */
  private shoot(k: Site) {
    const p = this.pc!, c = this.e.camera, d = p.dir(); k.yaw = p.yaw; p.face = p.yaw + Math.PI; c.position.copy(k.p).add(V(0, 5.2, 0)).addScaledVector(d, -5.5); c.position.y = Math.max(3.6, c.position.y);
    if (!input.pressed('M0') || !k.load || k.cool > 0) return; const o = k.p.clone().setY(3), to = c.position.clone().addScaledVector(d, this.vrAvatar ? Math.max(12, this.vrAvatar.hp.distanceTo(c.position)) : 30), t = to.distanceTo(o) / SPEED, v = to.sub(o).divideScalar(t); v.y += G * t / 2;
    this.cast('fire', [this.aim, this.me + ':' + this.shotN++, ...vArr(o), ...vArr(v)]);
  }
  // ---- Karte fuer den Menschen
  private makeMap() {
    const K = 4, mk = () => { const c = document.createElement('canvas'); c.width = 2 * HX * K; c.height = 2 * HZ * K; return c; }, c = mk(), bg = mk(), g = bg.getContext('2d')!; g.scale(K, K); g.translate(HX, HZ); g.fillStyle = 'rgba(45,70,50,.88)'; g.fillRect(-HX, -HZ, 2 * HX, 2 * HZ); g.fillStyle = '#a98a62'; for (const z of [-12.5, 0, 12.5]) g.fillRect(-27, z - 1.3, 54, 2.6); for (const x of [-27, 0, 27]) g.fillRect(x - 1.2, -13.8, 2.4, 27.6);
    g.fillStyle = '#d9cbb2'; for (const [x, z] of HOUSES) g.fillRect(x - 1.9, z - 1.6, 3.8, 3.2); g.strokeStyle = 'rgba(25,25,45,.75)'; g.lineWidth = 1; g.setLineDash([1.6, 1]); g.strokeRect(-TX, -TZ, 2 * TX, 2 * TZ); g.fillStyle = '#19192d'; for (const s of [-1, 1]) for (const t of [-1, 1]) g.fillRect(s * 28 - 2.6, t * TZ - 1.4, 5.2, 2.8);
    c.style.cssText = 'position:absolute;right:18px;bottom:18px;width:min(264px,30vw);border-radius:12px;pointer-events:none'; $('#gameui').append(c); this.map = { c, bg, t: 0 };
  }
  private drawMap(dt: number) {
    const m = this.map; if (!m || (m.t -= dt) > 0) return; m.t = .1; const g = m.c.getContext('2d')!; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, m.c.width, m.c.height); g.drawImage(m.bg, 0, 0); g.setTransform(4, 0, 0, 4, HX * 4, HZ * 4); const dot = (p: THREE.Vector3, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(p.x, p.z, r, 0, 7); g.fill(); };
    for (const k of this.sites) dot(k.p, 2, k.n < NEED ? '#f5c84c' : k.load ? '#5fe08a' : '#6fc3ff'); for (const d of this.depots) if (d.t <= 0) dot(d.p, 1, '#fff'); for (const q of this.parts) if (!q.done && !q.by) dot(q.p, .9, '#e8792f'); for (const [id, o] of this.others) if (!this.w.get(id)?.out) dot(o.s.pos, 1.1, '#9ad3ea');
    const p = this.pc!, f = p.yaw; g.fillStyle = '#ff5a52'; g.save(); g.translate(p.pos.x, p.pos.z); g.rotate(-f); g.beginPath(); g.moveTo(0, -2.2); g.lineTo(1.5, 1.6); g.lineTo(-1.5, 1.6); g.fill(); g.restore();
  }
  netTick() { this.grab.net(); if (this.aim >= 0) this.send('aim', [this.aim, r3(this.sites[this.aim].yaw)]); } onTimeout() { if (!this.allOut) this.finish('vr', 'Die Zeit ist um. Die Stadt gehört dem Riesen.'); }
  onLeft(id: string) { const q = this.w.get(id); if (q && q.carry >= 0) this.parts[q.carry].by = ''; for (const k of this.sites) if (k.by === id) k.by = ''; this.rocks.get(id)?.removeFromParent(); this.rocks.delete(id); this.w.delete(id); }
}
export const riese: GameDef = { id: 'riese', title: 'Riese gegen Mensch', kind: 'Gegeneinander', icon: '🏘️', color: '#cf4a46', blurb: 'Kampf um die Stadt: Der Riese will den Menschen greifen. Der baut Katapulte, schießt zurück und flieht durch Tunnel.',
  vrRole: { name: 'Der Riese', goal: 'Greif den Menschen, dann hast du gewonnen. Fünf Katapulttreffer besiegen dich.', keys: 'Maus: umsehen · WASD: durch die Stadt waten\nLinke/rechte Maustaste halten: greifen, Dächer abheben, Steine abwehren\nSchwung holen und loslassen: werfen\n\nIm Headset: Greiftaste greift, linker Stick läuft. Steine mit der Hand abwehren!\nIn Tunneln und unter Dächern kommst du nicht an den Menschen heran.' },
  pcRole: { name: 'Der Mensch', goal: 'Bau Katapulte aus je zwei Teilen, lade sie mit Steinen und triff den Riesen fünfmal. Lass dich nicht greifen!', keys: 'WASD: laufen · Umschalt: rennen · Leertaste: springen\nE: Bauteil oder Stein nehmen, Katapult bedienen\nLinke Maustaste: feuern · Q: Bauteil ablegen\n\nBauplätze: gelb = Teile fehlen, blau = Stein fehlt, grün = geladen\nTunneleingänge an allen vier Ecken der Stadt. Unter der Erde bist du sicher.' }, make: c => new Riese(c) };
