import { setup, joinAll, play, shot, sleep } from './lib.mjs';
const part = process.argv[2] ?? 'a';
const t = await setup(), [v, p] = t.pages; await joinAll(t); await sleep(500); await shot(v, 't_lobby');
await play(t, 'statue'); await sleep(800); await shot(v, 't_statue_vr'); await shot(p, 't_statue_pc');
if (part === 'a') {
// Statue vor den Besucher stellen: sichtbar -> eingefroren
await v.evaluate(() => { const g = __game; g.grace = 99; g.vr.place(0, 0, 9, 0); }); await p.evaluate(() => __game.pc.place(0, 0, 4.8, Math.PI)); await sleep(1500);
const s1 = await p.evaluate(() => [__game.seen, __game.pc.pos.z]); await p.keyboard.down('KeyW'); await sleep(700); const s2 = await p.evaluate(() => __game.pc.pos.z); await p.keyboard.up('KeyW');
await v.evaluate(() => { const s = [...__game.st.values()][0]; s.shown.set(0, 0, 5.2); }); await sleep(600); await shot(v, 't_statue_seen');
t.check(await t.until(p, () => __game.seen), 'Statue wird gesehen'); const z0 = await p.evaluate(() => __game.pc.pos.z); await p.keyboard.down('KeyW'); await sleep(700); await p.keyboard.up('KeyW'); t.check(Math.abs(await p.evaluate(() => __game.pc.pos.z) - z0) < .05, 'gesehen = eingefroren');
// wegschauen -> bewegt sich
await v.evaluate(() => { __game.vr.yaw = Math.PI; }); t.check(await t.until(p, () => !__game.seen), 'nicht mehr gesehen'); await p.evaluate(() => { __game.pc.yaw = Math.PI; }); await p.keyboard.down('KeyW'); await sleep(900); t.check(Math.abs(await p.evaluate(() => __game.pc.pos.z) - z0) > .3, 'ungesehen = bewegt sich');
await p.keyboard.up('KeyW');
} else {
// Raetsel
await v.evaluate(() => { const g = __game; const f = g.grab.items.filter(i => i.kind === 'fuse'); f.forEach((i, k) => { i.held = g.vr.hands[1]; i.o.position.copy(g.slots[k].p); g.tryFuse(i); }); });
t.check(await t.until(p, () => __game.done[0]), 'Sicherungen lösen Rätsel 1');
await v.evaluate(() => { const g = __game; g.vr.place(6.7, 0, -4, -Math.PI / 2); }); await sleep(300); const code = await v.evaluate(() => __game.code); console.log('fps', await v.evaluate(() => Math.round(__app.e.fps)));
for (const c of code) { await v.evaluate(c => { const g = __game, b = g.keypad.btns.find(b => b.id === c), k = g.keypad, w = g.vr.head.clone().set((b.x + b.w / 2) / k.px * k.w - k.w / 2, k.h / 2 - (b.y + b.h / 2) / k.H * k.h, 0); k.mesh.localToWorld(w); const d = w.sub(g.vr.head).normalize(); g.vr.yaw = Math.atan2(-d.x, -d.z); g.vr.pitch = Math.asin(d.y); }, c); await sleep(250); if (c === code[0]) await shot(v, 't_statue_keypad'); const n = await v.evaluate(() => __game.typed.length); await v.mouse.down(); await t.until(v, n => __game.typed.length !== n || __game.done[1], 3000, n); await v.mouse.up(); await t.until(v, () => !__game.vr.hands[1].grip, 2000); }
t.check(await t.until(p, () => __game.done[1], 3000), 'Code per Maus eingegeben');
// Vase/Schluessel mit echter Maus greifen
await v.evaluate(() => { const g = __game, k = g.grab.items.find(i => i.kind === 'vase'), p = k.o.position; g.vr.place(p.x > 0 ? p.x - 1 : p.x + 1, 0, p.z, 0); g.vr.sync?.(); const d = p.clone(); d.y += .28; d.sub(g.vr.head).normalize(); g.vr.yaw = Math.atan2(-d.x, -d.z); g.vr.pitch = Math.asin(d.y); }); await sleep(400); await v.mouse.down(); await sleep(500); t.check(await v.evaluate(() => !!__game.grab.heldBy(__game.vr.hands[1])), 'Gegenstand mit Maus gegriffen'); await shot(v, 't_statue_grab'); await v.mouse.up();
await v.evaluate(() => { const g = __game, k = g.grab.items.find(i => i.kind === 'key'); k.held = g.vr.hands[1]; g.grab.off.set(k, { p: g.vr.head.clone().set(0, 0, 0), q: g.vr.quat.clone() }); g.vr.place(0, 0, -9.6, 0); }); await v.mouse.down(); await sleep(100);
await v.evaluate(() => { const g = __game, k = g.grab.items.find(i => i.kind === 'key'); const d = g.lockPos.clone().sub(g.vr.head).normalize(); g.vr.yaw = Math.atan2(-d.x, -d.z); g.vr.pitch = Math.asin(d.y); k.held = g.vr.hands[1]; }); t.check(await t.until(p, () => __game.done[2], 5000), 'Schlüssel ins Schloss'); await v.mouse.up(); await sleep(1500); await shot(v, 't_statue_door');
await v.evaluate(() => __game.vr.place(0, 0, -11.8, 0)); t.check(await t.until(p, () => __game?.over), 'Flucht beendet Runde'); await v.waitForSelector('#swap', { timeout: 9000 }); await shot(v, 't_result');
await v.click('#swap');  for (const q of t.pages) { await q.waitForSelector('#ok'); await q.click('#ok'); } t.check(await t.until(p, () => __game?.running && __game.isVr), 'Rollen getauscht');
await p.evaluate(() => { __game.grace = 0; __game.vr.yaw = Math.PI / 2; const s = [...__game.st.values()][0]; s.tgt = [__game.vr.head.x + .5, 0, __game.vr.head.z, 0, 0, 0, 0, 0]; s.shown.set(__game.vr.head.x + .5, 0, __game.vr.head.z); }); t.check(await t.until(v, () => __game.over, 4000), 'Statue fängt Besucher'); await sleep(300); await shot(p, 't_statue_caught');
}
await t.done();
