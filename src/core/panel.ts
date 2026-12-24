import * as THREE from 'three';
import { V } from './util';
export interface Btn { id: string; text: string; x: number; y: number; w: number; h: number; color?: string; off?: boolean }
const FONT = '"Baloo 2", "Trebuchet MS", system-ui, sans-serif';
/** Tafel in der 3D-Welt mit Text und Knoepfen (fuer VR, wo es kein HTML gibt). */
export class Panel {
  mesh: THREE.Mesh; private c = document.createElement('canvas'); g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; btns: Btn[] = []; hover = ''; private key = '';
  constructor(public w: number, public h: number, public px = 640, opaque = true, top = false) {
    this.c.width = px; this.c.height = Math.round(px * h / w); this.g = this.c.getContext('2d')!; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthTest: !top, fog: false })); if (top) this.mesh.renderOrder = 999; this.mesh.userData.owned = true; this.mesh.userData.tex = this.tex; void opaque;
  }
  get H() { return this.c.height; }
  draw(key: string, f: (g: CanvasRenderingContext2D, W: number, H: number) => void) { const k = key + '|' + this.hover; if (k === this.key) return; this.key = k; const g = this.g; g.clearRect(0, 0, this.px, this.H); f(g, this.px, this.H); this.drawBtns(); this.tex.needsUpdate = true; }
  bg(color = 'rgba(35,38,58,.94)', r = 28) { const g = this.g; g.fillStyle = color; g.beginPath(); g.roundRect(4, 4, this.px - 8, this.H - 8, r); g.fill(); }
  text(t: string, x: number, y: number, size: number, color = '#f4efe6', align: CanvasTextAlign = 'left', weight = 700, max = 1e4) {
    const g = this.g; g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'top'; let line = '', yy = y;
    for (const para of t.split('\n')) { line = ''; for (const w of para.split(' ')) { const n = line ? line + ' ' + w : w; if (g.measureText(n).width > max && line) { g.fillText(line, x, yy); yy += size * 1.22; line = w; } else line = n; } g.fillText(line, x, yy); yy += size * 1.22; } return yy;
  }
  private drawBtns() { const g = this.g; for (const b of this.btns) { g.globalAlpha = b.off ? .4 : 1; g.fillStyle = b.color ?? '#3fa7a0'; g.beginPath(); g.roundRect(b.x, b.y, b.w, b.h, 16); g.fill(); if (this.hover === b.id && !b.off) { g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); } this.text(b.text, b.x + b.w / 2, b.y + b.h / 2 - b.h * .24, b.h * .4, '#fff', 'center'); g.globalAlpha = 1; } }
  /** Strahl gegen Tafel: liefert Knopf-ID */
  hit(o: THREE.Vector3, d: THREE.Vector3): { id: string; p: THREE.Vector3; u: number; v: number } | null {
    rc.set(o, d); rc.far = 30; this.mesh.updateWorldMatrix(true, false); const h = rc.intersectObject(this.mesh)[0]; if (!h?.uv) { this.hover = ''; return null; }
    const x = h.uv.x * this.px, y = (1 - h.uv.y) * this.H, b = this.btns.find(q => !q.off && x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h); this.hover = b?.id ?? ''; return { id: this.hover, p: h.point, u: x, v: y };
  }
}
const rc = new THREE.Raycaster();
/** Schriftzug, der immer zur Kamera zeigt */
export function label(text: string, size = .22, color = '#fff'): THREE.Sprite {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; g.font = `800 48px ${FONT}`; c.width = Math.ceil(g.measureText(text).width) + 32; c.height = 72; g.font = `800 48px ${FONT}`; g.fillStyle = 'rgba(35,38,58,.72)'; g.beginPath(); g.roundRect(0, 0, c.width, c.height, 24); g.fill(); g.fillStyle = color; g.textBaseline = 'middle'; g.fillText(text, 16, 38);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, fog: false })); s.scale.set(size * c.width / c.height, size, 1); s.userData.tex = t; return s;
}
void V;
