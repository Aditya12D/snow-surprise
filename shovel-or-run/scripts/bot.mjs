// Plays the real game code faster than real time and checks every path.
// Needs the DEV server (the hook is stripped from builds):
//   npm.cmd run dev -- --port 5199 --strictPort
//   node scripts/bot.mjs sim            all jobs, dailies, failures, saves
//   node scripts/bot.mjs career [n]     n human-like players from Job 1 to 10 (balance report)
//   node scripts/bot.mjs shots [dir]    screenshots of the key moments
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';

const mode = process.argv[2] ?? 'sim';
const p = await openPage('http://localhost:5199/');
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  ${info}` : ''}`); };

// ---- in-page bot -------------------------------------------------------
const BOT = `(() => {
  const G = window.__sor, S = G.store;
  const near = (a, list) => list.reduce((m, c) => { const d = Math.hypot(c.x - a.x, c.y - a.y); return !m || d < m.d ? { ...c, d } : m; }, null);
  let dodge = 0;
  // style: fight | flee | idle | victim
  const act = (style) => {
    const s = G.snap(), me = s.player, h = s.house; window.__maxCallouts = Math.max(window.__maxCallouts ?? 0, s.callouts);
    if (style === 'idle') return s;
    const awake = h && ['rumble', 'chase', 'stun'].includes(h.state);
    const chaser = near(me, s.mimics.filter((m) => m.state === 'chasing'));
    if (style === 'victim' && awake) { return s; }
    if (awake && h.state === 'chase' && style !== 'victim') {
      const d = Math.hypot(h.x - me.x, h.y - me.y);
      if (style === 'fight') { G.steer(h.x, h.y); return s; }
      if (d < 210) { G.steer(me.x < 360 ? me.x + 60 : me.x - 60, h.y > me.y ? me.y - 200 : me.y + 200);
        if (me.y < 260 || me.y > 1180) G.steer(360 + (me.x - h.x), 700); return s; }
    }
    if (chaser && chaser.d < 130 && style !== 'victim') { G.steer(chaser.x, chaser.y); return s; }
    const c = near(me, s.cells);
    if (c) { if (c.d < 14) dodge = 12; if (dodge-- > 0) G.steer(360, me.y + 1); else G.steer(c.x, c.y); }
    return s;
  };
  // 'human': sees the street with a delay, aims sloppily, commits to a target.
  let hq = [], hNext = 0, hAim = null, hTick = 0;
  const human = () => {
    const now = G.snap(); hTick++; window.__maxCallouts = Math.max(window.__maxCallouts ?? 0, now.callouts);
    hq.push(now); if (hq.length > 17) hq.shift();          // ~280 ms reaction time
    if (hTick < hNext) { if (hAim) G.steer(hAim.x, hAim.y); return now; }
    hNext = hTick + 14 + Math.floor(Math.random() * 14);    // re-decides 2-4x a second
    const s = hq[0], me = now.player, h = s.house;
    const j = (n) => (Math.random() + Math.random() - 1) * n;
    const chaser = near(me, s.mimics.filter((m) => m.state === 'chasing'));
    if (h && h.state === 'chase' && Math.hypot(h.x - me.x, h.y - me.y) < 230) {
      const brave = Math.hypot(h.x - me.x, h.y - me.y) > 120 && Math.random() < 0.65;
      hAim = brave ? { x: h.x + j(40), y: h.y + j(40) } : { x: 360 + (me.x - h.x) * 1.5, y: me.y + (h.y > me.y ? -220 : 220) };
    } else if (chaser && chaser.d < 150) hAim = { x: chaser.x + j(40), y: chaser.y + j(40) };
    else { const c = near(me, s.cells); if (c) { const k = c.d < 20 ? -60 : 24; hAim = { x: c.x + ((c.x - me.x) / (c.d || 1)) * k + j(34), y: c.y + ((c.y - me.y) / (c.d || 1)) * k + j(34) }; } }
    if (hAim) G.steer(hAim.x, hAim.y);
    return now;
  };
  const run = (job, style, stopWhen, max = 12000) => {
    hq = []; hNext = 0; hAim = null; hTick = 0;
    S.patch({ overlay: 'none', result: null });
    G.startJob(job);
    const seen = new Set(); let s;
    for (let i = 0; i < max && S.get().overlay === 'none'; i++) {
      s = style === 'human' ? human() : act(style);
      if (s.house) seen.add('house:' + s.house.state);
      for (const m of s.mimics) seen.add('mimic:' + m.state);
      if (stopWhen && stopWhen(s)) return { stopped: true, s };
      G.step(16.7);
    }
    const r = S.get().result;
    return { r, seen: [...seen], overlay: S.get().overlay, layout: s.layout };
  };
  window.__bot = { run, act };
})()`;

try {
  await p.until(`!!window.__sor && window.__sor.store.get().phase === 'playing'`);
  await p.ev(BOT);

  if (mode === 'sim') {
    const all = await p.ev(`(() => { const out = [];
      for (let id = 1; id <= 10; id++) for (const style of ['fight', 'flee', 'human']) for (let n = 0; n < 3; n++) {
        const lv = id < 4 ? 0 : id < 7 ? 1 : 2; __sor.store.patch({ save: { ...__sor.store.get().save, upgrades: { scoop: lv, boots: lv, mittens: lv, cocoa: lv } } });
        const x = __bot.run(id, style);
        out.push({ id, style, n, ok: x.r?.success, why: x.r?.reason, by: x.r?.lastHit, stars: x.r?.stars, total: x.r?.total, left: x.r?.timeLeft, hearts: x.r?.heartsLeft, house: x.r?.house, seen: x.seen, layout: x.layout, houseAt: __sor.snap().houseAt });
      } return out; })()`);
    for (let id = 1; id <= 10; id++) {
      const g = all.filter((x) => x.id === id);
      console.log(`job ${id}: ${g.map((x) => `${{ fight: 'F', flee: 'R', human: 'H' }[x.style]}${x.ok ? `${x.stars}* ${x.total}t ${x.left}s ${x.hearts}h ${x.house}` : `LOST(${x.why}/${x.by})`}`).join(' | ')}`);
    }
    check('every run reaches a result', all.every((x) => x.ok !== undefined));
    check('every job is winnable', [...Array(10)].every((_, i) => all.some((x) => x.id === i + 1 && x.ok)));
    check('house wakes exactly on the jobs that have one', all.every((x) => !x.ok || (x.house !== 'none') === (x.houseAt > 0)));
    check('house can be bonked', all.some((x) => x.house === 'bonked'));
    check('house can be outrun', all.some((x) => x.ok && x.house === 'chased'));
    check('first Job 1 uses the hand-placed mimic', all[0].layout.includes('"type":"mimic","dw":"L0","cell":1'));
    check('replays are shuffled', new Set(all.filter((x) => x.id === 2 && x.ok).map((x) => x.layout)).size > 1);

    const t = await p.ev(`(() => { const x = __bot.run(1, 'idle'); return { r: x.r.reason, o: x.overlay }; })()`);
    check('time-out failure', t.r === 'time' && t.o === 'failed');
    const h = await p.ev(`(() => { for (let i = 0; i < 8; i++) { const x = __bot.run(10, 'victim'); if (x.r.reason === 'hearts') return { o: x.overlay, by: x.r.lastHit, keep: x.r.total }; } return null; })()`);
    check('hearts-out failure', h?.o === 'failed', JSON.stringify(h));

    const hook = await p.ev(`(() => { const s0 = __sor.store.get(); __sor.store.patch({ save: { ...s0.save, stars: {}, best: {} } });
      let first = null, n = 0; __bot.run(1, 'fight', (s) => { n++; if (s.mimics[0].state === 'chasing') { first = 70 - s.timeLeft; return true; } }); return first; })()`);
    check('Job 1 mimic attacks within 15s', hook !== null && hook < 15, `${hook?.toFixed(1)}s on the clock`);

    const d = await p.ev(`(() => { const real = Date.now; const S = __sor.store; const out = [];
      S.patch({ save: { ...S.get().save, daily: { last: '', streak: 0, bestDay: '', best: 0 } } });
      const cur = S.get().save.currentJob, stars = JSON.stringify(S.get().save.stars);
      for (const day of [0, 0, 1, 2, 3, 5]) { Date.now = () => real() + day * 86400000;
        let x; for (let k = 0; k < 20; k++) { x = __bot.run(0, 'fight'); if (x.r.success) break; }
        out.push({ day, ok: x.r.success, name: x.r.jobName, tag: x.r.tagline, streak: x.r.daily.streak, bonus: x.r.daily.streakBonus, total: x.r.total, left: x.r.timeLeft, layout: x.layout }); }
      Date.now = real;
      return { out, same: cur === S.get().save.currentJob && stars === JSON.stringify(S.get().save.stars) }; })()`);
    for (const x of d.out) console.log(`  day+${x.day} ${x.ok ? 'won' : 'LOST'} "${x.name}" ${x.tag} streak=${x.streak} bonus=${x.bonus} total=${x.total} left=${x.left}s`);
    const o = d.out;
    check('daily is winnable each day', o.every((x) => x.ok));
    check('daily is identical all day, different next day', o[0].layout === o[1].layout && o[0].layout !== o[2].layout);
    check('streak: 1, 1, 2, 3, 4, then resets after a missed day', o.map((x) => x.streak).join() === '1,1,2,3,4,1', o.map((x) => x.streak).join());
    check('streak bonus paid once per day', o.map((x) => x.bonus).join() === '50,0,100,150,200,50', o.map((x) => x.bonus).join());
    check('daily leaves job progress alone', d.same);
  } else if (mode === 'career') {
    const n = Number(process.argv[3] ?? 5);
    const rows = [];
    for (let k = 0; k < n; k++) rows.push(...await p.ev(`(async () => { const S = __sor.store; const { UPGRADES } = await import('/src/game/content.ts'); const COSTS = Object.fromEntries(UPGRADES.map((u) => [u.id, u.costs])); const out = [];
      S.patch({ save: { ...S.get().save, wallet: 0, unlocked: 1, currentJob: 1, stars: {}, best: {}, found: [], upgrades: {} } });
      for (let id = 1; id <= 10; id++) for (let tryN = 1; tryN <= 12; tryN++) {
        const x = __bot.run(id, 'human'); const r = x.r;
        out.push({ id, tryN, ok: r.success, by: r.lastHit ?? r.reason, total: r.total, took: r.elapsed, left: r.timeLeft, stars: r.stars, hearts: r.heartsLeft });
        for (;;) { const s = S.get().save; const buy = Object.entries(COSTS).map(([u, c]) => [u, c[s.upgrades[u] ?? 0] ?? Infinity]).sort((a, b) => a[1] - b[1])[0];
          if (buy[1] > s.wallet) break; S.patch({ save: { ...s, wallet: s.wallet - buy[1], upgrades: { ...s.upgrades, [buy[0]]: (s.upgrades[buy[0]] ?? 0) + 1 } } }); }
        if (tryN === 1) out[out.length - 1].owned = Object.values(S.get().save.upgrades).reduce((a, b) => a + b, 0);
        if (r.success) break;
      } 
      for (const lv of [0, 2]) { S.patch({ save: { ...S.get().save, upgrades: { scoop: lv, boots: lv, mittens: lv, cocoa: lv } } });
        const real = Date.now; for (let d = 0; d < 4; d++) { Date.now = () => real() + d * 86400000; const r = __bot.run(0, 'human').r;
          out.push({ id: 'daily@' + lv, ok: r.success, by: r.lastHit ?? r.reason, total: r.total, took: r.elapsed, stars: r.stars }); } Date.now = real; }
      out[out.length - 1].ups = Object.values(S.get().save.upgrades).reduce((a, b) => a + b, 0); return out; })()`));
    const q = (a, f) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * f))];
    for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 'daily@0', 'daily@2']) {
      const g = rows.filter((r) => r.id === id), w = g.filter((r) => r.ok);
      const why = {}; for (const r of g) if (!r.ok) why[r.by] = (why[r.by] ?? 0) + 1;
      console.log(`job ${String(id).padStart(2)}: win ${String(Math.round(100 * w.length / g.length)).padStart(3)}%  clear p25/50/75/90 ${[.25, .5, .75, .9].map((f) => Math.round(q(w.map((r) => r.took), f) ?? 0)).join('/')}s  total p25/50/75 ${[.25, .5, .75].map((f) => q(w.map((r) => r.total), f)).join('/')}  stars ${[1, 2, 3].map((s) => w.filter((r) => r.stars === s).length).join('/')}  owned ${q(g.filter((r) => r.owned !== undefined).map((r) => r.owned), .5) ?? '-'}  lost ${JSON.stringify(why)}`);
    }
    console.log('runs per career', rows.filter((r) => typeof r.id === 'number').length / n, ' upgrades owned at the end', rows.filter((r) => r.ups !== undefined).map((r) => r.ups).join());
  } else {
    const dir = path.resolve(process.argv[3] ?? path.join(import.meta.dirname, '..', '..', 'video', 'smoke'));
    mkdirSync(dir, { recursive: true });
    const snap = async (n, ms = 60) => { await sleep(ms); await p.shot(path.join(dir, `${n}.png`)); };
    const goto_ = (job, style, cond) => p.ev(`(() => { const x = __bot.run(${job}, '${style}', (s) => ${cond}); return x.stopped ? 'stopped' : x.overlay; })()`);
    console.log('open', await goto_(1, 'idle', 's.phase === "playing" && s.timeLeft < 69.6')); await snap('n1-opening');
    console.log('wake', await goto_(1, 'fight', 's.mimics[0].state === "chasing"')); await snap('n2-mimic');
    console.log('rumble', await goto_(1, 'flee', 's.house && s.house.state === "rumble"')); await snap('n3-house-wakes', 500);
    console.log('chase', await goto_(1, 'flee', 's.house && s.house.state === "chase" && Math.hypot(s.house.x - s.player.x, s.house.y - s.player.y) < 215')); await snap('n4-house-chase', 120);
    console.log('win', await goto_(1, 'fight', 'false')); await snap('n5-complete', 900);
    console.log('daily', await goto_(0, 'fight', 'false')); await snap('n6-daily-complete', 1200);

    for (const [o, n] of [['paused', 'n8-pause'], ['shop', 'n9-shop'], ['journal', 'n10-journal']]) { await p.ev(`__sor.store.patch({ phase: 'playing', overlay: '${o}' })`); await snap(n, 500); }
    console.log('fail', await goto_(1, 'idle', 'false')); await snap('n11-failed', 600);
    console.log('menu'); await p.ev(`__sor.store.patch({ overlay: 'none', phase: 'menu' })`); await snap('n7-menu', 700); await p.ev(`__sor.store.patch({ phase: 'playing' })`); await sleep(600);
    // Nothing on the HUD may reach the top row of houses, on any phone shape.
    for (const [w, h] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: true });
      await p.ev(`__sor.store.patch({ maxHearts: 5, hearts: 4, tips: 12345, combo: 61, drivewaysCleared: 23, drivewaysTotal: 24, overlay: 'none' })`); await sleep(350);
      const r = await p.ev(`(() => { const g = document.querySelector('[data-hud]'), b = g.getBoundingClientRect(); const c = [...g.children].map((e) => e.getBoundingClientRect()); return { bottom: b.bottom, fits: g.scrollWidth <= g.clientWidth && [...g.children].every((e) => e.scrollWidth <= e.clientWidth + 1) }; })()`);
      const k = w / 720, houses = (Math.max(0, (h / k - 1280) / 2) + 187) * k;
      check(`HUD fits and clears the houses at ${w}x${h}`, r.fits && r.bottom <= houses, `${JSON.stringify(r)} houses start at ${houses.toFixed(0)}`);
    }
    await snap('n12-hud-full', 100);
  }
  if (mode === 'sim') check('never more than one callout on the street', (await p.ev('window.__maxCallouts')) === 1);
  check('no console errors', p.errors.length === 0, p.errors.slice(0, 3).join(' // ').slice(0, 600));
} catch (e) {
  failed++;
  console.log('ERROR', e.message, p.errors.slice(0, 3));
} finally {
  await p.close();
}
console.log(failed ? `${failed} FAILED` : 'ALL PASSED');
process.exit(failed ? 1 : 0);
