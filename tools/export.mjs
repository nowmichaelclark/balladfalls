// The audio export's yardsticks in Node: the export's own
// render (js/export-render.js, what js/export-worker.js runs) on the app's
// module (js/dlplayer.wasm, with its FLAC writer).
//
//   node tools/export.mjs                  the null checks and the sizes
//   node tools/export.mjs --hours H        also H hours exported to a file,
//                                          its memory sampled through the run
//   node tools/export.mjs --file F --job J null an exported file (F, from the
//                                          app) against a straight render of
//                                          its job (J, a JSON file:
//                                          tools/export-long.mjs writes both)
//   node tools/export.mjs --sizes N        N corpus loops for the sizes (24)
//
// The small format is checked here as far as Node can: the
// same render at 48 kHz (`format: 'opus'`, the samples the browser's encoder
// is given) nulls against a straight render at 48 kHz, float for float; and
// `--file F.opus --job J` checks an Opus file the app exported (the encoder
// is the browser's, so it is held to what it must keep: the file decodes
// with no warning, it holds exactly the frames the Worker said, and the
// samples are the straight render's within a coding error, aligned to the
// sample). The Ogg writer itself is test/ogg.test.mjs's.
//
// The null checks: loops and pieces of each kind the sheet exports (a loop
// to a length, mono and stereo; the wander and its salt; mutes and edits; a
// finite piece whole, an arc whole, Endless to a length), each exported to a
// FLAC file a chunk at a time as the Worker does, then
//
//   - decoded by the reference decoder (`flac -t` and `flac -d`, else
//     `ffmpeg`): every frame's CRC and the MD5 in its header checked;
//   - nulled sample for sample against a straight render of the same loop:
//     the core block by block (`dl_play_process`, as the worklet plays),
//     with the same commands in the same order and the track's end at the
//     same frame, made integers by the core's rule (tools/flac.mjs's
//     `quantize`): every sample equal;
//   - its length: the track's end where the core counts it, then a tail of
//     at most TAIL_MAX seconds; nothing late, missed or dropped.
//
// The sizes: the bytes a second of FLAC takes on corpus loops of a minute,
// mono and stereo; the most of them is what js/export.js plans with
// (BYTES_PER_SECOND), and the check fails if any loop takes more.
//
// The tags and the album: an album of four tracks exported both
// ways (one zip, a file a track) in both formats, as the Worker writes them
// (js/tags.js's blocks and comments, js/zip.js's zip), each file decoding
// with ffmpeg, its tags read back by ffprobe (title, album, track N/4, the
// app, the day, the code, the cover as an attached picture), the zip tested
// and opened by `unzip` (its names "NN name.ext"), each FLAC track nulled
// against its straight render and each Opus track held to it (its length to
// the sample, 12 dB over the coding error; Node has no browser encoder: libopus through ffmpeg makes the
// packets, the page's own Ogg writer and tags make the file); and a single
// loop's file, tagged without an album. Node draws no cover: a plain 600 px
// JPEG stands in for it (the cover the page draws is tools/rows.mjs's).
// `--album` runs just these.
//
// Needs `flac` or `ffmpeg` (dev-only; the album's checks need ffmpeg with
// libopus, ffprobe and unzip, and fail without them in CI). Exits 1 on any
// failure.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Render, Measure, measure as measureLive, ask, RATE, OPUS_RATE, BITS, TAIL_MAX, FADE } from '../js/export-render.js';
import { decodeSong, encodeSong } from '../js/share.js';
import { tagsOf, flacBlocks, opusComments, pictureOf } from '../js/tags.js';
import { ZipWriter } from '../js/zip.js';
import { OggOpus } from '../js/ogg.js';
import { pages, joined } from './ogg-read.mjs';
import { askOf, LAYERS } from '../js/request.js';
import { LOOPS } from './stalls.mjs';
import { Rng } from '../js/rng.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : dflt;
};
const HOURS = Number(flag('--hours', 0));
const SIZES = Number(flag('--sizes', 24));
const FILE = flag('--file', null);
const JOB = flag('--job', null);
const ALBUM_ONLY = argv.includes('--album');
const LEVEL = Number(flag('--level', 0));
const LEVEL_JSON = flag('--level-json', null);
// What js/export.js plans a second with, by lanes (BYTES_PER_SECOND).
const planned = (name) => {
  const src = fs.readFileSync(path.join(ROOT, 'js', 'export.js'), 'utf8');
  const m = new RegExp(`\\b${name} = \\{ 1: (\\d+), 2: (\\d+) \\}`).exec(src);
  return m ? { 1: Number(m[1]), 2: Number(m[2]) } : null;
};
const PLANNED = planned('BYTES_PER_SECOND');
const PLANNED_SMALL = planned('SMALL_BYTES_PER_SECOND');

const QUANTUM = 128;
const MODULE = new WebAssembly.Module(fs.readFileSync(path.join(ROOT, 'js', 'dlplayer.wasm')));
const instance = () => new WebAssembly.Instance(MODULE, {}).exports;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dlexport-'));
let failures = 0;
const fail = (what) => {
  failures++;
  console.log(`  FAIL ${what}`);
};
const has = (cmd) => spawnSync('sh', ['-c', `command -v ${cmd}`]).status === 0;
const DECODER = has('flac') ? 'flac' : has('ffmpeg') ? 'ffmpeg' : null;

// The export's first pass (js/export-render.js's `Measure`), as the Worker
// runs it: the job with the level and the peak its file plays from (kept by
// job, so a straight render of it takes the same).
const readings = new Map();
function measured(job) {
  if (Number.isFinite(job.level) || job.ahead) return job;
  const key = JSON.stringify({ ...job, format: undefined });
  if (!readings.has(key)) {
    const m = new Measure(instance, job);
    while (m.step());
    readings.set(key, { ...m.reading(), measure: m });
  }
  const { level, peak } = readings.get(key);
  return { ...job, level, peak };
}
const measureOf = (job) => readings.get(JSON.stringify({ ...job, format: undefined, level: undefined, peak: undefined }))?.measure;

// Export `job` to `file` as the Worker does: the header, each chunk's bytes,
// the last, the finished header over the first 42 bytes. `sample(frames)` is
// called now and then (the memory run).
function exportTo(job0, file, sample = null) {
  const job = measured(job0);
  const x = instance();
  const r = new Render(x, job);
  const fd = fs.openSync(file, 'w');
  let at = 0;
  const put = (b) => {
    fs.writeSync(fd, b, 0, b.length, at);
    at += b.length;
  };
  put(r.first);
  let b;
  let next = 0;
  while ((b = r.step())) {
    if (b.length) put(b);
    if (sample && r.frames >= next) {
      sample(r.frames, x);
      next = r.frames + 600 * RATE;
    }
  }
  put(r.last());
  const head = r.header();
  fs.writeSync(fd, head, 0, head.length, 0);
  fs.closeSync(fd);
  return { render: r, bytes: at, stopFrame: r.stopFrame, fade: r.fadeFrom, job, x };
}

// The same loop, straight: the core block by block, as the worklet plays it,
// with the same commands, and the core told to stop where the export told
// it (after the chunk in which it heard the track's end). A function that
// gives the next block's lanes (views, valid until the next call).
function straight(job0, stop, rate = RATE) {
  const job = measured(job0);
  const x = instance();
  x.dl_init(rate);
  x.dl_quality(1);
  if (job.layout === 2) x.dl_layout(2);
  x.dl_play_attach(1);
  x.dl_play_export(job.level, job.peak);
  x.dl_play_wander(job.wander || 0);
  x.dl_play_wander_salt((job.salt || 0) >>> 0);
  ask(x, job.ask);
  x.dl_play_load(job.seed >>> 0, 0);
  (job.mutes || []).forEach((m, i) => x.dl_play_mute(i, m ? 1 : 0));
  x.dl_play_track(job.track[0], job.track[1]);
  x.dl_play_ready();
  const lanes = x.dl_outputs();
  const out = Array.from({ length: lanes }, (_, c) => new Float32Array(x.memory.buffer, x.dl_out() + c * QUANTUM * 4, QUANTUM));
  let done = 0;
  return () => {
    if (stop && done === stop.frame) {
      x.dl_cancel_from(stop.time);
      x.dl_play_stop();
    }
    x.dl_play_process(done);
    done += QUANTUM;
    return out;
  };
}

// The core's rule (dlcore::flac::quantize).
function quantize(v, bits) {
  const full = 2 ** (bits - 1);
  if (Number.isNaN(v)) return 0;
  const s = v * full;
  const r = s < 0 ? s - 0.5 : s + 0.5;
  return Math.trunc(Math.min(Math.max(r, -full), full - 1));
}

function streaminfo(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(42);
  fs.readSync(fd, b, 0, 42, 0);
  fs.closeSync(fd);
  if (b.toString('latin1', 0, 4) !== 'fLaC') throw new Error(`${file}: not FLAC`);
  const si = b.subarray(8);
  const rate = (si[10] << 12) | (si[11] << 4) | (si[12] >> 4);
  const channels = ((si[12] >> 1) & 7) + 1;
  const bits = (((si[12] & 1) << 4) | (si[13] >> 4)) + 1;
  const total = (si[13] & 0x0f) * 2 ** 32 + si.readUInt32BE(14);
  return { rate, channels, bits, total, md5: si.subarray(18, 34).toString('hex') };
}

// Decoded to a file of interleaved 24-bit samples (the decoder checks every
// frame's CRC; the MD5 is checked here).
function decode(file) {
  const raw = `${file}.raw`;
  if (DECODER === 'flac') {
    const t = spawnSync('flac', ['-s', '-t', file], { encoding: 'utf8' });
    if (t.status !== 0) throw new Error(`flac -t ${file}: ${t.stderr}`);
    const d = spawnSync('flac', ['-s', '-d', '-f', '--force-raw-format', '--endian=little', '--sign=signed', '-o', raw, file], { encoding: 'utf8' });
    // (24-bit samples come out as three bytes each.)
    if (d.status !== 0) throw new Error(`flac -d ${file}: ${d.stderr}`);
  } else {
    const d = spawnSync('ffmpeg', ['-v', 'error', '-err_detect', 'crccheck+explode', '-y', '-i', file, '-f', 's24le', raw], { encoding: 'utf8' });
    if (d.status !== 0) throw new Error(`ffmpeg ${file}: ${d.stderr}`);
  }
  return raw;
}

// Null `file` (from `job`) against the straight render, every sample, a
// block at a time (a three-hour file is never held whole).
function nullCheck(label, job, file, info) {
  const si = streaminfo(file);
  const raw = decode(file);
  const lanes = job.layout === 2 ? 2 : 1;
  if (si.rate !== RATE || si.channels !== lanes || si.bits !== BITS) fail(`${label}: STREAMINFO ${JSON.stringify(si)}`);
  const frames = fs.statSync(raw).size / 3 / lanes;
  if (frames !== si.total) fail(`${label}: ${frames} frames decoded, ${si.total} in the header`);
  const next = straight(job, info.stop);
  const md5 = crypto.createHash('md5');
  const fd = fs.openSync(raw, 'r');
  const buf = Buffer.alloc(QUANTUM * 3 * lanes * 256);
  let differ = 0;
  let first = null;
  const fadeFrom = info.fade;
  let block = null;
  let used = QUANTUM;
  for (let at = 0; at < frames;) {
    const n = fs.readSync(fd, buf, 0, Math.min(buf.length, (frames - at) * 3 * lanes), at * 3 * lanes);
    md5.update(buf.subarray(0, n));
    for (let k = 0; k < n / 3 / lanes; k++, at++) {
      if (used === QUANTUM) {
        block = next();
        used = 0;
      }
      const g = fadeFrom == null || at < fadeFrom ? 1 : Math.max(0, 1 - (at - fadeFrom) / (FADE * RATE));
      for (let c = 0; c < lanes; c++) {
        let v = block[c][used];
        if (g !== 1) v = Math.fround(v * g);
        const got = buf.readIntLE(3 * (k * lanes + c), 3);
        const want = quantize(v, BITS);
        if (got !== want) {
          differ++;
          if (first == null) first = { frame: at, lane: c, got, want };
        }
      }
      used++;
    }
  }
  fs.closeSync(fd);
  fs.unlinkSync(raw);
  const sum = md5.digest('hex');
  if (sum !== si.md5) fail(`${label}: MD5 ${si.md5} in the header, ${sum} decoded`);
  if (differ) fail(`${label}: ${differ} samples differ from the straight render, the first ${JSON.stringify(first)} (${(first.frame / RATE).toFixed(3)} s)`);
  return { frames, differ };
}

const specOf = (code) => decodeSong(code);
function jobOf(spec, { layout = 2, wander = 1, salt = 0, track, mutes = [] } = {}) {
  return { seed: spec.seed >>> 0, ask: askOf(spec), mutes: LAYERS.map((l) => mutes.includes(l) || !!(spec.mutes && spec.mutes[l])), wander, salt, layout, track };
}

function cases() {
  const shatter = specOf(LOOPS.shatter.code);
  const edited = { ...specOf(LOOPS.cinder.code) };
  edited.tone = { warmth: 0.13, space: 0.77, wobble: 0.21 };
  edited.bpm = Math.round(edited.bpm * 1.1);
  const piece = { ...specOf(LOOPS.piece.code), length: 48 };
  const arc = { ...specOf(LOOPS.arc.code), length: 96 };
  const endless = specOf(LOOPS.endless.code);
  return [
    ['a loop to 16 bars, stereo', jobOf(shatter, { track: [2, 16] })],
    ['a loop to 8 bars, mono, wandering far with a salt', jobOf(shatter, { layout: 1, wander: 2.4, salt: 777, track: [2, 8] })],
    ['a loop to two passes, its drums muted, its tone and tempo edited', jobOf(edited, { mutes: ['drums'], track: [1, 2] })],
    ['a finite piece of 48 bars whole (24 sections of 2)', jobOf(piece, { track: [1, 1] })],
    ['an arc of 96 bars whole', jobOf(arc, { track: [1, 1] })],
    ['Endless to 24 bars', jobOf(endless, { track: [2, 24] })],
  ];
}

function nulls() {
  console.log(`export: the null checks (the export's render against a straight one; decoder ${DECODER})`);
  for (const [label, job0] of cases()) {
    const file = path.join(tmp, 'case.flac');
    const t0 = process.hrtime.bigint();
    const out = exportTo(job0, file);
    const job = out.job;
    const took = Number(process.hrtime.bigint() - t0) / 1e9;
    const r = out.render;
    const n = nullCheck(label, job, file, { stop: out.stopFrame == null ? null : { frame: out.stopFrame, time: r.endTime }, fade: out.fade });
    const tail = (r.frames - r.endFrame) / RATE;
    const counts = r.counts();
    if (r.endFrame == null) fail(`${label}: the track's end was never heard`);
    if (r.seconds != null && Math.abs(r.endFrame / RATE - r.seconds) > 1) fail(`${label}: it ends at ${(r.endFrame / RATE).toFixed(2)} s, the core counted ${r.seconds.toFixed(2)} s`);
    if (!(tail >= 0 && tail <= TAIL_MAX + 0.1)) fail(`${label}: a tail of ${tail.toFixed(2)} s`);
    if (r.lateEnd) fail(`${label}: the end was heard after it was rendered`);
    if (counts.late || counts.missed || counts.dropped) fail(`${label}: late ${counts.late}, missed ${counts.missed}, dropped ${counts.dropped}`);
    if (r.refused) fail(`${label}: the core refused ${r.refused} parts of the request`);
    console.log(`  ${n.differ ? 'FAIL' : 'pass'}  ${label}: ${(r.endFrame / RATE).toFixed(2)} s and a ${tail.toFixed(2)} s tail${out.fade != null ? ' (faded)' : ''}, ${out.bytes} bytes, nulls (${n.frames} frames), ${(r.frames / RATE / took).toFixed(1)}x real time`);
  }
}

// The small format's render (js/export-render.js, 'opus'): the samples the
// browser's encoder is given, at 48 kHz, nulled float for float against a
// straight render of the same job (the core block by block, told to stop
// where the export stopped it, the tail's fade applied as the export does),
// with the same length and tail rules as the lossless render.
function smallNulls() {
  console.log('\nexport: the small format\'s render (48 kHz samples for the encoder) against a straight one');
  for (const [label, job0] of cases()) {
    const job = measured({ ...job0, format: 'opus' });
    const lanes = job.layout === 2 ? 2 : 1;
    const x = instance();
    const r = new Render(x, job);
    // Everything the encoder would be given, kept (the cases are minutes).
    const got = [];
    let p;
    while ((p = r.pcm())) {
      const part = Array.from({ length: lanes }, (_, c) => p.planes[c].slice(0, p.frames));
      got.push(part);
    }
    if (r.endFrame == null) fail(`${label}: the track's end was never heard`);
    const next = straight(job, r.stopFrame == null ? null : { frame: r.stopFrame, time: r.endTime }, OPUS_RATE);
    let block = null;
    let used = 128;
    let at = 0;
    let differ = 0;
    let first = null;
    for (const part of got) {
      for (let i = 0; i < part[0].length; i++, at++) {
        if (used === 128) {
          block = next();
          used = 0;
        }
        const g = r.fadeFrom == null || at < r.fadeFrom ? 1 : Math.max(0, 1 - (at - r.fadeFrom) / (FADE * OPUS_RATE));
        for (let c = 0; c < lanes; c++) {
          let v = block[c][used];
          if (g !== 1) v = Math.fround(v * g);
          if (part[c][i] !== v && !(Number.isNaN(v) && Number.isNaN(part[c][i]))) {
            differ++;
            if (first == null) first = { frame: at, lane: c, got: part[c][i], want: v };
          }
        }
        used++;
      }
    }
    const tail = (r.frames - r.endFrame) / OPUS_RATE;
    const counts = r.counts();
    if (differ) fail(`${label}: ${differ} samples differ from the straight render at 48 kHz, the first ${JSON.stringify(first)}`);
    if (r.rate !== OPUS_RATE || r.first !== null) fail(`${label}: not the small format's render (${r.rate} Hz)`);
    if (r.seconds != null && Math.abs(r.endFrame / OPUS_RATE - r.seconds) > 1) fail(`${label}: it ends at ${(r.endFrame / OPUS_RATE).toFixed(2)} s, the core counted ${r.seconds.toFixed(2)} s`);
    if (!(tail >= 0 && tail <= TAIL_MAX + 0.1)) fail(`${label}: a tail of ${tail.toFixed(2)} s`);
    if (r.lateEnd) fail(`${label}: the end was heard after it was rendered`);
    if (counts.late || counts.missed || counts.dropped) fail(`${label}: late ${counts.late}, missed ${counts.missed}, dropped ${counts.dropped}`);
    if (r.refused) fail(`${label}: the core refused ${r.refused} parts of the request`);
    console.log(`  ${differ ? 'FAIL' : 'pass'}  ${label}: ${(r.endFrame / OPUS_RATE).toFixed(2)} s and a ${tail.toFixed(2)} s tail${r.fadeFrom != null ? ' (faded)' : ''}, ${r.frames} frames at 48 kHz, nulls`);
  }
}

// An Opus file the app exported, against a straight render of its job: it
// decodes with no warning (ffmpeg), holds exactly the frames the Worker said
// it rendered, and its samples are the straight render's, aligned to the
// sample (the best lag is 0) within what a coding error allows (a signal to
// error ratio of at least 12 dB over the whole file; 96 kbit/s stereo gives
// about 24 dB). Streamed: a three-hour file is never held whole.
async function opusFileCheck(file, { job, stop, fade }) {
  const lanes = job.layout === 2 ? 2 : 1;
  const head = fs.readFileSync(file).subarray(0, 4);
  if (head.toString('latin1') !== 'OggS') throw new Error(`${file}: not Ogg`);
  const next = straight({ ...job, format: 'opus' }, stop, OPUS_RATE);
  // The straight render a frame at a time, the tail's fade as the export
  // made it: frame i of it, with the one before and the one after.
  let block = null;
  let used = 128;
  let made = 0;
  const make = () => {
    if (used === 128) {
      block = next();
      used = 0;
    }
    const g = fade == null || made < fade ? 1 : Math.max(0, 1 - (made - fade) / (FADE * OPUS_RATE));
    const f = new Float32Array(lanes);
    for (let c = 0; c < lanes; c++) {
      const v = block[c][used];
      f[c] = g !== 1 ? Math.fround(v * g) : v;
    }
    used++;
    made++;
    return f;
  };
  let prev = new Float32Array(lanes);
  let cur = make();
  let after = make();
  // Signal and error energy, decoded frame i against straight frame i + lag.
  const lags = [-1, 0, 1];
  const sig = [0, 0, 0];
  const err = [0, 0, 0];
  // The audio alone (an exported file carries its cover too).
  const ff = spawn('ffmpeg', ['-v', 'warning', '-i', file, '-map', '0:a', '-f', 'f32le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
  let warnings = '';
  ff.stderr.on('data', (d) => { warnings += d; });
  let rest = Buffer.alloc(0);
  let decoded = 0;
  for await (const chunk of ff.stdout) {
    rest = rest.length ? Buffer.concat([rest, chunk]) : chunk;
    const n = Math.floor(rest.length / (4 * lanes));
    for (let k = 0; k < n; k++, decoded++) {
      const sets = [prev, cur, after];
      for (let c = 0; c < lanes; c++) {
        const b = rest.readFloatLE(k * 4 * lanes + 4 * c);
        for (let j = 0; j < 3; j++) {
          const a = sets[j][c];
          sig[j] += a * a;
          err[j] += (a - b) ** 2;
        }
      }
      prev = cur;
      cur = after;
      after = make();
    }
    rest = rest.subarray(n * 4 * lanes);
  }
  await new Promise((resolve) => ff.on('close', resolve));
  // CI's ffmpeg's JPEG decoder's lines about the cover are set aside, as in
  // `decodes`; any other warning stays.
  warnings = warnings.split('\n').map((l) => l.trim()).filter((l) => l && !/^\[mjpeg @ /.test(l)).join('; ');
  return { decoded, warnings, snr: { [-1]: 10 * Math.log10(sig[0] / err[0]), 0: 10 * Math.log10(sig[1] / err[1]), 1: 10 * Math.log10(sig[2] / err[2]) } };
}

async function smallFileCheck() {
  const { job, stop, fade, frames } = JSON.parse(fs.readFileSync(JOB, 'utf8'));
  console.log(`export: ${FILE} (Opus) against a straight render of its job`);
  const r = await opusFileCheck(FILE, { job, stop, fade });
  if (r.warnings) fail(`ffmpeg warned: ${r.warnings}`);
  if (frames != null && r.decoded !== frames) fail(`${r.decoded} frames decoded, the Worker said ${frames}`);
  const best = Object.entries(r.snr).sort((a, b) => b[1] - a[1])[0];
  if (best[0] !== '0') fail(`the samples line up best at a lag of ${best[0]}, not 0 (${JSON.stringify(r.snr)})`);
  if (!(r.snr[0] >= 12)) fail(`the samples are ${r.snr[0].toFixed(1)} dB over the coding error, 12 dB is the least`);
  console.log(`  ${failures ? 'FAIL' : 'pass'}  ${r.decoded} frames (${(r.decoded / OPUS_RATE / 60).toFixed(1)} min): decodes with no warning, aligned to the sample, ${r.snr[0].toFixed(1)} dB over the coding error`);
}

// ------------------------------------------------------------ the album

// A file of interleaved samples' bytes written as it comes, and again at a
// place: the Worker's sinks, on a file.
function fileSink(file) {
  const fd = fs.openSync(file, 'w');
  let at = 0;
  return {
    write(b) { fs.writeSync(fd, b, 0, b.length, at); at += b.length; },
    writeAt(p, b) { fs.writeSync(fd, b, 0, b.length, p); },
    close() { fs.closeSync(fd); },
  };
}

// A track's FLAC through `out` ({ open, write, header, close }), as the
// Worker writes one: the header (STREAMINFO not last), the tags' blocks,
// each step's bytes, the last, the finished header again.
async function flacTrack(job0, tags, picture, out) {
  const job = measured(job0);
  const r = new Render(instance(), job);
  r.tag(flacBlocks(tags, picture));
  await out.open();
  await out.write(Uint8Array.from(r.first));
  await out.write(r.blocks);
  let b;
  while ((b = r.step())) if (b.length) await out.write(Uint8Array.from(b));
  await out.write(Uint8Array.from(r.last()));
  await out.header(Uint8Array.from(r.header()));
  await out.close();
  return { render: r, info: { stop: r.stopFrame == null ? null : { frame: r.stopFrame, time: r.endTime }, fade: r.fadeFrom } };
}

// A track's Opus: the render's 48 kHz samples encoded by libopus (ffmpeg),
// its packets put in an Ogg file by js/ogg.js with the tags (the browser's
// encoder makes the packets in the app; js/export-opus.js the rest).
async function opusTrack(job0, tags, picture, out) {
  const job = measured(job0);
  const r = new Render(instance(), { ...job, format: 'opus' });
  const raw = path.join(tmp, 'track.f32');
  const fd = fs.openSync(raw, 'w');
  let p;
  while ((p = r.pcm())) {
    const f = new Float32Array(p.frames * r.lanes);
    for (let i = 0; i < p.frames; i++) for (let c = 0; c < r.lanes; c++) f[i * r.lanes + c] = p.planes[c][i];
    fs.writeSync(fd, Buffer.from(f.buffer));
  }
  fs.closeSync(fd);
  const src = path.join(tmp, 'track-src.opus');
  const made = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(OPUS_RATE), '-ac', String(r.lanes), '-i', raw, '-c:a', 'libopus', '-b:a', r.lanes === 2 ? '96k' : '64k', '-frame_duration', '20', src], { encoding: 'utf8' });
  fs.unlinkSync(raw);
  if (made.status !== 0) throw new Error(`ffmpeg would not encode: ${made.stderr}`);
  const ps = pages(new Uint8Array(fs.readFileSync(src)));
  const packets = joined(ps);
  const head = packets[0].packet;
  const preSkip = head[10] | (head[11] << 8);
  const w = new OggOpus({ channels: r.lanes, preSkip, serial: 0x2e, comments: opusComments(tags, picture) });
  await out.open();
  await out.write(w.header());
  for (const { packet } of packets.slice(2)) for (const pg of w.add(packet)) await out.write(pg);
  for (const pg of w.finish(r.frames)) await out.write(pg);
  await out.close();
  return { render: r, info: { job: { ...job, format: 'opus' }, stop: r.stopFrame == null ? null : { frame: r.stopFrame, time: r.endTime }, fade: r.fadeFrom } };
}

// What ffprobe reads of a file: its tags (keys made lower case), its
// streams, and any warning.
function probe(file) {
  const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format_tags:stream=codec_name,codec_type,width,height:stream_disposition=attached_pic:stream_tags', '-of', 'json', file], { encoding: 'utf8' });
  if (p.status !== 0) return { error: p.stderr.trim() };
  const j = JSON.parse(p.stdout);
  const tags = {};
  for (const [k, v] of Object.entries((j.format && j.format.tags) || {})) tags[k.toLowerCase()] = v;
  // Ogg keeps an audio stream's comments with the stream.
  for (const st of j.streams || []) for (const [k, v] of Object.entries(st.tags || {})) if (st.codec_type === 'audio') tags[k.toLowerCase()] = v;
  return { tags, streams: j.streams || [], warnings: p.stderr.trim() };
}

// The tags ffprobe read are the ones written; the cover an attached picture.
function tagCheck(label, file, want) {
  const p = probe(file);
  if (p.error) return fail(`${label}: ffprobe: ${p.error}`);
  const t = p.tags;
  const track = String(t.track || t.tracknumber || '');
  const total = String(t.tracktotal || t.totaltracks || (track.includes('/') ? track.split('/')[1] : ''));
  const pic = p.streams.find((st) => st.codec_type === 'video' && st.disposition && st.disposition.attached_pic === 1);
  const bad = [];
  if (t.title !== want.title) bad.push(`title ${t.title}`);
  if (t.artist !== want.artist) bad.push(`artist ${t.artist}`);
  if (t.date !== want.date) bad.push(`date ${t.date}`);
  if (t.comment !== want.code && t.description !== want.code) bad.push(`comment ${t.comment}`);
  if (want.album) {
    if (t.album !== want.album) bad.push(`album ${t.album}`);
    if (parseInt(track, 10) !== want.track || Number(total) !== want.total) bad.push(`track ${track} of ${total}`);
  } else if (t.album || track) {
    bad.push(`an album (${t.album}) or a track (${track}) on a single loop`);
  }
  if (!pic || pic.width !== 600 || pic.height !== 600) bad.push(`picture ${pic ? `${pic.width}x${pic.height}` : 'none'}`);
  if (bad.length) fail(`${label}: tags read back: ${bad.join(', ')}`);
  return !bad.length;
}

// The audio decodes with no error and no warning. The cover is a stream of
// its own, held byte for byte by `pictureKept`: CI's older ffmpeg (Ubuntu's)
// says "EOI missing" of a whole JPEG as it probes the file (before any
// `-map`), which says nothing of the file, so its JPEG decoder's lines are
// set aside here; every other line fails it.
function decodes(file) {
  const d = spawnSync('ffmpeg', ['-v', 'warning', '-i', file, '-map', '0:a', '-f', 'null', '-'], { encoding: 'utf8' });
  const said = d.stderr.split('\n').map((l) => l.trim()).filter((l) => l && !/^\[mjpeg @ /.test(l)).join('; ');
  return d.status === 0 && !said ? '' : (said || `status ${d.status}`);
}

// The cover ffmpeg finds in the file is the picture given, byte for byte.
function pictureKept(file, bytes) {
  const out = path.join(tmp, 'kept.jpg');
  const x = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-map', '0:v', '-c', 'copy', '-frames:v', '1', '-f', 'image2', out], { encoding: 'utf8' });
  if (x.status !== 0 || !fs.existsSync(out)) return `ffmpeg would not take the picture out: ${x.stderr.trim()}`;
  const got = fs.readFileSync(out);
  fs.unlinkSync(out);
  return Buffer.compare(got, Buffer.from(bytes)) === 0 ? '' : `the picture taken out is ${got.length} bytes, not the ${bytes.length} given`;
}

async function albums() {
  console.log('\nexport: an album of four, tagged, one zip and a file a track, lossless and small (item 121)');
  const need = ['ffmpeg', 'ffprobe', 'unzip'];
  const missing = need.filter((c) => !has(c));
  const libopus = !missing.includes('ffmpeg') && spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout.includes('libopus');
  if (missing.length || !libopus) {
    const why = `needs ${missing.length ? missing.join(', ') : 'ffmpeg with libopus'}`;
    if (process.env.CI) fail(`the album's checks ${why}`);
    else console.log(`  skipped: ${why}`);
    return;
  }
  // The cover's stand-in: a 600 px JPEG.
  const jpg = path.join(tmp, 'cover.jpg');
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x3d2348:s=600x600', '-frames:v', '1', jpg]);
  const picture = pictureOf(new Uint8Array(fs.readFileSync(jpg)));
  const b = picture ? picture.bytes : [];
  if (!picture || picture.width !== 600 || b[b.length - 2] !== 0xff || b[b.length - 1] !== 0xd9) fail('the cover\'s stand-in is not a whole 600 px JPEG');
  const date = new Date(2026, 10, 24);
  const day = '2026-11-24';
  const artist = 'App';
  const title = 'ฝนตก Sunday';
  const first = { ...specOf(LOOPS.shatter.code), name: 'ฝนตก 🎧' };
  const specs = [first, specOf(LOOPS.cinder.code), specOf(LOOPS.hollow.code), specOf(LOOPS.undertow.code)];
  const jobs = specs.map((s, i) => jobOf(s, { track: [2, 4], layout: i === 3 ? 1 : 2, wander: 0 }));
  for (const format of ['flac', 'opus']) {
    for (const box of ['zip', 'files']) {
      const label = `${format}, ${box === 'zip' ? 'one zip' : 'a file a track'}`;
      const dir = fs.mkdtempSync(path.join(tmp, `${format}-${box}-`));
      const zipFile = path.join(dir, `${title}.zip`);
      const zsink = box === 'zip' ? fileSink(zipFile) : null;
      const zip = zsink ? new ZipWriter(zsink, { date }) : null;
      const made = [];
      for (let i = 0; i < specs.length; i++) {
        const name = `${String(i + 1).padStart(2, '0')} ${specs[i].name}.${format}`;
        const tags = tagsOf({ loop: { name: specs[i].name, code: encodeSong(specs[i]) }, album: { title, track: i + 1, total: specs.length }, artist, date });
        let out;
        if (zip) {
          let firstBytes = null;
          out = {
            open: () => zip.begin(name),
            write: (b) => { if (!firstBytes) firstBytes = b.slice(0, 42); return zip.add(b); },
            header: (b) => zip.patch(0, firstBytes, b),
            close: () => zip.end(),
          };
        } else {
          let f;
          out = {
            open: () => { f = fileSink(path.join(dir, name)); },
            write: (b) => f.write(b),
            header: (b) => f.writeAt(0, b),
            close: () => f.close(),
          };
        }
        const done = format === 'flac' ? await flacTrack(jobs[i], tags, picture, out) : await opusTrack(jobs[i], tags, picture, out);
        made.push({ name, job: jobs[i], ...done });
      }
      let where = dir;
      if (zip) {
        await zip.finish();
        zsink.close();
        const t = spawnSync('unzip', ['-t', zipFile], { encoding: 'utf8' });
        if (t.status !== 0 || !/No errors detected/.test(t.stdout)) fail(`${label}: unzip -t: ${t.stdout.split('\n').pop()} ${t.stderr}`);
        where = path.join(dir, 'out');
        const x = spawnSync('unzip', ['-q', zipFile, '-d', where], { encoding: 'utf8' });
        if (x.status !== 0) fail(`${label}: unzip: ${x.stderr}`);
      }
      const names = fs.existsSync(where) ? fs.readdirSync(where).filter((n) => !n.endsWith('.zip')).sort() : [];
      if (names.join('|') !== made.map((m) => m.name).join('|')) fail(`${label}: the files are ${names.join(' | ')}, not "NN name.ext"`);
      let ok = 0;
      for (let i = 0; i < made.length; i++) {
        const m = made[i];
        const file = path.join(where, m.name);
        if (!fs.existsSync(file)) continue;
        const warn = decodes(file) || pictureKept(file, picture.bytes);
        if (warn) fail(`${label}, ${m.name}: ffmpeg: ${warn}`);
        const tagged = tagCheck(`${label}, ${m.name}`, file, { title: specs[i].name, artist, date: day, code: encodeSong(specs[i]), album: title, track: i + 1, total: specs.length });
        let held = false;
        if (format === 'flac') {
          const n = nullCheck(`${label}, ${m.name}`, m.job, file, m.info);
          held = !n.differ;
        } else {
          // The length to the sample and the coding error, as an app's file
          // is held; not its lag: these packets are libopus's through ffmpeg,
          // whose alignment is not the app's (on a smooth, bass-heavy loop a
          // sample either way is within its coding error). The browser's
          // encoder is held to lag 0 by `--file F.opus --job J`.
          const c = await opusFileCheck(file, m.info);
          held = c.decoded === m.render.frames && !c.warnings && c.snr[0] >= 12;
          if (!held) fail(`${label}, ${m.name}: ${c.decoded} of ${m.render.frames} frames decoded, ${c.snr[0].toFixed(1)} dB over the coding error ${c.warnings}`);
        }
        if (!warn && tagged && held) ok++;
      }
      console.log(`  ${ok === made.length ? 'pass' : 'FAIL'}  ${label}: ${ok} of ${made.length} tracks decode, carry their tags (title, album, track N/${made.length}, the app, the day, the code, the cover) and ${format === 'flac' ? 'null against their straight renders' : 'hold to their straight renders, every frame there'}${zip ? '; the zip tests clean in unzip' : ''}`);
    }
  }
  // A single loop: tagged, no album.
  const one = path.join(tmp, 'single.flac');
  const f = fileSink(one);
  const job = jobOf(first, { track: [2, 4], wander: 0 });
  const r = await flacTrack(job, tagsOf({ loop: { name: first.name, code: encodeSong(first) }, artist, date }), picture, {
    open: () => {}, write: (b) => f.write(b), header: (b) => f.writeAt(0, b), close: () => f.close(),
  });
  const warn = decodes(one) || pictureKept(one, picture.bytes);
  if (warn) fail(`a single loop: ffmpeg: ${warn}`);
  const tagged = tagCheck('a single loop', one, { title: first.name, artist, date: day, code: encodeSong(first) });
  const n = nullCheck('a single loop', job, one, r.info);
  console.log(`  ${!warn && tagged && !n.differ ? 'pass' : 'FAIL'}  a single loop's FLAC: decodes, its name, the app, the day, its code and its cover, no album; nulls`);
}

// The tempo of the loop of `seed`, as the core draws it.
function bpmOf(seed) {
  const x = instance();
  x.dl_init(RATE);
  x.dl_quality(0);
  x.dl_play_attach(0);
  x.dl_play_load(seed >>> 0, 0);
  x.dl_play_ready();
  const about = String.fromCharCode(...new Uint8Array(x.memory.buffer, x.dl_play_about_at(), x.dl_play_describe()));
  return Number(/^bpm=(.*)$/m.exec(about)[1]);
}

// Corpus loops of a minute: bytes a second, mono and stereo.
function sizes() {
  console.log(`\nexport: the sizes, ${SIZES} corpus loops of a minute (48 kHz, 24-bit, full quality, at the export's level)`);
  let s = 20261009;
  const next = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return s;
  };
  const most = { 1: 0, 2: 0 };
  const all = { 1: [], 2: [] };
  for (let i = 0; i < SIZES; i++) {
    const seed = next();
    for (const layout of [1, 2]) {
      // A minute of the loop, whatever its tempo: bars enough.
      const bars = Math.ceil(60 / bpmOf(seed) * 15);
      const file = path.join(tmp, 'size.flac');
      const out = exportTo({ seed, ask: null, mutes: [], wander: 1, salt: 0, layout, track: [2, bars] }, file);
      const bps = out.bytes / (out.render.frames / RATE);
      all[layout].push(bps);
      most[layout] = Math.max(most[layout], bps);
    }
  }
  const med = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  for (const layout of [1, 2]) {
    const name = layout === 2 ? 'stereo' : 'mono';
    const small = PLANNED_SMALL ? PLANNED_SMALL[layout] : null;
    if (small) console.log(`  ${name}: Small (Opus, a constant ${layout === 2 ? 96 : 64} kbit/s) takes ${small} bytes a second: the median lossless file is ${(med(all[layout]) / small).toFixed(1)} times that, the largest ${(most[layout] / small).toFixed(1)} times`);
    console.log(`  ${name}: median ${Math.round(med(all[layout]))} bytes a second, the most ${Math.round(most[layout])} (js/export.js plans ${PLANNED ? PLANNED[layout] : '?'}; a WAV is ${RATE * 3 * layout})`);
    if (PLANNED && most[layout] > PLANNED[layout]) fail(`${name}: a loop took ${Math.round(most[layout])} bytes a second, more than the ${PLANNED[layout]} js/export.js plans`);
  }
}

// The level (queue item 124c): every file at -14 LUFS, true peak -1 dBTP
// at most. `--level N`: N corpus loops of a minute (corpus seed 20261009),
// each exported to FLAC and to WAV after its first pass, read by ffmpeg's
// ebur128 (true peak on), and the same loop rendered as the live app plays
// it (a render ahead's reading, at -17.5 LUFS) for its loudness range;
// then two of them mono (read as two speakers: the channel on both, as
// `pan`; `-ac 2` would read 3 dB low), an album of three
// tracks (each its own trim), and a piece of 20 minutes. It holds:
//   - every file within 0.5 LU of -14, or of its budget-limited level (the
//     level its first pass found at the most trim the budget allows);
//   - every true peak at -1.0 dBTP at most, and at least 12 dB over the
//     loudness (the peak-to-loudness ratio), or, for a loop whose own ratio
//     is under 12 dB with nothing limited, no less than its own less 0.5
//     (the export does not touch those peaks; 23 of 100 corpus loops);
//   - the loudness range against the live render's (Mikey, 2026-12-01: when
//     loudness and dynamics conflict, dynamics win; the budget keeps 95% of
//     100 loops within 0.5 LU): none more than 1 LU narrower, and at most
//     one in ten more than 0.5 LU;
//   - 48000 Hz, 24 bits and the lanes asked, by ffprobe; the WAV and the
//     FLAC decode to the same samples;
//   - and it says how much of the corpus lands within 0.5 LU of -14 (the
//     export's budget is the smallest that puts 95% there), and how much
//     longer an export takes with its first pass.
// `--level-json F` keeps each loop's figures.
function ebur(file, mono = false) {
  // Mono as two speakers play it: the one channel on both, at its level
  // (ffmpeg's `-ac 2` would pan it 3 dB down to each).
  const af = `${mono ? 'pan=stereo|c0=c0|c1=c0,' : ''}ebur128=peak=true:framelog=quiet`;
  const args = ['-hide_banner', '-nostats', '-i', file, '-map', '0:a', '-af', af, '-f', 'null', '-'];
  const p = spawnSync('ffmpeg', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
  const tail = p.stderr.slice(p.stderr.lastIndexOf('Summary:'));
  const num = (k) => Number((new RegExp(`${k}:\\s+(-?[\\d.]+|-inf)`).exec(tail) || [])[1]);
  return { I: num('I'), LRA: num('LRA'), TP: num('Peak') };
}

function streamOf(file) {
  const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate,channels,bits_per_raw_sample,bits_per_sample', '-of', 'json', file], { encoding: 'utf8' });
  const st = JSON.parse(p.stdout).streams[0];
  return { rate: Number(st.sample_rate), channels: st.channels, bits: Number(st.bits_per_raw_sample) || Number(st.bits_per_sample) };
}

const samplesOf = (file) => crypto.createHash('md5').update(spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-map', '0:a', '-f', 's24le', '-'], { maxBuffer: 1 << 30 }).stdout).digest('hex');

// A job's file: its first pass timed, then the file written (FLAC or WAV).
function levelFile(job0, format, file) {
  const t0 = performance.now();
  const job = measured({ ...job0, format });
  const t1 = performance.now();
  const out = exportTo(job, file);
  const t2 = performance.now();
  const m = measureOf(job0);
  // The level the file should read: the target, or where the budget held
  // the trim, the level its first pass found there.
  const capped = m && m.capped;
  const want = capped ? m.tries[m.tries.length - 1][1] : out.x.dl_play_export_target(0);
  return { job, out, m, want, capped, first: (t1 - t0) / 1000, write: (t2 - t1) / 1000, own: out.x.dl_trim(4), trim: out.x.dl_trim(0) };
}

// The loop as the live app plays it (the trim from a render ahead), as WAV.
function liveFile(job, file) {
  const ahead = measureAhead(job);
  return exportTo({ ...job, format: 'wav', level: undefined, peak: undefined, ahead, live: true }, file);
}

function measureAhead(job) {
  return measureLive(instance(), { seed: job.seed, ask: job.ask, wander: job.wander, salt: job.salt, rate: RATE, layout: job.layout, full: true });
}

function levels(n) {
  console.log(`\nexport: the level, ${n} corpus loops of a minute, FLAC and WAV, against -14 LUFS (ffmpeg ebur128)`);
  const r = new Rng(20261009);
  const seeds = Array.from({ length: n + 3 }, () => r.seed32());
  const rows = [];
  const check = (label, f, a, mono = false) => {
    const e = ebur(f, mono);
    const want = a.want;
    const bad = [];
    if (!(Math.abs(e.I - want) <= 0.5)) bad.push(`reads ${e.I} LUFS, not within 0.5 LU of ${want.toFixed(2)}`);
    if (!(e.TP <= -1.0)) bad.push(`a true peak of ${e.TP} dBTP`);
    const own = a.m ? a.m.peak - a.m.level : 12;
    if (!(e.TP - e.I >= Math.min(12, own - 0.5))) bad.push(`a peak-to-loudness ratio of ${(e.TP - e.I).toFixed(1)} dB (its own ${own.toFixed(1)})`);
    for (const b of bad) fail(`${label}: ${b}`);
    return e;
  };
  const stream = (label, f, lanes) => {
    const st = streamOf(f);
    if (st.rate !== 48000 || st.bits !== 24 || st.channels !== lanes) fail(`${label}: ffprobe reads ${JSON.stringify(st)}`);
  };
  const narrower = [];
  let firstSum = 0;
  let writeSum = 0;
  for (let i = 0; i < n; i++) {
    const job = { seed: seeds[i], ask: null, mutes: [], wander: 0, salt: 0, layout: 2, track: [3, 60] };
    const label = `corpus #${i} (${seeds[i]})`;
    const flac = path.join(tmp, 'level.flac');
    const wav = path.join(tmp, 'level.wav');
    const live = path.join(tmp, 'live.wav');
    const a = levelFile(job, 'flac', flac);
    const b = levelFile(job, 'wav', wav);
    firstSum += a.first;
    writeSum += a.write;
    const ef = check(`${label}, FLAC`, flac, a);
    const ew = check(`${label}, WAV`, wav, b);
    stream(`${label}, FLAC`, flac, 2);
    stream(`${label}, WAV`, wav, 2);
    if (samplesOf(flac) !== samplesOf(wav)) fail(`${label}: the WAV and the FLAC decode to different samples`);
    liveFile(job, live);
    const el = ebur(live);
    if (!(ef.LRA >= el.LRA - 1)) fail(`${label}: a loudness range of ${ef.LRA} LU, ${el.LRA} live`);
    if (!(ef.LRA >= el.LRA - 0.5)) narrower.push(`#${i} ${ef.LRA} (live ${el.LRA})`);
    const m = a.m;
    const need = m ? m.peak + (m.target - m.level) - m.x.dl_play_export_target(1) : 0;
    rows.push({ i, seed: seeds[i], level: m ? m.level : null, peak: m ? m.peak : null, need, passes: m ? m.tries.length + 1 : 1, capped: a.capped, trim: a.trim, own: a.own, I: ef.I, TP: ef.TP, LRA: ef.LRA, live: el, wavI: ew.I, first: a.first, write: a.write });
    console.log(`  ${label}: ${ef.I} LUFS (${a.capped ? `held by the budget, ${a.want.toFixed(2)}` : 'the target'}), ${ef.TP} dBTP, LRA ${ef.LRA} (live ${el.LRA} at ${el.I} LUFS), trim ${a.trim.toFixed(2)} dB, the limiter asked for ${(need + (m ? m.correction : 0)).toFixed(1)} dB, ${rows[i].passes} passes; WAV ${ew.I}`);
  }
  console.log(`  ${narrower.length} of ${n} loops more than 0.5 LU narrower than live: ${narrower.join(', ') || 'none'}`);
  if (narrower.length > Math.max(1, Math.floor(n / 10))) fail(`${narrower.length} of ${n} loops more than 0.5 LU narrower than live`);
  const near = rows.filter((x) => Math.abs(x.I + 14) <= 0.5).length;
  console.log(`  ${near} of ${n} loops (${Math.round((100 * near) / n)}%) within 0.5 LU of -14; under it: ${rows.filter((x) => x.I < -14.5).map((x) => `#${x.i} ${x.I}`).join(', ') || 'none'}`);
  console.log(`  the first pass took ${firstSum.toFixed(1)} s, the files ${writeSum.toFixed(1)} s: an export takes ${((firstSum + writeSum) / writeSum).toFixed(2)} times as long`);
  // Mono, read as two speakers hear it.
  for (const i of [0, 1]) {
    const job = { seed: seeds[i], ask: null, mutes: [], wander: 0, salt: 0, layout: 1, track: [3, 60] };
    const f = path.join(tmp, 'mono.flac');
    const a = levelFile(job, 'flac', f);
    stream(`corpus #${i} mono`, f, 1);
    const e = check(`corpus #${i} mono, on two speakers`, f, a, true);
    console.log(`  corpus #${i} mono: ${e.I} LUFS on two speakers (${a.capped ? `held, ${a.want.toFixed(2)}` : 'the target'}), ${e.TP} dBTP`);
  }
  // An album of three tracks, each its own trim.
  const album = [n, n + 1, n + 2].map((k) => seeds[k]);
  const trims = album.map((seed, k) => {
    const job = { seed, ask: null, mutes: [], wander: 0, salt: 0, layout: 2, track: [3, 40] };
    const f = path.join(tmp, `album${k}.flac`);
    const a = levelFile(job, 'flac', f);
    const e = check(`the album's track ${k + 1}`, f, a);
    console.log(`  the album's track ${k + 1} (${seed}): ${e.I} LUFS, ${e.TP} dBTP, trim ${a.trim.toFixed(2)} dB`);
    return a.trim;
  });
  if (new Set(trims.map((t) => t.toFixed(3))).size !== trims.length) fail(`the album's tracks share a trim: ${trims.join(', ')}`);
  // A piece of 20 minutes: its first pass measures it whole (under 30).
  const endless = specOf(LOOPS.endless.code);
  const job = jobOf(endless, { track: [3, 1200], wander: 1 });
  for (const format of ['flac', 'wav']) {
    const f = path.join(tmp, `long.${format}`);
    const a = levelFile(job, format, f);
    stream(`20 minutes, ${format}`, f, 2);
    const e = check(`20 minutes, ${format}`, f, a);
    // (The WAV takes the FLAC's first pass: the same render.)
    const first = format === 'flac' ? `; the first pass ${a.first.toFixed(1)} s (${a.m ? a.m.tries.length + 1 : 1} passes), the file ${a.write.toFixed(1)} s` : '';
    console.log(`  a piece of 20 minutes, ${format.toUpperCase()}: ${e.I} LUFS (${a.capped ? `held, ${a.want.toFixed(2)}` : 'the target'}), ${e.TP} dBTP, LRA ${e.LRA}${first}`);
  }
  if (LEVEL_JSON) fs.writeFileSync(LEVEL_JSON, JSON.stringify(rows, null, 1));
}

// H hours to a file, memory sampled every ten minutes of audio.
function long() {
  console.log(`\nexport: ${HOURS} hours of Endless exported, stereo, memory sampled every ten minutes of audio`);
  const endless = specOf(LOOPS.endless.code);
  const job = jobOf(endless, { track: [2, Math.ceil((HOURS * 3600) / ((60 / endless.bpm / 4) * 16))] });
  const file = path.join(tmp, 'long.flac');
  const samples = [];
  const t0 = process.hrtime.bigint();
  const out = exportTo(job, file, (frames, x) => {
    if (global.gc) global.gc();
    const m = process.memoryUsage();
    samples.push({ minutes: frames / RATE / 60, rss: m.rss, heap: m.heapUsed, wasm: x.memory.buffer.byteLength });
  });
  const took = Number(process.hrtime.bigint() - t0) / 1e9;
  const mb = (b) => (b / 1e6).toFixed(1);
  for (const s of samples) console.log(`  ${s.minutes.toFixed(0).padStart(4)} min: rss ${mb(s.rss)} MB, heap ${mb(s.heap)} MB, the core ${mb(s.wasm)} MB`);
  const later = samples.slice(1);
  const first = samples[1] || samples[0];
  const rss = Math.max(...later.map((s) => s.rss));
  const wasm = new Set(samples.map((s) => s.wasm));
  console.log(`  ${(out.render.frames / RATE / 3600).toFixed(2)} hours, a ${mb(out.bytes)} MB file, in ${(took / 60).toFixed(1)} min (${(out.render.frames / RATE / took).toFixed(1)}x real time)`);
  if (wasm.size !== 1) fail(`the core's memory moved: ${[...wasm].join(', ')}`);
  if (rss > first.rss * 1.1 + 8e6) fail(`memory grew: ${mb(first.rss)} MB to ${mb(rss)} MB`);
  const si = streaminfo(file);
  if (si.total !== out.render.frames) fail(`the header says ${si.total} frames, ${out.render.frames} rendered`);
  if (DECODER === 'flac') {
    const t = spawnSync('flac', ['-s', '-t', file], { encoding: 'utf8' });
    if (t.status !== 0) fail(`the long file does not decode: ${t.stderr}`);
    else console.log('  it decodes (flac -t: every frame and the MD5)');
  }
}

// An exported file against a straight render of its job: the job as the
// page sent it to the export's Worker, with where the Worker stopped the
// core and where the tail's fade began (its `done` message), as
// tools/export-long.mjs writes them.
function fileCheck() {
  const { job, stop, fade } = JSON.parse(fs.readFileSync(JOB, 'utf8'));
  console.log(`export: ${FILE} against a straight render of its job`);
  const n = nullCheck(path.basename(FILE), job, FILE, { stop, fade });
  console.log(`  ${n.differ ? 'FAIL' : 'pass'}  ${n.frames} frames (${(n.frames / RATE / 60).toFixed(1)} min): it decodes and nulls`);
}

try {
  if (!DECODER && !(FILE && FILE.endsWith('.opus'))) throw new Error('no reference decoder: install flac (or ffmpeg)');
  if (FILE && JOB && FILE.endsWith('.opus')) await smallFileCheck();
  else if (FILE && JOB) fileCheck();
  else if (ALBUM_ONLY) await albums();
  else if (LEVEL > 0) levels(LEVEL);
  else {
    nulls();
    smallNulls();
    await albums();
    if (SIZES > 0) sizes();
    if (HOURS > 0) long();
  }
} catch (e) {
  console.error(e.stack || e.message);
  failures++;
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(failures ? `\nexport: ${failures} failures` : '\nexport: every check passed');
process.exit(failures ? 1 : 0);
