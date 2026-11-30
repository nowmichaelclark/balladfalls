// Loudness, measured three ways (queue item 124): the core's own meter
// (`blocks::meter`, read by `dlrender --meter`), ffmpeg's `ebur128` filter
// with true peak, and tools/meter.mjs. It renders corpus loops with
// dlrender, measures each WAV, and holds the figures to item 124's checks.
//
//   node tools/loudness.mjs [--corpus 20261009:24] [--seconds 60] [--mono]
//       [--lite] [--rate 44100] [--dlrender PATH] [--json OUT.json]
//       [--against MAIN.json] [--check] [--keep DIR] [--plain] [--hot DB]
//
// What it reads, a loop a line:
//
//   lufs    integrated loudness (BS.1770-4, gated), core / ffmpeg / meter.mjs
//   short   the last short-term (3 s) loudness, the same three
//   smax    the loudest short-term loudness, the same three
//   tp      true peak in dBTP: the core's (4x) and ffmpeg's (192 kHz)
//   limit   the most the limiter took off, in dB (the core's)
//   main    with --against: integrated loudness less the saved run's
//           (ffmpeg's, both)
//
// --check fails (exit 1) unless, on every loop: the core's integrated and
// short-term readings are within 0.1 LU of ffmpeg's and meter.mjs's, its
// true peak within 0.1 dB of ffmpeg's, the true peak (both) at most
// -1.0 dBTP, and with --against, integrated loudness within 0.5 LU of the
// saved run's. ffmpeg's figures come from its per-frame metadata (three
// decimals); meter.mjs counts a short-term window only once it is full, so
// its loudest can differ in the first 3 s, which this does not compare.
//
// Needs ffmpeg, and builds dlrender (cargo, release) unless --dlrender
// names one. --json keeps the figures; --against compares with such a file.
// --hot DB raises the level before the limiter by DB (dlrender --hot), so
// the limiter works on every loop: the true-peak check with no level check.
// --plain measures a dlrender with no meter (a build of `main` before item
// 124a, say): ffmpeg and meter.mjs only.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loudnessOf } from './meter.mjs';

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

const corpus = opt('--corpus', '20261009:24');
const seconds = opt('--seconds', '60');
const rate = opt('--rate', '44100');
const stereo = !flag('--mono');
const lite = flag('--lite');
const plain = flag('--plain');

let dlrender = opt('--dlrender', null);
if (!dlrender) {
  execFileSync('cargo', ['build', '--release', '--example', 'dlrender'], { cwd: path.join(ROOT, 'core'), stdio: ['ignore', 'ignore', 'inherit'] });
  dlrender = path.join(ROOT, 'core', 'target', 'release', 'examples', 'dlrender');
}
const dir = opt('--keep', null) || fs.mkdtempSync(path.join(os.tmpdir(), 'loudness-'));
fs.mkdirSync(dir, { recursive: true });
const args = ['--corpus', corpus, '--seconds', seconds, '--rate', rate, '--wav', dir + '/'];
if (!plain) args.push('--meter');
const hot = opt('--hot', null);
if (hot) args.push('--hot', hot);
if (stereo) args.push('--stereo');
if (lite) args.push('--lite');
const out = execFileSync(dlrender, args, { encoding: 'utf8', maxBuffer: 1 << 26 });

// A WAV of 32-bit floats, interleaved: its channels.
function channelsOf(file) {
  const b = fs.readFileSync(file);
  let at = 12;
  let n = 1;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') n = b.readUInt16LE(at + 10);
    if (id === 'data') {
      const all = new Float32Array(b.buffer.slice(b.byteOffset + at + 8, b.byteOffset + at + 8 + size));
      const frames = all.length / n;
      return Array.from({ length: n }, (_, c) => Float32Array.from({ length: frames }, (_, i) => all[i * n + c]));
    }
    at += 8 + size;
  }
  throw new Error(`${file}: no data`);
}

// ffmpeg's ebur128, its last frame's metadata: I, S, the true peak, and
// the loudest S over all frames.
function ffmpegOf(file) {
  const text = execFileSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true:metadata=1,ametadata=print:file=-', '-f', 'null', '-'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 28 });
  let I = NaN, S = NaN, tp = NaN, smax = -Infinity;
  for (const line of text.split('\n')) {
    const [k, v] = line.split('=');
    const x = Number(v);
    if (k === 'lavfi.r128.I') I = x;
    else if (k === 'lavfi.r128.S') { S = x; smax = Math.max(smax, x); }
    else if (k === 'lavfi.r128.true_peak') tp = x > 0 ? 20 * Math.log10(x) : -Infinity;
  }
  return { I, S, smax, tp };
}

const rows = [];
for (const line of out.trim().split('\n')) {
  const index = line.split(' ')[0];
  const field = (k) => (line.match(new RegExp(`\\b${k}=(\\S+)`)) || [])[1];
  const name = field('name');
  const file = path.join(dir, `${index}-${name}.wav`);
  const ff = ffmpegOf(file);
  const js = loudnessOf(channelsOf(file), Number(rate));
  rows.push({
    index: Number(index), name,
    core: { I: Number(field('lufs')), S: Number(field('short')), smax: Number(field('shortmax')), tp: Number(field('tp')), limit: Number(field('limit')) },
    ffmpeg: ff,
    meter: { I: js.integrated, S: js.shortTermLast, smax: js.shortTermMax },
  });
}

const against = opt('--against', null);
const before = against ? new Map(JSON.parse(fs.readFileSync(against, 'utf8')).rows.map((r) => [r.name, r])) : null;
const f = (x, w = 7) => (Number.isFinite(x) ? x.toFixed(2) : String(x)).padStart(w);
const problems = [];
const worst = { I: 0, S: 0, smax: 0, tp: 0, main: 0, tpMax: -Infinity };
console.log(`\n${rows.length} loops of corpus ${corpus}, ${seconds} s, ${stereo ? 'stereo' : 'mono'}, ${lite ? 'Lite' : 'full'}, ${rate} Hz${hot ? `, ${hot} dB hot` : ''} (core / ffmpeg / meter.mjs)`);
console.log(`${'loop'.padEnd(18)} ${'lufs'.padStart(23)} ${'short'.padStart(23)} ${'smax'.padStart(23)} ${'tp'.padStart(15)} ${'limit'.padStart(7)}${before ? '   main' : ''}`);
for (const r of rows) {
  const { core: c, ffmpeg: g, meter: m } = r;
  const d = (a, b) => Math.abs(a - b);
  const dI = Math.max(d(c.I, g.I), d(c.I, m.I));
  const dS = Math.max(d(c.S, g.S), d(c.S, m.S));
  const dSmax = d(c.smax, g.smax);
  const dTp = d(c.tp, g.tp);
  worst.I = Math.max(worst.I, dI);
  worst.S = Math.max(worst.S, dS);
  worst.smax = Math.max(worst.smax, dSmax);
  worst.tp = Math.max(worst.tp, dTp);
  worst.tpMax = Math.max(worst.tpMax, c.tp, g.tp);
  let main = '';
  if (before && before.has(r.name)) {
    const dm = g.I - before.get(r.name).ffmpeg.I;
    r.main = dm;
    worst.main = Math.max(worst.main, Math.abs(dm));
    main = f(dm);
    if (Math.abs(dm) > 0.5) problems.push(`${r.name}: integrated ${dm.toFixed(2)} LU from the saved run`);
  }
  if (plain) {
    worst.tpMax = Math.max(worst.tpMax, g.tp);
    console.log(`${`${r.index}-${r.name}`.padEnd(18)} ${f(g.I)}${f(m.I, 8)} ${f(g.S)}${f(m.S, 8)} ${f(g.smax)}${f(m.smax, 8)} ${f(g.tp)}${main}`);
    continue;
  }
  if (dI > 0.1) problems.push(`${r.name}: integrated ${c.I} against ${g.I} (ffmpeg) and ${m.I.toFixed(3)} (meter.mjs)`);
  if (dS > 0.1) problems.push(`${r.name}: short-term ${c.S} against ${g.S} (ffmpeg) and ${m.S.toFixed(3)} (meter.mjs)`);
  if (dSmax > 0.1) problems.push(`${r.name}: loudest short-term ${c.smax} against ${g.smax} (ffmpeg)`);
  if (dTp > 0.1) problems.push(`${r.name}: true peak ${c.tp} against ${g.tp} (ffmpeg)`);
  if (c.tp > -1.0 || g.tp > -1.0) problems.push(`${r.name}: true peak ${c.tp} (core), ${g.tp.toFixed(3)} (ffmpeg), over -1.0 dBTP`);
  console.log(`${`${r.index}-${r.name}`.padEnd(18)} ${f(c.I)}${f(g.I, 8)}${f(m.I, 8)} ${f(c.S)}${f(g.S, 8)}${f(m.S, 8)} ${f(c.smax)}${f(g.smax, 8)}${f(m.smax, 8)} ${f(c.tp)}${f(g.tp, 8)} ${f(c.limit)}${main}`);
}
if (plain) console.log(`\nthe highest true peak ${worst.tpMax.toFixed(3)} dBTP (ffmpeg)`);
else console.log(`\nworst: integrated ${worst.I.toFixed(3)} LU, short-term ${worst.S.toFixed(3)} LU, loudest short-term ${worst.smax.toFixed(3)} LU, true peak ${worst.tp.toFixed(3)} dB apart; the highest true peak ${worst.tpMax.toFixed(3)} dBTP${before ? `; from the saved run, ${worst.main.toFixed(3)} LU at most` : ''}`);
const json = opt('--json', null);
if (json) fs.writeFileSync(json, JSON.stringify({ corpus, seconds, stereo, lite, rate, rows }, null, 1) + '\n');
if (!opt('--keep', null)) fs.rmSync(dir, { recursive: true, force: true });
if (flag('--check')) {
  if (problems.length) {
    console.log(`\n${problems.length} problems:\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('all checks hold');
}
