// Goblins, golden mimics, buried gifts and power-ups, one rule at a time.
// Needs the DEV server on :5199 (see bot.mjs).
//   node scripts/surprises.mjs [shotDir]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { dailyJob, getJob, shuffledJob, JOBS, POWERS } from '../src/game/content.ts';

const dir = process.argv[2] && path.resolve(process.argv[2]);
if (dir) mkdirSync(dir, { recursive: true });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', n, ok ? '' : JSON.stringify(info)); };

// ---- what gets buried (pure data) ----
const all = (j) => j.waves.flatMap((w) => w.hazards);
const count = (j, t) => all(j).filter((h) => h.type === t).length;
const layouts = JOBS.flatMap((j) => Array.from({ length: 300 }, (_, s) => shuffledJob(j.id, s * 7919 + 3)));
check('nothing ever shares a cell', [...layouts, ...JOBS].every((j) => j.waves.every((w) => { const k = [...w.items, ...w.hazards].map((p) => `${p.dw}:${p.cell}`); return new Set(k).size === k.length; })));
check('every gift has a power inside', layouts.every((j) => all(j).every((h) => h.type !== 'gift' || h.power in POWERS)));
check('Job 1 stays simple', count(getJob(1), 'gift') + count(getJob(1), 'goblin') === 0 && !layouts.some((j) => j.id === 1 && all(j).some((h) => h.gold || h.type === 'goblin')));
check('first goblin is in Frostwood', [1, 2, 3, 4].every((i) => count(getJob(i), 'goblin') === 0) && count(getJob(5), 'goblin') === 1);
check('at most one golden mimic per street', layouts.every((j) => all(j).filter((h) => h.gold).length <= 1));
const gold = [3, 6, 9].map((id) => layouts.filter((j) => j.id === id && all(j).some((h) => h.gold)).length / 300);
check(`golden mimics are rare, less so later (${gold.map((g) => Math.round(g * 100) + '%').join(' ')})`, gold[0] > 0.03 && gold[0] < gold[1] && gold[1] < gold[2] && gold[2] < 0.35, gold);
check('the daily buries the same things for everyone', JSON.stringify(dailyJob('2027-01-05')) === JSON.stringify(dailyJob('2027-01-05')));

const p = await openPage('http://localhost:5199/');
const shot = async (n) => { if (dir) { await sleep(90); await p.shot(path.join(dir, `${n}.png`)); } };
try {
  await p.until(`!!window.__sor && __sor.store.get().phase === 'playing'`);
  // Small helpers: a quiet street (job 2 has no traffic), frozen except for our own steps.
  await p.ev(`(() => { const G = __sor; __sor.paused = false;
    window.T = { fresh(job = 2) { G.store.patch({ overlay: 'none', result: null }); G.startJob(job); T.run(1.6, () => {}); }, 
      run(sec, each, stop) { for (let t = 0; t < sec; t += 1 / 60) { const s = G.snap(); each?.(s); if (stop?.(s)) return t; G.step(1000 / 60); } return -1; } }; })()`);
  const ev = (body) => p.ev(`(() => { const G = __sor, X = G.surprises; ${body} })()`);

  // gifts
  let r = await ev(`T.fresh(); X.dropGift(300, 700, 'double'); const t = T.run(12, () => {}, (s) => s.gifts.length === 0); return { t, powers: G.snap().powers };`);
  check('an ignored gift disappears after about 8s, giving nothing', r.t > 7 && r.t < 9 && Object.keys(r.powers).length === 0, r);
  const grab = (w) => `T.fresh(); X.dropGift(300, 560, '${w}'); T.run(4, (s) => s.gifts[0] && G.steer(s.gifts[0].x, s.gifts[0].y), (s) => '${w}' in s.powers);`;
  for (const [w, d] of Object.entries(POWERS)) {
    r = await ev(`${grab(w)} const on = { ...G.snap().powers }, hud = Object.keys(G.store.get().powers); G.steer(G.snap().player.x, G.snap().player.y); const t = T.run(20, () => {}, (s) => !('${w}' in s.powers)); return { on, hud, t, after: Object.keys(G.store.get().powers) };`);
    check(`${w}: starts on pick-up, shows in the HUD, ends after ${d.time}s`, r.hud.includes(w) && Math.abs(r.t - d.time) < 0.5 && r.after.length === 0, r);
  }
  r = await ev(`T.fresh(); X.activate('super'); T.run(5, () => {}); X.activate('super'); const again = G.snap().powers.super; X.activate('shield'); const both = Object.keys(G.snap().powers).length; G.startJob(2); return { again, both, next: Object.keys(G.snap().powers).length };`);
  check('same power refills, different ones coexist, a new job starts clean', r.again === POWERS.super.time && r.both === 2 && r.next === 0, r);
  r = await ev(`T.fresh(); X.activate('double'); G.store.patch({ overlay: 'paused' }); T.run(5, () => {}); G.store.patch({ overlay: 'none' }); return G.snap().powers.double;`);
  check('pausing freezes the timer', r > 9.9, r);
  check('power-ups are never saved', !JSON.stringify(await p.ev('__sor.store.get().save')).includes('double'));

  // what they do
  // Nearest clean-able cell each time, kept clear of mimics; seconds for 30 cells, and what they paid.
  const sweep = (w) => `let secs = 0, tips = 0, extra = 0; for (let n = 0; n < 4; n++) { T.fresh(); const a = G.snap(), total = a.cells.length; secs += T.run(30, (s) => { ${w ? `X.activate('${w}');` : ''} const me = s.player; const c = s.cells.filter((c) => !s.mimics.some((m) => Math.hypot(m.x - c.x, m.y - c.y) < 70)).sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y))[0]; if (c) { const d = Math.hypot(c.x - me.x, c.y - me.y) || 1; if (d < 16) G.steer(360, me.y); else G.steer(c.x, c.y); } }, (s) => total - s.cells.length >= 30); const b = G.snap(); tips += b.tips; extra += b.extra; } return { secs: secs / 4, tips, extra };`;
  const plain = await ev(sweep('')), sup = await ev(sweep('super')), dbl = await ev(sweep('double'));
  check('super shovel clears faster', plain.secs > 0 && sup.secs > 0 && sup.secs < plain.secs * 0.8, [plain.secs, sup.secs]);
  check('double coins pays twice without touching the score', plain.extra === 0 && Math.abs(dbl.extra - dbl.tips) < 200 && dbl.tips > 0, [plain, dbl]);
  const bite = (w) => `T.fresh(); ${w ? `X.activate('${w}');` : ''} let hits = 0; const h = G.snap().hearts; const m = G.snap().mimics[0]; T.run(9, (s) => { const q = s.mimics[0]; if (q.state === 'hidden') G.steer(q.x, q.y); else G.steer(s.player.x, s.player.y); }); return { lost: h - G.snap().hearts };`;
  const hurt = await ev(bite('')), safe = await ev(bite('shield'));
  check('shield stops a mimic that otherwise hurts', hurt.lost > 0 && safe.lost === 0, [hurt, safe]);

  // the goblin
  const rob = `T.fresh(); G.surprises.activate('double'); T.run(5, (s) => s.cells[0] && G.steer(s.cells[0].x, s.cells[0].y)); T.run(8, () => {}, (s) => !s.powers.double);`;
  r = await ev(`${rob} const before = G.snap(), coins = before.tips + before.extra; X.hideGoblin(360, 620); const pop = T.run(3, () => {}, (s) => s.goblin?.state === 'rush'); G.steer(G.snap().player.x, G.snap().player.y);
    const t = T.run(6, () => {}, (s) => s.goblin?.state === 'flee'); const s = G.snap(); window.__coins = coins; return { coins, pop, t, loot: s.goblin?.loot, now: s.tips + s.extra, score: s.tips - before.tips, hearts: before.hearts - s.hearts };`);
  check('goblin gives a warning before it runs at you', r.pop > 0.6, r);
  check('goblin steals a limited share, never score or hearts', r.loot > 0 && r.loot <= 500 && r.now === r.coins - r.loot && r.score === 0 && r.hearts === 0, r);
  await shot('g1-thief');
  r = await ev(`const loot = G.snap().goblin.loot; const t = T.run(9, (s) => s.goblin && G.steer(s.goblin.x, s.goblin.y), (s) => !s.goblin || s.goblin.state === 'dig'); const s = G.snap(); return { t, caught: !s.goblin, gain: s.tips + s.extra - window.__coins, loot, score: 0 };`);
  check('chasing it with no upgrades catches it, and pays', r.caught && r.gain >= r.loot, r);
  r = await ev(`${rob} const b = G.snap(); X.hideGoblin(360, 620); T.run(6, () => G.steer(G.snap().player.x, G.snap().player.y), (s) => s.goblin?.state === 'flee'); const loot = G.snap().goblin?.loot; const t = T.run(14, () => {}, (s) => !s.goblin); const s = G.snap(); return { t, loot, lost: b.tips + b.extra - s.tips - s.extra };`);
  check('ignored, it escapes after about 9s with the coins', r.t > 8 && r.t < 11 && r.lost === r.loot, r);
  r = await ev(`T.fresh(); X.activate('shield'); X.hideGoblin(360, 620); T.run(8, () => {}, (s) => !s.goblin); const s = G.snap(); return { c: s.tips + s.extra, g: s.goblin };`);
  check('shield stops a robbery', r.c >= 0 && r.g === null, r);
  r = await ev(`let worst = 0; for (let i = 0; i < 6; i++) { T.fresh(); X.hideGoblin(200 + i * 60, 500 + i * 90); T.run(14, (s) => { if (s.goblin) { for (const hx of [[6, 150], [570, 714]]) for (const hy of [250, 520, 790, 1060]) if (s.goblin.x > hx[0] && s.goblin.x < hx[1] && Math.abs(s.goblin.y - hy) < 60) worst++; if (s.goblin.x < 20 || s.goblin.x > 700 || s.goblin.y < 140 || s.goblin.y > 1270) worst++; } }, (s) => !s.goblin); } return worst;`);
  check('goblin stays on the street and out of houses', r === 0, r);

  // golden mimic: job 6's first visit has one
  r = await ev(`G.store.patch({ save: { ...G.store.get().save, stars: {}, unlocked: 10 } }); G.startJob(6); T.run(1.6); return { layout: G.snap().layout.includes('"gold":true'), golds: G.snap().golds };`);
  check('job 6 introduces the golden mimic', r.layout, r);
  const reachGold = `G.store.patch({ overlay: 'none', result: null }); G.startJob(6); const seen = T.run(200, (s) => { X.activate('shield'); X.activate('super'); const c = s.house?.state === 'chase' ? s.house : s.mimics.find((m) => m.state === 'chasing') ?? s.cells[0]; if (c) { const d = Math.hypot(c.x - s.player.x, c.y - s.player.y); if (d < 14) G.steer(360, s.player.y); else G.steer(c.x, c.y); } }, (s) => s.golds > 0);`;
  r = await ev(`${reachGold} T.run(1.2); let e0 = G.snap().extra, hps = new Set(); const t = T.run(60, (s) => { X.activate('shield'); const m = s.mimics.find((m) => m.gold); hps.add(m.hp); if (m.state !== 'gone') { const d = Math.hypot(m.x - s.player.x, m.y - s.player.y); if (m.state === 'cooling' || d < 12) G.steer(360, s.player.y); else G.steer(m.x, m.y); } }, (s) => s.mimics.find((m) => m.gold).state === 'gone'); const s = G.snap(); return { seen, t, hps: [...hps], gain: s.extra - e0, gift: s.gifts.length };`);
  check('a golden mimic takes two bonks, then pays big coins and a gift', r.t > 0 && r.hps.length >= 2 && r.gain >= 800 && r.gift >= 1, r);
  if (dir) {
    await p.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true }); await sleep(300);
    await ev(`T.fresh(); X.activate('super'); X.activate('double'); X.activate('shield'); X.dropGift(300, 760, 'super'); T.run(0.9);`); await sleep(300); await shot('g2-powers-320');
    const m = await p.ev(`(() => { const a = document.querySelector('[data-powers]').getBoundingClientRect(); return { bottom: a.bottom, left: a.left, right: a.right }; })()`);
    check('three power-up rings stay over the road, clear of the houses', m.left > 150 * 320 / 720 && m.right < 570 * 320 / 720, m);
    await p.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }); await sleep(300);
    await ev(`G.store.patch({ save: { ...G.store.get().save, stars: {} } }); G.startJob(6); T.run(2); X.hideGoblin(360, 760); T.run(0.7);`); await shot('g3-goblin-pop');
    await ev(`${reachGold} T.run(1.6);`); await shot('g4-golden');
  }
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3));
} catch (e) { bad++; console.log('ERROR', e.message, p.errors.slice(0, 3)); } finally { await p.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
