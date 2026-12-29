// Real pointer events: a held finger must keep steering after the player catches up to it.
// Needs the DEV server on :5199 (see bot.mjs).
import { openPage, sleep } from './cdp.mjs';
const p = await openPage('http://localhost:5199/');
let bad = 0;
try {
  await p.until(`!!window.__sor && __sor.snap().phase === 'playing'`);
  const box = await p.ev(`(() => { const c = document.querySelector('canvas').getBoundingClientRect(); return { l: c.left, w: c.width, h: c.height }; })()`);
  const k = box.w / 720, off = Math.max(0, (box.h / k - 1280) / 2);
  const mouse = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x: box.l + x * k, y: (y + off) * k, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  const at = async (x, y, name) => {
    for (let i = 0; i < 60; i++) { const q = await p.ev('__sor.snap().player'); if (Math.hypot(q.x - x, q.y - y) < 14) return console.log('PASS ', name); await sleep(100); }
    bad++; console.log('FAIL ', name, JSON.stringify(await p.ev('__sor.snap().player')));
  };
  await mouse('mousePressed', 360, 400); await at(360, 400, 'press: walks to the finger');
  await sleep(400);
  await mouse('mouseMoved', 360, 640); await at(360, 640, 'same press, moved after arriving: keeps following');
  await sleep(400);
  await mouse('mouseMoved', 300, 980); await at(300, 980, 'drag through the pop-up card area still steers');
  await mouse('mouseReleased', 300, 980); await mouse('mouseMoved', 360, 400); await sleep(700);
  const q = await p.ev('__sor.snap().player'); const ok = Math.hypot(q.x - 300, q.y - 980) < 20; if (!ok) bad++;
  console.log(ok ? 'PASS ' : 'FAIL ', 'released: stops');
  if (p.errors.length) { bad++; console.log('FAIL  console errors', p.errors); }
} catch (e) { bad++; console.log('ERROR', e.message); } finally { await p.close(); }
process.exit(bad ? 1 : 0);
