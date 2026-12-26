// Build the final Snow Surprise concept-reel MP4 from rendered slide PNGs.
// Usage: node build_video.mjs [--skip-audio] [--skip-clips]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FFMPEG = 'C:\\Users\\Aditya Dev Sharma\\AppData\\Local\\Programs\\Python\\Python313\\Lib\\site-packages\\imageio_ffmpeg\\binaries\\ffmpeg-win-x86_64-v9.0.2.exe';
const PY = 'C:\\Users\\Aditya Dev Sharma\\AppData\\Local\\Programs\\Python\\Python313\\python.exe';
const SHOTS = path.join(here, 'shots');
const CLIPS = path.join(here, 'clips');
const OUT = path.join(here, 'out');
fs.mkdirSync(CLIPS, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

const FPS = 30;
const T = 0.5; // cross-fade duration
const slides = fs.readdirSync(SHOTS).filter(f => /^s\d\d\.png$/.test(f)).sort();
if (slides.length !== 20) throw new Error('expected 20 slides, got ' + slides.length);

// intro 5.6s, each game 4.9s, verdict 7.2s
const durations = slides.map((_, i) => (i === 0 ? 5.6 : i === slides.length - 1 ? 7.2 : 4.9));
const offsets = [];
let acc = 0;
for (let i = 0; i < slides.length - 1; i++) {
  acc += durations[i];
  offsets.push(+(acc - T * (i + 1)).toFixed(4));
}
const total = +(durations.reduce((a, b) => a + b, 0) - T * (slides.length - 1)).toFixed(4);
console.log('total duration:', total, 's; transitions at:', offsets.join(', '));

function run(args, label) {
  const r = spawnSync(args[0], args.slice(1), { stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status !== 0) {
    console.error(`FAILED ${label}\n`, r.stderr.toString().slice(-2000));
    process.exit(1);
  }
}

const args = process.argv.slice(2);
const skipClips = args.includes('--skip-clips');
const skipAudio = args.includes('--skip-audio');

// 1. per-slide motion clips
if (!skipClips) {
  for (let i = 0; i < slides.length; i++) {
    const frames = Math.round(durations[i] * FPS);
    const src = path.join(SHOTS, slides[i]);
    const dst = path.join(CLIPS, `c${String(i).padStart(2, '0')}.mp4`);
    const zi = i % 2 === 0 ? 1.0 : 1.06;
    const zf = i % 2 === 0 ? 1.06 : 1.0;
    const zexpr = `${zi}+${(zf - zi).toFixed(3)}*on/${frames - 1}`;
    const vf = [
      'scale=2880:1620:flags=lanczos',
      `zoompan=z='${zexpr}':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=${frames}:s=1920x1080:fps=${FPS}`,
      'format=yuv420p',
    ].join(',');
    console.log(`clip ${i + 1}/${slides.length}: ${slides[i]} (${frames} frames)`);
    run([FFMPEG, '-y', '-loop', '1', '-i', src, '-vf', vf, '-frames:v', String(frames),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '15', '-pix_fmt', 'yuv420p', '-an', dst], `clip ${i}`);
  }
}

// 2. audio bed
const wav = path.join(OUT, 'audio.wav');
if (!skipAudio) {
  console.log('synthesizing audio...');
  run([PY, path.join(here, 'build_audio.py'), String(total), wav, ...offsets.map(String)], 'audio');
}

// 3. compose: xfade chain + fades + audio mux
const trans = i => {
  if (i === 0) return 'fade';
  if (i === slides.length - 2) return 'fade';
  return i % 2 === 1 ? 'smoothleft' : 'smoothright';
};
const inputs = [];
for (const s of slides) inputs.push('-i', path.join(CLIPS, `c${s.slice(1, 3)}.mp4`));
inputs.push('-i', wav);
let fc = '';
let last = '[0:v]';
for (let i = 1; i < slides.length; i++) {
  const out = `[v${i}]`;
  fc += `${last}[${i}:v]xfade=transition=${trans(i - 1)}:duration=${T}:offset=${offsets[i - 1]}${out};`;
  last = out;
}
const fadeOutSt = (total - 1.15).toFixed(2);
fc += `${last}fade=t=in:st=0:d=0.45,fade=t=out:st=${fadeOutSt}:d=1.15,format=yuv420p[vout];`;
fc += `[${slides.length}:a]loudnorm=I=-15:TP=-1.5:LRA=9,aresample=48000[aout]`;

const final = path.join(OUT, 'snow-surprise-concept-reel.mp4');
console.log('composing final video...');
run([FFMPEG, '-y', ...inputs, '-filter_complex', fc,
  '-map', '[vout]', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-t', String(total),
  '-movflags', '+faststart', final], 'compose');

const st = fs.statSync(final);
console.log(`DONE ${final}  (${(st.size / 1048576).toFixed(1)} MB, ${total}s)`);
