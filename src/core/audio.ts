import * as THREE from 'three';
import names from './sounds.json';
export interface PlayOpt { pos?: THREE.Vector3; vol?: number; rate?: number; ref?: number }
export interface Loop { stop(): void; vol(v: number): void; at(p: THREE.Vector3): void }

class AudioSys {
  ctx: AudioContext | null = null; master!: GainNode; music!: GainNode; buf = new Map<string, AudioBuffer>(); private wanted = new Set<() => void>();
  private noOgg = false; volume = Number(localStorage.getItem('vol') ?? .8); musicOn = localStorage.getItem('music') !== '0';
  /** Muss aus einer Nutzeraktion heraus gerufen werden (Browserregel). */
  unlock() {
    if (this.ctx) { void this.ctx.resume(); return; }
    this.ctx = new AudioContext(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
    this.music = this.ctx.createGain(); this.music.gain.value = this.musicOn ? .5 : 0; this.music.connect(this.master);
    void Promise.all(names.map(async n => { try { const get = async (x: string) => this.ctx!.decodeAudioData(await (await fetch(`sounds/${n}.${x}`)).arrayBuffer()); this.buf.set(n, await get(this.noOgg ? 'mp3' : 'ogg').catch(() => { this.noOgg = true; return get('mp3'); })); } catch (e) { console.warn('Sound', n, e); } })).then(() => { for (const f of [...this.wanted]) f(); this.wanted.clear(); });
  }
  setVolume(v: number) { this.volume = v; localStorage.setItem('vol', String(v)); if (this.ctx) this.master.gain.value = v; }
  setMusic(on: boolean) { this.musicOn = on; localStorage.setItem('music', on ? '1' : '0'); if (this.ctx) this.music.gain.value = on ? .5 : 0; }
  private chain(n: string, o: PlayOpt, loop: boolean) {
    const c = this.ctx!, s = c.createBufferSource(); s.buffer = this.buf.get(n)!; s.loop = loop; s.playbackRate.value = o.rate ?? 1;
    const g = c.createGain(); g.gain.value = o.vol ?? 1; s.connect(g); let p: PannerNode | null = null;
    if (o.pos) { p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = o.ref ?? 2; p.rolloffFactor = 1.2; p.positionX.value = o.pos.x; p.positionY.value = o.pos.y; p.positionZ.value = o.pos.z; g.connect(p); p.connect(this.master); }
    else g.connect(n.startsWith('mus_') ? this.music : this.master);
    s.start(); return { s, g, p };
  }
  play(n: string, o: PlayOpt = {}) { if (!this.ctx) return; if (!this.buf.has(n)) return; this.chain(n, { ...o, rate: (o.rate ?? 1) * (.96 + Math.random() * .08) }, false); }
  loop(n: string, o: PlayOpt = {}): Loop {
    let c: ReturnType<AudioSys['chain']> | null = null, dead = false, vol = o.vol ?? 1; const pos = o.pos?.clone();
    const go = () => { if (!dead) c = this.chain(n, { ...o, pos, vol }, true); };
    if (this.ctx && this.buf.has(n)) go(); else this.wanted.add(go);
    return { stop: () => { if (dead) return; dead = true; this.wanted.delete(go); if (c) { c.g.gain.setTargetAtTime(0, this.ctx!.currentTime, .1); c.s.stop(this.ctx!.currentTime + .5); } }, vol: v => { vol = v; c?.g.gain.setTargetAtTime(v, this.ctx!.currentTime, .05); }, at: p => { pos?.copy(p); if (c?.p) { c.p.positionX.value = p.x; c.p.positionY.value = p.y; c.p.positionZ.value = p.z; } } };
  }
  listen(p: THREE.Vector3, q: THREE.Quaternion) {
    if (!this.ctx) return; const l = this.ctx.listener, f = new THREE.Vector3(0, 0, -1).applyQuaternion(q), u = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
    if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; }
  }
}
export const audio = new AudioSys();
