// The render ahead's thread (queue item 124b). It has its own instance of
// the core (js/dlplayer.wasm), never the one that plays and never on the
// audio thread. For each loop the page asks about, it plays the loop's first
// seconds with the trim off and reads the meter (js/export-render.js's
// `measure`). The page hands the reading to the core that plays, which sets
// the loop's trim from it (js/level.js).
//
// Messages in: { type: 'measure', bytes, job } (job: `measure`'s, with
// its `id`; the core's bytes in the first only). Out:
// { type: 'measured', id, seed, level, peak, took } or { type: 'failed',
// id, seed, message }. The Android app's native core answers the same
// (android/native/src/ahead.rs). One job at a time, in order; each in a fresh instance, so no
// loop's state carries into the next.

import { measure } from './export-render.js';

let module = null;

self.onmessage = async (e) => {
  const m = e.data;
  if (!m || m.type !== 'measure') return;
  const seed = m.job.seed >>> 0;
  const id = m.job.id;
  try {
    const started = performance.now();
    if (!module) module = await WebAssembly.compile(m.bytes);
    const x = (await WebAssembly.instantiate(module, {})).exports;
    const { level, peak } = measure(x, m.job);
    self.postMessage({ type: 'measured', id, seed, level, peak, took: performance.now() - started });
  } catch (err) {
    self.postMessage({ type: 'failed', id, seed, message: String((err && err.message) || err) });
  }
};
