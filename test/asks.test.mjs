// The three asks make the same calls (the known issue "The export drops an
// asked journey", K2). The page hands the core what a loop asks for in three
// places: `ask` in js/gen.js (the record and the notes), in js/worklet.js
// (the core that plays) and in js/export-render.js (the export). Each must
// make the same calls with the same values in the same order, or an export
// (or a record) is of another loop than the one that plays.
//
//   - A core that records each call takes every ask below from each of the
//     three. The three lists of calls must be the same.
//   - On the real core, a long piece asked to wander (seed 20261009,
//     `length: 128, journey: 'wander'`, the issue's case) is the same loop
//     after the worklet's ask and after the export's.
//
// Needs only the committed js/dlplayer.wasm.

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const { ask: genAsk } = await import('../js/gen.js');
const { ask: exportAsk } = await import('../js/export-render.js');
const { askOf, askFor, readRequest } = await import('../js/request.js');
const { newSpec } = await import('../js/gen.js');

// The worklet module, with the few globals an AudioWorkletGlobalScope gives
// it stubbed (as test/worklet.test.mjs does).
const processors = [];
globalThis.sampleRate = 44100;
globalThis.currentFrame = 0;
globalThis.AudioWorkletProcessor = class {
  constructor() { this.port = { postMessage: () => {}, onmessage: null }; }
};
globalThis.registerProcessor = (name, cls) => { processors.push(cls); };
await import('../js/worklet.js');
const bytes = fs.readFileSync(fileURLToPath(new URL('../js/dlplayer.wasm', import.meta.url)));
const worklet = new processors[0]({ numberOfOutputs: 1, processorOptions: { bytes, quality: 'full' } });

let failures = 0;
const check = (label, ok, detail = '') => {
  console.log(ok ? `  pass  ${label}` : `  FAIL  ${label} ${detail}`);
  if (!ok) failures++;
};

// A core that keeps each `dl_play_*` call and its values, and takes all.
function recorder() {
  const calls = [];
  const core = new Proxy({}, {
    get: (_, name) => (...args) => { calls.push(`${String(name)}(${args.join(',')})`); return 1; },
  });
  return { core, calls };
}

// The calls that each ask makes of `a`.
function callsOf(a) {
  const g = recorder();
  genAsk(a, g.core);
  const w = recorder();
  const saved = worklet.core;
  worklet.core = w.core;
  try { worklet.ask(a, false); } finally { worklet.core = saved; }
  const e = recorder();
  exportAsk(e.core, a);
  return { gen: g.calls, worklet: w.calls, export: e.calls };
}

// The asks: one with every part, the issue's case, a few requests read as
// the page reads them, and fresh loops.
const every = {
  version: 2,
  vibes: [[0, 0.5], [3, null]],
  tempo: [70, 90],
  pins: [[1, 2], [4, 7]],
  theme: 12345,
  length: 128,
  journey: 2,
  keys: 5,
  scales: 3,
  styles: 9,
  voices: [1, 0, 6, 0, 2],
  layers: [0, 1, 0, 2, 0],
  seeds: [[0, 99, true], [3, 7, false]],
  tone: [0.2, 0.4, 0.6],
  bpm: 84,
};
const asks = {
  'every part': every,
  'the issue: 128 bars, a wander': askFor(readRequest({ length: 128, journey: 'wander' })),
  'an arc': askFor(readRequest({ length: 64, journey: 'arc' })),
  'endless': askFor(readRequest({ length: 'endless' })),
  'nothing asked': askFor(readRequest({})),
  'a fresh loop': askOf(newSpec(20261009)),
  'a fresh loop, asked to wander': askOf(newSpec(20261009, { length: 128, journey: 'wander' })),
};
for (const [label, a] of Object.entries(asks)) {
  const c = callsOf(a);
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  check(`${label}: the worklet and the export make the same calls`, same(c.worklet, c.export),
    `\n        worklet: ${c.worklet.join(' ')}\n        export:  ${c.export.join(' ')}`);
  check(`${label}: the worklet and the generator make the same calls`, same(c.worklet, c.gen),
    `\n        worklet: ${c.worklet.join(' ')}\n        gen:     ${c.gen.join(' ')}`);
}
check('the ask with every part sends the journey', callsOf(every).worklet.includes('dl_play_journey(2)'));

// On the real core: what the player says of the issue's loop after each ask,
// and its section marks (`dl_play_marks`: the description alone does not
// show a journey).
const exporter = (await WebAssembly.instantiate(await WebAssembly.compile(bytes), {})).exports;
exporter.dl_init(44100);
exporter.dl_quality(0);
exporter.dl_play_attach(0);
function heard(core, seed, a, send) {
  core.dl_play_stop();
  send(a);
  core.dl_play_load(seed >>> 0, 0);
  core.dl_play_ready();
  const n = core.dl_play_describe();
  const about = String.fromCharCode(...new Uint8Array(core.memory.buffer, core.dl_play_about_at(), n));
  const m = core.dl_play_marks(0, 1e6, 0);
  const marks = Array.from(new Float64Array(core.memory.buffer, core.dl_play_marks_at(), m * 8)).join(',');
  core.dl_play_stop();
  return `${about}\nmarks: ${marks}`;
}
const wander = askFor(readRequest({ length: 128, journey: 'wander' }));
const played = heard(worklet.core, 20261009, wander, (a) => worklet.ask(a));
const exported = heard(exporter, 20261009, wander, (a) => exportAsk(exporter, a));
check('seed 20261009, 128 bars, a wander: the export is the loop that plays', played === exported,
  `\n        played:   ${played.slice(0, 200)}\n        exported: ${exported.slice(0, 200)}`);
const plain = heard(exporter, 20261009, askFor(readRequest({ length: 128 })), (a) => exportAsk(exporter, a));
check('seed 20261009, 128 bars: a wander is not the plain piece', exported !== plain);

if (failures) {
  console.log(`\n${failures} failing`);
  process.exit(1);
}
console.log('\nall passing');
