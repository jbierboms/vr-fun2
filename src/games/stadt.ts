/** Stadtplan fuer Nachtfalke: verwinkeltes Wegenetz aus Kreuzungen, Strassenmitten und Innenhoefen. Reine Rechnung, damit alle Rechner dieselbe Stadt bauen. */
export const PITCH = 18;
export interface Node { x: number; z: number; a: number[] }
export type Block = 'haus' | 'hof' | 'park';
/** Sperre quer ueber die Strasse: x/z Mitte, w Breite, along = Richtung der Strasse */
export interface Bar { x: number; z: number; w: number; along: 'x' | 'z'; kind: number }
export interface Plan { nodes: Node[]; blocks: Block[]; yard: number[]; bars: Bar[]; /** halbe Strassen: `${mitte}:${-1|1}` gesperrt */ shut: Set<string>; mid: (i: number, j: number, along: 'x' | 'z') => number }
const N = 5, at = (i: number) => (i - 2) * PITCH;
export const crossing = (i: number, j: number) => i * N + j;
export function plan(r: () => number): Plan {
  const mix = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nodes: Node[] = [], mids = new Map<string, number>(); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) nodes.push({ x: at(i), z: at(j), a: [] });
  const link = (a: number, b: number) => { nodes[a].a.push(b); nodes[b].a.push(a); }, cut = (a: number, b: number) => { nodes[a].a = nodes[a].a.filter(q => q !== b); nodes[b].a = nodes[b].a.filter(q => q !== a); };
  interface Half { m: number; c: number; s: number; along: 'x' | 'z'; line: string; keep: boolean } const halves: Half[] = [];
  for (const along of ['x', 'z'] as const) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if ((along === 'x' ? i : j) === N - 1) continue; const m = nodes.length, a = crossing(i, j), b = along === 'x' ? crossing(i + 1, j) : crossing(i, j + 1); nodes.push({ x: (nodes[a].x + nodes[b].x) / 2, z: (nodes[a].z + nodes[b].z) / 2, a: [] }); mids.set(along + i + ',' + j, m); link(a, m); link(m, b);
    const keep = along === 'z' && i === 2 && j === 3, line = along + (along === 'x' ? j : i); halves.push({ m, c: a, s: -1, along, line, keep }, { m, c: b, s: 1, along, line, keep }); // Startstrasse bleibt frei
  }
  const mid = (i: number, j: number, along: 'x' | 'z') => mids.get(along + i + ',' + j)!;
  // Bloecke: 2 Parks, 7 mit Gassen und Hof, Rest geschlossene Haeuser
  const kinds = mix<Block>([...Array(2).fill('park'), ...Array(7).fill('hof'), ...Array(7).fill('haus')]), yard = kinds.map(() => Math.floor(r() * 4));
  kinds.forEach((k, q) => { if (k === 'haus') return; const i = Math.floor(q / 4), j = q % 4, c = nodes.length; nodes.push({ x: at(i) + PITCH / 2, z: at(j) + PITCH / 2, a: [] }); for (const m of [mid(i, j, 'z'), mid(i + 1, j, 'z'), mid(i, j, 'x'), mid(i, j + 1, 'x')]) link(c, m); });
  const whole = () => { const seen = new Set([0]), q = [0]; while (q.length) for (const n of nodes[q.pop()!].a) if (!seen.has(n)) { seen.add(n); q.push(n); } return seen.size === nodes.length; };
  // Sperren setzen, solange alles erreichbar bleibt. Erst jede Strasse zweimal, dann auffuellen.
  const bars: Bar[] = [], shut = new Set<string>(), per = new Map<string, number>(); mix(halves);
  for (const goal of [1, 2, 9]) for (const h of halves) {
    if (bars.length >= 30 || h.keep || shut.has(h.m + ':' + h.s) || (per.get(h.line) ?? 0) >= goal) continue; cut(h.c, h.m); if (!whole()) { link(h.c, h.m); continue; }
    shut.add(h.m + ':' + h.s); per.set(h.line, (per.get(h.line) ?? 0) + 1); const c = nodes[h.c], ax = h.along === 'x', side = ax ? c.z : c.x, rim = Math.abs(side) > 35 ? Math.sign(side) : 0, off = -h.s * 4.8, w = rim ? 8.9 : 7.9;
    bars.push({ x: ax ? c.x + off : c.x + rim * .5, z: ax ? c.z + rim * .5 : c.z + off, w, along: h.along, kind: Math.floor(r() * 3) });
  }
  return { nodes, blocks: kinds, yard, bars, shut, mid };
}
/** Schritte bis zum Ziel fuer jeden Knoten */
export function field(nodes: Node[], goal: number): number[] { const d = nodes.map(() => 999), q = [goal]; d[goal] = 0; for (let k = 0; k < q.length; k++) for (const n of nodes[q[k]].a) if (d[n] === 999) { d[n] = d[q[k]] + 1; q.push(n); } return d; }
export const nearest = (nodes: Node[], x: number, z: number) => nodes.reduce((b, n, i) => Math.hypot(n.x - x, n.z - z) < Math.hypot(nodes[b].x - x, nodes[b].z - z) ? i : b, 0);
