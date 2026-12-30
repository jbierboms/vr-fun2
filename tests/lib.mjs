import { chromium } from 'playwright-core'; import { mkdirSync } from 'node:fs';
mkdirSync('.shots', { recursive: true });
export const sleep = ms => new Promise(r => setTimeout(r, ms));
const URL_ = process.env.URL_ ?? 'http://localhost:5300/';
export async function setup({ n = 2, query = 'local', w = 720, h = 405, args = [], init = null, phones = [] } = {}) {
  try { await fetch(URL_); } catch { throw new Error('Testserver fehlt: bitte tests/run.sh benutzen'); }
  const br = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium-browser', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling', '--autoplay-policy=no-user-gesture-required', ...args] });
  const ctx = await br.newContext({ viewport: { width: w, height: h } }); ctx.setDefaultTimeout(9000); const errors = [], pages = []; await ctx.addInitScript(() => { window.__test = true; });
  for (let i = 0; i < n; i++) { const p = await ctx.newPage(); if (init) await init(p, i); p.on('pageerror', e => errors.push(`P${i}: ${e.stack?.split('\n').slice(0, 4).join(' | ')}`)); p.on('console', m => { if (m.type() === 'error' && !/favicon|404|WebSocket|ERR_/.test(m.text())) errors.push(`P${i} console: ${m.text().slice(0, 300)}`); });
    await p.addInitScript(k => { localStorage.setItem('name', k); localStorage.setItem('music', '0'); }, ['Anna', 'Ben', 'Cem', 'Dana', 'Emil'][i]); const ph = phones.includes(i); if (ph) { await p.setViewportSize(ph && typeof phones.at(-1) === 'object' ? phones.at(-1) : { width: 390, height: 780 }); await (await ctx.newCDPSession(p)).send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); } await p.goto(`${URL_}?${query}${ph ? '&touch' : ''}`); await p.waitForSelector('#nm', { timeout: 30000 }); pages.push(p); }
  const close = async () => { await br.close(); };
  const bad = [], check = (ok, t) => { console.log(`${ok ? 'OK  ' : 'FAIL'} ${t}`); if (!ok) { [...new Set(errors)].slice(0, 6).forEach(e => console.log('   ', e)); void Promise.all(pages.map((p, i) => p.screenshot({ path: `.shots/fail_${i}.png` }).catch(() => 0))).then(() => br.close()).finally(() => process.exit(1)); } };
  const done = async () => { check(!errors.length, 'keine Laufzeitfehler'); [...new Set(errors)].slice(0, 8).forEach(e => console.log('   ', e)); await close(); process.exit(bad.length ? 1 : 0); };
  const until = async (p, f, t = 15000, a) => { const s = Date.now(); /* grosszuegig: Software-Rendering laeuft unter Last langsamer als Echtzeit */ while (Date.now() - s < t * 2.5) { if (await p.evaluate(f, a).catch(() => false)) return true; await sleep(100); } return false; };
  return { br, ctx, pages, errors, check, done, until, close };
}
/** Oeffnet einen Raum und laesst die anderen beitreten. */
export async function joinAll(t, timeout = 15000) { const [a, ...r] = t.pages; await a.click('#new'); await a.waitForSelector('.code', { timeout }); const code = (await a.textContent('.code')).trim(); for (const p of r) { await p.fill('#cd', code); await p.click('#join'); } for (const p of t.pages) t.check(await t.until(p, n => window.__app.S?.players.length === n, timeout, t.pages.length), 'Lobby vollständig'); return code; }
export async function play(t, id, variant = 0, vr = 0) { await t.pages[0].evaluate(([id, variant, vr]) => { const s = window.__app.S; window.__app.hostSet({ game: id, variant, vrId: s.players[vr].id }); }, [id, variant, vr]); await t.pages[0].click('#go'); for (const p of t.pages) { await p.waitForSelector('#ok', { timeout: 20000 }); await p.click('#ok'); } for (const p of t.pages) t.check(await t.until(p, () => window.__game?.running), 'Runde läuft'); }
export const shot = (p, n) => p.screenshot({ path: `.shots/${n}.png` });

/** Bild direkt nach dem Rendern (im VR-Modus zeigt der normale Screenshot alte Bilder) */
export async function xrShot(p, n) { const u = await p.evaluate(() => new Promise(r => { const e = __app.e; e.renderOverride = () => { e.renderOverride = null; e.renderer.render(e.scene, e.camera); r(e.renderer.domElement.toDataURL('image/png')); return true; }; })); (await import('node:fs')).writeFileSync(`.shots/${n}.png`, Buffer.from(u.split(',')[1], 'base64')); }

/** Echte Touch-Ereignisse ueber das DevTools-Protokoll. pts = [[x,y],...] */
export async function finger(p, pts, ms = 12) { p.__cdp ??= await p.context().newCDPSession(p); const S = (type, q) => p.__cdp.send('Input.dispatchTouchEvent', { type, touchPoints: q ? [{ x: q[0], y: q[1], id: 1 }] : [] }); await S('touchStart', pts[0]); for (const q of pts.slice(1)) { await S('touchMove', q); await sleep(ms); } await S('touchEnd'); }
export const trace = (path, cx, cy, s, n = 7) => path.flatMap((q, i) => i ? Array.from({ length: n }, (_, j) => [cx + s * (path[i - 1][0] + (q[0] - path[i - 1][0]) * (j + 1) / n), cy + s * (path[i - 1][1] + (q[1] - path[i - 1][1]) * (j + 1) / n)]) : [[cx + q[0] * s, cy + q[1] * s]]);
