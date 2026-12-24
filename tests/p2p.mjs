// Echte Verbindung: oeffentliche Nostr-Relays + WebRTC, zwei getrennte Browserprofile
import { setup, joinAll, play } from './lib.mjs';
const t = await setup({ query: '' }); const s = Date.now(); await joinAll(t, 40000); console.log('verbunden nach', Date.now() - s, 'ms'); await play(t, 'statue');
const ping = await t.pages[0].evaluate(async () => { const n = __app.net; return n.t.ping([...__app.S.players].find(p => p.id !== n.id).id); }); console.log('Ping', Math.round(ping), 'ms'); t.check(ping < 500, 'Direktverbindung antwortet'); t.check(await t.until(t.pages[1], () => __game.vrAvatar?.o.visible), 'VR-Spieler bei Mitspieler sichtbar'); await t.done();
