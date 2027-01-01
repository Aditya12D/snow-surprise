// Plays Job 1 on the PRODUCTION build with real pointer input, reading only
// what a player can see, then checks the result card, daily street and next job.
//   npm.cmd run preview -- --port 4173 --strictPort
//   node scripts/smoke-play.mjs [url] [outDir]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { getDw, JOBS } from '../src/game/content.ts';

const OUT = process.argv[3] ?? path.resolve(import.meta.dirname, '..', '..', 'video', 'play2');
mkdirSync(OUT, { recursive: true });
const p = await openPage(process.argv[2] ?? 'http://localhost:4173/', { w: 360, h: 640 });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', n, ok ? '' : info); };
const text = () => p.ev(`document.body.innerText.replace(/\\n+/g, ' | ')`);
const hud = () => p.ev(`document.querySelector('[data-hud-count]')?.textContent ?? '-1'`);
const has = (sel) => p.ev(`!!document.querySelector(${JSON.stringify(sel)})`);
const move = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x: x / 2, y: y / 2, button: 'left', buttons: 1, clickCount: 1 });
const click = (label) => p.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === ${JSON.stringify(label)} || x.getAttribute('aria-label') === ${JSON.stringify(label)}); b?.click(); return !!b; })()`);
const cleared = async () => parseInt(await hud(), 10);
const over = () => p.ev(`[...document.querySelectorAll('button')].some((b) => /^(Next|Town|Try again)$/.test(b.textContent))`);

try {
  await p.until(`!!document.querySelector('[data-hud-count]')`);
  await move('mousePressed', 212, 332);
  for (const [i, key] of JOBS[0].dws.entries()) {
    const r = getDw(key), road = r.side === 'L' ? 300 : 420, wall = r.side === 'L' ? 160 : 560;
    for (let pass = 0; pass < 4 && (await cleared()) <= i && !(await over()); pass++) {
      for (const dy of [14, 40, 66, 92]) {
        for (const x of dy === 14 || dy === 66 ? [road, wall] : [wall, road]) {
          await move('mouseMoved', x, r.y + dy);
          await sleep(750);
        }
        if ((await cleared()) > i) break;
      }
    }
  }
  check('all four driveways cleared', (await cleared()) === 4, await text());
  await p.shot(path.join(OUT, 'p1-house.png'));
  // Lead the house around until it tires (Job 1 can't end by hearts).
  for (let n = 0; n < 60 && !(await over()); n++) { await move('mouseMoved', 360, n % 8 < 4 ? 1150 : 300); await sleep(400); }
  await sleep(900);
  const t = await text();
  await p.shot(path.join(OUT, 'p2-result.png'));
  check('Job 1 complete card', /Maple Street/.test(t) && /Town/.test(t), t.slice(0, 500));
  check('house was beaten or escaped, finds are shown', await has('[aria-label="Rubber Duck"]'), t);
  check('share button', await has('[aria-label="Share"]'));
  check('result card stays short', t.split(/\s+/).length <= 22, t);
  // First pay: to town, first house, then the daily is there too.
  await click('Town'); await sleep(700);
  check('town shows the first area', (await text()).includes('Snowy Village'), await text());
  const house = () => p.ev(`(() => { const g = document.querySelector('[aria-label^="House 1"]'); g.dispatchEvent(new MouseEvent('click', { bubbles: true })); return g.getAttribute('aria-label'); })()`);
  await house(); await sleep(300); check('first pay buys a house', await click('Build')); await sleep(900);
  check('the house was built', (await p.ev(`document.querySelector('[aria-label^="House 1"]').getAttribute('aria-label')`)) === 'House 1, level 1');
  await p.shot(path.join(OUT, 'p2b-town.png'));
  check('daily opens', await click('Daily street')); await sleep(1200);
  check('daily HUD', (await hud()) === '0/12', (await text()).slice(0, 200));
  await p.shot(path.join(OUT, 'p3-daily.png'));
  await p.ev(`document.querySelector('button[aria-label="Pause"]').click()`); await sleep(300);
  await click('Town'); await sleep(500); await click('Play'); await sleep(1200);
  check('next job unlocked', (await hud()) === '0/5', (await text()).slice(0, 200));
  check('no console errors', p.errors.length === 0, p.errors.join(' // '));
} catch (e) { bad++; console.log('ERROR', e.message); } finally { await p.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
