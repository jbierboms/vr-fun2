/** Runen-Erkennung nach dem $P-Verfahren (Punktwolke): unabhaengig von Startpunkt und Zeichenrichtung. Ohne Abhaengigkeiten, damit es sich einzeln testen laesst. */
export type P = [number, number];
export interface Rune { id: string; path: P[]; alt?: P[][] }
const circle: P[] = Array.from({ length: 33 }, (_, i) => [Math.cos(i / 32 * Math.PI * 2 - Math.PI / 2), Math.sin(i / 32 * Math.PI * 2 - Math.PI / 2)]);
/** y zeigt nach unten (Bildschirm) */
export const RUNES: Rune[] = [
  { id: 'fire', path: [[0, -1], [1, .8], [-1, .8], [0, -1]], alt: [[[-1, -.8], [1, -.8], [0, 1], [-1, -.8]]] },
  { id: 'ice', path: [[-1, -1], [1, -1], [-1, 1], [1, 1]], alt: [[[1, -1], [-1, -1], [1, 1], [-1, 1]], [[-1, 1], [-1, -1], [1, 1], [1, -1]], [[-1, -1], [-1, 1], [1, -1], [1, 1]]] },
  { id: 'bolt', path: [[-.8, -1], [0, 1], [.8, -1]], alt: [[[-.8, 1], [0, -1], [.8, 1]]] },
  { id: 'rock', path: circle },
  { id: 'sickle', path: [[-1, 0], [1, 0]] },
  { id: 'ward', path: [[0, 1], [0, -1]] }];
const N = 32, dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const pathLen = (p: P[]) => { let l = 0; for (let i = 1; i < p.length; i++) l += dist(p[i - 1], p[i]); return l; };
function resample(src: P[]): P[] { const p = src.map(q => [q[0], q[1]] as P), I = pathLen(p) / (N - 1), out: P[] = [p[0]]; let D = 0; for (let i = 1; i < p.length; i++) { const d = dist(p[i - 1], p[i]); if (d > 0 && D + d >= I) { const t = (I - D) / d, q: P = [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])]; out.push(q); p.splice(i, 0, q); D = 0; } else D += d; } while (out.length < N) out.push(p[p.length - 1]); return out.slice(0, N); }
function norm(src: P[]): P[] { const p = resample(src), xs = p.map(q => q[0]), ys = p.map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0 || 1, h = Math.max(...ys) - y0 || 1, s = Math.max(w, h), r = Math.max(.55, Math.min(w, h) / s); /* leicht entzerren: schmale und breite Zeichnungen gelten auch */ const q = p.map(a => [(a[0] - x0) / (w < h ? h * r : s), (a[1] - y0) / (h < w ? w * r : s)] as P), cx = q.reduce((a, b) => a + b[0], 0) / N, cy = q.reduce((a, b) => a + b[1], 0) / N; return q.map(a => [a[0] - cx, a[1] - cy]); }
function cloud(a: P[], b: P[], start: number) { const used = new Uint8Array(N); let sum = 0, i = start; do { let m = 1e9, k = 0; for (let j = 0; j < N; j++) if (!used[j]) { const d = dist(a[i], b[j]); if (d < m) { m = d; k = j; } } used[k] = 1; sum += (1 - ((i - start + N) % N) / N) * m; i = (i + 1) % N; } while (i !== start); return sum; }
const match = (a: P[], b: P[]) => { let m = 1e9; for (let i = 0; i < N; i += 5) m = Math.min(m, cloud(a, b, i), cloud(b, a, i)); return m; };
let T: { id: string; p: P[] }[] | null = null;
/** Liefert die Rune und ihre Guete (0..1) oder null */
export function recognize(raw: P[]): { id: string; q: number } | null {
  const L = pathLen(raw); if (raw.length < 3 || L < 1) return null; const a = raw[0], b = raw[raw.length - 1], xs = raw.map(p => p[0]), ys = raw.map(p => p[1]), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  // Striche: schmale Zeichnung, bei der Anfang und Ende weit auseinander liegen
  if (dist(a, b) / Math.hypot(w, h) > .85) { const dx = (b[0] - a[0]) / dist(a, b), dy = (b[1] - a[1]) / dist(a, b); let off = 0; for (const p of raw) off = Math.max(off, Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx)); const k = off / dist(a, b); if (k < .17) { const g = Math.abs(dy); const q = 1 - k * 2; return g < .5 ? { id: 'sickle', q } : g > .82 ? { id: 'ward', q } : null; } }
  T ??= RUNES.slice(0, 4).flatMap(r => [r.path, ...(r.alt ?? [])].map(p => ({ id: r.id, p: norm(p) }))); const n = norm(raw); let best = '', m = 1e9; for (const t of T) { const d = match(n, t.p); if (d < m) { m = d; best = t.id; } } const q = Math.max(0, 1 - m / 4.2); return q > .56 ? { id: best, q } : null;
}
