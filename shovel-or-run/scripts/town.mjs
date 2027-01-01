// The town: buying, painting, saving, old saves, opening areas, and what wakes up.
// Needs the DEV server on :5199 (see bot.mjs).
//   node scripts/town.mjs rules|fights|fit [shotDir]   independent parts: run them side by side
//   node scripts/town.mjs look <shotDir> [area 0-2]    every stage, in town and on the street
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { BOT } from './player.mjs';

const part = process.argv[2] ?? 'rules';
const dir = process.argv[3] && path.resolve(process.argv[3]);
if (dir) mkdirSync(dir, { recursive: true });
const p = await openPage('http://localhost:5199/');
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', n, ok ? '' : JSON.stringify(info)); };
const KEY = 'shovel-or-run-save-v1';
const ready = () => p.until(`!!window.__sor && __sor.store.get().phase === 'playing' && !!document.querySelector('canvas')`);
const boot = async (save) => {
  await sleep(450); // let queued writes land first
  await p.ev(`(() => { const pre = 'rundotGame:appStorage:47ccd86d:'; localStorage.setItem(pre + '__order__', '["${KEY}"]'); localStorage.setItem(pre + '${KEY}', ${JSON.stringify(typeof save === 'string' ? save : JSON.stringify(save))}); })()`);
  await p.send('Page.reload'); await sleep(500); await ready();
};
const save = () => p.ev('__sor.store.get().save');
const click = (label) => p.ev(`(() => { const b = document.querySelector('[aria-label^=${JSON.stringify(label)}]'); if (!b) return false; b.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; })()`);
const houses = (...levels) => levels.map((l) => Array.from({ length: 8 }, (_, i) => ({ level: Array.isArray(l) ? l[i] : l, paint: (i + 1) % 5 })));
const shot = async (n, ms = 500) => { if (dir) { await sleep(ms); await p.shot(path.join(dir, `${n}.png`)); } };
const menu = async () => { await p.ev(`__sor.store.patch({ phase: 'menu', overlay: 'none' })`); await sleep(250); };
const size = (w, h) => p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });

try {
  await ready(); await size(390, 844);

  // A save from v0.1: no houses at all.
  if (part === 'rules') {
  await boot({ v: 1, wallet: 9000, unlocked: 6, currentJob: 5, stars: { 1: 3, 2: 2, 3: 1, 4: 1, 5: 1 }, best: { 1: 1900 }, found: ['duck', 'sock'], upgrades: { scoop: 2 }, soundOn: true, totalTips: 20000, runs: 9, jobsDone: 5, daily: { last: '2026-12-30', streak: 2, bestDay: '2026-12-30', best: 900 } });
  let s = await save();
  check('old save keeps everything', s.wallet === 9000 && s.unlocked === 6 && s.stars[1] === 3 && s.upgrades.scoop === 2 && s.found.length === 2 && s.daily.streak === 2, s);
  check('old save starts with 24 unbuilt houses', s.houses.length === 3 && s.houses.every((a) => a.length === 8 && a.every((h) => h.level === 0)));
  await menu();
  check('area already reached in an old save stays open', await p.ev(`document.querySelector('h1').textContent`) === 'Frostwood');

  for (const junk of ['{"houses":7}', '{"houses":[null,[{"level":99,"paint":-4},5]],"wallet":"x"}', 'nope']) {
    await boot(junk); s = await save();
    check(`junk save is survivable: ${junk.slice(0, 30)}`, s.houses.length === 3 && s.houses.flat().every((h) => h.level >= 0 && h.level <= 3 && h.paint >= 0 && h.paint < 5), s);
  }

  // Buy and paint through the real buttons, then restart.
  await boot({ wallet: 1950, unlocked: 2, currentJob: 2, stars: { 1: 2 }, jobsDone: 1 });
  await menu(); await shot('t1-first-visit');
  await click('House 1'); await sleep(300); await shot('t2-house-card');
  await click('Colour 5'); await sleep(50);
  check('build button works', await click('Build')); await shot('t3-built', 260); await sleep(300);
  s = await save();
  check('house built, coins spent', s.houses[0][0].level === 1 && s.wallet === 1450, [s.houses[0][0], s.wallet]);
  await click('House 1'); await sleep(200); await click('Build'); await sleep(200); await click('House 1'); await sleep(200);
  check('second level costs more', (await save()).wallet === 50, (await save()).wallet);
  check('cannot buy without coins', await p.ev(`document.querySelector('[aria-label=Build]').disabled`));
  await sleep(600); await p.send('Page.reload'); await sleep(500); await ready(); s = await save();
  check('survives a restart', s.houses[0][0].level === 2 && s.houses[0][0].paint === 4 && s.wallet === 50, [s.houses[0][0], s.wallet]);

  // Opening an area: last job done but not enough built, then one more house.
  await boot({ wallet: 5000, unlocked: 4, currentJob: 4, stars: { 1: 1, 2: 1, 3: 1, 4: 1 }, jobsDone: 4, houses: houses([1, 1, 1, 1, 1, 1, 1, 0]) });
  await menu();
  check('next area closed at 11/12', (await save()).unlocked === 4);
  await click('Next area'); await sleep(200); await shot('t4-locked-area');
  check('locked area has no Play', !(await p.ev(`[...document.querySelectorAll('button')].some((b) => b.textContent === 'Play')`)));
  await click('House 1'); await sleep(100);
  check('locked houses cannot be opened', !(await p.ev(`!!document.querySelector('[aria-label=Build]')`)));
  await click('Previous area'); await sleep(200); await click('House 8'); await sleep(200); await click('Build');
  check('12th point opens the next area', (await save()).unlocked === 5);
  await sleep(2100);
  check('the town moves on to it', await p.ev(`document.querySelector('h1').textContent`) === 'Frostwood');

  }
  // Same rule at the end of a job.
  // Wins `job` with the shared bot, noting which house woke up and how tough it was.
  const win = async (job, style = 'fight') => { await p.ev(BOT); return p.ev(`(() => { const S = __sor.store; S.patch({ phase: 'playing' });
    for (let n = 0; n < 12; n++) { let hp = 0, at = -1; const { r } = __bot.run(${job}, '${style}', (s) => { if (s.house) { hp = Math.max(hp, s.house.hp); at = s.house.index; } return false; }); if (r.success) return { ...r, hp, at }; } return null; })()`); };
  if (part === 'fights') {
  await boot({ wallet: 0, unlocked: 4, currentJob: 4, stars: { 1: 1, 2: 1, 3: 1 }, jobsDone: 3, houses: houses(0) });
  let s, r = await win(4); s = await save();
  check('clearing the last street without a town does not open the area', r && r.nextJobId === null && s.unlocked === 4, [r, s.unlocked]);
  await sleep(300); check('the card sends you to town', await p.ev(`[...document.querySelectorAll('button')].some((b) => b.textContent === 'Town')`));
  check('score and payout match when no house is built', r.coins === r.total && s.wallet === r.total, r);

  // Fine houses: they pay extra, and the finest cleared one wakes up.
  await boot({ wallet: 0, unlocked: 4, currentJob: 4, stars: { 1: 1, 2: 1, 3: 1, 4: 1 }, jobsDone: 4, houses: houses([3, 0, 0, 0, 0, 0, 0, 0]), upgrades: { scoop: 3, boots: 3, mittens: 3, cocoa: 2 } });
  const at = []; let tough = 0;
  for (let i = 0; i < 6; i++) { r = await win(4); at.push(r.at); if (r.at === 0) tough = r.hp; }
  check('the finest house is always the one that wakes', at.every((i) => i === 0), at);
  check('it takes 5 bonks', tough === 5, tough);
  check('grateful houses pay coins but not score', r.coins > r.total, r);
  const d = await win(0);
  check('daily: everyone fights the same 3-bonk house', d?.hp === 3, d);
  const w0 = (await save()).wallet;
  const f = await p.ev(`(() => { const S = __sor.store; S.patch({ overlay: 'none', result: null }); __sor.startJob(2); let s; for (let i = 0; i < 12000 && S.get().overlay === 'none'; i++) { s = __sor.snap(); if (i < 190 && s.cells[0]) __sor.steer(s.cells[0].x, s.cells[0].y); __sor.step(16.7); } return { ...S.get().result, extra: __sor.snap().extra }; })()`);
  check('a lost job pays half', !f.success && f.total > 0 && f.coins === Math.round((f.total + f.extra) / 2) && (await save()).wallet === w0 + f.coins, f);

  }
  // Every area at every stage, in town and on the street, on small and tall phones.
  if (part === 'look') {
    for (const [a, job] of [[0, 4], [1, 7], [2, 10]].filter(([a]) => process.argv[4] === undefined || a === Number(process.argv[4]))) for (const lv of [0, 1, 2, 3]) {
      await boot({ wallet: 4321, unlocked: 10, currentJob: job, stars: { 1: 3, 2: 2, 5: 2, 8: 1 }, jobsDone: 9, houses: houses(lv, lv, lv) });
      await sleep(700); await p.shot(path.join(dir, `street-${a}-${lv}.png`)); await menu(); await sleep(900); await p.shot(path.join(dir, `town-${a}-${lv}.png`));
    }
    for (const [a, job] of [[0, 4], [1, 6], [2, 8]].filter(([a]) => process.argv[4] === undefined || a === Number(process.argv[4]))) {
      await boot({ wallet: 0, unlocked: 10, currentJob: job, jobsDone: 9, houses: houses(3, 3, 3), upgrades: { scoop: 2, boots: 2, mittens: 2, cocoa: 2 } }); await p.ev(BOT);
      for (let n = 0; n < 8; n++) if (await p.ev(`!!__bot.run(${job}, 'flee', (s) => s.house && s.house.state === 'chase' && Math.hypot(s.house.x - s.player.x, s.house.y - s.player.y) < 230).stopped`)) break;
      await sleep(120); await p.shot(path.join(dir, `awake-${a}.png`));
    }
  }
  if (part === 'fit') for (const [w, h] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
    await size(w, h); await menu(); await sleep(400);
    for (const card of [false, true]) {
      if (card) { await click('House 2'); await sleep(350); }
      const m = await p.ev(`(() => { const svg = document.querySelector('svg[viewBox="0 0 640 548"]'); const k = [...svg.querySelectorAll('[role=button]')].map((g) => g.getBoundingClientRect()); const play = [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height > 0); return { top: Math.min(...k.map((b) => b.top)), low: Math.max(...k.map((b) => b.bottom)), tap: Math.min(...k.map((b) => b.width)), head: document.querySelector('h1').parentElement.getBoundingClientRect().bottom, foot: Math.max(...play.map((b) => b.getBoundingClientRect().bottom)), small: play.filter((b) => b.getBoundingClientRect().width < 32).length, H: innerHeight }; })()`);
      check(`town fits ${w}x${h}${card ? ' with a house open' : ''}`, m.foot <= m.H && m.tap >= 40 && m.small === 0, m);
    }
    await shot(`fit-${w}`, 100);
  }
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3));
} catch (e) { bad++; console.log('ERROR', e.message, p.errors.slice(0, 3)); } finally { await p.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
