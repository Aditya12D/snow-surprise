// CDP smoke test: loads the built game in headless Chrome, collects console
// messages / exceptions, drives input, and writes screenshots.
//
// Usage (from shovel-or-run/, with `npm run preview -- --port 4173 --strictPort` running):
//   node scripts/smoke.mjs [url] [outDir] [width] [height] [dpr]
// Defaults: url http://localhost:4173/ · outDir ../../video/smoke · 430x900 @ dpr 2
//
// Drives: boot -> pointer drag over driveway L0 -> pause -> shop -> journal ->
// main menu -> start shovelling again. Screenshots: 01-boot ... 07-restart.
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const URL_ = process.argv[2] || 'http://localhost:4173/';
const OUT = process.argv[3] || path.resolve(import.meta.dirname, '..', '..', 'video', 'smoke');
const W = Number(process.argv[4] || 430);
const H = Number(process.argv[5] || 900);
const DPR = Number(process.argv[6] || 2);
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Disposable Chrome profile lives in the OS temp dir and is removed on exit.
const PROFILE = path.join(os.tmpdir(), `shovel-smoke-prof-${process.pid}`);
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
      const list = await res.json();
      const page = list.find((t) => t.type === 'page');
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
    const text = (msg.params.args || []).map((a) => a.value ?? a.description ?? a.type).join(' ');
    logs.push(`[console.${msg.params.type}] ${text}`);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails;
    logs.push(`[EXCEPTION] ${d.text} ${d.exception?.description ?? ''} @ ${d.url ?? ''}:${d.lineNumber ?? ''}`);
  } else if (msg.method === 'Log.entryAdded') {
    const e = msg.params.entry;
    logs.push(`[log.${e.level}] ${e.text} ${e.url ?? ''}`);
  }
};

function send(method, params = {}) {
  const id = ++seq;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evaluate(expression) {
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

async function mouse(type, x, y, buttons = 0) {
  await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons, clickCount: type === 'mousePressed' ? 1 : 0 });
}

try {
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await send('Page.navigate', { url: URL_ });
  await sleep(4500);
  console.log('after load:', JSON.stringify(await evaluate(`({ title: document.title, hasCanvas: !!document.querySelector('canvas'), canvasSize: (() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height, c.clientWidth, c.clientHeight] : null; })(), text: document.body.innerText.slice(0, 300), bootCover: !!document.getElementById('boot-cover') })`)));
  await shot('01-boot');

  // Hold a pointer drag across the first driveway (design units ~ x 212, y 300..420)
  const rect = await evaluate(`(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; })()`);
  const px = (dx) => rect.l + (dx / 720) * rect.w;
  const py = (dy) => rect.t + (dy / 1280) * rect.h;
  await mouse('mousePressed', px(212), py(420), 1);
  await sleep(120);
  await mouse('mouseMoved', px(212), py(300), 1);
  await sleep(1800);
  await mouse('mouseMoved', px(212), py(260), 1);
  await sleep(1500);
  await mouse('mouseReleased', px(212), py(260), 0);
  await sleep(400);
  await shot('02-shovelling');
  console.log('hud text:', JSON.stringify(await evaluate(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 500)`)));

  // Pause via the pause button
  const clicked = await evaluate(`(() => { const b = document.querySelector('button[aria-label="Pause"]'); if (!b) return 'no pause btn'; b.click(); return 'ok'; })()`);
  console.log('pause click:', clicked);
  await sleep(700);
  await shot('03-pause');
  console.log('pause text:', JSON.stringify(await evaluate(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 400)`)));
  // Open shop from pause and buy nothing, then journal, then close
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Upgrades'); b && b.click(); })()`);
  await sleep(700);
  await shot('04-shop');
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Close'); b && b.click(); })()`);
  await sleep(500);
  console.log('after shop close:', JSON.stringify(await evaluate(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 200)`)));
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Journal'); b && b.click(); })()`);
  await sleep(700);
  await shot('05-journal');
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Close'); b && b.click(); })()`);
  await sleep(500);
  // Main menu
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Town'); b && b.click(); })()`);
  await sleep(900);
  await shot('06-menu');
  console.log('menu text:', JSON.stringify(await evaluate(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 500)`)));
  // Start shovelling again
  await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.textContent === 'Play'); b && b.click(); })()`);
  await sleep(2500);
  await shot('07-restart');
  console.log('restart text:', JSON.stringify(await evaluate(`document.body.innerText.replace(/\\n+/g, ' | ').slice(0, 300)`)));
  console.log('--- console/log output ---');
  console.log(logs.length ? logs.join('\n') : '(none)');
} catch (e) {
  console.error('SMOKE ERROR', e);
  console.log(logs.join('\n'));
} finally {
  try { ws.close(); } catch {}
  chrome.kill();
  await sleep(400);
  try { rmSync(PROFILE, { recursive: true, force: true }); } catch {}
  process.exit(0);
}
