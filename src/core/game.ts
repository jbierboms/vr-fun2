import * as THREE from 'three';
import { Engine } from './engine'; import { Net, Handler, Player } from './net'; import { Hud, $ } from './hud'; import { VrPlayer, VrOpt } from './vrplayer'; import { PcPlayer, PcOpt } from './pcplayer'; import { World } from './physics'; import { VrAvatar, Humanoid, Smooth } from './avatar'; import { audio, Loop } from './audio'; import { label } from './panel'; import { disposeTree, bake } from './assets'; import { makeRng, Rng, fmtTime, r3 } from './util'; import { input } from './input'; import type { XrPc } from './xrpc';
export type Winner = 'vr' | 'pc' | 'team' | 'none';
export interface RoleInfo { name: string; goal: string; keys: string; vr?: string; /** Steuerung am Handy */ touch?: string }
export interface GameDef { id: string; title: string; kind: 'Gegeneinander' | 'Koop'; blurb: string; icon: string; color: string; vrRole: RoleInfo; pcRole: RoleInfo; /** PC-Rolle ist am Handy spielbar */ touch?: boolean; /** PC-Rolle ist eine Bildschirm-Oberflaeche und geht nicht im Headset */ screen?: boolean; variants?: string[]; variantRoles?: { vrRole: RoleInfo; pcRole: RoleInfo }[]; make: (c: Ctx) => Game }
export interface Ctx { e: Engine; net: Net; players: Player[]; vrId: string; pcIds: string[]; seed: number; round: number; variant: number; onEnd: (w: Winner, text: string) => void }

/** Basis aller Minispiele. Die VR-Rolle ist Autoritaet: Sie entscheidet Regeln, Zeit und Sieg. */
export abstract class Game {
  scene = new THREE.Group(); world = new World(); rng: Rng; e: Engine; net: Net; me: string; isVr: boolean; vrId: string; pcIds: string[]; hud: Hud; vr: VrPlayer | null = null; /** PC-Rolle im Headset */ xrpc: XrPc | null = null; pc: PcPlayer | null = null; t = 0; running = false; over = false; timeLeft = 0; private offs: (() => void)[] = []; private loops: Loop[] = []; private nt = 0; private clockT = 0;
  vrAvatar: VrAvatar | null = null; others = new Map<string, { h: Humanoid; s: Smooth; tag: THREE.Sprite }>(); netRate = 1 / 20; readyIds = new Set<string>();
  constructor(public c: Ctx) {
    this.e = c.e; this.net = c.net; this.me = c.net.id; this.vrId = c.vrId; this.pcIds = c.pcIds; this.isVr = this.me === c.vrId; this.rng = makeRng(c.seed); this.e.scene.add(this.scene); this.hud = new Hud(this.e.scene, this.e.camera, () => this.vr ?? this.xrpc, () => this.e.inXR, () => !!this.xrpc);
    this.on('p', (d, f) => { if (f === this.vrId) { this.vrAvatar?.set(d); this.onVrPose(d); } else { const o = this.others.get(f); o?.s.push(d, this.e.time); this.onPcPose(f, d); } });
    this.on('clock', d => { this.timeLeft = d; }); this.on('end', d => this.end(d[0], d[1])); this.on('go', () => this.begin()); this.on('ready', (_d, f) => { this.readyIds.add(f); });
  }
  get authority() { return this.isVr; }
  get myIndex() { return this.pcIds.indexOf(this.me); }
  nameOf(id: string) { return this.c.players.find(p => p.id === id)?.name ?? '?'; }
  // --- Netz: alle Nachrichten tragen die Rundennummer, alte Runden werden ignoriert
  on(k: string, f: Handler) { this.offs.push(this.net.on('g:' + k, (d, from) => { if (d?.[0] === this.c.round) f(d[1], from); })); }
  send(k: string, d: any = 0, to?: string) { this.net.send('g:' + k, [this.c.round, d], to); }
  /** An alle inklusive mir selbst */
  cast(k: string, d: any = 0) { this.send(k, d); this.net.dispatch('g:' + k, [this.c.round, d], this.me); }
  /** Anfrage an die Autoritaet (auch wenn ich es selbst bin) */
  ask(k: string, d: any = 0) { if (this.authority) this.net.dispatch('g:' + k, [this.c.round, d], this.me); else this.send(k, d, this.vrId); }
  // --- Spieler
  makeVr(o: VrOpt) { this.vr = new VrPlayer(this.e, { world: this.world, ...o }); return this.vr; }
  makePc(o: PcOpt) { this.pc = new PcPlayer(this.e, this.world, o); return this.pc; }
  showVr(giant = false) { if (!this.isVr) this.vrAvatar = new VrAvatar(this.scene, giant); }
  showPc(id: string, model: string, tagH = 1.95, scale = 1) { const h = new Humanoid(model, this.scene); h.o.scale.setScalar(scale); const tag = label(this.nameOf(id), .2 * scale); tag.position.y = tagH; h.o.add(tag); const r = { h, s: new Smooth(), tag }; if (id !== this.me) this.others.set(id, r); return r; }
  bake(g: THREE.Object3D) { if (!g.parent) this.scene.add(g); return bake(g); }
  loop(n: string, o = {}) { const l = audio.loop(n, o); this.loops.push(l); return l; }
  // --- Ablauf
  start() { this.send('ready'); this.readyIds.add(this.me); }
  begin() { if (this.running || this.over) return; this.running = true; this.t = 0; audio.play('start', { vol: .6 }); this.onBegin(); }
  tick(dt: number) {
    this.t += dt;
    if (this.authority && !this.running && !this.over && (this.readyIds.size >= this.c.players.length || this.t > 12) && this.t > .6) { this.cast('go'); }
    if (this.running && !this.over && this.timeLeft > 0) { this.timeLeft = Math.max(0, this.timeLeft - dt); if (this.authority) { this.clockT -= dt; if (this.clockT <= 0) { this.clockT = 2; this.send('clock', r3(this.timeLeft)); } if (this.timeLeft <= 0) this.onTimeout(); } }
    this.hud.timer(this.timeLeft > 0 ? fmtTime(this.timeLeft) : ''); this.vr?.update(dt); this.pc?.update(dt); this.update(dt);
    for (const o of this.others.values()) { o.s.step(this.e.time); this.placeOther(o, dt); } this.vrAvatar?.update(dt);
    this.nt += dt; if (this.nt >= this.netRate) { this.nt = Math.min(this.nt - this.netRate, this.netRate); if (this.vr) this.send('p', this.vr.net()); else if (this.pc) this.send('p', this.pcNet()); this.netTick(); } this.hud.update(dt);
  }
  pcNet(): number[] { return this.pc!.net(); }
  protected placeOther(o: { h: Humanoid; s: Smooth; tag: THREE.Sprite }, dt: number) { o.h.o.position.copy(o.s.pos); o.h.o.rotation.y = o.s.yaw; o.h.air = !!o.s.a[5]; o.h.update(dt, o.s.a[4] ?? 0); }
  finish(w: Winner, text: string) { if (this.authority && !this.over) this.cast('end', [w, text]); }
  private end(w: Winner, text: string) { if (this.over) return; this.over = true; this.running = false; this.hud.frozen = true; const won = w === 'team' || (w === 'vr') === this.isVr && w !== 'none'; audio.play(won ? 'win' : 'lose', { vol: .7 }); this.onOver(w); this.c.onEnd(w, text); }
  leave(id: string) { this.readyIds.add(id); const o = this.others.get(id); if (o) { o.h.o.removeFromParent(); this.others.delete(id); } this.pcIds = this.pcIds.filter(x => x !== id); this.onLeft(id); }
  dispose() { this.offs.forEach(f => f()); this.loops.forEach(l => l.stop()); this.vr?.dispose(); this.vr = null; this.hud.dispose(); disposeTree(this.scene); this.onDispose(); this.e.renderOverride = null; input.lock(false); $('#gameui').innerHTML = ''; }
  abstract update(dt: number): void;
  onBegin() {} onTimeout() {} onOver(_: Winner) {} onLeft(_: string) {} onDispose() {} netTick() {} onVrPose(_: number[]) {} onPcPose(_: string, __: number[]) {}
}
