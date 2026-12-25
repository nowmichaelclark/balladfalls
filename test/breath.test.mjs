// breathTempo on the page (queue item 146): a loop whose tempo leans in and
// relaxes keeps one time everywhere. The page's own sum (`stepsBetween` in
// js/gen.js, which the clock, the rail, the switch to Lite and the MIDI file
// read) is held to the times the core that plays reports, step by step; the
// MIDI file's tempo map to that sum; and a steady loop's file to its one
// tempo, as before. No browser: Node runs the modules.
// Run with:  node test/breath.test.mjs

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { newSpec, render, stepsBetween } from '../js/gen.js';
import { patternToMidi } from '../js/midi.js';
import { PlayerEngine } from '../js/player.js';

let failures = 0;
function check(label, condition, detail = '') {
  console.log(`  ${condition ? 'pass' : 'FAIL'}  ${label} ${condition ? '' : detail}`);
  if (!condition) failures++;
}

const module = new WebAssembly.Module(fs.readFileSync(fileURLToPath(new URL('../js/dlplayer.wasm', import.meta.url))));
const RATE = 44100;
const QUANTUM = 128;
const STEP = 0;
const BREATH = 90; // the pin's number (js/pins.js)
// Corpus 20261009's #97, #72 and #56.
const SEEDS = [1307469331, 1895632900, 550269749];

// The steps the core plays, [step from the load, time], for `seconds`.
function played(seed, option, seconds) {
  const { exports: x } = new WebAssembly.Instance(module, {});
  x.dl_init(RATE);
  x.dl_quality(0);
  x.dl_play_attach(0);
  x.dl_play_pin(BREATH, option);
  x.dl_play_load(seed, 0);
  x.dl_play_ready();
  const out = [];
  for (let frame = 0; frame < seconds * RATE; frame += QUANTUM) {
    x.dl_play_process(frame);
    const n = x.dl_play_events();
    const ev = new Float64Array(x.memory.buffer, x.dl_play_event_at(), 4 * n);
    for (let i = 0; i < n; i++) if (ev[4 * i + 1] === STEP) out.push([ev[4 * i + 3], ev[4 * i]]);
  }
  return out;
}

// The tempo events of a MIDI file's first track, [tick, microseconds a beat],
// and the tick it ends on.
async function tempos(blob) {
  const b = new Uint8Array(await blob.arrayBuffer());
  let at = 14 + 8;
  let tick = 0;
  const vlq = () => { let n = 0; let c; do { c = b[at++]; n = n * 128 + (c & 127); } while (c & 128); return n; };
  const out = [];
  for (;;) {
    tick += vlq();
    at += 1; // 0xff: the first track holds meta events alone
    const type = b[at++];
    const n = vlq();
    if (type === 0x51) out.push([tick, b[at] * 65536 + b[at + 1] * 256 + b[at + 2]]);
    at += n;
    if (type === 0x2f) return { out, end: tick };
  }
}

for (const seed of SEEDS) {
  for (const [option, word, lean] of [[0, 'today', 0], [1, 'gentle', 0.02], [2, 'deep', 0.04]]) {
    const loop = render(newSpec(seed, `breathTempo=${word}`));
    const sd = 60 / loop.spec.bpm / 4;
    console.log(`\n${loop.spec.name}, ${word}`);
    check('leans as its option says', loop.breath === lean, `${loop.breath}`);

    const steps = played(seed, option, 45);
    const [k0, t0] = steps[0];
    const worst = Math.max(...steps.map(([k, t]) => Math.abs(t - t0 - stepsBetween(loop, k0, k) * sd)));
    check(`the page's time of a step is the player's (${steps.length} steps)`, steps.length > 100 && worst < 1e-6, `${worst} s off`);
    const early = Math.max(...steps.map(([k]) => (k - stepsBetween(loop, 0, k)) * sd));
    check(lean ? 'its steps move' : 'its steps are even', lean ? early > 0.05 : early === 0, `${early} s`);

    // The page's player: the clock, the rail and the switch to Lite ask it.
    const p = Object.create(PlayerEngine.prototype);
    Object.assign(p, { spec: loop.spec, base: loop, decided: { time: 7, number: 9, step: 9 } });
    check('the player counts seconds with it', Math.abs(p.secondsBetween(3, 90) - stepsBetween(loop, 3, 90) * sd) < 1e-9);
    check('and says when a later step falls', Math.abs(p.timeOfStep(30) - 7 - p.secondsBetween(9, 40)) < 1e-9);

    const repeats = 4;
    const { out, end } = await tempos(patternToMidi(loop, { repeats }));
    check('the MIDI file ends on its last step', end === loop.totalSteps * repeats * 120, `${end}`);
    if (!lean) {
      check('the MIDI file has one tempo', out.length === 1 && out[0][0] === 0 && out[0][1] === Math.round(6e7 / loop.spec.bpm));
      continue;
    }
    // Each beat's start by the file, against the page's.
    let t = 0;
    let off = 0;
    for (let i = 1; i < out.length; i++) {
      t += ((out[i][0] - out[i - 1][0]) / 480) * (out[i - 1][1] / 1e6);
      off = Math.max(off, Math.abs(t - stepsBetween(loop, 0, out[i][0] / 120) * sd));
    }
    check(`the MIDI file keeps the player's time (${out.length} tempos)`, out.length === (loop.totalSteps * repeats) / 4 && off < 0.001, `${off} s off`);
  }
}

console.log(failures ? `\n${failures} failing.\n` : '\nAll pass.\n');
process.exit(failures ? 1 : 0);
