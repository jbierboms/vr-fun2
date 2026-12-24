/** Tastatur und Maus. Tasten nach Position (KeyW...), damit QWERTZ/AZERTY passt. */
class Input {
  private down = new Set<string>(); private hit = new Set<string>(); private up = new Set<string>(); mx = 0; my = 0; wheel = 0; cx = 0; cy = 0; wantLock = false; enabled = true; sens = Number(localStorage.getItem('sens') ?? 1); canvas!: HTMLCanvasElement;
  init(c: HTMLCanvasElement) {
    this.canvas = c; const typing = (e: Event) => ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName);
    addEventListener('keydown', e => { if (typing(e)) return; if (!e.repeat) { this.down.add(e.code); this.hit.add(e.code); } if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { if (this.down.delete(e.code)) this.up.add(e.code); });
    c.addEventListener('mousedown', e => { if (this.wantLock && !this.locked) { void Promise.resolve(c.requestPointerLock()).catch(() => {}); return; } this.down.add('M' + e.button); this.hit.add('M' + e.button); });
    addEventListener('mouseup', e => { if (this.down.delete('M' + e.button)) this.up.add('M' + e.button); });
    addEventListener('mousemove', e => { this.cx = e.clientX; this.cy = e.clientY; if (this.locked || !this.wantLock) { this.mx += e.movementX; this.my += e.movementY; } });
    c.addEventListener('wheel', e => { this.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false }); c.addEventListener('contextmenu', e => e.preventDefault()); addEventListener('blur', () => this.down.clear());
  }
  get locked() { return document.pointerLockElement === this.canvas || !!(window as any).__test; }
  lock(on: boolean) { this.wantLock = on; if (!on && document.pointerLockElement) document.exitPointerLock(); }
  is(c: string) { return this.enabled && this.down.has(c); }
  pressed(c: string) { return this.enabled && this.hit.has(c); }
  released(c: string) { return this.up.has(c); }
  axis() { return { x: +this.is('KeyD') - +this.is('KeyA'), y: +this.is('KeyW') - +this.is('KeyS') }; }
  end() { this.hit.clear(); this.up.clear(); this.mx = this.my = this.wheel = 0; }
}
export const input = new Input();
