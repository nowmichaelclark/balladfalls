// The mix review: it measures a loop's mix the way a mixing engineer
// would look at it, and sets the corpus beside records.
//
//   node tools/mixreview.mjs --corpus SEED:N [--from I]   corpus loops I.. N-1
//   node tools/mixreview.mjs --seed N [--request TEXT]    one loop
//   node tools/mixreview.mjs --records DIR [--max K]      every audio file under
//                                                         DIR (ffmpeg decodes it),
//                                                         K files an album at most
//   node tools/mixreview.mjs --wav FILE...                WAV files as they are
//
//   [--seconds 90] [--rate 48000] [--mono] [--lite]
//   [--stems]        render each layer alone (dlrender --stem) and measure
//                    how much the layers share a register (below)
//   [--wet]          render again without the reverb, and without both tails
//                    (dlrender --hold), and give their share of the mix
//   [--attacks]      with --stems: how sharp each note's start is, voice by
//                    voice (below)
//   [--jobs 3]       renders at once (each holds about 300 MB)
//   [--json FILE]    every loop's figures and the summary
//   [--against FILE] a --json file of records: the corpus beside it
//   [--dlrender PATH]
//
// --wet holds stages with dlrender --hold (PR #59's test host): a dlrender
// without it refuses, and the tool says so.
//
// What it measures (every figure is on the whole render after 5 s):
//   balance  bass 40-150 Hz, low mids 150-500, air 4-16 kHz, each in dB
//            against the mids 500-4000, on the mid (L+R)/2: the same
//            figures as tools/fidelity.mjs's balance
//   octaves  the energy in each octave band (31.5 Hz to 16 kHz), in dB
//            against the whole: the long-term spectrum
//   tilt     the slope of a line fitted through the octaves from 63 Hz to
//            8 kHz, in dB an octave
//   lufs     the integrated loudness; a loop plays at the level that the app
//            gives it (dlrender --ahead), -17.5 or under
//   lowHits  the low end's hits against the loudness, in dB
//            (tools/fidelity.mjs, lowHitsOf)
//   width    the side against the mid, in dB, all of it and above 200 Hz,
//            and the correlation of left and right (stereo only)
//   crest    the sample peak over the RMS, in dB; plr the sample peak
//            over the integrated loudness; lra EBU loudness range (LU);
//            st the spread of the short-term (3 s) loudness, p90 - p10
//   tone     the loop's tone lowpass and its reverb's feedback, lowpass
//            and output gain, read from the calls the player made
//   with --wet: reverb and echo, each one's energy against the dry mix
//            in dB (bus compressor and limiter held out, so it adds)
//   with --stems: for each layer, its share of the low mids and its
//            register (the octaves that hold the middle 80% of its
//            energy); the masking share: the part of the mix's energy, in
//            third octaves 63 Hz to 5 kHz and frames of 85 ms, where two
//            layers sit within 6 dB of each other in a band that is within
//            15 dB of the frame's loudest band; and the pair and the band
//            that collide the most. A stem is the layer's channel times
//            its mix gain (core/src/mix.rs, GAIN), dry.
//   with --attacks: the corner, for each note: on its layer's dry stem, the
//            largest second difference in the 20 ms after the note starts,
//            over the RMS of the second difference in the 100 ms after
//            that (the note's own body). A smooth start reads about 1 to 5;
//            a start that ends in a sharp corner reads far more (the FM
//            voice's 3 to 6 ms exponential attack: about 25), and it is
//            heard as a click where the mix hides the note's rise.
//            Per voice: notes, median, 90th percentile, the share over 12.

import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fft, loudnessOf } from './meter.mjs';
import { lowHitsOf } from './fidelity.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.join(ROOT, 'core');
const LAYERS = ['melody', 'chords', 'bass', 'texture', 'drums'];
const SKIP = 5;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i < 0 ? fallback : args[i + 1];
};
const has = (name) => args.includes(name);
const db = (x) => 10 * Math.log10(x + 1e-30);

// The mix gains, read from the source so they follow it.
function mixGains() {
  const src = fs.readFileSync(path.join(CORE, 'src', 'mix.rs'), 'utf8');
  const m = src.match(/const GAIN: \[f64; CHANNELS\] = \[([^\]]+)\]/);
  return m[1].split(',').map(Number);
}

// ------------------------------------------------------------- WAV files

/** A WAV file's sides as Float64Arrays, and its rate (32-bit float, or 16 or 24-bit PCM). */
function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') throw new Error(`${file}: not a WAV file`);
  let at = 12;
  let fmt = null;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      const tag = b.readUInt16LE(at + 8);
      fmt = { tag: tag === 0xfffe ? b.readUInt16LE(at + 32) : tag, channels: b.readUInt16LE(at + 10), rate: b.readUInt32LE(at + 12), bits: b.readUInt16LE(at + 22) };
    } else if (id === 'data' && fmt) {
      const { tag, channels, bits } = fmt;
      const width = bits / 8;
      const frames = Math.floor(Math.min(size, b.length - at - 8) / (width * channels));
      const read = tag === 3 && bits === 32 ? (p) => b.readFloatLE(p) : tag === 1 && bits === 16 ? (p) => b.readInt16LE(p) / 32768 : tag === 1 && bits === 24 ? (p) => b.readIntLE(p, 3) / 8388608 : null;
      if (!read) throw new Error(`${file}: format ${tag}, ${bits} bits is not read here`);
      const sides = Array.from({ length: channels }, () => new Float64Array(frames));
      for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) sides[c][i] = read(at + 8 + (i * channels + c) * width);
      return { rate: fmt.rate, sides };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${file}: no data`);
}

// ------------------------------------------------------------- spectra

/** Welch power spectrum of `x` (n-point Hann, half overlap) from frame `from`. */
function spectrum(x, from, n = 8192) {
  const power = new Float64Array(n / 2);
  const win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  let count = 0;
  for (let at = from; at + n <= x.length; at += n / 2) {
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = x[at + i] * win[i];
    fft(re, im);
    for (let k = 0; k < n / 2; k++) power[k] += re[k] * re[k] + im[k] * im[k];
    count++;
  }
  return { power, n, count };
}

const OCTAVES = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const THIRDS = Array.from({ length: 20 }, (_, i) => 63 * 2 ** (i / 3)); // 63 Hz to 5 kHz

function bandOf({ power, n }, rate, lo, hi) {
  let e = 0;
  for (let k = 1; k < n / 2; k++) {
    const f = (k * rate) / n;
    if (f >= lo && f < hi) e += power[k];
  }
  return e;
}

function octavesOf(sp, rate) {
  const e = OCTAVES.map((c) => bandOf(sp, rate, c / Math.SQRT2, c * Math.SQRT2));
  const total = e.reduce((a, b) => a + b, 0);
  return e.map((x) => db(x / total));
}

function tiltOf(oct) {
  // Least squares through 63 Hz .. 8 kHz (indexes 1..8), x in octaves.
  const xs = [1, 2, 3, 4, 5, 6, 7, 8];
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = xs.reduce((a, i) => a + oct[i], 0) / xs.length;
  let num = 0;
  let den = 0;
  for (const i of xs) {
    num += (i - mx) * (oct[i] - my);
    den += (i - mx) ** 2;
  }
  return num / den;
}

// ------------------------------------------------------------- the measures

function measureSides(sides, rate) {
  const from = Math.round(SKIP * rate);
  const n = sides[0].length;
  const mid = new Float64Array(n);
  const side = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const l = sides[0][i];
    const r = sides[sides.length - 1][i];
    mid[i] = (l + r) / 2;
    side[i] = (l - r) / 2;
  }
  const out = {};
  const spMid = spectrum(mid, from);
  const mids = bandOf(spMid, rate, 500, 4000) + 1e-30;
  const rel = (lo, hi) => db(bandOf(spMid, rate, lo, hi) / mids);
  out.balance = { bass: rel(40, 150), lowMid: rel(150, 500), air: rel(4000, 16000) };
  out.octaves = octavesOf(spMid, rate);
  out.tilt = tiltOf(out.octaves);
  if (sides.length === 2) {
    const spSide = spectrum(side, from);
    const all = (sp) => bandOf(sp, rate, 20, rate / 2);
    out.width = db(all(spSide) / all(spMid));
    out.widthHigh = db(bandOf(spSide, rate, 200, rate / 2) / bandOf(spMid, rate, 200, rate / 2));
    let lr = 0;
    let ll = 0;
    let rr = 0;
    for (let i = from; i < n; i++) {
      lr += sides[0][i] * sides[1][i];
      ll += sides[0][i] ** 2;
      rr += sides[1][i] ** 2;
    }
    out.correlation = lr / Math.sqrt(ll * rr + 1e-30);
  }
  let peak = 0;
  let sq = 0;
  let count = 0;
  for (const s of sides) {
    for (let i = from; i < n; i++) {
      peak = Math.max(peak, Math.abs(s[i]));
      sq += s[i] * s[i];
      count++;
    }
  }
  const rms = Math.sqrt(sq / count);
  out.peak = 20 * Math.log10(peak + 1e-30);
  out.crest = 20 * Math.log10((peak + 1e-30) / (rms + 1e-30));
  const cut = sides.map((s) => s.subarray(from));
  const l = loudnessOf(cut, rate);
  out.lufs = l.integrated;
  out.plr = out.peak - l.integrated;
  out.lowHits = lowHitsOf(cut, rate) - l.integrated - (cut.length === 1 ? 10 * Math.log10(2) : 0);
  out.lra = l.lra;
  out.st = shortTermSpread(cut, rate);
  return out;
}

/** p90 - p10 of the 3 s loudness, stepped by a second (no gate). */
function shortTermSpread(sides, rate) {
  const win = 3 * rate;
  const xs = [];
  for (let at = 0; at + win <= sides[0].length; at += rate) {
    const part = sides.map((s) => s.subarray(at, at + win));
    const l = loudnessOf(part, rate).integrated;
    if (Number.isFinite(l)) xs.push(l);
  }
  xs.sort((a, b) => a - b);
  if (xs.length < 3) return 0;
  return xs[Math.round(0.9 * (xs.length - 1))] - xs[Math.round(0.1 * (xs.length - 1))];
}

/** The layers' registers and how much they mask each other. */
function measureStems(stems, rate) {
  const from = Math.round(SKIP * rate);
  const n = 4096;
  const win = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
  const edges = THIRDS.map((c) => [c / 2 ** (1 / 6), c * 2 ** (1 / 6)]);
  const bins = edges.map(([lo, hi]) => [Math.ceil((lo * n) / rate), Math.floor((hi * n) / rate)]);
  const names = Object.keys(stems);
  const len = Math.min(...names.map((k) => stems[k].length));
  const frames = [];
  for (let at = from; at + n <= len; at += n) {
    const per = {};
    for (const k of names) {
      const re = new Float64Array(n);
      const im = new Float64Array(n);
      for (let i = 0; i < n; i++) re[i] = stems[k][at + i] * win[i];
      fft(re, im);
      per[k] = bins.map(([a, b]) => {
        let e = 0;
        for (let j = a; j <= b; j++) e += re[j] * re[j] + im[j] * im[j];
        return e;
      });
    }
    frames.push(per);
  }
  let total = 0;
  let collided = 0;
  let lowTotal = 0;
  let lowCollided = 0;
  const pairs = {};
  const bandHits = new Array(THIRDS.length).fill(0);
  for (const per of frames) {
    const sums = THIRDS.map((_, b) => names.reduce((a, k) => a + per[k][b], 0));
    const loudest = Math.max(...sums);
    THIRDS.forEach((c, b) => {
      total += sums[b];
      const low = c >= 150 && c < 500;
      if (low) lowTotal += sums[b];
      if (sums[b] < loudest / 31.6) return;
      const ranked = names.map((k) => [k, per[k][b]]).sort((x, y) => y[1] - x[1]);
      const [[a, ea], [bb, eb]] = ranked;
      if (eb >= ea / 4 && eb > 0) {
        collided += ea + eb;
        if (low) lowCollided += ea + eb;
        const key = [a, bb].sort().join('+');
        pairs[key] = (pairs[key] ?? 0) + ea + eb;
        bandHits[b] += ea + eb;
      }
    });
  }
  const layers = {};
  for (const k of names) {
    const sp = spectrum(stems[k], from);
    const oct = OCTAVES.map((c) => bandOf(sp, rate, c / Math.SQRT2, c * Math.SQRT2));
    const sum = oct.reduce((a, b) => a + b, 0);
    if (sum < 1e-12) continue;
    // The register: the octaves holding the middle 80% of the energy.
    let acc = 0;
    let lo = null;
    let hi = null;
    oct.forEach((e, i) => {
      const before = acc;
      acc += e / sum;
      if (lo === null && acc >= 0.1) lo = i;
      if (hi === null && before < 0.9 && acc >= 0.9) hi = i;
    });
    layers[k] = { energy: sum, oct, lowMid: bandOf(sp, rate, 150, 500), register: [OCTAVES[lo], OCTAVES[hi]] };
  }
  const lowSum = Object.values(layers).reduce((a, l) => a + l.lowMid, 0) + 1e-30;
  for (const l of Object.values(layers)) l.lowMidShare = l.lowMid / lowSum;
  // The dry layers summed (as if they did not correlate), octave by octave:
  // set beside the mix's octaves, the difference is what the reverb, the echo
  // and the master chain add or take.
  const dry = OCTAVES.map((_, i) => Object.values(layers).reduce((a, l) => a + l.oct[i], 0));
  const dryTotal = dry.reduce((a, b) => a + b, 0) + 1e-30;
  const totalAll = Object.values(layers).reduce((a, l) => a + l.energy, 0) + 1e-30;
  const sortedPairs = Object.entries(pairs).sort((a, b) => b[1] - a[1]);
  const topBand = bandHits.indexOf(Math.max(...bandHits));
  return {
    masking: collided / (total + 1e-30),
    maskingLow: lowCollided / (lowTotal + 1e-30),
    topPair: sortedPairs[0] ? sortedPairs[0][0] : null,
    topPairShare: sortedPairs[0] ? sortedPairs[0][1] / (total + 1e-30) : 0,
    topBand: Math.round(THIRDS[topBand]),
    dryOctaves: dry.map((e) => db(e / dryTotal)),
    layers: Object.fromEntries(Object.entries(layers).map(([k, l]) => [k, { lowMidShare: l.lowMidShare, register: l.register, share: l.energy / totalAll, octaves: l.oct.map((e) => db(e / totalAll)) }])),
  };
}

// ------------------------------------------------------------- renders

let dlrender = opt('--dlrender', null);
function renderer() {
  if (!dlrender) {
    execFileSync('cargo', ['build', '--release', '--example', 'dlrender'], { cwd: CORE, stdio: ['ignore', 'ignore', 'inherit'] });
    dlrender = path.join(CORE, 'target', 'release', 'examples', 'dlrender');
  }
  return dlrender;
}

function run(cmd, a) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, a, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('close', (code) => (code === 0 ? resolve(out) : reject(new Error(`${cmd} ${a.join(' ')}: ${err.trim()}`))));
  });
}

/** Render a loop to `dir` with `extra` flags; the WAV's path, its calls' path, and its name. */
async function render(loop, dir, extra = [], stereo = !loop.mono) {
  fs.mkdirSync(dir, { recursive: true });
  const a = [];
  if (loop.corpus) a.push('--corpus', `${loop.corpus[0]}:${loop.corpus[1] + 1}`, '--pick', String(loop.corpus[1]));
  else a.push('--seed', String(loop.seed));
  if (loop.request) a.push('--request', loop.request);
  a.push('--seconds', String(loop.seconds), '--rate', String(loop.rate));
  if (stereo) a.push('--stereo');
  if (loop.lite) a.push('--lite');
  a.push('--wav', loop.corpus ? dir : path.join(dir, 'loop.wav'), '--calls', loop.corpus ? dir : path.join(dir, 'loop.calls'), ...extra);
  const line = (await run(renderer(), a)).trim().split('\n').pop();
  const files = fs.readdirSync(dir);
  const name = (line.match(/name=(\S+)/) ?? [])[1] ?? '';
  const calls = files.find((f) => f.endsWith('.calls'));
  return { wav: path.join(dir, files.find((f) => f.endsWith('.wav'))), calls: calls ? path.join(dir, calls) : null, name };
}

/** The tone the player set: the last value it gave each parameter (core/src/player/synth.rs, set_tone). */
function toneOf(callsFile) {
  const ids = { 12: 'lowpass', 8: 'combFeedback', 9: 'combLowpass', 11: 'reverbOut' };
  const last = {};
  for (const line of fs.readFileSync(callsFile, 'utf8').split('\n')) {
    const p = line.split(' ');
    if (p[0] !== 'param' || !(p[1] in ids)) continue;
    const v = p[3].startsWith('x') ? Buffer.from(p[3].slice(1).padStart(16, '0'), 'hex').readDoubleBE(0) : Number(p[3]);
    if (!(ids[p[1]] in last)) last[ids[p[1]]] = v;
  }
  return last;
}

function energyAfter(sides, rate) {
  const from = Math.round(SKIP * rate);
  let e = 0;
  for (const s of sides) for (let i = from; i < s.length; i++) e += s[i] * s[i];
  return e;
}
function diffEnergy(a, b, rate) {
  const from = Math.round(SKIP * rate);
  let e = 0;
  for (let c = 0; c < a.length; c++) for (let i = from; i < a[c].length; i++) e += (a[c][i] - b[c][i]) ** 2;
  return e;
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

const hexNum = (t) => (t.startsWith('x') ? Buffer.from(t.slice(1).padStart(16, '0'), 'hex').readDoubleBE(0) : Number(t));

/** Each note's corner (see the header), by voice name: a list of ratios. */
function attacksOf(callsFile, stems, rate, names) {
  const out = {};
  const d2 = {};
  for (const [k, s] of Object.entries(stems)) {
    const d = new Float64Array(s.length);
    for (let i = 2; i < s.length; i++) d[i] = s[i] - 2 * s[i - 1] + s[i - 2];
    d2[k] = d;
  }
  const head = Math.round(0.02 * rate);
  const body = Math.round(0.1 * rate);
  for (const line of fs.readFileSync(callsFile, 'utf8').split('\n')) {
    const p = line.split(' ');
    if (p[0] !== 'note') continue;
    const layer = LAYERS[hexNum(p[2])];
    const d = d2[layer];
    if (!d) continue;
    const at = Math.round(hexNum(p[3]) * rate);
    if (at < SKIP * rate || at + head + body >= d.length) continue;
    let peak = 0;
    for (let i = at; i < at + head; i++) peak = Math.max(peak, Math.abs(d[i]));
    let e = 0;
    for (let i = at + head; i < at + head + body; i++) e += d[i] * d[i];
    const rms = Math.sqrt(e / body);
    if (rms < 1e-9) continue;
    const name = names[hexNum(p[1])] ?? `voice ${p[1]}`;
    (out[name] ??= []).push(peak / rms);
  }
  return out;
}

async function measureLoop(loop, gains) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mixreview-'));
  try {
    // At the level that the app gives the loop (a render ahead, item 153).
    const main = await render(loop, path.join(work, 'mix'), ['--ahead']);
    const { rate, sides } = readWav(main.wav);
    const out = { name: main.name, ...measureSides(sides, rate) };
    if (main.calls) out.tone = toneOf(main.calls);
    fs.rmSync(main.wav, { force: true });
    if (has('--wet')) {
      const held = ['--hold', 'bypass=1'];
      const dry = readWav((await render(loop, path.join(work, 'dry'), [...held, '--hold', 'tails=0'])).wav).sides;
      const noVerb = readWav((await render(loop, path.join(work, 'nv'), [...held, '--hold', 'reverb=0'])).wav).sides;
      const all = readWav((await render(loop, path.join(work, 'all'), held)).wav).sides;
      const e = energyAfter(dry, rate);
      out.reverb = db(diffEnergy(all, noVerb, rate) / e);
      out.echo = db(diffEnergy(noVerb, dry, rate) / e);
      fs.rmSync(path.join(work, 'dry'), { recursive: true, force: true });
    }
    if (has('--stems')) {
      const stems = {};
      for (const k of LAYERS) {
        const r = await render(loop, path.join(work, k), ['--stem', k], false);
        const g = gains[LAYERS.indexOf(k)];
        stems[k] = readWav(r.wav).sides[0].map((x) => x * g);
        fs.rmSync(path.join(work, k), { recursive: true, force: true });
      }
      out.stems = measureStems(stems, rate);
      if (has('--attacks') && main.calls) out.attacks = attacksOf(main.calls, stems, rate, voiceNames());
    }
    return out;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

async function decode(file, dir, seconds, rate) {
  const out = path.join(dir, 'rec.wav');
  // From 5 s before the skip, so the measures see the same span as a loop's.
  await run('ffmpeg', ['-v', 'error', '-y', '-i', file, '-t', String(seconds), '-ac', '2', '-ar', String(rate), '-c:a', 'pcm_f32le', out]);
  return out;
}

// ------------------------------------------------------------- summary

const FIGURES = [
  ['bass', (r) => r.balance.bass],
  ['lowMid', (r) => r.balance.lowMid],
  ['air', (r) => r.balance.air],
  ['lufs', (r) => r.lufs],
  ['lowHits', (r) => r.lowHits],
  ['tilt', (r) => r.tilt],
  ['width', (r) => r.width],
  ['widthHigh', (r) => r.widthHigh],
  ['correlation', (r) => r.correlation],
  ['crest', (r) => r.crest],
  ['plr', (r) => r.plr],
  ['lra', (r) => r.lra],
  ['st', (r) => r.st],
  ['reverb', (r) => r.reverb],
  ['echo', (r) => r.echo],
  ['masking', (r) => r.stems?.masking],
  ['maskingLow', (r) => r.stems?.maskingLow],
  ...OCTAVES.map((c, i) => [`oct${c}`, (r) => r.octaves[i]]),
];

function quantile(xs, p) {
  const s = [...xs].sort((a, b) => a - b);
  const at = (s.length - 1) * p;
  const lo = Math.floor(at);
  return s[lo] + (s[Math.ceil(at)] - s[lo]) * (at - lo);
}

function summarize(rows) {
  const sum = {};
  for (const [k, get] of FIGURES) {
    const xs = rows.map(get).filter((x) => Number.isFinite(x));
    if (!xs.length) continue;
    sum[k] = { q1: quantile(xs, 0.25), median: quantile(xs, 0.5), q3: quantile(xs, 0.75), min: Math.min(...xs), max: Math.max(...xs), n: xs.length };
  }
  return sum;
}

function printSummary(label, sum) {
  console.log(`\n${label}: median [q1, q3] (min .. max)`);
  for (const [k, v] of Object.entries(sum)) {
    const f = (x) => (Math.abs(x) < 10 ? x.toFixed(2) : x.toFixed(1));
    console.log(`  ${k.padEnd(12)} ${f(v.median).padStart(7)}  [${f(v.q1)}, ${f(v.q3)}]  (${f(v.min)} .. ${f(v.max)})  n=${v.n}`);
  }
}

/** The loops past the whiskers (1.5 times the box) of each figure. */
function outliers(rows, sum) {
  const out = [];
  for (const [k, get] of FIGURES) {
    const s = sum[k];
    if (!s || k.startsWith('oct')) continue;
    const iqr = s.q3 - s.q1;
    for (const r of rows) {
      const x = get(r);
      if (!Number.isFinite(x)) continue;
      if (x > s.q3 + 1.5 * iqr || x < s.q1 - 1.5 * iqr) out.push(`${k} ${x.toFixed(2)}: ${r.label}`);
    }
  }
  return out;
}

// ------------------------------------------------------------- the run

async function pool(items, jobs, fn) {
  const results = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  return results;
}

async function main() {
  const seconds = Number(opt('--seconds', 90));
  const rate = Number(opt('--rate', 48000));
  const jobs = Number(opt('--jobs', 3));
  const gains = mixGains();
  let rows = [];
  if (opt('--corpus') || opt('--seed')) {
    renderer();
    const loops = [];
    if (opt('--corpus')) {
      const [s, n] = opt('--corpus').split(':').map(Number);
      for (let i = Number(opt('--from', 0)); i < n; i++) loops.push({ corpus: [s, i], label: `corpus ${s}:${i}` });
    } else loops.push({ seed: Number(opt('--seed')), request: opt('--request', ''), label: `seed ${opt('--seed')}` });
    rows = await pool(loops, jobs, async (l) => {
      let r;
      try {
        r = await measureLoop({ ...l, seconds, rate, mono: has('--mono'), lite: has('--lite') }, gains);
      } catch (e) {
        // One loop that fails leaves a line, and the run goes on.
        process.stderr.write(`${l.label}: failed: ${e.message}\n`);
        return null;
      }
      r.label = `${l.label} ${r.name}`;
      process.stderr.write(`${r.label}: lowMid ${r.balance.lowMid.toFixed(1)}, air ${r.balance.air.toFixed(1)}${r.stems ? `, masking ${(100 * r.stems.masking).toFixed(0)}% (${r.stems.topPair})` : ''}\n`);
      return r;
    });
  } else if (opt('--records') || opt('--wav')) {
    let files = [];
    if (opt('--wav')) files = args.filter((a, i) => i > args.indexOf('--wav') && !a.startsWith('--') && /\.wav$/i.test(a));
    else {
      const max = Number(opt('--max', 4));
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (fs.statSync(path.join(d, e.name)).isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
      const byAlbum = new Map();
      for (const f of walk(opt('--records')).filter((f) => /\.(opus|ogg|flac|mp3|wav|m4a)$/i.test(f)).sort()) {
        const album = path.dirname(f);
        if (!byAlbum.has(album)) byAlbum.set(album, []);
        byAlbum.get(album).push(f);
      }
      // Spread over each album: every k-th file.
      for (const list of byAlbum.values()) {
        const step = Math.max(1, Math.floor(list.length / max));
        files.push(...list.filter((_, i) => i % step === 0).slice(0, max));
      }
    }
    rows = await pool(files, jobs, async (f) => {
      const work = fs.mkdtempSync(path.join(os.tmpdir(), 'mixreview-'));
      try {
        const wav = /\.wav$/i.test(f) && opt('--wav') ? f : await decode(f, work, seconds, rate);
        const { rate: r, sides } = readWav(wav);
        const m = measureSides(sides, r);
        m.label = path.relative(opt('--records') ?? path.dirname(f), f);
        m.album = path.dirname(m.label);
        process.stderr.write(`${m.label}: lowMid ${m.balance.lowMid.toFixed(1)}, air ${m.balance.air.toFixed(1)}\n`);
        return m;
      } finally {
        fs.rmSync(work, { recursive: true, force: true });
      }
    });
  } else {
    console.error('usage: node tools/mixreview.mjs --corpus SEED:N [--from I] | --seed N | --records DIR | --wav FILE... [--seconds 90] [--rate 48000] [--mono] [--lite] [--stems] [--wet] [--jobs 3] [--json FILE] [--against FILE]');
    process.exit(2);
  }
  rows = rows.filter(Boolean);
  const sum = summarize(rows);
  printSummary(`${rows.length} measured`, sum);
  if (rows[0]?.stems) {
    const pairs = {};
    const lows = {};
    for (const r of rows) {
      pairs[r.stems.topPair] = (pairs[r.stems.topPair] ?? 0) + 1;
      for (const [k, l] of Object.entries(r.stems.layers)) (lows[k] ??= []).push(l.lowMidShare);
    }
    console.log(`\n  the pair that collides most, loops: ${Object.entries(pairs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    console.log(`  each layer's share of the low mids, median: ${Object.entries(lows).map(([k, xs]) => `${k} ${(100 * quantile(xs, 0.5)).toFixed(0)}%`).join(', ')}`);
  }
  if (rows[0]?.tone) {
    const t = (k) => rows.map((r) => r.tone?.[k]).filter(Number.isFinite);
    console.log(`  the tone lowpass, Hz: median ${quantile(t('lowpass'), 0.5).toFixed(0)} [${quantile(t('lowpass'), 0.25).toFixed(0)}, ${quantile(t('lowpass'), 0.75).toFixed(0)}]; comb feedback ${quantile(t('combFeedback'), 0.5).toFixed(3)}; comb lowpass ${quantile(t('combLowpass'), 0.5).toFixed(0)} Hz`);
  }
  if (rows.some((r) => r.attacks)) {
    const all = {};
    for (const r of rows) for (const [v, xs] of Object.entries(r.attacks ?? {})) (all[v] ??= []).push(...xs);
    console.log('\n  note starts, voice by voice (the corner: see the header):');
    for (const [v, xs] of Object.entries(all).sort((a, b) => quantile(b[1], 0.9) - quantile(a[1], 0.9))) {
      console.log(`    ${v.padEnd(12)} notes ${String(xs.length).padStart(5)}  median ${quantile(xs, 0.5).toFixed(1).padStart(5)}  p90 ${quantile(xs, 0.9).toFixed(1).padStart(5)}  over 12: ${((100 * xs.filter((x) => x > 12).length) / xs.length).toFixed(0)}%`);
    }
  }
  const odd = outliers(rows, sum);
  if (odd.length) console.log(`\n  past the whiskers:\n    ${odd.join('\n    ')}`);
  if (opt('--against')) {
    const ref = JSON.parse(fs.readFileSync(opt('--against'), 'utf8'));
    console.log(`\nagainst ${opt('--against')} (${ref.rows.length} records): median here - median there`);
    for (const [k, v] of Object.entries(sum)) {
      const r = ref.summary[k];
      if (r) console.log(`  ${k.padEnd(12)} ${(v.median - r.median >= 0 ? '+' : '') + (v.median - r.median).toFixed(1)}   (there [${r.q1.toFixed(1)}, ${r.q3.toFixed(1)}])`);
    }
  }
  if (opt('--json')) fs.writeFileSync(opt('--json'), `${JSON.stringify({ rows, summary: sum }, null, 1)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
