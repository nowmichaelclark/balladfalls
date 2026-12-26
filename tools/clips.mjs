// Listening clips from the core's own player, with the levers a sketch or an
// A/B needs.
//
//   node tools/clips.mjs JOBS.json OUTDIR [--opus] [--bin PATH] [--no-build]
//
// Each job is rendered by `dlrender --seed`/`--corpus` (core/examples/dlrender)
// built with the `sketch` feature: the core's generator and player, natively,
// no JavaScript and no Chromium. That is the better base for a clip, since it
// is what phase 3 and the game play. Output per job: OUTDIR/NAME.wav
// (32-bit float, as dlrender writes it), NAME.opus with --opus (ffmpeg, 96
// kbps), and OUTDIR/index.json and index.md: per clip the loop's name and
// seed, how it was rendered, its hash, and what it drew among its choices.
//
// A job (everything but name, and one of seed and corpus, is optional):
//
//   { "name": "late-undertow45-forced",
//     "corpus": [20261009, 45],      // corpus seed and index (Rng(seed).seed32()
//                                    // a loop; tools/ears/ scan.mjs's corpus)
//     "seed": 982035031,             // or a loop's own seed
//     "seconds": 42,                 // length written, from the loop's start
//     "from": 0,                     // the clip starts here (rendered from 0)
//     "layout": 2,                   // 2 stereo, 1 mono (default 2)
//     "wander": 1,                   // "Let the loop wander" amount; 0 off (default 1)
//     "vibes": ["peaceful"],         // vibe ids, as the app's panel picks them
//     "request": "bpm=180",          // a request as text (dlrender --request)
//     "track": "bars=120",           // the length slider (dlrender --track: bars=N or passes=N),
//                                    //   the core's own next loop after its end, as in the app
//     "lite": false,                 // the lite mix (a phone's)
//     "force": { "lateFloor": "on" },        // choices forced ("today": without it)
//     "set": { "bass.LIFT_DB": 3 },          // constants moved (core/src/tuning.rs)
//     "pin": { "sub_duck.depth": 0.5 },      // a channel block's setting pinned
//     "space": { "spread-chords": 1.4 },     // a space setting pinned, past its range if you like;
//                                            //   "0.6:1.2" draws it from a range instead
//     "route": { "sketch": "drums" },        // a layer's signal into the sketch block's mod ("sketch.1" for
//                                            //   mod 1); the sketch must declare MODS
//     "sketch": true,                        // core/sketch/block.rs on, where.txt says where
//     "stem": "bass",                        // one layer's channel as it goes into the mix, mono,
//                                            //   instead of the speakers (any build)
//     "hold": { "bypass": 1 },               // a stage held for the whole render (dlrender --hold, PR #59:
//                                            //   bypass, tails, reverb, wow, flutter, drive; any build).
//                                            //   bypass also drops 12 ms of lookahead: the clip is earlier
//     "drop": ["fm"],                        // these voices' notes left out (dlrender --drop, PR #59; the
//                                            //   names in core/src/blocks/mod.rs, in lower case; any build)
//     "post": [{ "kind": "lowshelf", "hz": 200, "db": -3 }],
//                                            // an EQ on the written clip, offline, in order: lowshelf,
//                                            //   highshelf, peaking (with "q"), highpass, lowpass (RBJ
//                                            //   biquads; "q" defaults to 0.707). A sketch of a master
//                                            //   EQ, not the core's: it comes after the limiter
//     "bin": "/path/to/dlrender",            // this job's own dlrender (another build: a commit
//                                            //   before, or a scratch sketch of a voice); --bin's otherwise
//     "ahead": false,                        // leave out the render ahead (dlrender --ahead). By default a clip
//                                            //   plays at the level that the app gives it: measured, not guessed
//                                            //   from its notes, which can be 2 dB off (item 153). A "bin" from
//                                            //   before v229 has no --ahead: set false on both sides of the A/B
//     "match": "other-job" }                 // scaled so its integrated loudness (BS.1770, after 5 s)
//                                            //   equals that earlier job's clip: an A/B at one level.
//                                            //   The index gives the gain. It can clip past 0 dBFS;
//                                            //   the WAV is float, so nothing is lost
//
// "force" also takes the levers that are not in the data (core/src/levers.rs):
//   "planingSevenths": "on"                  the loop planes as if it drew it (every chord a major
//                                            seventh, roots a step or a minor third apart, the tune following;
//                                            "request": "progression.kind=today" holds a loop that drew it off)
// and "set" takes these constants (core/src/tuning.rs):
//   "latefloor.SECONDS_MAX": 90              the longest lateFloor wait, in seconds (the data's is 30)
//   "latefloor.FADE": 12                     seconds the kit and bass take to rise once they arrive (0: at once)
//   "master.CENTS": -25                      the whole loop's tuning against A440, in cents
//   "chords.RETUNE": 1                       the chords channel hears a retune to each whole chord, with no organ
//   "bass.PLUCK_TAIL": 1                     a plucked bass's harmonics let go with the pluck (item 153)
//   "bass.SUB_SOFT": 1                       the sub bass's sawtooth as a triangle (item 153)
//
// Forced choices, levers, constants, pins, spaces and routes are the sketch
// build's. A clip with
// none of them is the player's plain render, bit for bit run to run (and the
// same bits as the build without the feature: the sketch slot is off unless
// a job turns it on, and so is every lever). The index lists the options a
// loop drew other than today's; a forced one, a lever too, shows up there.

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loudnessOf } from './meter.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CORE = path.join(ROOT, 'core');

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return false;
  args.splice(i, 1);
  return true;
};
const valueOf = (name) => {
  const i = args.indexOf(name);
  if (i < 0) return null;
  const [, v] = args.splice(i, 2);
  return v;
};
const opus = flag('--opus');
const noBuild = flag('--no-build');
const binArg = valueOf('--bin');
const [JOBS, OUT] = args;
if (!JOBS || !OUT) {
  console.error('usage: node tools/clips.mjs JOBS.json OUTDIR [--opus] [--bin PATH] [--no-build]');
  process.exit(2);
}

const run = (cmd, argv, opts = {}) => {
  const r = spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) {
    throw new Error(`${cmd} ${argv.join(' ')}\n${r.stderr || r.stdout || r.error}`);
  }
  return r.stdout;
};

let bin = binArg;
if (!bin) {
  if (!noBuild) {
    run('cargo', ['build', '--release', '--locked', '--features', 'sketch', '--example', 'dlrender'], { cwd: CORE, stdio: ['ignore', 'ignore', 'inherit'] });
  }
  bin = path.join(CORE, 'target', 'release', 'examples', 'dlrender');
}

const jobs = JSON.parse(fs.readFileSync(JOBS, 'utf8'));
fs.mkdirSync(OUT, { recursive: true });

const flagsOf = (j) => {
  const a = [];
  if (j.corpus) {
    const [s, i] = j.corpus;
    a.push('--corpus', `${s}:${i + 1}`, '--pick', String(i));
  } else if (j.seed !== undefined) {
    a.push('--seed', String(j.seed));
  } else {
    throw new Error(`${j.name}: a job needs "seed" or "corpus"`);
  }
  a.push('--seconds', String(j.seconds ?? 30), '--wander', String(j.wander ?? 1), '--choices');
  if ((j.layout ?? 2) === 2) a.push('--stereo');
  if (j.lite) a.push('--lite');
  if (j.from) a.push('--from', String(j.from));
  if (j.vibes?.length) a.push('--vibes', j.vibes.join(','));
  if (j.request) a.push('--request', j.request);
  if (j.track) a.push('--track', j.track);
  for (const [id, option] of Object.entries(j.force ?? {})) a.push('--force', `${id}=${option}`);
  for (const [name, v] of Object.entries(j.set ?? {})) a.push('--set', `${name}=${v}`);
  for (const [name, v] of Object.entries(j.pin ?? {})) a.push('--pin', `${name}=${v}`);
  for (const [name, v] of Object.entries(j.space ?? {})) a.push('--space', `${name}=${v}`);
  for (const [name, v] of Object.entries(j.route ?? {})) a.push('--route', `${name}=${v}`);
  if (j.sketch) a.push('--sketch');
  if (j.stem) a.push('--stem', j.stem);
  // A stem is taken before the trim, so it needs no level.
  else if (j.ahead !== false) a.push('--ahead');
  for (const [name, v] of Object.entries(j.hold ?? {})) a.push('--hold', `${name}=${v}`);
  if (j.drop?.length) {
    const numbers = voiceNumbers();
    a.push('--drop', j.drop.map((v) => {
      if (!(v in numbers)) throw new Error(`${j.name}: no voice '${v}' (one of ${Object.keys(numbers).join(', ')})`);
      return numbers[v];
    }).join(','));
  }
  return a;
};

/** The voices' numbers by name, read from the registry (core/src/blocks/mod.rs). */
function voiceNumbers() {
  const src = fs.readFileSync(path.join(CORE, 'src', 'blocks', 'mod.rs'), 'utf8');
  const out = {};
  for (const part of ['voices', 'pooled']) {
    const body = src.match(new RegExp(`\\n\\s*${part} \\{\\s*\\n([^}]*)\\}`));
    if (!body) continue;
    for (const [, name, n] of body[1].matchAll(/\b([A-Z][A-Z0-9_]*) (\d+)\b/g)) out[name.toLowerCase()] = Number(n);
  }
  return out;
}

// ------------------------------------------- the written clip, offline

/** dlrender's WAV (32-bit float): the buffer, where its samples start, how many channels. */
function floatWav(file) {
  const b = fs.readFileSync(file);
  let at = 12;
  let channels = 1;
  let rate = 48000;
  while (at + 8 <= b.length) {
    const id = b.toString('ascii', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') {
      if (b.readUInt16LE(at + 8) !== 3 || b.readUInt16LE(at + 22) !== 32) throw new Error(`${file}: not 32-bit float`);
      channels = b.readUInt16LE(at + 10);
      rate = b.readUInt32LE(at + 12);
    }
    if (id === 'data') {
      const data = new Float32Array(b.buffer, b.byteOffset + at + 8, Math.min(size, b.length - at - 8) / 4);
      return { b, data, channels, rate };
    }
    at += 8 + size + (size & 1);
  }
  throw new Error(`${file}: no data`);
}

/** RBJ cookbook coefficients. */
function biquad({ kind, hz, db = 0, q = Math.SQRT1_2 }, rate) {
  const w = (2 * Math.PI * hz) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const A = 10 ** (db / 40);
  const sq = 2 * Math.sqrt(A) * alpha;
  let c;
  if (kind === 'peaking') c = [1 + alpha * A, -2 * cos, 1 - alpha * A, 1 + alpha / A, -2 * cos, 1 - alpha / A];
  else if (kind === 'lowshelf') c = [A * (A + 1 - (A - 1) * cos + sq), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - sq), A + 1 + (A - 1) * cos + sq, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - sq];
  else if (kind === 'highshelf') c = [A * (A + 1 + (A - 1) * cos + sq), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - sq), A + 1 - (A - 1) * cos + sq, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - sq];
  else if (kind === 'highpass') c = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  else if (kind === 'lowpass') c = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha];
  else throw new Error(`post: no filter '${kind}'`);
  return c.map((x) => x / c[3]);
}

function post(file, filters) {
  const { b, data, channels, rate } = floatWav(file);
  for (const f of filters) {
    const [b0, b1, b2, , a1, a2] = biquad(f, rate);
    for (let ch = 0; ch < channels; ch++) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = ch; i < data.length; i += channels) {
        const x = data[i];
        const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        data[i] = y;
      }
    }
  }
  fs.writeFileSync(file, b);
}

/** Integrated loudness of a clip after its first 5 s (or all of it, if short). */
function loudness(file) {
  const { data, channels, rate } = floatWav(file);
  const frames = data.length / channels;
  const from = frames > 10 * rate ? 5 * rate : 0;
  const sides = Array.from({ length: channels }, (_, ch) => Float64Array.from({ length: frames - from }, (_, i) => data[(i + from) * channels + ch]));
  return loudnessOf(sides, rate).integrated;
}

function scale(file, gain) {
  const { b, data } = floatWav(file);
  for (let i = 0; i < data.length; i++) data[i] *= gain;
  fs.writeFileSync(file, b);
}

const index = [];
for (const j of jobs) {
  if (!j.name || /[^\w.-]/.test(j.name)) throw new Error(`a job's name is letters, digits, _ . -: ${JSON.stringify(j.name)}`);
  const wav = path.join(OUT, `${j.name}.wav`);
  // dlrender writes a corpus loop into a directory (I-NAME.wav) and a seed to
  // the file named: both go through a directory of their own, then to NAME.wav.
  const tmp = fs.mkdtempSync(path.join(OUT, '.clip-'));
  const line = run(j.bin ?? bin, [...flagsOf(j), '--wav', j.corpus ? tmp : path.join(tmp, 'clip.wav')]).trim();
  const [made] = fs.readdirSync(tmp).filter((f) => f.endsWith('.wav'));
  fs.renameSync(path.join(tmp, made), wav);
  fs.rmSync(tmp, { recursive: true });
  if (j.post?.length) post(wav, j.post);
  let matched = null;
  if (j.match) {
    const other = index.find((r) => r.name === j.match);
    if (!other) throw new Error(`${j.name}: "match" names no earlier job: ${j.match}`);
    const gainDb = other.lufs - loudness(wav);
    scale(wav, 10 ** (gainDb / 20));
    matched = { to: j.match, gainDb: Math.round(gainDb * 100) / 100 };
  }
  const get = (k) => line.match(new RegExp(`(?:^| )${k}=(\\S+)`))?.[1] ?? null;
  const row = {
    name: j.name,
    loop: get('name'),
    seed: Number(get('seed')),
    corpus: j.corpus ?? null,
    seconds: j.seconds ?? 30,
    from: j.from ?? 0,
    layout: (j.layout ?? 2) === 2 ? 'stereo' : 'mono',
    quality: j.lite ? 'lite' : 'full',
    wander: j.wander ?? 1,
    choices: (get('choices') ?? '-') === '-' ? [] : get('choices').split(','),
    forced: j.force ?? {},
    set: j.set ?? {},
    pin: j.pin ?? {},
    space: j.space ?? {},
    route: j.route ?? {},
    sketch: Boolean(j.sketch),
    stem: j.stem ?? null,
    hold: j.hold ?? {},
    drop: j.drop ?? [],
    post: j.post ?? [],
    matched,
    bin: j.bin ?? null,
    lufs: loudness(wav),
    hash: get('hash'),
  };
  // Each forced choice or lever shows in what the loop drew as it was forced:
  // "today" not at all, "on" as its id, any other option as `id:option`.
  // Item 140b: `today` was no force, and a loop that drew the choice kept it,
  // so a "without" clip was its "with" clip, bit for bit.
  for (const [id, option] of Object.entries(row.forced)) {
    const drew = row.choices.filter((c) => c === id || c.startsWith(`${id}:`));
    const want = option === 'today' ? [] : [option === 'on' ? id : `${id}:${option}`];
    if (drew.join() !== want.join()) {
      throw new Error(`${j.name}: forced ${id}=${option}, but the loop drew ${drew.join(',') || `no ${id}`}`);
    }
  }
  if (opus) {
    const out = path.join(OUT, `${j.name}.opus`);
    run('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libopus', '-b:a', '96k', out]);
    row.opus = path.basename(out);
  }
  index.push(row);
  console.log(`${j.name}: ${row.loop} ${row.choices.join(',') || '-'}, ${row.lufs.toFixed(1)} LUFS`);
}

fs.writeFileSync(path.join(OUT, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
const md = ['| clip | loop | seed | drew | levers |', '|---|---|---|---|---|'];
for (const r of index) {
  const levers = [
    ...Object.entries(r.forced).map(([k, v]) => `force ${k}=${v}`),
    ...Object.entries(r.set).map(([k, v]) => `set ${k}=${v}`),
    ...Object.entries(r.pin).map(([k, v]) => `pin ${k}=${v}`),
    ...Object.entries(r.space).map(([k, v]) => `space ${k}=${v}`),
    ...Object.entries(r.route).map(([k, v]) => `route ${k}=${v}`),
    ...(r.sketch ? ['sketch'] : []),
    ...Object.entries(r.hold).map(([k, v]) => `hold ${k}=${v}`),
    ...(r.drop.length ? [`drop ${r.drop.join(',')}`] : []),
    ...r.post.map((f) => `post ${f.kind} ${f.hz} Hz ${f.db ?? ''}${f.db !== undefined ? ' dB' : ''}`),
    ...(r.bin ? [`dlrender ${path.basename(r.bin)}`] : []),
    ...(r.matched ? [`matched to ${r.matched.to} (${r.matched.gainDb >= 0 ? '+' : ''}${r.matched.gainDb} dB)`] : []),
  ].join(', ') || '-';
  const where = r.corpus ? ` (corpus ${r.corpus[0]} #${r.corpus[1]})` : '';
  md.push(`| ${r.name} | ${r.loop}${where} | ${r.seed} | ${r.choices.join(', ') || '-'} | ${levers} |`);
}
fs.writeFileSync(path.join(OUT, 'index.md'), `${md.join('\n')}\n`);
