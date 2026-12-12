// The trim, measured (queue item 124b): every loop at one level, -17.5
// LUFS (`[loudness trim]` in data/loudness.txt). It renders corpus loops
// with native dlrender (`--meter`), measures each WAV with ffmpeg's
// `ebur128` filter (true peak on), and holds the figures to item 124b's
// checks.
//
//   node tools/trim.mjs [--corpus 20261009:100] [--seconds 120] [--lite]
//       [--mono] [--jobs 4] [--dlrender PATH] [--json OUT.json]
//       [--against MAIN.json] [--check] [--notes] [--plain]
//
// Each loop is measured first by a render ahead, as the app's page does
// (dlrender `--ahead`), unless --notes: then its level is its notes' alone,
// as on a host that makes no render ahead.
//
// What it reads, a loop a line:
//
//   lufs     integrated loudness (ffmpeg's momentary readings, gated as
//            BS.1770-4 gates them) from when the loop is open: its late
//            floor all in (dlrender's `opens`), or its start. An opening
//            keeps its build (Mikey, 2026-12-01), so it is not read
//   target   the loop's own target: -17.5, or lower where the limiting
//            budget holds the trim back (the core's)
//   off      lufs less target
//   first    the mean short-term loudness (dB) of the first 10 seconds,
//            over the readings from 3 s (the first full 3 s window) to
//            10 s, less lufs: what a listener who presses next hears; with
//            --against, less main's
//   limit    the most the limiter took off, in dB, and the share of blocks
//            it took anything off (the core's)
//   lra      loudness range (ffmpeg), and with --against, less main's
//   tp       true peak in dBTP (ffmpeg)
//   trim     the trim at the end, the level it reads (LUFS at no trim),
//            and the trim's fastest move in dB a second (the core's)
//
// --check fails (exit 1) unless: off is within 1.0 LU for 95% of the
// loops and within 2 LU for all; every limit is 3 dB at most and the median
// loop's share is 5% or less; the trim never moves faster than 0.5 dB a
// second; every true peak is at most -1.0 dBTP; and with --against, every
// lra is within 0.5 LU of main's, and no loop's first 10 seconds are more
// than 0.5 LU quieter against its level than on main (Mikey, 2026-12-01:
// the openings stay as they are).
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
  const moments = [];
  for (const line of stdout.split('\n')) {
    const time = line.match(/pts_time:(\S+)/);
    if (time) { t = Number(time[1]); continue; }
    const [k, v] = line.split('=');
    const x = Number(v);
    if (k === 'lavfi.r128.S') shorts.push([t, x]);
    else if (k === 'lavfi.r128.M') moments.push([t, x]);
    else if (k === 'lavfi.r128.I') I = x;
    else if (k === 'lavfi.r128.LRA') LRA = x;
    else if (k === 'lavfi.r128.true_peak') tp = x > 0 ? 20 * Math.log10(x) : -Infinity;
  }
  return { I, LRA, tp, shorts, moments };
}

// BS.1770-4's integrated loudness of the momentary readings (400 ms
// blocks, every 100 ms) whose blocks start at `from` seconds or later.
function integratedFrom(moments, from) {
  const z = moments.filter(([t, m]) => t - 0.4 >= from - 1e-9 && m > -70).map(([, m]) => 10 ** ((m + 0.691) / 10));
  if (!z.length) return -Infinity;
  const gate = -0.691 + 10 * Math.log10(z.reduce((a, b) => a + b, 0) / z.length) - 10;
  const kept = z.filter((e) => -0.691 + 10 * Math.log10(e) > gate);
  return -0.691 + 10 * Math.log10(kept.reduce((a, b) => a + b, 0) / kept.length);
}

async function loop(i) {
  const out = path.join(dir, `${i}/`);
  fs.mkdirSync(out);
  const args = ['--corpus', corpus, '--pick', String(i), '--seconds', seconds, '--meter', '--wav', out];
  if (stereo) args.push('--stereo');
  if (lite) args.push('--lite');
  if (!plain && !flag('--notes')) args.push('--ahead');
  const { stdout } = await run(dlrender, args, { encoding: 'utf8', maxBuffer: 1 << 24 });
  const line = stdout.trim().split('\n').pop();
  const field = (k) => Number((line.match(new RegExp(`\\b${k}=(\\S+)`)) || [])[1]);
  const name = (line.match(/\bname=(\S+)/) || [])[1];
  const file = path.join(out, fs.readdirSync(out)[0]);
  const ff = await ffmpegOf(file);
  fs.rmSync(out, { recursive: true, force: true });
  const early = ff.shorts.filter(([t, s]) => t >= 3 && t <= 10 && Number.isFinite(s)).map(([, s]) => s);
  const first = early.length ? early.reduce((a, b) => a + b, 0) / early.length : -Infinity;
  const opens = Number.isFinite(field('opens')) ? field('opens') : 0;
  const lufs = opens > 0 ? integratedFrom(ff.moments, opens) : ff.I;
  return {
    index: i, name, lufs, whole: ff.I, opens, lra: ff.LRA, tp: ff.tp, first: first - ff.I, firstAbs: first,
    target: field('target'), limit: field('limit'), limited: field('limited'),
    trim: field('trim'), level: field('level'), measured: field('measured'), rate: field('trimrate'),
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
console.log(`${'loop'.padEnd(18)}${'lufs'.padStart(7)}${'target'.padStart(7)}${'off'.padStart(7)}${'first'.padStart(7)}${'limit'.padStart(7)}${'share'.padStart(7)}${'lra'.padStart(7)}${before ? '   main' : ''}${'tp'.padStart(7)}${before ? ' vs main' : ''}${'trim'.padStart(7)}${'level'.padStart(7)}${'dB/s'.padStart(7)}`);
for (const r of rows) {
  r.off = r.lufs - r.target;
  const m = before && before.get(r.name);
  r.dlra = m ? r.lra - m.lra : NaN;
  // (An opening silent on both, under the absolute gate, is the same.)
  const silent = m && m.first + m.lufs < -70 && r.firstAbs < -70;
  r.dfirst = m && !silent ? r.first - m.first : NaN;
  if (plain) {
    console.log(`${`${r.index}-${r.name}`.padEnd(18)}${f(r.lufs)}${f(r.lra, 21)}${f(r.tp, 21)}`);
    continue;
  }
  console.log(`${`${r.index}-${r.name}`.padEnd(18)}${f(r.lufs)}${f(r.target)}${f(r.off)}${f(r.first)}${f(r.limit)}${f(100 * r.limited)}${f(r.lra)}${before ? f(r.dlra) : ''}${f(r.tp)}${before ? f(r.dfirst, 8) : ''}${f(r.trim)}${f(r.level)}${f(r.rate)}`);
}

const json = opt('--json', null);
if (json) fs.writeFileSync(json, JSON.stringify({ corpus, seconds, stereo, lite, rows }, null, 1) + '\n');
if (plain) process.exit(0);

const share = (xs, ok) => xs.filter(ok).length / xs.length;
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
const pct = (x) => `${(100 * x).toFixed(0)}%`;
const off1 = share(rows, (r) => Math.abs(r.off) <= 1);
const off2 = share(rows, (r) => Math.abs(r.off) <= 2);
const firstWorst = before ? Math.min(...rows.map((r) => r.dfirst).filter(Number.isFinite)) : NaN;
const firstQuieter = before ? rows.filter((r) => r.dfirst < -0.5).length : NaN;
const deepest = Math.min(...rows.map((r) => r.limit));
const shareMedian = median(rows.map((r) => r.limited));
const fastest = Math.max(...rows.map((r) => r.rate));
const tpMax = Math.max(...rows.map((r) => r.tp));
const lraWorst = before ? Math.max(...rows.map((r) => Math.abs(r.dlra)).filter(Number.isFinite)) : NaN;
console.log(`\nwithin 1 LU of the target: ${pct(off1)} (95% asked), within 2 LU: ${pct(off2)} (all asked)`);
if (before) console.log(`first 10 s against the loop's level, less main's: ${firstWorst.toFixed(2)} LU at the lowest; ${firstQuieter} loops more than 0.5 LU quieter (none asked)`);
console.log(`the limiter: at most ${(-deepest).toFixed(2)} dB (3 asked); the median loop's share limited ${pct(shareMedian)} (5% at most asked)`);
console.log('  the five loops it took most from: ' + [...rows].sort((a, b) => a.limit - b.limit).slice(0, 5).map((r) => `${r.index}-${r.name} ${(-r.limit).toFixed(2)} dB (${pct(r.limited)})`).join(', '));
console.log(`the trim's fastest move: ${fastest.toFixed(3)} dB a second (0.5 asked)`);
console.log(`the highest true peak: ${tpMax.toFixed(3)} dBTP (-1.0 asked)`);
if (before) console.log(`loudness range against main: ${lraWorst.toFixed(2)} LU at most (0.5 asked)`);

if (flag('--check')) {
  const problems = [];
  if (off1 < 0.95) problems.push(`within 1 LU of the target: ${pct(off1)}`);
  if (off2 < 1) problems.push(`within 2 LU of the target: ${pct(off2)}`);
  if (before && firstQuieter > 0) problems.push(`${firstQuieter} loops open more than 0.5 LU quieter than on main`);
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
