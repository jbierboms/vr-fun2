// Verbindungshilfe: a = direkte Verbindung gesperrt, eigener TURN-Server nur bei Spieler 1 eingetragen; b = gesperrt ohne TURN -> verstaendliche Meldung. Braucht Internet (Nostr).
import { setup, joinAll, play, shot, sleep } from './lib.mjs'; import { networkInterfaces } from 'node:os'; const part = process.argv[2];
const t = await setup({ query: '', args: ['--disable-features=WebRtcHideLocalIpsWithMdns'], init: (p, i) => p.addInitScript(i => { const R = RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends R { constructor(c = {}) { super(i ? { ...c, iceServers: [] } : { ...c, iceTransportPolicy: 'relay' }); window.__pcs.push(this); } }; }, i) }), [a, b] = t.pages;
if (part === 'b') {
  await a.click('#new'); await a.waitForSelector('.code', { timeout: 30000 }); const c = (await a.textContent('.code')).trim(); await b.fill('#cd', c); await b.click('#join');
  t.check(await t.until(b, () => document.body.innerText.includes('Verbindungshilfe') || false, 36000) || await a.evaluate(() => document.body.innerText.includes('Verbindungshilfe')), 'Meldung nennt die Verbindungshilfe'); await shot(b, 't_turn_msg');
} else {
  const ip = Object.values(networkInterfaces()).flat().find(x => x.family === 'IPv4' && !x.internal)?.address ?? '127.0.0.1', Turn = (await import('node-turn')).default, srv = new Turn({ listeningPort: 34780, listeningIps: [ip], relayIps: [ip], authMech: 'long-term', credentials: { bruder: 'geheim' } }); srv.start();
  const put = async pw => { await a.fill('#tu1', `${ip}:34780`); await a.fill('#tu2', 'bruder'); await a.fill('#tu3', pw); await a.click('#tus'); }, msg = s => t.until(a, s => document.querySelector('#tum')?.textContent.includes(s), 12000, s);
  await a.click('#opt'); await a.click('#tu summary'); await put('falsch'); t.check(await msg('Keine Antwort'), 'Falsches Passwort wird erkannt'); await put('geheim'); t.check(await msg('Funktioniert'), 'Test im Spiel meldet Erfolg'); await shot(a, 't_turn_opt'); await a.click('#opt');
  await joinAll(t, 40000); const kind = await a.evaluate(async () => { for (const p of __pcs) { if (p.connectionState !== 'connected') continue; const s = [...(await p.getStats()).values()], c = s.find(x => x.type === 'candidate-pair' && x.nominated && x.state === 'succeeded'); if (c) return s.find(x => x.id === c.localCandidateId).candidateType; } }); t.check(kind === 'relay', 'Verbindung läuft über den TURN-Server: ' + kind);
  await play(t, 'statue'); t.check(await t.until(b, () => __game.vrAvatar?.o.visible), 'Spiel läuft darüber'); srv.stop();
} await t.done();
