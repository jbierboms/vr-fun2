import { input } from './input';
/** Steuerknueppel am linken Rand; speist input.axis() */
export function addStick(parent: HTMLElement) {
  const o = document.createElement('div'); o.className = 'stick'; o.innerHTML = '<i></i>'; parent.append(o); const k = o.firstElementChild as HTMLElement; let id = -1;
  const mv = (e: PointerEvent) => { const r = o.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .75), y = (e.clientY - r.top - R) / (R * .75); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } input.stick.x = x; input.stick.y = -y; k.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
  o.onpointerdown = e => { id = e.pointerId; try { o.setPointerCapture(id); } catch { /* Test */ } mv(e); e.preventDefault(); }; o.onpointermove = e => { if (e.pointerId === id) mv(e); }; o.onpointerup = o.onpointercancel = e => { if (e.pointerId !== id) return; id = -1; input.stick.x = input.stick.y = 0; k.style.transform = ''; }; return o;
}
export function addPad(parent: HTMLElement, cls: string, text: string, key: string) { const b = document.createElement('button'); b.className = 'pad ' + cls; b.textContent = text; b.onpointerdown = e => { input.press(key); e.preventDefault(); }; parent.append(b); return b; }
