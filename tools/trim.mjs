// The trim, measured (queue item 124b): every loop at -14 LUFS. It renders
// corpus loops with native dlrender (`--meter`), measures each WAV with
// ffmpeg's `ebur128` filter (true peak on), and holds the figures to item
// 124b's checks.
//
//   node tools/trim.mjs [--corpus 20261009:100] [--seconds 120] [--lite]
//       [--mono] [--jobs 4] [--dlrender PATH] [--json OUT.json]
//       [--against MAIN.json] [--check] [--plain]
//
// What it reads, a loop a line:
//
//   lufs     integrated loudness over the render (ffmpeg)
//   target   the loop's own target: -14, or lower where the limiting
//            budget holds the trim back (the core's)
//   off      lufs less target
//   first    the mean short-term loudness (dB) of the first 10 seconds,
//            over the readings from 3 s (the first full 3 s window) to
//            10 s, less lufs: what a listener who presses next hears
//   limit    the most the limiter took off, in dB, and the share of blocks
//            it took anything off (the core's)
//   lra      loudness range (ffmpeg), and with --against, less main's
//   tp       true peak in dBTP (ffmpeg)
//   trim     the trim at the end, the estimate and the first minute
//            measured (LUFS at no trim), and the trim's fastest move in
//            dB a second (the core's)
//
// --check fails (exit 1) unless: off is within 1.0 LU for 95% of the
// loops and within 2 LU for all; first is within 2 LU for 90%; every
// limit is 3 dB at most and the median loop's share is 5% or less; the
// trim never moves faster than 0.5 dB a second; every true peak is at most
// -1.0 dBTP; and with --against, every lra is within 0.5 LU of main's.
// --plain measures a dlrender with no trim (a build of `main`), ffmpeg's
// figures only, to keep as --json for --against.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : fallback;
};
const flag = (name) => argv.includes(name);
if (flag('--help') || flag('-h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
  process.exit(0);
}

const corpus = opt('--corpus', '20261009:100');
const count = Number(corpus.split(':')[1]);
const seconds = opt('--seconds', '120');
const lite = flag('--lite');
const stereo = !flag('--mono');
const plain = flag('--plain');
const jobs = Number(opt('--jobs', String(Math.max(1, Math.min(4, os.cpus().length - 1)))));
let dlrender = opt('--dlrender', null);
if (!dlrender) {
  execFileSync('cargo', ['build', '--release', '--example', 'dlrender'], { cwd: path.join(ROOT, 'core'), stdio: ['ignore', 'ignore', 'inherit'] });
  dlrender = path.join(ROOT, 'core', 'target', 'release', 'examples', 'dlrender');
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trim-'));

// ffmpeg's ebur128, frame by frame: the short-term readings with their
// times, and the last frame's I, LRA and true peak.
async function ffmpegOf(file) {
  const { stdout } = await run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true:metadata=1,ametadata=print:file=-', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  let t = 0, I = NaN, LRA = NaN, tp = NaN;
  const shorts = [];
  for (const line of stdout.split('\n')) {
    const time = line.match(/pts_time:(\S+)/);
    if (time) { t = Number(time[1]); continue; }
    const [k, v] = line.split('=');
    const x = Number(v);
    if (k === 'lavfi.r128.S') shorts.push([t, x]);
    else if (k === 'lavfi.r128.I') I = x;
    else if (k === 'lavfi.r128.LRA') LRA = x;
    else if (k === 'lavfi.r128.true_peak') tp = x > 0 ? 20 * Math.log10(x) : -Infinity;
  }
  return { I, LRA, tp, shorts };
}

async function loop(i) {
  const out = path.join(dir, `${i}/`);
  fs.mkdirSync(out);
  const args = ['--corpus', corpus, '--pick', String(i), '--seconds', seconds, '--meter', '--wav', out];
  if (stereo) args.push('--stereo');
  if (lite) args.push('--lite');
  const { stdout } = await run(dlrender, args, { encoding: 'utf8', maxBuffer: 1 << 24 });
  const line = stdout.trim().split('\n').pop();
  const field = (k) => Number((line.match(new RegExp(`\\b${k}=(\\S+)`)) || [])[1]);
  const name = (line.match(/\bname=(\S+)/) || [])[1];
  const file = path.join(out, fs.readdirSync(out)[0]);
  const ff = await ffmpegOf(file);
  fs.rmSync(out, { recursive: true, force: true });
  const early = ff.shorts.filter(([t, s]) => t >= 3 && t <= 10 && Number.isFinite(s)).map(([, s]) => s);
  const first = early.length ? early.reduce((a, b) => a + b, 0) / early.length : -Infinity;
  return {
    index: i, name, lufs: ff.I, lra: ff.LRA, tp: ff.tp, first: first - ff.I,
    target: field('target'), limit: field('limit'), limited: field('limited'),
    trim: field('trim'), estimate: field('estimate'), measured: field('measured'), rate: field('trimrate'),
  };
}

const rows = [];
let next = 0;
await Promise.all(Array.from({ length: jobs }, async () => {
  while (next < count) {
    const i = next++;
    rows.push(await loop(i));
  }
}));
rows.sort((a, b) => a.index - b.index);
fs.rmSync(dir, { recursive: true, force: true });

const against = opt('--against', null);
const before = against ? new Map(JSON.parse(fs.readFileSync(against, 'utf8')).rows.map((r) => [r.name, r])) : null;
const f = (x, w = 7) => (Number.isFinite(x) ? x.toFixed(2) : String(x)).padStart(w);
console.log(`\n${rows.length} loops of corpus ${corpus}, ${seconds} s, ${stereo ? 'stereo' : 'mono'}, ${lite ? 'Lite' : 'full'}`);
console.log(`${'loop'.padEnd(18)}${'lufs'.padStart(7)}${'target'.padStart(7)}${'off'.padStart(7)}${'first'.padStart(7)}${'limit'.padStart(7)}${'share'.padStart(7)}${'lra'.padStart(7)}${before ? '   main' : ''}${'tp'.padStart(7)}${'trim'.padStart(7)}${'est'.padStart(7)}${'meas'.padStart(7)}${'dB/s'.padStart(7)}`);
for (const r of rows) {
  r.off = r.lufs - r.target;
  const m = before && before.get(r.name);
  r.dlra = m ? r.lra - m.lra : NaN;
  if (plain) {
    console.log(`${`${r.index}-${r.name}`.padEnd(18)}${f(r.lufs)}${f(r.lra, 21)}${f(r.tp, 21)}`);
    continue;
  }
  console.log(`${`${r.index}-${r.name}`.padEnd(18)}${f(r.lufs)}${f(r.target)}${f(r.off)}${f(r.first)}${f(r.limit)}${f(100 * r.limited)}${f(r.lra)}${before ? f(r.dlra) : ''}${f(r.tp)}${f(r.trim)}${f(r.estimate)}${f(r.measured)}${f(r.rate)}`);
}

const json = opt('--json', null);
if (json) fs.writeFileSync(json, JSON.stringify({ corpus, seconds, stereo, lite, rows }, null, 1) + '\n');
if (plain) process.exit(0);

const share = (xs, ok) => xs.filter(ok).length / xs.length;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (x) => `${(100 * x).toFixed(0)}%`;
const off1 = share(rows, (r) => Math.abs(r.off) <= 1);
const off2 = share(rows, (r) => Math.abs(r.off) <= 2);
const first2 = share(rows, (r) => Math.abs(r.first) <= 2);
const deepest = Math.min(...rows.map((r) => r.limit));
const shareMedian = median(rows.map((r) => r.limited));
const fastest = Math.max(...rows.map((r) => r.rate));
const tpMax = Math.max(...rows.map((r) => r.tp));
const lraWorst = before ? Math.max(...rows.map((r) => Math.abs(r.dlra)).filter(Number.isFinite)) : NaN;
const estimateErr = rows.map((r) => r.estimate - r.measured).filter(Number.isFinite);
const sd = (xs) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length); };
console.log(`\nwithin 1 LU of the target: ${pct(off1)} (95% asked), within 2 LU: ${pct(off2)} (all asked)`);
console.log(`first 10 s within 2 LU of the loop's level: ${pct(first2)} (90% asked)`);
console.log(`the limiter: at most ${(-deepest).toFixed(2)} dB (3 asked); the median loop's share limited ${pct(shareMedian)} (5% at most asked)`);
console.log('  the five loops it took most from: ' + [...rows].sort((a, b) => a.limit - b.limit).slice(0, 5).map((r) => `${r.index}-${r.name} ${(-r.limit).toFixed(2)} dB (${pct(r.limited)})`).join(', '));
console.log(`the trim's fastest move: ${fastest.toFixed(3)} dB a second (0.5 asked)`);
console.log(`the highest true peak: ${tpMax.toFixed(3)} dBTP (-1.0 asked)`);
if (before) console.log(`loudness range against main: ${lraWorst.toFixed(2)} LU at most (0.5 asked)`);
console.log(`the estimate against the first minute measured: sd ${sd(estimateErr).toFixed(2)} dB over ${estimateErr.length} loops`);

if (flag('--check')) {
  const problems = [];
  if (off1 < 0.95) problems.push(`within 1 LU of the target: ${pct(off1)}`);
  if (off2 < 1) problems.push(`within 2 LU of the target: ${pct(off2)}`);
  if (first2 < 0.9) problems.push(`first 10 s within 2 LU: ${pct(first2)}`);
  if (deepest < -3.0) problems.push(`the limiter took ${(-deepest).toFixed(2)} dB`);
  if (shareMedian > 0.05) problems.push(`the median loop is limited ${pct(shareMedian)} of the time`);
  if (fastest > 0.5 + 1e-3) problems.push(`the trim moved ${fastest.toFixed(3)} dB a second`);
  if (tpMax > -1.0) problems.push(`a true peak of ${tpMax.toFixed(3)} dBTP`);
  if (before && lraWorst > 0.5) problems.push(`loudness range ${lraWorst.toFixed(2)} LU from main's`);
  if (problems.length) {
    console.log(`\n${problems.length} checks fail:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('all checks hold');
}
