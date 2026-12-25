// The fidelity scanner: it finds clicks and clipping in a loop, says what the
// loop was doing at each one, and finds the stage that makes it.
//
//   node tools/fidelity.mjs --seed N [--request TEXT] [--salt N]
//   node tools/fidelity.mjs --corpus SEED:I      the corpus loop I (0 is the first)
//   node tools/fidelity.mjs --code CODE          a share code (needs
//                                                tools/build-core.sh --tools)
//   node tools/fidelity.mjs --wav FILE           a WAV file only (an export from
//                                                the app): no notes, no --why
//
//   [--seconds 60] [--rate 48000] [--mono] [--lite]
//   [--drop VOICE,...] play the loop without these voices (twang, lowbell,
//                    fm, ...: the names in core/src/blocks/mod.rs, in lower
//                    case), to hear or measure it without that sound
//   [--why]          render again with each stage held (dlrender --hold), and
//                    name the stage that a click goes away without
//   [--clips DIR]    a listening clip of each click: 2 s before it, 1.5 s
//                    after, 16-bit WAV
//   [--json FILE]    everything, for a session to read
//   [--top N]        the N sharpest clicks in the table and the clips (10)
//   [--dlrender PATH]
//
// What a click is. The second difference of the samples (x[n] - 2x[n-1] +
// x[n-2]) is small where the wave is smooth, and spikes where it bends or
// jumps. A click is a spike RATIO times the RMS of the second difference over
// the 20 ms around it (`ratio`), where the level does not rise by more than
// 2 dB in the 30 ms after it. The last rule drops the attacks of notes and
// drums, which bend the wave too but sound as they should. One click is kept
// in each 50 ms.
//
// Mikey's ears set the line (2026-12-05): clips at ratio 12 to 16, in sound
// at -17 to -24 dB, are the clicks that "sound like an old, weak speaker".
// Ratio 12 to 15 at -35 dB (yuth-kuith's) he did not hear.
//
// For each click the table gives:
//   at       seconds into the render, and the channel (L, R, or M in mono)
//   ratio    how sharp it is (above)
//   size     the second difference itself, in dB
//   level    the RMS over the 50 ms around it, in dBFS
//   near     the notes that started in the 80 ms before it (voice, channel,
//            ms before the click), and a voice fade or a tail fade there
//   stage    with --why: the held stage that cut its ratio the most, if it
//            cut it by 30% or more ("none" if none did), and each stage's
//            ratio with that stage held
//
// Also: the sample peak, the samples at full scale (clipped), and the DC
// offset of each side; and the balance (`balanceOf`): the bass, the low mids
// (150-500 Hz, where a mix gets muddy) and the air against the mids, beside
// the corpus's middle half (`BALANCE_REF`).
//
// And two checks from item 153, after Mikey heard two clips as "a subwoofer
// that's way too loud":
//   level     the integrated loudness. A loop renders as the app plays it, at
//             its measured level (dlrender --ahead). Without it, 6 of 60
//             corpus loops played 0.8 dB or more over the target, 2.4 at most.
//             The two clips were such renders, the loudest two of their ten
//   low hits  the 25-120 Hz band in windows of 0.4 s, its 97th percentile,
//             against the loudness (`lowHitsOf`): a kick that lands with a
//             low bass note, again and again. A figure, not a verdict: at one
//             level the two clips are at 2.1 and 1.5, and two clips that he
//             did not name are higher (4.0 and 2.8)
//
// The stages that --why holds are dlrender's `--hold` names
// (core/examples/dlrender/clip.rs, `HOLDS`): bypass (the bus compressor and
// the limiter), tails (the reverb and the echo), reverb, wow, flutter, drive
// (the saturator).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loudnessOf } from './meter.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.join(ROOT, 'core');

const RATIO = 12;
const RISE_DB = 2;
// A held stage is named when it brings a click's ratio to this share or less.
const STAGE_CUT = 0.7;
const HOLDS = [['bypass', 1], ['tails', 0], ['reverb', 0], ['wow', 0], ['flutter', 0], ['drive', 0.001]];
const CHANNELS = ['melody', 'chords', 'bass', 'texture', 'drums', 'wash'];
const TAILS_PARAM = 6; // core/src/mix.rs, TAILS
// The balance's middle half on the corpus (the quartiles, dB): corpus
// 20261009's first 24 loops, 90 s each, stereo, measured by this tool
// (2026-12-05). A loop above the low mids' upper quartile is thicker than
// three loops in four; Mikey heard mang-fei (16.9) as muddy.
const BALANCE_REF = { lowMid: [7.8, 15.0], air: [-44.2, -14.6] };

// The low hits on corpus 20261009's first 60 loops, 48 s each, measured by
// tools/mixreview.mjs (2026-12-25): the quartiles, and the line that one in ten passes.
const LOW_HITS_REF = { half: [-3.6, 1.2], line: 2.2 };
// The live target (data/loudness.txt, [loudness trim]), and how far over it a
// render is said to be too loud.
const TARGET = -17.5;
const LOUD_BY = 0.7;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const has = (name) => args.includes(name);

// ------------------------------------------------------------- WAV files

/** A WAV file's sides as Float64Arrays, and its rate (16, 24, 32-bit PCM or 32-bit float). */
export function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${file}: not a WAV file`);
  let at = 12;
  let fmt = null;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    const body = at + 8;
    if (id === 'fmt ') {
      const tag = b.readUInt16LE(body);
      fmt = { tag: tag === 0xfffe ? b.readUInt16LE(body + 24) : tag, channels: b.readUInt16LE(body + 2), rate: b.readUInt32LE(body + 4), bits: b.readUInt16LE(body + 14) };
    } else if (id === 'data') {
      if (!fmt) throw new Error(`${file}: data before fmt`);
      const { tag, channels, bits } = fmt;
      const width = bits / 8;
      const frames = Math.floor(Math.min(size, b.length - body) / (width * channels));
      const sides = Array.from({ length: channels }, () => new Float64Array(frames));
      for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
          const p = body + (i * channels + c) * width;
          let v;
          if (tag === 3 && bits === 32) v = b.readFloatLE(p);
          else if (tag === 1 && bits === 16) v = b.readInt16LE(p) / 32768;
          else if (tag === 1 && bits === 24) v = b.readIntLE(p, 3) / 8388608;
          else if (tag === 1 && bits === 32) v = b.readInt32LE(p) / 2147483648;
          else throw new Error(`${file}: format ${tag}, ${bits} bits is not read here`);
          sides[c][i] = v;
        }
      }
      return { rate: fmt.rate, sides };
    }
    at = body + size + (size & 1);
  }
  throw new Error(`${file}: no data`);
}

/** 16-bit PCM WAV bytes of `sides`. */
function wav16(sides, rate) {
  const n = sides[0].length;
  const ch = sides.length;
  const b = Buffer.alloc(44 + n * ch * 2);
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + n * ch * 2, 4);
  b.write('WAVEfmt ', 8, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * ch * 2, 28);
  b.writeUInt16LE(ch * 2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(n * ch * 2, 40);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, sides[c][i]));
      b.writeInt16LE(Math.round(v * 32767), 44 + (i * ch + c) * 2);
    }
  }
  return b;
}

// ------------------------------------------------------------ the scan

/** Running RMS of `x` over a centered window of `w` frames. */
function runningRms(x, w) {
  const n = x.length;
  const sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + x[i] * x[i];
  const out = new Float64Array(n);
  const h = Math.floor(w / 2);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - h);
    const b = Math.min(n, i + h + 1);
    out[i] = Math.sqrt((sum[b] - sum[a]) / (b - a));
  }
  return out;
}

const db = (x) => 20 * Math.log10(Math.max(x, 1e-12));

/** The clicks of one side: [{ at, frame, side, ratio, size, level }]. */
export function clicksOf(s, rate, side, ratioLine = RATIO) {
  const n = s.length;
  const d2 = new Float64Array(n);
  for (let i = 2; i < n; i++) d2[i] = s[i] - 2 * s[i - 1] + s[i - 2];
  const local = runningRms(d2, Math.round(0.02 * rate));
  const level = runningRms(s, Math.round(0.05 * rate));
  const m = Math.round(0.001 * rate);
  const k = Math.round(0.03 * rate);
  const gap = Math.round(0.05 * rate);
  const out = [];
  let last = -Infinity;
  for (let i = k; i < n - k; i++) {
    const a = Math.abs(d2[i]);
    if (a < 1e-5) continue;
    const ratio = a / (local[i] + 1e-12);
    if (ratio <= ratioLine) continue;
    if (i - last < gap) continue;
    let pre = 0;
    let post = 0;
    for (let j = i - k; j < i - m; j++) pre += s[j] * s[j];
    for (let j = i + m; j < i + k; j++) post += s[j] * s[j];
    if (10 * Math.log10((post + 1e-24) / (pre + 1e-24)) > RISE_DB) continue;
    last = i;
    out.push({ at: i / rate, frame: i, side, ratio, size: db(a), level: db(level[i]) });
  }
  return out;
}

/** The sharpest ratio near `frame` (within 4 ms): how sharp a click is in another render. */
function ratioNear(s, rate, frame) {
  const w = Math.round(0.004 * rate);
  const h = Math.round(0.01 * rate);
  let best = 0;
  for (let i = Math.max(2 + h, frame - w); i <= Math.min(s.length - h - 1, frame + w); i++) {
    const a = Math.abs(s[i] - 2 * s[i - 1] + s[i - 2]);
    let e = 0;
    for (let j = i - h; j <= i + h; j++) {
      const d = s[j] - 2 * s[j - 1] + s[j - 2];
      e += d * d;
    }
    best = Math.max(best, a / (Math.sqrt(e / (2 * h + 1)) + 1e-12));
  }
  return best;
}

/**
 * How many frames `b` runs ahead of `a` (0 to 30 ms): the lag that best
 * lines up 2 s of them from the loudest second of `a` on.
 */
function lagOf(a, b, rate) {
  const n = Math.min(a.length, b.length);
  const max = Math.round(0.03 * rate);
  const len = Math.min(2 * rate, n - 2 * max);
  if (len <= 0) return 0;
  let from = max;
  let loudest = -1;
  for (let at = max; at + len + max < n; at += rate) {
    let e = 0;
    for (let i = at; i < at + rate; i++) e += a[i] * a[i];
    if (e > loudest) {
      loudest = e;
      from = at;
    }
  }
  let best = 0;
  let bestSum = -Infinity;
  for (let lag = 0; lag <= max; lag++) {
    let sum = 0;
    for (let i = from; i < from + len; i++) sum += a[i] * b[i - lag];
    if (sum > bestSum) {
      bestSum = sum;
      best = lag;
    }
  }
  return best;
}

/** Peak, clipped samples and DC of each side. */
function levels(sides) {
  return sides.map((s) => {
    let peak = 0;
    let clipped = 0;
    let sum = 0;
    for (const x of s) {
      const a = Math.abs(x);
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
      sum += x;
    }
    return { peak: db(peak), clipped, dc: sum / s.length };
  });
}

// ------------------------------------------------------------ the balance

/** An in-place radix-2 FFT of (re, im), length a power of two. */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k);
        const wi = Math.sin(ang * k);
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b] * wr - im[b] * wi;
        const xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr;
        im[b] = im[a] - xi;
        re[a] += xr;
        im[a] += xi;
      }
    }
  }
}

/**
 * The balance of the mix after its first `skip` seconds, against the mids
 * (500 Hz to 4 kHz), in dB: bass (40-150 Hz), low mids (150-500 Hz), the
 * band where a mix gets muddy, and air (4-16 kHz). Averaged power spectra
 * of 8192 frames, half overlapped, Hann windowed.
 */
export function balanceOf(sides, rate, skip = 5) {
  const n = 8192;
  const from = Math.min(Math.round(skip * rate), Math.max(0, sides[0].length - n));
  const power = new Float64Array(n / 2);
  const win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  for (let at = from; at + n <= sides[0].length; at += n / 2) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (const s of sides) x += s[at + i];
      re[i] = (x / sides.length) * win[i];
    }
    fft(re, im);
    for (let k = 0; k < n / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
  }
  const band = (a, b) => {
    let e = 0;
    for (let k = 0; k < n / 2; k++) {
      const f = (k * rate) / n;
      if (f >= a && f < b) e += power[k];
    }
    return e;
  };
  const mid = band(500, 4000) + 1e-30;
  const rel = (e) => 10 * Math.log10((e + 1e-30) / mid);
  return { bass: rel(band(40, 150)), lowMid: rel(band(150, 500)), air: rel(band(4000, 16000)) };
}

/** A second-order section's output over `x`: RBJ's lowpass or highpass. */
function pass(x, rate, hz, q, high) {
  const w = (2 * Math.PI * hz) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b1 = (high ? -(1 + cos) : 1 - cos) / a0;
  const b0 = Math.abs(b1) / 2;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  const out = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const y = b0 * x[i] + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = y;
    out[i] = y;
  }
  return out;
}

/**
 * How hard the low end hits, in dB: the mid's 25-120 Hz band (fourth-order
 * Butterworth on each side) in windows of 0.4 s, stepped by 50 ms, the 97th
 * percentile. The strongest hits count, not the average, and not one alone.
 */
export function lowHitsOf(sides, rate) {
  const n = sides[0].length;
  let x = Float64Array.from({ length: n }, (_, i) => sides.reduce((a, s) => a + s[i], 0) / sides.length);
  for (const q of [0.5412, 1.3066]) x = pass(pass(x, rate, 120, q, false), rate, 25, q, true);
  const hop = Math.round(rate / 20);
  const hops = [];
  for (let at = 0; at + hop <= n; at += hop) {
    let e = 0;
    for (let i = at; i < at + hop; i++) e += x[i] * x[i];
    hops.push(e / hop);
  }
  const wins = [];
  for (let j = 7; j < hops.length; j++) wins.push(hops.slice(j - 7, j + 1).reduce((a, b) => a + b, 0) / 8);
  if (!wins.length) return -Infinity;
  wins.sort((a, b) => a - b);
  return 10 * Math.log10(wins[Math.round(0.97 * (wins.length - 1))] + 1e-30);
}

// ------------------------------------------------- the render and its calls

let dlrender = opt('--dlrender', null);
function renderer() {
  if (!dlrender) {
    execFileSync('cargo', ['build', '--release', '--example', 'dlrender'], { cwd: CORE, stdio: ['ignore', 'ignore', 'inherit'] });
    dlrender = path.join(CORE, 'target', 'release', 'examples', 'dlrender');
  }
  return dlrender;
}

/** Render the loop to `dir`, with `extra` flags: { wav, calls, line }. */
function render(loop, dir, extra = []) {
  fs.mkdirSync(dir, { recursive: true });
  const a = [];
  if (loop.corpus) a.push('--corpus', `${loop.corpus[0]}:${loop.corpus[1] + 1}`, '--pick', String(loop.corpus[1]));
  else a.push('--seed', String(loop.seed));
  if (loop.request) a.push('--request', loop.request);
  if (loop.salt) a.push('--salt', String(loop.salt));
  a.push('--seconds', String(loop.seconds), '--rate', String(loop.rate));
  a.push('--ahead');
  if (!loop.mono) a.push('--stereo');
  if (loop.lite) a.push('--lite');
  if (loop.drop?.length) a.push('--drop', loop.drop.join(','));
  const target = loop.corpus ? dir : path.join(dir, 'loop.wav');
  a.push('--wav', target, '--calls', loop.corpus ? dir : path.join(dir, 'loop.calls'), ...extra);
  const line = execFileSync(renderer(), a, { encoding: 'utf8', maxBuffer: 1 << 24 }).trim().split('\n').pop();
  const files = fs.readdirSync(dir);
  const wav = path.join(dir, files.find((f) => f.endsWith('.wav')));
  const calls = files.find((f) => f.endsWith('.calls'));
  return { wav, calls: calls ? path.join(dir, calls) : null, line };
}

/** The voices' names by number, read from the registry (core/src/blocks/mod.rs). */
function voiceNames() {
  const src = fs.readFileSync(path.join(CORE, 'src', 'blocks', 'mod.rs'), 'utf8');
  const names = {};
  for (const part of ['voices', 'pooled']) {
    const body = src.match(new RegExp(`\\n\\s*${part} \\{\\s*\\n([^}]*)\\}`));
    if (!body) continue;
    for (const [, name, n] of body[1].matchAll(/\b([A-Z][A-Z0-9_]*) (\d+)\b/g)) names[n] = name.toLowerCase();
  }
  return names;
}

const num = (t) => {
  if (t.startsWith('x')) return Buffer.from(t.slice(1).padStart(16, '0'), 'hex').readDoubleBE(0);
  return Number(t);
};

/** The notes, voice fades and tail fades of a calls file. */
function readCalls(file) {
  const notes = [];
  const steals = [];
  const tails = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const p = line.split(' ');
    if (p[0] === 'note') notes.push({ voice: num(p[1]), channel: num(p[2]), time: num(p[3]), midi: num(p[4]), dur: num(p[5]), vel: num(p[6]) });
    else if (p[0] === 'steal') steals.push({ channel: num(p[1]), from: num(p[6]), to: num(p[7]) });
    else if (p[0] === 'param' && num(p[1]) === TAILS_PARAM) tails.push({ op: num(p[2]), value: num(p[3]), time: num(p[4]) });
  }
  return { notes, steals, tails };
}

/** What the loop did in the 80 ms before `t`. */
function near(calls, names, t) {
  const out = [];
  for (const n of calls.notes) {
    const ago = t - n.time;
    if (ago >= 0 && ago <= 0.08) out.push(`${names[n.voice] ?? `voice ${n.voice}`} on ${CHANNELS[n.channel] ?? n.channel} ${Math.round(ago * 1000)} ms before`);
  }
  for (const s of calls.steals) {
    if (t >= s.from - 0.005 && t <= s.to + 0.005) out.push(`a voice fade on ${CHANNELS[s.channel] ?? s.channel}`);
  }
  for (const f of calls.tails) {
    if (f.op === 2 && f.value < 0.01 && t >= f.time && t <= f.time + 1.5) out.push('the tails fading');
  }
  // Notes that start together (a chord's doubled notes) are said once.
  const count = new Map();
  for (const x of out) count.set(x, (count.get(x) ?? 0) + 1);
  return [...count].map(([x, k]) => (k > 1 ? `${x} (x${k})` : x));
}

// ------------------------------------------------------------- the run

async function main() {
  const loop = { seconds: Number(opt('--seconds', 60)), rate: Number(opt('--rate', 48000)), mono: has('--mono'), lite: has('--lite') };
  const notes = [];
  let label;
  if (opt('--drop')) {
    const byName = Object.fromEntries(Object.entries(voiceNames()).map(([n, name]) => [name, Number(n)]));
    loop.drop = opt('--drop').split(',').map((v) => {
      if (!(v in byName)) throw new Error(`--drop: no voice '${v}' (one of ${Object.keys(byName).join(', ')})`);
      return byName[v];
    });
    notes.push(`without ${opt('--drop')}`);
  }
  if (opt('--corpus')) {
    const [s, i] = opt('--corpus').split(':').map(Number);
    loop.corpus = [s, i];
    label = `corpus ${s}:${i}`;
  } else if (opt('--seed')) {
    loop.seed = Number(opt('--seed'));
    loop.request = opt('--request', '');
    loop.salt = Number(opt('--salt', 0));
    label = `seed ${loop.seed}`;
  } else if (opt('--code')) {
    const { readLoop } = await import('./codes.mjs');
    const c = readLoop(opt('--code'));
    Object.assign(loop, { seed: c.seed, request: c.request, salt: c.salt });
    label = `code ${c.name || ''} (seed ${c.seed}${c.request ? `, ${c.request}` : ''})`;
    if (c.mutes) notes.push(`the code mutes layers (${c.mutes}); dlrender plays them all`);
  } else if (!opt('--wav')) {
    console.error('usage: node tools/fidelity.mjs --seed N | --corpus SEED:I | --code CODE | --wav FILE [--seconds 60] [--rate 48000] [--mono] [--lite] [--drop VOICE,...] [--why] [--clips DIR] [--json FILE] [--top N]');
    process.exit(2);
  }

  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'fidelity-'));
  let wav;
  let calls = null;
  if (opt('--wav')) {
    wav = opt('--wav');
    label = wav;
  } else {
    const r = render(loop, path.join(work, 'plain'));
    wav = r.wav;
    calls = r.calls ? readCalls(r.calls) : null;
    label += ` - ${r.line.match(/name=(\S+)/)?.[1] ?? ''}`;
  }
  const { rate, sides } = readWav(wav);
  const sideName = sides.length === 1 ? ['M'] : ['L', 'R'];
  let clicks = sides.flatMap((s, c) => clicksOf(s, rate, sideName[c]));
  // A click on both sides at once is one click: keep the sharper.
  clicks.sort((a, b) => a.frame - b.frame);
  const merged = [];
  for (const c of clicks) {
    const prev = merged[merged.length - 1];
    if (prev && c.frame - prev.frame < 0.005 * rate) {
      if (c.ratio > prev.ratio) merged[merged.length - 1] = { ...c, side: 'LR' };
      else prev.side = 'LR';
    } else merged.push(c);
  }
  clicks = merged;
  const names = voiceNames();
  if (calls) for (const c of clicks) c.near = near(calls, names, c.at);

  const top = Number(opt('--top', 10));
  const shown = [...clicks].sort((a, b) => b.ratio - a.ratio).slice(0, top);

  if (has('--why') && !opt('--wav')) {
    for (const [stage, v] of HOLDS) {
      const r = render(loop, path.join(work, stage), ['--hold', `${stage}=${v}`]);
      const held = readWav(r.wav).sides;
      // A held stage can change the render's delay: bypass drops the
      // compressor's and the limiter's lookahead, 12 ms. Look for each click
      // where it went, not where it was.
      const lag = lagOf(sides[0], held[0], rate);
      for (const c of shown) {
        const side = c.side === 'R' ? 1 : 0;
        const q = ratioNear(held[side] ?? held[0], rate, c.frame - lag);
        (c.held ??= {})[stage] = q;
      }
    }
    for (const c of shown) {
      const best = Object.entries(c.held).sort((a, b) => a[1] - b[1])[0];
      c.stage = best[1] <= STAGE_CUT * c.ratio ? best[0] : 'none';
    }
  }

  const clipDir = opt('--clips');
  if (clipDir) {
    fs.mkdirSync(clipDir, { recursive: true });
    shown.forEach((c, k) => {
      const a = Math.max(0, c.frame - 2 * rate);
      const b = Math.min(sides[0].length, c.frame + Math.round(1.5 * rate));
      const fade = Math.round(0.02 * rate);
      const cut = sides.map((s) => {
        const y = s.slice(a, b);
        for (let i = 0; i < fade && i < y.length; i++) {
          y[i] *= i / fade;
          y[y.length - 1 - i] *= i / fade;
        }
        return y;
      });
      c.clip = path.join(clipDir, `${String.fromCharCode(65 + (k % 26))}-at-${c.at.toFixed(2)}s.wav`);
      fs.writeFileSync(c.clip, wav16(cut, rate));
    });
  }

  const lv = levels(sides);
  console.log(`${label}: ${(sides[0].length / rate).toFixed(1)} s at ${rate} Hz, ${sides.length === 1 ? 'mono' : 'stereo'}`);
  for (const n of notes) console.log(`note: ${n}`);
  lv.forEach((l, c) => console.log(`${sideName[c]}: peak ${l.peak.toFixed(2)} dBFS, ${l.clipped} samples at full scale, DC ${l.dc.toExponential(1)}`));
  const bal = balanceOf(sides, rate);
  const ref = BALANCE_REF;
  console.log(`balance against the mids: bass ${bal.bass.toFixed(1)} dB, low mids ${bal.lowMid.toFixed(1)} dB (the corpus: ${ref.lowMid.join(' to ')}), air ${bal.air.toFixed(1)} dB (${ref.air.join(' to ')})`);
  // After 5 s, as the balance. A mono render is heard by two speakers, 3 dB up.
  const cut = sides.map((s) => s.subarray(Math.min(5 * rate, Math.max(0, s.length - rate))));
  const lufs = loudnessOf(cut, rate).integrated + (cut.length === 1 ? 10 * Math.log10(2) : 0);
  const lowHits = lowHitsOf(cut, rate) - lufs;
  const loud = !opt('--wav') && lufs > TARGET + LOUD_BY;
  console.log(`level: ${lufs.toFixed(1)} LUFS${opt('--wav') ? ` (the app plays ${TARGET}, an export -14)` : ` (the target: ${TARGET})`}${loud ? '  TOO LOUD' : ''}`);
  const low = LOW_HITS_REF;
  console.log(`low hits against the loudness: ${lowHits.toFixed(1)} dB (the corpus: ${low.half.join(' to ')}; one in ten passes ${low.line})`);
  console.log(`${clicks.length} clicks (ratio over ${RATIO}, not an attack)${clicks.length ? `; the ${shown.length} sharpest:` : ''}`);
  for (const c of shown) {
    const why = c.stage ? `  stage: ${c.stage} (${Object.entries(c.held).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')})` : '';
    console.log(`  ${c.at.toFixed(3).padStart(8)} s ${c.side.padEnd(2)}  ratio ${c.ratio.toFixed(1).padStart(5)}  size ${c.size.toFixed(0)} dB  level ${c.level.toFixed(0)} dB${c.near?.length ? `  near: ${c.near.join('; ')}` : ''}${why}${c.clip ? `  clip: ${c.clip}` : ''}`);
  }
  const jsonFile = opt('--json');
  if (jsonFile) fs.writeFileSync(jsonFile, `${JSON.stringify({ label, rate, notes, levels: lv, balance: bal, lufs, lowHits, clicks, shown: shown.map((c) => c.frame) }, null, 1)}\n`);
  fs.rmSync(work, { recursive: true, force: true });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
