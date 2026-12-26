// Automated playthrough of Job 1 (Maple Street) in headless Chrome via CDP.
// Computes waypoints from the real content.ts so the two-pass sweep paths are
// exact, then verifies the job-complete overlay and the "Next Job" transition.
//
// Usage (from shovel-or-run/, with `npm run preview -- --port 4173 --strictPort` running,
// and a FRESH save — it assumes job 1 is the current job):
//   node scripts/smoke-play.mjs [url] [outDir]        (outDir default: ../../video/play2)
// Screenshots: p1-mid.png (after L0), p2-result.png (complete card), p3-next-job.png.
// Needs Node >= 23 (imports src/game/content.ts directly via type stripping).
// Headless SwiftShader runs the game clock slower than real time; the script
// measures the clock rate from the HUD timer and scales its waits accordingly.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import os from 'node:os';
import path from 'node:path';

const URL_ = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || path.resolve(import.meta.dirname, '..', '..', 'video', 'play2');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const content = await import(pathToFileURL(path.resolve(import.meta.dirname, '..', 'src', 'game', 'content.ts')).href);
const { JOBS, getDw, ALL_DWS, DRIVE_H, CELL_COLS, CELL_ROWS, CELLS_PER_DW } = content;

const W = 360, H = 640, DPR = 1;
// Disposable Chrome profile lives in the OS temp dir and is removed on exit.
const PROFILE = path.join(os.tmpdir(), `shovel-play-prof-${process.pid}`);
mkdirSync(OUT, { recursive: true });
if (existsSync(PROFILE)) { try { rmSync(PROFILE, { recursive: true, force: true }); } catch {} }

const PORT = 9333 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, [
  '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist',
  `--window-size=${W},${H}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const page = (await res.json()).find((t) => t.type === 'page');
      if (page?.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('chrome devtools not reachable');
}

const ws = new WebSocket(await getWs());
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let seq = 0;
const pending = new Map();
const logs = [];
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(JSON.stringify(msg.error)));
    else resolve(msg.result);
    return;
  }
  if (msg.method === 'Runtime.consoleAPICalled') {
    logs.push(`[console.${msg.params.type}] ${(msg.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ')}`);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    logs.push(`[EXCEPTION] ${d.text} ${d.exception?.description ?? ''}`);
  } else if (msg.method === 'Log.entryAdded') {
    const e = msg.params.entry;
    if (!/favicon/.test(e.text + (e.url || ''))) logs.push(`[log.${e.level}] ${e.text}`);
  }
};
function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}
async function ev(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) return { error: r.exceptionDetails.exception?.description || r.exceptionDetails.text };
  return r.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  const f = path.join(OUT, `${name}.png`);
  writeFileSync(f, Buffer.from(r.data, 'base64'));
  console.log('shot', f);
}
const sx = (x) => (x / 720) * W;
const sy = (y) => (y / 1280) * H;
async function mouse(type, x, y, buttons = 0) {
  await send('Input.dispatchMouseEvent', { type, x: sx(x), y: sy(y), button: 'left', buttons, clickCount: type === 'mousePressed' ? 1 : 0 });
}
const hud = () => ev(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 600)`);

let scale = 0.6; // game-seconds per real second (measured below)
let cur = { x: 212, y: 332 };

async function leg(name, x, y, first = false) {
  const d = Math.hypot(x - cur.x, y - cur.y);
  const waitMs = first ? 0 : (d / 300 / scale) * 1.7 * 1000 + 260;
  if (first) { await mouse('mousePressed', x, y, 1); cur = { x, y }; await sleep(150); return; }
  await mouse('mouseReleased', cur.x, cur.y, 0);
  await sleep(60);
  await mouse('mousePressed', x, y, 1);
  cur = { x, y };
  await sleep(waitMs);
  console.log(`  leg ${name} -> (${x},${y}) d=${d.toFixed(0)} wait=${waitMs.toFixed(0)}ms`);
}

function parseTimer(text) {
  const m = /(\d+):(\d\d)/.exec(text);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

// Build the drive plan for the driveways of a job (mimics are handled like snow cells).
function planPaths(job) {
  const order = job.dws.slice().sort((a, b) => {
    const A = getDw(a), B = getDw(b);
    return A.row - B.row || (A.side === 'L' ? -1 : 1);
  });
  const legs = [];
  for (const key of order) {
    const r = getDw(key);
    const yc = r.y + r.h / 2;
    // Two horizontal passes per driveway (tip sweeps the top half, then the bottom half).
    if (r.side === 'L') {
      legs.push([`${key}-inA`, 292, yc - 22]);
      legs.push([`${key}-sweepA`, 148, yc - 22]);
      legs.push([`${key}-slideB`, 148, yc + 22]);
      legs.push([`${key}-sweepB`, 292, yc + 22]);
    } else {
      legs.push([`${key}-inA`, 428, yc - 22]);
      legs.push([`${key}-sweepA`, 574, yc - 22]);
      legs.push([`${key}-slideB`, 574, yc + 22]);
      legs.push([`${key}-sweepB`, 428, yc + 22]);
    }
  }
  return { legs, order };
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
  await send('Page.navigate', { url: URL_ });
  await sleep(3500);
  console.log('boot:', await hud());

  // Wait for the timer to start ticking, then measure the game clock rate.
  let t0 = null, txt0 = '';
  for (let i = 0; i < 80; i++) {
    const txt = await hud();
    const t = parseTimer(txt);
    if (t !== null && t < 70) { t0 = t; txt0 = txt; break; }
    await sleep(250);
  }
  console.log('timer started at', t0, '|', txt0);
  const realStart = Date.now();
  await sleep(8000);
  const txt1 = await hud();
  const t1 = parseTimer(txt1);
  const realSec = (Date.now() - realStart) / 1000;
  if (t0 !== null && t1 !== null) scale = Math.max(0.2, Math.min(2, (t0 - t1) / realSec));
  console.log(`measured clock scale = ${scale.toFixed(2)}x (${t0} -> ${t1} over ${realSec.toFixed(1)}s real)`);

  const job = JOBS[0];
  console.log('job 1 def:', JSON.stringify({ dws: job.dws, items: job.items, hazards: job.hazards }));
  const { legs } = planPaths(job);
  cur = { x: 212, y: 332 };
  await mouse('mousePressed', sx(cur.x), sy(cur.y), 1);
  await sleep(120);
  // First leg: move target to first waypoint
  for (let i = 0; i < legs.length; i++) {
    const [name, x, y] = legs[i];
    await leg(name, x, y, false);
    if (i === 3) await shot('p1-mid');
    // After each driveway's turnaround (3rd leg) the sweep should be complete.
  }
  await mouse('mouseReleased', 0, 0, 0);
  console.log('after path:', await hud());

  // Wait for the completion overlay
  let done = false;
  for (let i = 0; i < 120; i++) {
    const txt = await hud();
    if (/Total|Try again|NEXT JOB|Time's up|Snowed in/.test(txt)) { done = true; console.log('overlay after', i * 250, 'ms:', txt); break; }
    await sleep(250);
  }
  console.log('completion overlay reached:', done);
  await sleep(900);
  await shot('p2-result');

  // Next job
  const next = await ev(`(() => { const b = [...document.querySelectorAll('button')].find(x => /NEXT JOB|Next|Replay|Try again/.test(x.textContent)); if (!b) return 'no button: ' + document.body.innerText.slice(0,200); const t = b.textContent; b.click(); return 'clicked: ' + t; })()`);
  console.log('next:', next);
  await sleep(2500);
  console.log('after next:', await hud());
  await shot('p3-next-job');
  console.log('save snapshot:', await ev(`(() => { try { return localStorage.getItem('shovel-or-run-save-v1'); } catch(e) { return 'ERR ' + e.message; } })()`));
  console.log('--- console/log output ---');
  console.log(logs.length ? logs.join('\n') : '(none)');
} catch (e) {
  console.error('PLAY ERROR', e);
  console.log(logs.join('\n'));
} finally {
  try { ws.close(); } catch {}
  chrome.kill();
  await sleep(400);
  try { rmSync(PROFILE, { recursive: true, force: true }); } catch {}
  process.exit(0);
}
