// Render HTML slides to 1920x1080 PNG with headless Chrome.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname ?? '.');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = path.join(ROOT, 'shots');
const PROFILE = path.join(ROOT, '.chrome-prof');
mkdirSync(SHOTS, { recursive: true });

const args = process.argv.slice(2);
const names = args.length ? args : Array.from({ length: 20 }, (_, i) => (i === 0 ? 'intro' : i === 19 ? 'verdict' : `g${String(i).padStart(2, '0')}`));

for (const name of names) {
  const html = path.join(ROOT, 'slides', `${name}.html`);
  const out = path.join(SHOTS, `s${name.replace(/^g/, '').replace('intro', '00').replace('verdict', '19')}.png`);
  if (existsSync(out)) rmSync(out);
  if (!existsSync(html)) { console.log(`SKIP (no html): ${name}`); continue; }
  const r = spawnSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--window-size=1920,1080', '--force-device-scale-factor=1', '--virtual-time-budget=3000',
    `--user-data-dir=${PROFILE}`, `--screenshot=${out}`, pathToFileURL(html).href,
  ], { encoding: 'utf8', timeout: 60000 });
  let ok = existsSync(out);
  for (let i = 0; i < 30 && !ok; i++) { spawnSync(process.execPath, ['-e', 'setTimeout(()=>{},200)']); ok = existsSync(out); }
  console.log(ok ? `OK   ${name} -> ${path.basename(out)} (${statSync(out).size} bytes)` : `FAIL ${name}: ${(r.stderr || '').slice(-300)}`);
}
