import { joinRoom } from 'trystero';
export const APP_ID = 'vrgame-minispiele-v1';
export type Handler = (data: any, from: string) => void;
export interface Transport { id: string; send(m: any, to?: string): void; leave(): void; mic?(s: MediaStream | null): void; ping?(id: string): Promise<number> }
interface Cb { msg(m: any, from: string): void; join(id: string): void; leave(id: string): void; error(e: string): void; voice(id: string, s: MediaStream): void }

/** Internet: WebRTC direkt zwischen den Browsern, Vermittlung ueber oeffentliche Nostr-Relays. */
async function p2p(code: string, cb: Cb): Promise<Transport> {
  // Optional: public/config.json mit eigenen TURN-Servern oder Relays (siehe README)
  let cfg: { turn?: any[]; relays?: string[] } = {}; try { const r = await fetch('config.json'); if (r.ok) cfg = await r.json(); } catch { /* keine Datei noetig */ }
  const room = joinRoom({ appId: APP_ID, password: code, ...(cfg.turn?.length ? { turnConfig: cfg.turn } : {}), ...(cfg.relays?.length ? { relayConfig: { urls: cfg.relays } } : {}) }, code);
  const act = room.makeAction<any>('m'); let stream: MediaStream | null = null; const peers = new Set<string>();
  act.onMessage((d, c) => cb.msg(d, c.peerId));
  room.onPeerJoin(({ peerId }) => { peers.add(peerId); cb.join(peerId); if (stream) void room.addStream(stream, { target: peerId }); });
  room.onPeerLeave(({ peerId }) => { peers.delete(peerId); cb.leave(peerId); });
  room.onPeerStream((s, c) => cb.voice(c.peerId, s)); room.onError(e => cb.error(e.code));
  const self = await room.getSelf();
  return { id: self.peerId, send: (m, to) => { if (peers.size) act.send(m, to ? { target: to } : undefined).catch(() => {}); }, leave: () => void room.leave(), ping: id => room.ping(id),
    mic: s => { if (stream) room.removeStream(stream); stream = s; if (s) void room.addStream(s); } };
}
/** Test/Offline: zwei Tabs im selben Browser (?local). */
async function local(code: string, cb: Cb): Promise<Transport> {
  const id = 'L' + Math.random().toString(36).slice(2, 10), ch = new BroadcastChannel('vrgame-' + code), seen = new Set<string>();
  const post = (k: string, d?: any, to?: string) => ch.postMessage({ k, d, to, from: id });
  ch.onmessage = e => { const { k, d, to, from } = e.data; if (to && to !== id) return; if (k === 'bye') { if (seen.delete(from)) cb.leave(from); return; } if (!seen.has(from)) { seen.add(from); post('hi', 0, from); cb.join(from); } if (k === 'm') cb.msg(d, from); };
  addEventListener('pagehide', () => post('bye')); setTimeout(() => post('hi'), 0);
  return { id, send: (m, to) => post('m', m, to), leave: () => { post('bye'); ch.close(); } };
}

export interface Player { id: string; name: string; vr: boolean; touch?: boolean }
export class Net {
  t!: Transport; private h = new Map<string, Set<Handler>>(); onJoin = (_: string) => {}; onLeave = (_: string) => {}; onError = (_: string) => {}; private voices = new Map<string, HTMLAudioElement>(); private stream: MediaStream | null = null;
  constructor(public code: string, private isLocal: boolean) {}
  get id() { return this.t.id; }
  async open() {
    this.t = await (this.isLocal ? local : p2p)(this.code, { msg: (m, f) => { if (Array.isArray(m)) this.dispatch(m[0], m[1], f); }, join: id => this.onJoin(id), error: e => this.onError(e),
      leave: id => { this.voices.get(id)?.remove(); this.voices.delete(id); this.onLeave(id); },
      voice: (id, s) => { const a = this.voices.get(id) ?? document.body.appendChild(document.createElement('audio')); a.autoplay = true; a.srcObject = s; this.voices.set(id, a); void a.play().catch(() => {}); } });
  }
  dispatch(k: string, d: any, f: string) { for (const x of [...(this.h.get(k) ?? [])]) x(d, f); }
  on(k: string, f: Handler) { if (!this.h.has(k)) this.h.set(k, new Set()); this.h.get(k)!.add(f); return () => { this.h.get(k)?.delete(f); }; }
  send(k: string, d: any = 0, to?: string) { this.t.send([k, d], to); }
  async mic(on: boolean): Promise<boolean> {
    if (!this.t.mic) return false;
    if (!on) { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.t.mic(null); return false; }
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); this.t.mic(this.stream); return true;
  }
  close() { this.stream?.getTracks().forEach(t => t.stop()); this.voices.forEach(a => a.remove()); this.t?.leave(); }
}
