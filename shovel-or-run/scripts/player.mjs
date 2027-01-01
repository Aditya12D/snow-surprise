// Test players that run inside the page: window.__bot.run(job, style, stopWhen).
// ---- in-page bot -------------------------------------------------------
export const BOT = `(() => {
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
    const gift = near(me, s.gifts); if (gift && style !== 'victim') { G.steer(gift.x, gift.y); return s; }
    if (s.goblin && style !== 'victim' && (s.goblin.state === 'rush' || s.goblin.state === 'flee')) { G.steer(s.goblin.x, s.goblin.y); return s; }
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
    else if (near(me, s.gifts)) { const g = near(me, s.gifts); hAim = { x: g.x + j(24), y: g.y + j(24) }; }
    else if (s.goblin && (s.goblin.state === 'flee' || s.goblin.state === 'rush')) hAim = { x: s.goblin.x + j(40), y: s.goblin.y + j(40) };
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
      if (s.goblin) seen.add('goblin:' + s.goblin.state); if (s.gifts.length) seen.add('gift'); for (const k in s.powers) seen.add('power:' + k); if (s.golds) seen.add('gold');
      if (stopWhen && stopWhen(s)) return { stopped: true, s };
      G.step(16.7);
    }
    const r = S.get().result;
    return { r, seen: [...seen], overlay: S.get().overlay, layout: s.layout };
  };
  window.__bot = { run, act };
})()`;
