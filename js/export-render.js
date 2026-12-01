// The audio export's render: its own instance of the core makes a loop or a
// piece into a file, a chunk at a time.
//
// Two users share this file:
// - The export's Worker (js/export-worker.js) writes each chunk's bytes
//   straight to the file.
// - tools/export.mjs checks in Node that the file is the core's render, and
//   that memory stays flat. It decodes the file and nulls it against a
//   straight render of the same loop.
// It touches nothing but the instance that it gets: no DOM, no file, no
// timer.
//
// What is exported is what plays:
// - the record's seed, request and edits, asked of the core the same way
//   the page asks the core that plays (`askOf`: the same calls in the same
//   order as js/worklet.js's `ask`);
// - its mutes, the wander and the play's salt;
// - the track length: a time to the second with its fade in and fade out,
//   as the Track length view set it, or a finite piece whole.
// The track plays to its end as the app plays it. Then the core stops
// deciding, and what it started rings out (the tail) before the file ends.
// With the fade out, the tail starts from silence.
//
// The export always uses full quality (the six-comb mix), whatever "lighter
// on processor" says. The export is not in real time, so it can use the
// better mix (for Mikey's ears). It is stereo unless the Mono switch is on.
//
// The job's `format` is one of three, all rendered at 48 kHz (queue item
// 124c: what video and the upload sites take, and Opus's own rate, so
// nothing is resampled):
// - 'flac' (the default, lossless): 24-bit, the core's own FLAC writer.
//   `step` gives the file's next bytes.
// - 'wav' (lossless too): 24-bit PCM, the same samples by the core's rule
//   (`quantize`). `step` gives the file's next bytes. A file over 4 GB
//   (about four hours) becomes RF64 when it is finished (`wavHeader`).
// - 'opus' (the small one): `pcm` gives each chunk's samples for the
//   browser's encoder (js/export-opus.js).
// The track, its end and its tail are the same in all three.
//
// The level (queue item 124c; Mikey, 2026-12-01): a file plays at the
// export's own target, -14 LUFS, louder than live playback. The export
// measures the piece first (`measureExport`: the same render, its first 30
// minutes at most, written nowhere), then writes it with one exact trim
// from that reading (the job's `level` and `peak`, `dl_play_export`).
//
// Tags: `tag(blocks)` puts FLAC metadata blocks after STREAMINFO (the
// comments and the cover, from js/tags.js). STREAMINFO is then no longer the
// last block, in the first header and in the finished one. The samples and
// the frames are the same with or without the tags.

import { notLast } from './tags.js';

// The lossless file's format: video's rate, and the depth the upload sites
// ask for (queue item 124c).
export const RATE = 48000;
export const BITS = 24;
// The small format's rate: what Opus takes, and what a browser's own
// encoder is given.
export const OPUS_RATE = 48000;
// The first pass: the piece plays this many dB down (`dl_play_trim_at`), so
// the limiter never acts and the meter reads the music as it is; and it
// measures this many seconds at most (a piece over half an hour, its first
// half hour).
export const UNDER = -12;
export const MEASURE_MOST = 1800;
// A WAV file's header: RIFF, a JUNK chunk that becomes ds64 if the file
// grows past 4 GB (EBU Tech 3306, RF64), fmt and data's own header.
export const WAV_HEAD = 80;
// Frames a chunk: the most `dl_play_render` makes in stereo in one call.
// Well under the player's lookahead (a quarter of a second), so the track's
// end is always heard of before a chunk renders past it.
export const CHUNK = 2048;
// The tail: what was started rings out until it has been quiet (under QUIET,
// about -72 dBFS) for QUIET_FOR seconds, and for at least TAIL_MIN; a tail
// still sounding at TAIL_MAX - FADE fades to nothing over FADE (a drone held
// past the end). For Mikey's ears.
export const TAIL_MIN = 1;
export const TAIL_MAX = 12;
export const FADE = 2;
export const QUIET = 10 ** (-72 / 20);
export const QUIET_FOR = 0.5;
// A track that somehow never ends is ended anyway this far past what was
// expected (with the tail's fade): a file never grows without bound.
const OVERRUN = 1.25;
const OVERRUN_MIN = 60;

// The player's lead-in before a loop's first step (`player::START`).
const START = 0.05;
// The player's event kinds (`Kind::ALL`): the track's end is 6.
const END = 6;
const EVENTS_MAX = 256;

const text = (x, at, length) => String.fromCharCode(...new Uint8Array(x.memory.buffer, at, length));

// Hand the core what a loop asks for (js/worklet.js's `ask`, call for call;
// test/asks.test.mjs holds the three asks to the same calls).
// Returns how many parts it refused.
export function ask(x, a) {
  let refused = 0;
  const take = (ok) => { if (!ok) refused++; };
  if (!a) return 0;
  if (a.version != null) take(x.dl_play_version(a.version));
  for (const [i, w] of a.vibes || []) take(w == null ? x.dl_play_vibe(i) : x.dl_play_weight(i, w));
  if (a.tempo) take(x.dl_play_ask_tempo(a.tempo[0], a.tempo[1]));
  for (const [i, v] of a.pins || []) take(x.dl_play_pin(i, v));
  if (a.theme != null) x.dl_play_theme(a.theme >>> 0);
  if (a.length != null) take(x.dl_play_length(a.length === 'endless' ? Infinity : a.length));
  if (a.journey) take(x.dl_play_journey(a.journey));
  if (a.keys) take(x.dl_play_keys(a.keys));
  if (a.scales) take(x.dl_play_scales(a.scales));
  if (a.styles) take(x.dl_play_styles(a.styles));
  (a.voices || []).forEach((mask, layer) => { if (mask) take(x.dl_play_voices(layer, mask)); });
  (a.layers || []).forEach((state, layer) => { if (state) take(x.dl_play_layer(layer, state)); });
  for (const [layer, seed, rolled] of a.seeds || []) take(x.dl_play_seed(layer, seed >>> 0, rolled ? 1 : 0));
  (a.tone || []).forEach((v, which) => take(x.dl_play_edit_tone(which, v)));
  if (a.bpm != null) take(x.dl_play_edit_bpm(a.bpm));
  return refused;
}

// Start an instance as the export plays: `job` is
//   { seed, ask, mutes: [5 booleans], wander, salt, layout: 1 | 2,
//     track: [kind, count], format: 'flac' | 'opus' }
// (the core's kinds, `Track::of`: 1 whole passes, 2 bars, 3 seconds, with
// the fades' bits; never on and on)
// in the order the page starts the core that plays (js/player.js's
// `_begin`: the wander and its salt, the loop, then the mutes and the
// track), and the loop made at once (`dl_play_ready`: an export has no
// deadline). Returns { refused, seconds }: the parts of the request the core
// refused, and how long the track plays, as the core counts it.
// The rate a job is rendered at.
export const rateOf = (job) => (job.format === 'opus' ? OPUS_RATE : RATE);

// A WAV file's header for `bytes` bytes of 24-bit samples, `lanes` lanes at
// `rate` Hz: a RIFF file, or RF64 where the sizes do not fit 32 bits (its
// ds64 chunk where the JUNK chunk was, so the header keeps its length).
export function wavHeader(rate, lanes, bytes) {
  const h = new Uint8Array(WAV_HEAD);
  const v = new DataView(h.buffer);
  const tag = (at, s) => { for (let i = 0; i < 4; i++) h[at + i] = s.charCodeAt(i); };
  // The data and the pad byte an odd count takes.
  const riff = WAV_HEAD - 8 + bytes + (bytes & 1);
  const big = riff > 0xffffffff;
  const u64 = (at, n) => { v.setUint32(at, n % 2 ** 32, true); v.setUint32(at + 4, Math.floor(n / 2 ** 32), true); };
  tag(0, big ? 'RF64' : 'RIFF');
  v.setUint32(4, big ? 0xffffffff : riff, true);
  tag(8, 'WAVE');
  tag(12, big ? 'ds64' : 'JUNK');
  v.setUint32(16, 28, true);
  if (big) {
    u64(20, riff);
    u64(28, bytes);
    u64(36, bytes / (3 * lanes));
  }
  tag(48, 'fmt ');
  v.setUint32(52, 16, true);
  v.setUint16(56, 1, true);
  v.setUint16(58, lanes, true);
  v.setUint32(60, rate, true);
  v.setUint32(64, rate * lanes * 3, true);
  v.setUint16(68, lanes * 3, true);
  v.setUint16(70, 24, true);
  tag(72, 'data');
  v.setUint32(76, big ? 0xffffffff : bytes, true);
  return h;
}

// A sample as a 24-bit integer, by the core's one rule (`flac::quantize`:
// scaled by 2^23, rounded halves away from zero, held to the range; a NaN
// is 0), so a WAV holds the FLAC's very samples.
const FULL = 2 ** 23;
export function quantize24(sample) {
  const v = sample * FULL;
  const r = v < 0 ? v - 0.5 : v + 0.5;
  return Math.trunc(Math.min(FULL - 1, Math.max(-FULL, r))) || 0;
}

export function begin(x, job) {
  const rate = rateOf(job);
  x.dl_init(rate);
  if (!x.dl_quality(1)) throw new Error(`no mix at ${rate} Hz`);
  if (job.layout === 2 && !x.dl_layout(2)) throw new Error('no stereo render');
  x.dl_play_attach(1);
  // The first pass plays under the limiter; the file, at its one trim.
  if (job.under) x.dl_play_trim_at(UNDER);
  else if (Number.isFinite(job.level) && Number.isFinite(job.peak)) x.dl_play_export(job.level, job.peak);
  // A render ahead's reading, as the page sends the core that plays (the
  // live level, for tools/export.mjs to hold the file's dynamics to).
  else if (job.ahead) x.dl_play_measured(job.seed >>> 0, job.ahead.level, job.ahead.peak);
  x.dl_play_wander(job.wander || 0);
  x.dl_play_wander_salt((job.salt || 0) >>> 0);
  const refused = ask(x, job.ask);
  x.dl_play_load(job.seed >>> 0, 0);
  (job.mutes || []).forEach((m, i) => x.dl_play_mute(i, m ? 1 : 0));
  const [kind, count] = job.track;
  if (!((kind & 3) >= 1) || !x.dl_play_track(kind >>> 0, count >>> 0)) throw new Error(`no such track: ${job.track}`);
  x.dl_play_ready();
  // A time's track ends on its second on the core's clock; a count of
  // passes or bars on its step.
  const at = x.dl_play_track_at();
  const end = x.dl_play_track_end();
  const about = text(x, x.dl_play_about_at(), x.dl_play_describe());
  const bpm = Number((/^bpm=(.*)$/m.exec(about) || [])[1]);
  const seconds = at >= 0 ? at : end >= 0 && bpm > 0 ? end * (60 / bpm / 4) : null;
  return { refused, seconds };
}

// The export's render, a chunk at a time. In 'flac' it goes into the core's
// FLAC encoder: the bytes each step gives are the file's next bytes, written
// by the caller before the next step (they sit in the instance's memory). In
// 'opus' `pcm()` gives the chunk's samples instead, for the browser's
// encoder. Memory is the instance's own and a few views: the same for a
// minute or three hours.
export class Render {
  constructor(x, job) {
    this.x = x;
    this.format = job.measure ? 'measure' : job.format === 'opus' || job.format === 'wav' ? job.format : 'flac';
    this.rate = rateOf(job);
    const { refused, seconds } = begin(x, job);
    this.refused = refused;
    // How long the track plays, as the core counts it; the file is that and
    // its tail.
    this.seconds = seconds;
    this.lanes = x.dl_outputs();
    if (this.format === 'flac') {
      const head = x.dl_flac_start(RATE, this.lanes, BITS);
      if (head < 0) throw new Error('the FLAC writer refused the format');
      this.first = this.bytes(head);
    } else if (this.format === 'wav') {
      this.first = wavHeader(this.rate, this.lanes, 0);
      this.wav = new Uint8Array(CHUNK * this.lanes * 3);
    } else {
      this.first = null;
    }
    this.frames = 0;
    // The frame the track ends at (from its End event), when the core
    // stopped deciding, and how long the output has been quiet since.
    this.endFrame = null;
    this.endTime = null;
    this.stopFrame = null;
    this.quietFrames = 0;
    this.fadeFrom = null;
    this.finished = false;
    this.owed = false;
    this.lateEnd = 0;
    const most = Math.max(this.seconds == null ? 0 : this.seconds * OVERRUN, (this.seconds || 0) + OVERRUN_MIN);
    this.limit = Math.ceil(most * this.rate);
    this.views = null;
  }

  // The bytes the encoder's last call gave, as a view (valid until the next
  // call).
  bytes(n) {
    if (n < 0) throw new Error('the FLAC writer refused a chunk');
    return new Uint8Array(this.x.memory.buffer, this.x.dl_flac_out(), n);
  }

  // The frames the file will hold, as far as is known: the track and the
  // longest tail. For progress.
  get expectedFrames() {
    if (this.endFrame != null) return this.endFrame + TAIL_MAX * this.rate;
    return this.seconds == null ? null : Math.ceil((this.seconds + TAIL_MAX) * this.rate);
  }

  // The track's end, heard as the core decides it (an End event, up to the
  // player's lookahead before it sounds): notes from there on are dropped,
  // the core stops deciding, and what was started rings out.
  watch() {
    const x = this.x;
    const n = x.dl_play_events();
    if (!n || this.endFrame != null) return;
    const f = new Float64Array(x.memory.buffer, x.dl_play_event_at(), 4 * Math.min(n, EVENTS_MAX));
    for (let i = 0; i < Math.min(n, EVENTS_MAX); i++) {
      if (f[4 * i + 1] !== END) continue;
      this.stopAt(f[4 * i]);
      return;
    }
  }

  stopAt(time) {
    const x = this.x;
    x.dl_cancel_from(time);
    x.dl_play_stop();
    // The time as the core gave it (a straight render stops the same way),
    // and the frame it falls on.
    this.endTime = time;
    this.endFrame = Math.round(time * this.rate);
    // The frames rendered when it stopped (before the next chunk).
    this.stopFrame = this.frames;
    // Should never be: the end heard after it was rendered.
    if (this.endFrame < this.frames) this.lateEnd++;
  }

  // Render the next chunk, with the tail's rules, into `planes` (a view a
  // lane, valid until the next call). Returns how many frames of it are in
  // the file, or -1 once the file is finished. In 'flac' the planes are the
  // FLAC writer's input; in 'opus' they are the core's own output.
  chunk() {
    // The track's end heard in the last chunk's events (in 'opus', the
    // samples were the core's own buffer until now).
    if (this.owed) {
      this.owed = false;
      if (!this.finished) this.watch();
    }
    if (this.finished) return -1;
    const x = this.x;
    const rate = this.rate;
    // Past the limit with no end heard: end it here, with the tail's fade.
    if (this.endFrame == null && this.frames >= this.limit) this.stopAt(this.frames / rate);
    const at = x.dl_play_render(CHUNK);
    if (!at) throw new Error('the core would not render');
    const lanes = this.lanes;
    // Views made once: nothing allocates after the core starts, so its
    // memory never grows and the buffers never move.
    if (!this.views || this.views.at !== at) {
      const buffer = x.memory.buffer;
      const runs = [0, 1].map((c) => new Float32Array(buffer, at + c * CHUNK * 4, CHUNK));
      if (this.format === 'flac') {
        const input = x.dl_flac_input();
        this.views = { at, runs, input: [0, 1].map((c) => new Float32Array(buffer, input + c * 4096 * 4, 4096)) };
      } else {
        this.views = { at, runs, input: runs };
      }
    }
    const input = this.views.input;
    let peak = 0;
    for (let c = 0; c < lanes; c++) {
      const run = this.views.runs[c];
      const to = input[c];
      if (to === run) {
        for (let i = 0; i < CHUNK; i++) {
          const v = run[i];
          const a = v < 0 ? -v : v;
          if (a > peak) peak = a;
        }
        continue;
      }
      for (let i = 0; i < CHUNK; i++) {
        const v = run[i];
        to[i] = v;
        const a = v < 0 ? -v : v;
        if (a > peak) peak = a;
      }
    }
    let frames = CHUNK;
    // The tail.
    if (this.endFrame != null) {
      const from = this.frames;
      const since = from - this.endFrame;
      if (since >= 0) this.quietFrames = peak < QUIET ? this.quietFrames + CHUNK : 0;
      if (this.fadeFrom == null && since >= (TAIL_MAX - FADE) * rate) this.fadeFrom = from;
      const span = FADE * rate;
      if (this.fadeFrom != null) {
        for (let i = 0; i < CHUNK; i++) {
          const g = Math.max(0, 1 - (from + i - this.fadeFrom) / span);
          for (let c = 0; c < lanes; c++) input[c][i] *= g;
        }
        frames = Math.min(CHUNK, Math.max(0, this.fadeFrom + span - from));
      }
      const quietLongEnough = since + CHUNK >= TAIL_MIN * rate && this.quietFrames >= QUIET_FOR * rate;
      if (quietLongEnough || (this.fadeFrom != null && from + CHUNK >= this.fadeFrom + span)) this.finished = true;
    }
    this.planes = input;
    return frames;
  }

  // The chunk's frames are in the file: count them, and hear where the track
  // ends before the next chunk is rendered (events the chunk made).
  taken(frames) {
    this.frames += frames;
    if (this.format === 'flac' || this.format === 'wav') {
      if (!this.finished) this.watch();
    } else {
      this.owed = true;
    }
  }

  // 'flac': render the next chunk and encode it. Returns the bytes to append
  // (a view, possibly empty), or null once the file is finished (then `last`
  // holds the final bytes and `header()` the finished header).
  step() {
    const frames = this.chunk();
    if (frames < 0) return null;
    const out = this.format === 'wav' ? this.wavBytes(frames) : this.bytes(this.x.dl_flac_write(frames));
    this.taken(frames);
    return out;
  }

  // 'wav': the chunk's `frames` frames as 24-bit samples, little-endian,
  // the lanes interleaved (a view, valid until the next call).
  wavBytes(frames) {
    const out = this.wav;
    const lanes = this.lanes;
    let at = 0;
    for (let i = 0; i < frames; i++) {
      for (let c = 0; c < lanes; c++) {
        const q = quantize24(this.planes[c][i]);
        out[at] = q & 0xff;
        out[at + 1] = (q >> 8) & 0xff;
        out[at + 2] = (q >> 16) & 0xff;
        at += 3;
      }
    }
    return out.subarray(0, at);
  }

  // The first pass (`measureExport`): render the next chunk, written
  // nowhere. False once the piece is done.
  play() {
    const frames = this.chunk();
    if (frames < 0) return false;
    this.taken(frames);
    return true;
  }

  // 'opus': render the next chunk. Returns { planes, frames } (the samples
  // of each lane, valid until `pcm` is called again; `frames` of them are
  // the file's), or null once the file is finished.
  pcm() {
    const frames = this.chunk();
    if (frames < 0) return null;
    this.taken(frames);
    return { planes: this.planes, frames };
  }

  // The last frame's bytes, once `step` has returned its last.
  last() {
    // A WAV's odd count of bytes takes a pad byte.
    if (this.format === 'wav') return new Uint8Array((this.frames * this.lanes * 3) & 1);
    return this.bytes(this.x.dl_flac_finish());
  }

  // FLAC metadata blocks to follow STREAMINFO, before the first
  // step: `first` becomes the header with STREAMINFO not the last block, and
  // `blocks` the bytes to write after it.
  tag(blocks) {
    if (this.format !== 'flac' || !blocks || !blocks.length) return;
    this.first = notLast(this.first);
    this.blocks = blocks;
  }

  // The finished header (42 bytes: the length and the MD5), to write over
  // the file's first bytes.
  header() {
    if (this.format === 'wav') return wavHeader(this.rate, this.lanes, this.frames * this.lanes * 3);
    const h = new Uint8Array(this.x.memory.buffer, this.x.dl_flac_header(), 42);
    return this.blocks ? notLast(h) : h;
  }

  // The late, missed and dropped notes the core counted while rendering.
  counts() {
    const x = this.x;
    return { late: x.dl_late(), missed: x.dl_missed(), dropped: x.dl_dropped() };
  }
}

// The export's first pass (queue item 124c): the job's piece, as the file
// will play it, written nowhere, a chunk a `step()` (false once done, so
// the caller can pace it and hear Cancel). `make()` gives a fresh instance
// of the core for each render. Then `reading()` is the job's `level` and
// `peak`: the trim that puts the file at the export's target.
//
// 1. The piece plays `UNDER` dB down, its first MEASURE_MOST seconds at
//    most: its integrated loudness (LUFS, a mono render's as two speakers
//    hear it) and its true peak (dBTP) at no trim, with nothing limited.
// 2. Where the trim takes the peak over the limiter's ceiling, the limiter
//    takes some loudness off too (a dB or more where it takes 4 to 6 dB off
//    the peaks). So the piece's first LOSS_SECONDS play again at the trim,
//    through the limiter, and the trim is moved by what they lost: up to
//    LOSS_PASSES times, the later moves by a secant, and it stops within
//    LOSS_NEAR LU, or where the budget holds the trim. A piece the limiter
//    leaves alone needs no second pass.
export const LOSS_SECONDS = 60;
export const LOSS_PASSES = 3;
export const LOSS_NEAR = 0.15;
// The first move: the limiter takes about a third of each dB more of trim
// back (measured on corpus loops limited 3 to 6 dB), so the first move is
// half as much again as what was lost.
const LOSS_FIRST = 1.5;

export class Measure {
  constructor(make, job) {
    this.make = make;
    this.job = job;
    this.speakers = job.layout === 2 ? 0 : 10 * Math.log10(2);
    this.most = Math.ceil(MEASURE_MOST * RATE);
    this.window = Math.ceil(LOSS_SECONDS * RATE);
    // The first pass's readings; the window's loudness at no trim; the
    // correction (dB on the trim) and the passes made: [correction, file's
    // loudness] each.
    this.level = null;
    this.peak = null;
    this.windowLevel = null;
    this.correction = 0;
    this.tries = [];
    this.target = null;
    this.capped = false;
    this.done = false;
    // Frames rendered in the passes before this one, for progress.
    this.before = 0;
    this.open({ ...job, measure: true, under: true }, this.most);
  }

  open(job, most) {
    this.x = this.make();
    this.render = new Render(this.x, job);
    this.limit = most;
  }

  get frames() {
    return this.before + this.render.frames;
  }

  // The first pass and one second pass, as far as is known.
  get expectedFrames() {
    const e = this.render.expectedFrames;
    if (e == null) return null;
    if (this.level != null) return this.before + Math.min(e, this.limit);
    return Math.min(e, this.most) + Math.min(e, this.window);
  }

  step() {
    if (this.done) return false;
    const r = this.render;
    if (r.frames < this.limit && r.play()) {
      if (this.level == null && this.windowLevel == null && r.frames >= this.window) this.windowLevel = this.x.dl_meter(2) - UNDER + this.speakers;
      return true;
    }
    this.before += r.frames;
    this.next();
    return !this.done;
  }

  // A pass ended: read it, and start the next or stop.
  next() {
    const x = this.x;
    const loud = x.dl_meter(2) + this.speakers;
    if (this.level == null) {
      this.level = loud - UNDER;
      this.peak = x.dl_meter(3) - UNDER;
      if (this.windowLevel == null) this.windowLevel = this.level;
      this.target = x.dl_play_export_target(0);
      // Nothing limited at the trim it asks for: exact as it is.
      const trim = this.target - this.level;
      if (!(Number.isFinite(this.level) && Number.isFinite(this.peak)) || this.peak + trim <= x.dl_play_export_target(1)) {
        this.done = true;
        return;
      }
      this.second();
      return;
    }
    // The file's loudness at this trim: the piece's, less what the
    // limiter took off the window.
    const trim = x.dl_trim(3);
    const file = this.level - this.windowLevel + loud;
    this.tries.push([this.correction, file]);
    // The budget holds the trim (it took less than asked): no more to gain.
    this.capped = trim < this.target - this.level + this.correction - 1e-6;
    const off = this.target - file;
    if (Math.abs(off) <= LOSS_NEAR || (this.capped && off > 0)) {
      this.done = true;
      return;
    }
    const n = this.tries.length;
    if (n >= 2) {
      const [c1, f1] = this.tries[n - 2];
      const [c2, f2] = this.tries[n - 1];
      const slope = f2 - f1 !== 0 ? (c2 - c1) / (f2 - f1) : 1;
      this.correction = c2 + off * Math.min(4, Math.max(1, slope));
    } else {
      this.correction += off * LOSS_FIRST;
    }
    if (n >= LOSS_PASSES) {
      this.done = true;
      return;
    }
    this.second();
  }

  second() {
    this.open({ ...this.job, measure: true, ...this.reading() }, Math.min(this.window, this.most));
  }

  // The job's `level` and `peak`: the piece's, the level moved by the
  // correction (a lower level asks the core for more trim).
  reading() {
    return { level: this.level - this.correction, peak: this.peak };
  }
}

// A render ahead (queue item 124b): this instance plays some seconds of a
// loop (`dl_play_ahead_seconds`: more on Lite) with the trim off, as the
// core that plays will play them (the same ask, wander and salt, rate,
// layout and quality), and reads its meter: its first seconds, or where its
// late floor comes in soon, from there. `m` is { seed, ask, wander, salt,
// rate, layout, full }. Returns
// { level, peak }: the integrated loudness (LUFS) and the true peak (dBTP)
// at no trim, for the core that plays (`dl_play_measured`). A mono render's
// loudness is read as two speakers hear it: its one channel, 3 dB up.
export function measure(x, m) {
  x.dl_init(m.rate);
  if (!x.dl_quality(m.full ? 1 : 0)) throw new Error(`no mix at ${m.rate} Hz`);
  if (m.layout === 2 && !x.dl_layout(2)) throw new Error('no stereo render');
  x.dl_play_attach(m.full ? 1 : 0);
  x.dl_play_trim(1);
  x.dl_play_wander(m.wander || 0);
  x.dl_play_wander_salt((m.salt || 0) >>> 0);
  ask(x, m.ask);
  x.dl_play_load(m.seed >>> 0, 0);
  x.dl_play_ready();
  const play = (seconds) => {
    for (let left = Math.ceil(seconds * m.rate); left > 0; left -= CHUNK) {
      if (!x.dl_play_render(Math.min(CHUNK, left))) throw new Error('the core would not render');
    }
  };
  // A late floor that comes in soon is waited for: the seconds measured
  // are the open loop's (`dl_play_ahead_from`; the lead-in, START, first).
  const from = x.dl_play_ahead_from();
  if (from > 0) play(START + from);
  x.dl_meter_reset();
  play(x.dl_play_ahead_seconds());
  const speakers = m.layout === 2 ? 0 : 10 * Math.log10(2);
  return { level: x.dl_meter(2) + speakers, peak: x.dl_meter(3) };
}
