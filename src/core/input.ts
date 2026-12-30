import { isHeadset } from './device';
/** Tastatur und Maus. Tasten nach Position (KeyW...), damit QWERTZ/AZERTY passt. */
class Input {
  private down = new Set<string>(); private hit = new Set<string>(); private up = new Set<string>(); mx = 0; my = 0; wheel = 0; cx = 0; cy = 0; wantLock = false; enabled = true; sens = Number(localStorage.getItem('sens') ?? 1); canvas!: HTMLCanvasElement;
  /** Touch: Tippen wirkt wie ein Klick (M0), Wischen und Zoomen landen in dragX/dragY/pinch (pro Bild) */
  stick = { x: 0, y: 0 }; dragX = 0; dragY = 0; pinch = 1; touched = false;
  press(k: string) { this.hit.add(k); }
  /** Virtuelle Taste (Controller im Headset) */
  hold(k: string, on: boolean) { if (on) { this.down.add(k); this.hit.add(k); } else if (this.down.delete(k)) this.up.add(k); }
  /** Kopfdrehung im Headset fuer PC-Rollen: Aenderung des Winkels, Neigung absolut */
  look: { yaw: number; pitch: number; used: boolean } | null = null;
  private touch(c: HTMLCanvasElement) {
    const P = new Map<number, { x: number; y: number }>(); let sx = 0, sy = 0, t0 = 0, moved = false; const gap = () => { const [a, b] = [...P.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    c.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    c.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' && !(isHeadset && !this.wantLock)) return; this.touched = true; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 1) { sx = e.clientX; sy = e.clientY; t0 = e.timeStamp; moved = false; } else moved = true; });
    c.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) return; const g = P.size === 2 ? gap() : 0, dx = e.clientX - q.x, dy = e.clientY - q.y; if (!moved && Math.hypot(e.clientX - sx, e.clientY - sy) < 12) return; if (!moved) { moved = true; q.x = e.clientX; q.y = e.clientY; return; } q.x = e.clientX; q.y = e.clientY; this.dragX += dx / P.size; this.dragY += dy / P.size; if (g > 20) this.pinch *= gap() / g; });
    const up = (e: PointerEvent) => { if (!P.delete(e.pointerId)) return; if (e.type === 'pointerup' && !moved && e.timeStamp - t0 < 700) { this.cx = e.clientX; this.cy = e.clientY; this.hit.add('M0'); } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  init(c: HTMLCanvasElement) {
    this.touch(c);
    this.canvas = c; const typing = (e: Event) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName);
    addEventListener('keydown', e => { if (typing(e)) return; if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); } if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { if (this.down.delete(e.code)) this.up.add(e.code); });
    c.addEventListener('mousedown', e => { if (isHeadset && !this.wantLock) return; if (this.wantLock && !this.locked) { void Promise.resolve(c.requestPointerLock()).catch(() => {}); return; } this.down.add('M' + e.button); this.hit.add('M' + e.button); });
    addEventListener('mouseup', e => { if (this.down.delete('M' + e.button)) this.up.add('M' + e.button); });
    addEventListener('mousemove', e => { this.cx = e.clientX; this.cy = e.clientY; if (this.locked || !this.wantLock) { this.mx += e.movementX; this.my += e.movementY; } });
    c.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false }); c.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.down.clear());
  }
  get locked() { return document.pointerLockElement === this.canvas || !!(window as any).__test; }
  lock(on: boolean) { this.wantLock = on; if (!on && document.pointerLockElement) document.exitPointerLock(); }
  is(c: string) { return this.enabled && this.down.has(c); }
  pressed(c: string) { return this.enabled && this.hit.has(c); }
  released(c: string) { return this.up.has(c); }
  axis() { return { x: +this.is('KeyD') - +this.is('KeyA') + this.stick.x, y: +this.is('KeyW') - +this.is('KeyS') + this.stick.y }; }
  end() { this.hit.clear(); this.up.clear(); this.mx = this.my = this.wheel = this.dragX = this.dragY = 0; this.pinch = 1; }
}
export const input = new Input();
