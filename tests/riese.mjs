import { setup, joinAll, play, shot, sleep } from './lib.mjs';
const part = process.argv[2]; const t = await setup(), [v, p] = t.pages; await joinAll(t); await play(t, 'riese'); await v.evaluate(() => { __game.prep = 0; }); await sleep(900);
const look = o => v.evaluate(o => { const g = __game; const d = g.vr.head.clone().set(...o).sub(g.vr.head).normalize(); g.vr.yaw = Math.atan2(-d.x, -d.z); g.vr.pitch = Math.asin(d.y); }, o);
const goto = (x, y, z) => p.evaluate(a => { __game.pc.place(...a, 0); }, [x, y, z]);
const pressE = () => p.keyboard.press('KeyE', { delay: 150 });
if (part === 'a') {
  await shot(v, 't_riese_vr'); await shot(p, 't_riese_pc'); await v.evaluate(() => { __game.vr.place(0, -5.5, 28, 0); });
  // Zwei Teile, dann steht das Katapult in der Mitte
  for (let i = 0; i < 2; i++) { const a = await p.evaluate(i => __game.parts[i].p.toArray(), i); await goto(a[0], .15, a[2]); await sleep(250); await pressE(); t.check(await t.until(p, i => __game.w.get(__game.me).carry === i, 3000, i), 'Teil genommen'); if (i === 0) { await sleep(300); await shot(p, 't_riese_carry'); } await goto(1.4, .2, 1); t.check(await t.until(v, i => __game.sites[0].n === i + 1, 3000, i), `Teil ${i + 1} eingebaut`); }
  await pressE(); await sleep(300); t.check(await p.evaluate(() => __game.aim < 0), 'ohne Munition kein Schuss');
  for (let k = 0; k < 5; k++) {
    const d = await p.evaluate(k => __game.depots[k].p.toArray(), k); await goto(d[0] + 1, d[1] + .1, d[2]); await sleep(250); await pressE(); t.check(await t.until(p, () => __game.w.get(__game.me).rock, 3000), 'Stein genommen'); if (k === 4) await shot(p, 't_riese_tunnel');
    await goto(1.4, .2, 1); const ld = await t.until(p, () => __game.sites[0].load && __game.sites[0].cool <= 0, 4000); if (!ld) console.log('Diagnose', ...await Promise.all([v, p].map(q => q.evaluate(() => { const k = __game.sites[0]; return JSON.stringify([k.load, k.cool, [...__game.w.values()], __app.e.fps, document.visibilityState]); })))); t.check(ld, 'geladen'); await pressE(); t.check(await t.until(p, () => __game.aim === 0, 3000), 'Katapult besetzt');
    await p.evaluate(() => { const g = __game, a = g.vrAvatar.hp, dx = a.x, dz = a.z; g.pc.yaw = Math.atan2(-dx, -dz); g.pc.pitch = Math.atan2(a.y - 2 - 5.2, Math.hypot(dx, dz)); }); await sleep(300); if (k === 0) await shot(p, 't_riese_kata'); await p.mouse.down(); await sleep(150); await p.mouse.up();
    t.check(await t.until(p, k => __game.hits === k + 1, 5000, k), 'Treffer ' + (k + 1)); if (k < 4) { t.check(await p.evaluate(() => !__game.over && !__game.sites[0].load), 'läuft weiter, Katapult leer'); await pressE(); await t.until(p, () => __game.aim < 0, 2000); }
  }
  t.check(await t.until(v, () => __game.over) && await t.until(p, () => __game.over), 'Mensch gewinnt nach 5 Treffern');
} else {
  // Zu Fuss durch den Tunnel: Treppe in einer Ecke hinab, um die Ecke, in der naechsten wieder hinauf
  await v.evaluate(() => { __game.vr.place(0, -5.5, 28, 0); });
  const hold = async (yaw, f, name, sh) => { await p.evaluate(y => { __game.pc.yaw = y; }, yaw); await p.keyboard.down('KeyW'); const ok = await t.until(p, f, 12000); await p.keyboard.up('KeyW'); if (!ok) console.log(await p.evaluate(() => JSON.stringify(__game.pc.pos))); if (sh) await shot(p, sh); t.check(ok, name); };
  await goto(31.8, .1, 17); await shot(p, 't_riese_eingang'); await hold(Math.PI / 2, () => __game.pc.pos.x < 24, 'Treppe hinab'); t.check(await p.evaluate(() => __game.pc.pos.y < -3.2 && __game.covered(__game.pc.pos)), 'unter der Erde und sicher');
  await hold(0, () => __game.pc.pos.z < -16.6, 'Tunnel zur nächsten Ecke', 't_riese_tunnel2'); await hold(-Math.PI / 2, () => __game.pc.pos.x > 31, 'Treppe hinauf'); t.check(await p.evaluate(() => __game.pc.pos.y > -.05), 'wieder oben'); await hold(Math.PI / 2, () => __game.pc.pos.x < 24, 'zweite Treppe hinab'); await hold(Math.PI / 2, () => __game.pc.pos.x < -23, 'langer Tunnel');
  // Abwehr und Dach
  const H = await p.evaluate(() => { const i = 14, r = __game.roofs[i].home; return [r.x, r.y, r.z]; }); await goto(H[0], .15, H[2]); await v.evaluate(h => { __game.vr.place(h[0], -5.5, h[2] + 7, 0); }, H); await sleep(700); await look([H[0], .5, H[2]]); await sleep(300); t.check(await v.evaluate(() => !__game.near(__game.vr.hands[1])), 'unter dem Dach nicht greifbar');
  await look([H[0], H[1] + .6, H[2]]); await sleep(300); await v.mouse.down(); t.check(await t.until(p, () => __game.roofs[14].off, 5000), 'Dach abgehoben'); await look([H[0] + 8, H[1] + 5, H[2]]); await sleep(900); await shot(v, 't_riese_roof'); await v.mouse.up(); await sleep(400); await look([H[0], .5, H[2]]); await sleep(300); t.check(await t.until(v, () => !!__game.near(__game.vr.hands[1]), 3000), 'ohne Dach greifbar');
  await goto(7, .1, 12.5); await v.evaluate(() => { __game.vr.place(14, -5.5, 12.5, 0); }); await sleep(700); await look([7, .6, 12.5]); await t.until(v, () => !!__game.near(__game.vr.hands[1]) && __game.miss[1] <= 0, 6000); await v.mouse.down(); t.check(await t.until(p, () => __game.w.get(__game.me).out === 2, 5000), 'Mensch gegriffen'); await shot(v, 't_riese_held'); t.check(await t.until(p, () => __game.over, 5000) && await t.until(v, () => __game.over, 3000), 'Riese gewinnt sofort');
}
await t.done();
