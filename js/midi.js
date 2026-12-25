// Standard MIDI File writer, format 1.
//
// This is the escape hatch: the notes themselves can go into a DAW, a
// Volca, an MPC, or anything with a MIDI in. It is written by hand, because
// the part of the spec that it needs is about eighty bytes of structure.

import { stepsBetween } from './gen.js';

const PPQ = 480;

function varLen(n) {
  const bytes = [n & 0x7f];
  n >>= 7;
  while (n > 0) {
    bytes.unshift((n & 0x7f) | 0x80);
    n >>= 7;
  }
  return bytes;
}

function str(s) {
  return Array.from(s, (c) => c.charCodeAt(0));
}

// A meta event's text (for example, the loop's name as the track's name): its
// UTF-8 bytes after their length, so a Thai or emoji name arrives whole.
const utf8 = new TextEncoder();
function metaText(type, text) {
  const b = [...utf8.encode(String(text || ''))];
  return [0xff, type, ...varLen(b.length), ...b];
}

function u32(n) {
  return [(n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function u16(n) {
  return [(n >> 8) & 255, n & 255];
}

function chunk(id, data) {
  return [...str(id), ...u32(data.length), ...data];
}

// General MIDI percussion map, so the drum track lands on the right pads
// in more or less any sampler.
const GM_DRUMS = {
  kick: 36,
  softkick: 35,
  snare: 38,
  rim: 37,
  clap: 39,
  hat: 42,
  ohat: 46,
  shaker: 70,
  // The hand kit, on the nearest pads General MIDI has: congas for the
  // frame drum's low note and tap, the tambourine for the zils.
  frame: 64,
  tap: 62,
  jingle: 54,
  ojingle: 54,
};

function buildTrack(name, notes, channel, extraHeadEvents = []) {
  // notes: [{tick, dur, midi, vel}]
  const evts = [...extraHeadEvents];
  evts.push({ tick: 0, bytes: metaText(0x03, name) });
  for (const n of notes) {
    const vel = Math.max(1, Math.min(127, Math.round(n.vel * 127)));
    evts.push({ tick: n.tick, bytes: [0x90 | channel, n.midi & 127, vel], order: 1 });
    evts.push({ tick: n.tick + Math.max(10, n.dur), bytes: [0x80 | channel, n.midi & 127, 0], order: 0 });
  }
  evts.sort((a, b) => a.tick - b.tick || (a.order ?? 2) - (b.order ?? 2));

  const data = [];
  let last = 0;
  for (const e of evts) {
    data.push(...varLen(Math.max(0, e.tick - last)), ...e.bytes);
    last = e.tick;
  }
  data.push(0x00, 0xff, 0x2f, 0x00);
  return chunk('MTrk', data);
}

// numerator, denominator as a power of two, clocks per click, 32nds per beat
function timeSignature(stepsPerBar) {
  if (stepsPerBar === 12) return [6, 3, 24, 8];   // 6/8
  if (stepsPerBar === 20) return [5, 2, 24, 8];   // 5/4
  if (stepsPerBar === 14) return [7, 3, 24, 8];   // 7/8
  return [4, 2, 24, 8];                            // 4/4
}

// The tempo as the file's events, [tick, microseconds a beat]: one for a
// steady loop. A loop with breathTempo leans ahead and settles, so it has
// one on each beat, with that beat's own length. The notes stay on the grid,
// and the file keeps the player's time.
function tempoMap(pattern, steps) {
  const beat = 60000000 / pattern.spec.bpm;
  if (!pattern.breath) return [[0, Math.round(beat)]];
  const out = [];
  for (let s = 0; s < steps; s += 4) out.push([s * (PPQ / 4), Math.round((beat * stepsBetween(pattern, s, s + 4)) / 4)]);
  return out;
}

// `code`: the loop's code, written as a text event beside its name (the
// audio files' COMMENT), so the file says how to play it again.
export function patternToMidi(pattern, { repeats = 1, code = '' } = {}) {
  const spec = pattern.spec;
  const ticksPerStep = PPQ / 4;
  const loopTicks = pattern.totalSteps * ticksPerStep;
  const swingTicks = Math.round(spec.swing * ticksPerStep);
  const at = (step) => step * ticksPerStep + (step % 2 === 1 ? swingTicks : 0);

  const [[, first], ...later] = tempoMap(pattern, pattern.totalSteps * repeats);
  const tempo = (us) => [0xff, 0x51, 0x03, (us >> 16) & 255, (us >> 8) & 255, us & 255];
  let last = 0;
  const changes = later.flatMap(([tick, us]) => {
    const e = [...varLen(tick - last), ...tempo(us)];
    last = tick;
    return e;
  });
  const tempoTrack = chunk('MTrk', [
    ...varLen(0), ...tempo(first),
    ...varLen(0), 0xff, 0x58, 0x04, ...timeSignature(spec.stepsPerBar || 16),
    ...varLen(0), ...metaText(0x03, spec.name),
    ...(code ? [...varLen(0), ...metaText(0x01, code)] : []),
    ...changes,
    ...varLen(loopTicks * repeats - last), 0xff, 0x2f, 0x00,
  ]);

  const totalTicks = loopTicks * repeats;

  // Expand each layer on its OWN cycle.
  //
  // The old version offset every layer by the pattern length, which is only
  // right when all the cycles match. Under polymeter, or the short
  // fragments undertow uses, a layer with a five-bar cycle inside
  // a four-bar loop ran past the end and collided with the next repeat,
  // while a one-bar fragment simply never repeated. The export did not
  // match what you heard, which for a file whose whole job is to leave the
  // browser is the worst kind of wrong.
  const expand = (layer, emit) => {
    const cycle = (pattern.cycles && pattern.cycles[layer]) || pattern.totalSteps;
    const cycleTicks = Math.max(1, cycle * ticksPerStep);
    const out = [];
    for (let off = 0; off < totalTicks; off += cycleTicks) {
      for (const e of pattern.tracks[layer]) {
        if (!e.vel) continue;
        const tick = off + at(e.step);
        if (tick >= totalTicks) continue;
        emit(out, e, tick);
      }
    }
    return out;
  };

  // Two hits on the same pitch at the same tick is malformed: the second
  // note-on retriggers a note that is already sounding and the pairing of
  // ons to offs stops meaning anything. Rolls generate these by design.
  const dedupe = (notes) => {
    const seen = new Set();
    return notes.filter((n) => {
      const k = `${n.tick}:${n.midi}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const drums = dedupe(expand('drums', (out, e, tick) => {
    const midi = GM_DRUMS[e.inst];
    if (!midi) return;
    // Rolls sit between the steps; without their offset a burst of eight
    // collapses onto four ticks and half of it vanishes in the dedupe.
    const micro = Math.round((e.micro || 0) * ticksPerStep);
    out.push({ tick: tick + micro, dur: 30, midi, vel: e.vel });
  }));

  const bass = dedupe(expand('bass', (out, e, tick) => {
    out.push({ tick, dur: e.dur * ticksPerStep, midi: e.midi, vel: e.vel });
  }));

  const chords = dedupe(expand('chords', (out, e, tick) => {
    for (const n of e.notes) {
      out.push({ tick, dur: e.dur * ticksPerStep, midi: n, vel: e.vel });
    }
  }));

  const melody = dedupe(expand('melody', (out, e, tick) => {
    out.push({ tick, dur: e.dur * ticksPerStep, midi: e.midi, vel: e.vel });
  }));

  const texture = dedupe(expand('texture', (out, e, tick) => {
    if (!e.notes || !e.notes.length) return;
    for (const n of e.notes) {
      out.push({ tick, dur: e.dur * ticksPerStep, midi: n, vel: e.vel });
    }
  }));

  const tracks = [
    tempoTrack,
    buildTrack('Drums', drums, 9),
    buildTrack('Bass', bass, 0, [{ tick: 0, bytes: [0xc0, 38] }]),
    buildTrack('Keys', chords, 1, [{ tick: 0, bytes: [0xc1, 4] }]),
    buildTrack('Melody', melody, 2, [{ tick: 0, bytes: [0xc2, 80] }]),
    buildTrack('Air', texture, 3, [{ tick: 0, bytes: [0xc3, 89] }]),
  ];

  const header = chunk('MThd', [...u16(1), ...u16(tracks.length), ...u16(PPQ)]);
  const bytes = new Uint8Array([...header, ...tracks.flat()]);
  return new Blob([bytes], { type: 'audio/midi' });
}
