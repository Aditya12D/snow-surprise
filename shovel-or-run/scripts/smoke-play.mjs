// Plays Job 1 on the PRODUCTION build with real pointer input, reading only
// what a player can see, then checks the result card, daily street and next job.
//   npm.cmd run preview -- --port 4173 --strictPort
//   node scripts/smoke-play.mjs [url] [outDir]
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { openPage, sleep } from './cdp.mjs';
import { dailyJob, dayKeyOf, getDw, JOBS } from '../src/game/content.ts';

const OUT = process.argv[3] ?? path.resolve(import.meta.dirname, '..', '..', 'video', 'play2');
mkdirSync(OUT, { recursive: true });
const p = await openPage(process.argv[2] ?? 'http://localhost:4173/', { w: 360, h: 640 });
let bad = 0;
const check = (n, ok, info = '') => { if (!ok) bad++; console.log(ok ? 'PASS ' : 'FAIL ', n, ok ? '' : info); };
const text = () => p.ev(`document.body.innerText.replace(/\\n+/g, ' | ')`);
const move = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x: x / 2, y: y / 2, button: 'left', buttons: 1, clickCount: 1 });
const click = (label) => p.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes(${JSON.stringify(label)})); b?.click(); return !!b; })()`);
const cleared = async () => Number(/(\d+) \/ \d+/.exec(await text())?.[1] ?? -1);
const over = async () => /COMPLETE|Try again/.test(await text());

try {
  await p.until(`/Clear driveways/.test(document.body.innerText)`);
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
  check('Job 1 complete card', /JOB 1 OF 10 · COMPLETE/.test(t), t.slice(0, 500));
  check('share line mentions the house', /house!/.test(t), t.slice(0, 900));
  check('daily street is offered', t.includes(dailyJob(dayKeyOf(Date.now())).name), t.slice(0, 900));
  check('daily opens', await click("TODAY'S MYSTERY STREET")); await sleep(1200);
  check('daily HUD', /DAILY · .*0 \/ 12/.test(await text()), (await text()).slice(0, 200));
  await p.shot(path.join(OUT, 'p3-daily.png'));
  await p.ev(`document.querySelector('button[aria-label="Pause"]').click()`); await sleep(300);
  await click('Main menu'); await sleep(500); await click('Start shovelling'); await sleep(1200);
  check('next job unlocked', /JOB 2 · BIRCH LANE.*0 \/ 5/.test(await text()), (await text()).slice(0, 200));
  check('no console errors', p.errors.length === 0, p.errors.join(' // '));
} catch (e) { bad++; console.log('ERROR', e.message); } finally { await p.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL PASSED');
process.exit(bad ? 1 : 0);
