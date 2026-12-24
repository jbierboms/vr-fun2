import { Engine } from './core/engine'; import { loadAssets } from './core/assets'; import { audio, Loop } from './core/audio'; import { input } from './core/input'; import { Net, Player } from './core/net'; import { settings } from './core/vrplayer'; import { Game, GameDef, Winner, RoleInfo } from './core/game'; import { $, esc } from './core/hud'; import { Panel } from './core/panel'; import { V } from './core/util'; import { Lobby3D } from './lobby3d'; import { GAMES } from './games';
interface LobbyState { host: string; players: Player[]; game: string; variant: number; vrId: string; phase: 'lobby' | 'game'; round: number }
interface Start { game: string; variant: number; seed: number; round: number; players: Player[]; vrId: string }
const qs = new URLSearchParams(location.search), isLocal = qs.has('local'), ui = $('#ui'), corner = $('#corner');
const e = new Engine($('#c')); input.init($('#c') as HTMLCanvasElement);
let net: Net | null = null, S: LobbyState | null = null, room3d: Lobby3D | null = null, game: Game | null = null, def: GameDef | null = null, last: Start | null = null, music: Loop | null = null, result: { w: Winner; text: string } | null = null, micOn = false, status = ''; let resPanel: Panel | null = null;
const myName = () => localStorage.getItem('name') || 'Spieler ' + (100 + Math.floor(Math.random() * 900)); let name = myName();
const isHost = () => !!net && S?.host === net.id; const maxPlayers = 5;
const btn = (id: string, text: string, cls = '', dis = false) => `<button id="${id}" class="${cls}" ${dis ? 'disabled' : ''}>${text}</button>`;
const click = (id: string, f: () => void) => { const b = document.getElementById(id); if (b) b.onclick = () => { audio.unlock(); audio.play('click', { vol: .5 }); f(); }; };
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(5)), x => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');

// ------------------------------------------------------------ Eckknoepfe
function drawCorner() {
  corner.innerHTML = (e.xrOk && !e.inXR ? btn('xr', 'VR starten', 'red') : '') + (net && !isLocal ? btn('mic', micOn ? 'Mikro an' : 'Mikro aus', micOn ? '' : 'plain') : '') + btn('opt', 'Optionen', 'plain');
  click('xr', () => void e.enterXR().catch(x => alert('VR konnte nicht gestartet werden: ' + x.message)));
  click('mic', async () => { try { micOn = await net!.mic(!micOn); } catch { alert('Kein Zugriff auf das Mikrofon. Bitte im Browser erlauben.'); micOn = false; } drawCorner(); });
  click('opt', options);
}
function options() {
  if ($('#opts')) { $('#opts').remove(); return; } const d = document.createElement('div'); d.id = 'opts'; d.className = 'card'; d.style.cssText = 'position:fixed;right:18px;top:64px;width:290px;z-index:9';
  d.innerHTML = `<label>Lautstärke</label><input id="vol" type="range" min="0" max="1" step=".05" value="${audio.volume}" style="width:100%"><label style="margin-top:12px">Mausempfindlichkeit</label><input id="sens" type="range" min=".3" max="2.5" step=".1" value="${input.sens}" style="width:100%"><p style="margin-top:14px"><label><input id="mus" type="checkbox" ${audio.musicOn ? 'checked' : ''}> Musik</label><label><input id="tp" type="checkbox" ${settings.teleport ? 'checked' : ''}> In VR per Teleport bewegen (rechter Stick nach vorn)</label></p>${game ? btn('quit', 'Runde verlassen', 'red small') : ''}`;
  document.body.append(d); ($('#vol') as HTMLInputElement).oninput = x => audio.setVolume(+(x.target as HTMLInputElement).value); ($('#sens') as HTMLInputElement).oninput = x => { input.sens = +(x.target as HTMLInputElement).value; localStorage.setItem('sens', String(input.sens)); };
  ($('#mus') as HTMLInputElement).onchange = x => audio.setMusic((x.target as HTMLInputElement).checked); ($('#tp') as HTMLInputElement).onchange = x => { settings.teleport = (x.target as HTMLInputElement).checked; localStorage.setItem('teleport', settings.teleport ? '1' : '0'); }; click('quit', () => { d.remove(); if (isHost()) toLobby(); else leaveRoom(); });
}
// ------------------------------------------------------------ Menue
function menu(msg = '') {
  room3d ??= new Lobby3D(e); ui.className = 'center'; const h = location.hash.slice(1).toUpperCase();
  ui.innerHTML = `<div class="card"><h1>Riesen &amp; Wichtel</h1><p>Sieben Minispiele. Einer spielt in VR, die anderen am PC, und jeder macht etwas ganz anderes.</p>${msg ? `<p style="color:var(--red);font-weight:700">${esc(msg)}</p>` : ''}
  <label for="nm">Dein Name</label><input type="text" id="nm" maxlength="16" value="${esc(name)}"><hr>
  ${h ? `<p>Du wurdest in Raum <b>${esc(h)}</b> eingeladen.</p>${btn('joinh', 'Raum beitreten')} ${btn('new', 'Eigenen Raum öffnen', 'plain')}` : `${btn('new', 'Raum öffnen')}<hr><label for="cd">Oder Raumcode eingeben</label><div class="row"><input type="text" id="cd" maxlength="5" style="width:150px;text-transform:uppercase;letter-spacing:3px" placeholder="ABCDE">${btn('join', 'Beitreten', 'plain')}</div>`}</div>`;
  const keep = () => { name = ($('#nm') as HTMLInputElement).value.trim() || name; localStorage.setItem('name', name); };
  click('new', () => { keep(); void enter(newCode(), true); }); click('joinh', () => { keep(); void enter(h, false); }); const j = () => { const c = ($('#cd') as HTMLInputElement).value.trim().toUpperCase(); if (c.length === 5) { keep(); void enter(c, false); } }; click('join', j); const cd = $('#cd'); if (cd) cd.onkeydown = x => { if (x.key === 'Enter') { audio.unlock(); j(); } }; drawCorner();
}
async function enter(code: string, create: boolean) {
  ui.innerHTML = `<div class="card"><h2>Verbinde …</h2></div>`; const n = net = new Net(code, isLocal); music ??= audio.loop('mus_lobby', { vol: .5 });
  n.onJoin = id => { n.send('hello', { name, vr: e.xrOk }, id); if (isHost()) sync(); };
  n.onLeave = id => { if (!S) return; audio.play('leave', { vol: .5 }); S.players = S.players.filter(p => p.id !== id); if (S.host === id) S.host = S.players[0]?.id ?? n.id; if (S.vrId === id) S.vrId = S.players[0]?.id ?? ''; if (game) { if (id === last?.vrId) { if (isHost()) toLobby(); } else game.leave(id); } if (isHost()) sync(); draw(); };
  n.onError = c => { status = ({ 'relay-failed': 'Vermittlung nicht erreichbar. Prüfe die Internetverbindung.', 'peer-connect-failed': 'Direkte Verbindung zu einem Mitspieler gescheitert. Oft hilft ein anderes Netz oder ein TURN-Server.', 'decrypt-failed': '' } as Record<string, string>)[c] ?? ''; draw(); };
  n.on('hello', (d, f) => { if (!isHost() || !S) return; const p = S.players.find(q => q.id === f); if (p) { p.vr = d.vr; p.name = String(d.name).slice(0, 16); } else { if (S.players.length >= maxPlayers) { n.send('full', 0, f); return; } S.players.push({ id: f, name: String(d.name).slice(0, 16), vr: !!d.vr }); audio.play('join', { vol: .6 }); if (d.vr && !S.players.find(q => q.id === S!.vrId)?.vr) S.vrId = f; } sync(); draw(); });
  n.on('lobby', (d: LobbyState, f) => { if (isHost() && f !== n.id && !(d.players.length > S!.players.length || (d.players.length === S!.players.length && d.host < n.id))) return; if ((S?.players.length ?? 0) < d.players.length) audio.play('join', { vol: .6 }); const was = S?.phase; S = d; if (was === 'game' && d.phase === 'lobby') endGame(); draw(); });
  n.on('start', (d: Start) => startGame(d)); n.on('full', () => leaveRoom('Der Raum ist voll (höchstens 5 Spieler).')); n.on('takevr', (_d, f) => { if (isHost() && S) { S.vrId = f; sync(); draw(); } });
  try { await n.open(); } catch (x) { net = null; menu('Verbindung fehlgeschlagen: ' + (x as Error).message); return; }
  if (net !== n) return; history.replaceState(0, '', location.pathname + location.search + '#' + code);
  if (create) S = { host: n.id, players: [{ id: n.id, name, vr: e.xrOk }], game: GAMES[0].id, variant: 0, vrId: n.id, phase: 'lobby', round: 0 }; draw(); drawCorner();
}
function leaveRoom(msg = '') { endGame(); net?.close(); net = null; S = null; micOn = false; status = ''; history.replaceState(0, '', location.pathname + location.search); menu(msg); }
const sync = () => { if (S && net) net.send('lobby', S); };
function hostSet(p: Partial<LobbyState>) { if (!S || !isHost()) return; Object.assign(S, p); sync(); draw(); }
// ------------------------------------------------------------ Lobby
function draw() {
  if (game || !net) return; room3d ??= new Lobby3D(e);
  if (!S) { ui.className = 'center'; ui.innerHTML = `<div class="card"><h2>Suche Raum ${esc(net.code)} …</h2><p>Das dauert meist ein paar Sekunden. Der andere Spieler muss den Raum geöffnet haben.</p><p style="color:var(--red)">${esc(status)}</p>${btn('back', 'Abbrechen', 'plain')}</div>`; click('back', () => leaveRoom()); return; }
  const s = S, host = isHost(), g = GAMES.find(x => x.id === s.game)!, r = rolesOf(g, s.variant); room3d.selected = s.game; room3d.players(s.players, net.id); ui.className = '';
  ui.innerHTML = `<div id="lobby"><div class="card side"><div class="row"><div class="grow"><span class="mut">Raumcode</span><div class="code">${esc(net.code)}</div></div>${btn('copy', 'Link kopieren', 'small plain')}</div><p style="color:var(--red);margin:0">${esc(status)}</p><hr style="margin:12px 0 4px">
  ${s.players.map(p => `<div class="pl"><b>${esc(p.name)}${p.id === net!.id ? ' (du)' : ''}</b><span class="tag ${p.id === s.vrId ? 'vr' : ''}">${p.id === s.vrId ? 'VR-Rolle' : 'PC-Rolle'}</span>${host && p.id !== s.vrId ? `<button class="small plain" data-vr="${esc(p.id)}">VR-Rolle</button>` : ''}</div>`).join('')}
  ${s.players.length < 2 ? '<p class="mut" style="margin-top:12px">Schick den Link an deine Mitspieler. Du kannst dir die VR-Rolle auch allein ansehen.</p>' : ''}${!host && s.vrId !== net.id ? `<p style="margin-top:12px">${btn('take', 'Ich nehme die VR-Rolle', 'small plain')}</p>` : ''}
  <hr style="margin:14px 0"><h2>${g.title}</h2><p>${g.blurb}</p><p class="mut"><b>VR:</b> ${r.vrRole.goal}<br><b>PC:</b> ${r.pcRole.goal}</p>${g.variants ? `<div class="row" style="margin-bottom:14px">${g.variants.map((v, i) => `<button class="small ${i === s.variant ? '' : 'plain'}" data-var="${i}" ${host ? '' : 'disabled'}>${v}</button>`).join('')}</div>` : ''}
  <div class="row foot">${host ? btn("go", 'Runde starten') : `<b>${esc(s.players.find(p => p.id === s.host)?.name ?? 'Der Gastgeber')} wählt das Spiel.</b>`}${btn('back', 'Verlassen', 'plain')}</div><p class="mut" style="margin:12px 0 0">Die VR-Rolle lässt sich auch ohne Headset mit Maus und Tastatur spielen.</p></div>
  <div class="games">${GAMES.map(x => `<button class="game ${x.id === s.game ? 'on' : ''}" data-g="${x.id}" ${host ? '' : 'disabled style="opacity:1"'}><small>${x.kind}</small><i>${x.icon}</i><b>${x.title}</b>${x.blurb}</button>`).join('')}</div></div>`;
  click('copy', () => { void navigator.clipboard.writeText(location.href).then(() => { $('#copy').textContent = 'Kopiert'; }).catch(() => prompt('Link zum Kopieren:', location.href)); }); click('back', () => leaveRoom()); click('go', hostStart); click('take', () => net!.send('takevr', 0, s.host));
  document.querySelectorAll<HTMLElement>('[data-g]').forEach(b => b.onclick = () => { audio.play('click', { vol: .5 }); hostSet({ game: b.dataset.g!, variant: 0 }); }); document.querySelectorAll<HTMLElement>('[data-vr]').forEach(b => b.onclick = () => hostSet({ vrId: b.dataset.vr! })); document.querySelectorAll<HTMLElement>('[data-var]').forEach(b => b.onclick = () => hostSet({ variant: +b.dataset.var! })); drawVrLobby();
}
function drawVrLobby() {
  if (!room3d || !S || !net) return; const p = room3d.panel, s = S, host = isHost(), g = GAMES.find(x => x.id === s.game)!, r = rolesOf(g, s.variant);
  p.btns = GAMES.map((x, i) => ({ id: 'g:' + x.id, text: x.title, x: 30, y: 100 + i * 82, w: 430, h: 70, color: x.id === s.game ? '#cf4a46' : '#4b5570', off: !host })); if (g.variants) g.variants.forEach((v, i) => p.btns.push({ id: 'v:' + i, text: v, x: 500 + i * 290, y: 455, w: 275, h: 58, color: i === s.variant ? '#cf4a46' : '#4b5570', off: !host })); if (host) p.btns.push({ id: 'go', text: 'Runde starten', x: 500, y: 600, w: 360, h: 88 }); else if (s.vrId !== net.id) p.btns.push({ id: 'take', text: 'VR-Rolle nehmen', x: 500, y: 600, w: 360, h: 88 });
  room3d.onPick = id => { if (id.startsWith('g:')) hostSet({ game: id.slice(2), variant: 0 }); else if (id.startsWith('v:')) hostSet({ variant: +id.slice(2) }); else if (id === 'go') hostStart(); else if (id === 'take') net!.send('takevr', 0, s.host); };
  const key = JSON.stringify([s.game, s.variant, s.vrId, s.players, host]); vrDraw = () => p.draw(key, () => { p.bg(); p.text(`Raum ${net!.code}`, 36, 28, 48, '#f5c84c', 'left', 800); p.text(g.title, 500, 100, 46, '#fff', 'left', 800); let y = p.text(g.blurb, 500, 158, 28, '#fff', 'left', 600, 560); y = p.text('VR: ' + r.vrRole.goal, 500, y + 10, 26, '#9ad3ea', 'left', 600, 560); p.text('PC: ' + r.pcRole.goal, 500, y + 6, 26, '#f5c84c', 'left', 600, 560); p.text(s.players.map(q => q.name + (q.id === s.vrId ? ' (VR)' : '')).join(', '), 500, 540, 26, '#fff', 'left', 600, 560); });
}
let vrDraw: (() => void) | null = null;
const rolesOf = (g: GameDef, v: number): { vrRole: RoleInfo; pcRole: RoleInfo } => g.variantRoles?.[v] ?? g;
function hostStart() { if (!S || !net || !isHost() || S.phase === 'game') return; S.round++; S.phase = 'game'; if (!S.players.some(p => p.id === S!.vrId)) S.vrId = net.id; const d: Start = { game: S.game, variant: S.variant, seed: Math.floor(Math.random() * 2 ** 31), round: S.round, players: S.players, vrId: S.vrId }; sync(); net.send('start', d); startGame(d); }
function toLobby() { if (!isHost() || !S) return; S.phase = 'lobby'; sync(); endGame(); draw(); }
// ------------------------------------------------------------ Runde
function startGame(d: Start) {
  if (!net) return; endGame(true); last = d; def = GAMES.find(g => g.id === d.game)!; room3d?.dispose(); room3d = null; music?.stop(); music = null; $('#opts')?.remove(); if (S) { S.phase = 'game'; S.round = d.round; }
  const g = game = def.make({ e, net, players: d.players, vrId: d.vrId, pcIds: d.players.map(p => p.id).filter(i => i !== d.vrId), seed: d.seed, round: d.round, variant: d.variant, onEnd: (w, text) => { result = { w, text }; setTimeout(() => { if (game === g) showResult(); }, 2200); } }); (window as any).__game = g;
  const r = rolesOf(def, d.variant)[g.isVr ? 'vrRole' : 'pcRole']; g.hud.set(r.goal);
  if (e.inXR) { ui.innerHTML = ''; g.hud.toast(r.name + ': ' + r.goal, 7); g.start(); }
  else { ui.className = 'center'; ui.innerHTML = `<div class="card"><span class="mut">${def.title}</span><h1>${r.name}</h1><p>${r.goal}</p><div class="keys">${r.keys}</div><div class="row">${btn('ok', 'Los geht’s')}${g.isVr && e.xrOk ? btn('okvr', 'In VR spielen', 'red') : ''}</div></div>`; const go = () => { ui.innerHTML = ''; g.start(); if (input.wantLock) void Promise.resolve(input.canvas.requestPointerLock?.()).catch(() => {}); }; click('ok', go); click('okvr', () => { go(); void e.enterXR(); }); }
}
function endGame(quiet = false) { if (resPanel) { resPanel.mesh.removeFromParent(); resPanel = null; } if (!game) return; game.dispose(); game = null; result = null; (window as any).__game = null; ui.innerHTML = ''; $('#opts')?.remove(); e.camera.position.set(0, 0, 0); if (!quiet) { music = audio.loop('mus_lobby', { vol: .5 }); room3d ??= new Lobby3D(e); } }
function again(swap: boolean) { if (!S || !isHost()) return; S.phase = 'lobby'; if (swap && S.players.length > 1) { const i = S.players.findIndex(p => p.id === S!.vrId); S.vrId = S.players[(i + 1) % S.players.length].id; } hostStart(); }
const head = () => { if (!result || !game) return ''; const w = result.w; return w === 'team' ? 'Geschafft!' : w === 'none' ? 'Leider gescheitert' : (w === 'vr') === game.isVr ? 'Gewonnen!' : 'Verloren'; };
function showResult() {
  if (!result || !game) return; input.lock(false); const host = isHost(); ui.className = 'center';
  ui.innerHTML = `<div class="card"><h1>${head()}</h1><p>${esc(result.text)}</p>${host ? `<div class="row">${btn('swap', 'Rollen tauschen')}${btn('again', 'Nochmal', 'plain')}${btn('tolobby', 'Zur Lobby', 'plain')}</div>` : '<p class="mut">Der Gastgeber entscheidet, wie es weitergeht.</p>'}</div>`;
  click('swap', () => again(true)); click('again', () => again(false)); click('tolobby', toLobby);
  if (e.inXR && game.vr) { const v = game.vr, p = resPanel = new Panel(1.3, .75, 900, true, true); p.mesh.scale.setScalar(v.scale); const f = v.fwd(); f.y = 0; f.normalize(); p.mesh.position.copy(v.head).addScaledVector(f, 1.5 * v.scale); p.mesh.lookAt(v.head); e.scene.add(p.mesh); if (host) p.btns = [{ id: 'swap', text: 'Rollen tauschen', x: 40, y: 390, w: 300, h: 80 }, { id: 'again', text: 'Nochmal', x: 360, y: 390, w: 230, h: 80 }, { id: 'lobby', text: 'Lobby', x: 610, y: 390, w: 230, h: 80 }]; }
}
e.onXR = on => { drawCorner(); if (game?.vr) { const v = game.vr; v.place(v.head.x, v.floor, v.head.z, v.yaw); } if (on && game && ui.innerHTML) { document.getElementById('ok')?.click(); } if (room3d && S) { room3d.players(S.players, net?.id ?? ''); drawVrLobby(); } };
addEventListener('xrok', () => { drawCorner(); const me = S?.players.find(p => p.id === net?.id); if (me) { me.vr = true; if (isHost()) sync(); } });
e.onFrame = dt => {
  if (game) { game.tick(dt); const p = resPanel; if (p && game?.vr) { p.draw(result?.text ?? '', () => { p.bg(); p.text(head(), 450, 50, 70, '#f5c84c', 'center', 800); p.text(result?.text ?? '', 450, 150, 36, '#fff', 'center', 700, 780); if (!isHost()) p.text('Der Gastgeber entscheidet, wie es weitergeht.', 450, 400, 30, '#9ad3ea', 'center', 600); }); const h = game.vr.hands[1].active ? game.vr.hands[1] : game.vr.hands[0], y = game.vr.ray(h), r = p.hit(y.o, y.d); if (r?.id && (h.trigDown || h.gripDown)) { if (r.id === 'lobby') toLobby(); else again(r.id === 'swap'); } } }
  else if (room3d) { room3d.update(dt); if (e.inXR) vrDraw?.(); } input.end();
};
addEventListener('pointerdown', () => audio.unlock(), { once: true }); (window as any).__room3d = () => room3d; (window as any).__app = { e, get S() { return S; }, get game() { return game; }, get net() { return net; }, V, input, audio, hostSet, toLobby };
ui.className = 'center'; ui.innerHTML = '<div class="card"><h2>Lade Modelle …</h2><p id="ld">0 %</p></div>';
loadAssets(f => { $('#ld').textContent = Math.round(f * 100) + ' %'; }).then(() => { menu(); if (qs.has('auto')) void enter(location.hash.slice(1), qs.get('auto') === 'host'); }).catch(x => { ui.innerHTML = `<div class="card"><h2>Laden fehlgeschlagen</h2><p>${esc(String(x))}</p></div>`; });
