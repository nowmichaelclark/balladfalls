// The render ahead (queue item 124b): every loop at one level. The core
// sets each loop's trim from its notes at once. This measures the loop's
// first seconds in a second core (js/level-worker.js) and hands the reading
// to the core that plays (`playMeasured`). A reading that comes before the
// loop starts sets its trim from its first step. One that comes later moves
// the trim there once, at half a dB a second at most.
//
// It measures the loop the page loads or changes to, and the armed loop
// (the one that plays when the track ends) while this one plays. A loop the
// core made itself is measured at its Loop event. The readings are kept by
// seed, and sent again when that loop starts. A Worker that will not start
// leaves every loop on its notes' level, as before.

import { fetchCore } from './core.js';
import { moduleWorkerUrl } from './worker-blob.js';
import { askOf } from './request.js';

// The seconds a render ahead plays: data/loudness.txt's `ahead`.
export const AHEAD = 20;
// Readings kept, and jobs waiting at most (the oldest go first).
const KEPT = 16;
const WAITING = 2;

export class Levels {
  // `send(seed, level, peak)` hands a reading to the core that plays.
  // `app` is true in the Android app (its Worker loads its imports through
  // the page).
  constructor(send, { app = false } = {}) {
    this.send = send;
    this.app = app;
    this.worker = null;
    this.failed = false;
    this.busy = false;
    this.queue = [];
    // Readings by loop (its seed and all it asks), and the latest by seed;
    // the jobs asked and not yet read, and the one being read.
    this.kept = new Map();
    this.latest = new Map();
    this.asked = new Set();
    this.current = null;
    this.sentBytes = false;
    // For Diagnostics: the readings made and the last one's time.
    this.made = 0;
    this.took = null;
  }

  // Measure the loop of `spec`, as the core plays it (`how`: { wander,
  // salt, rate, layout, full }). A loop measured already is sent again.
  measure(spec, how) {
    if (!spec || this.failed) return;
    const seed = spec.seed >>> 0;
    const ask = askOf(spec);
    const job = { seed, ask, wander: how.wander || 0, salt: how.salt || 0, rate: how.rate, layout: how.layout, full: how.full, seconds: AHEAD };
    // A loop is its seed and all that it asks, as it plays.
    const key = JSON.stringify(job);
    const kept = this.kept.get(key);
    if (kept) {
      this.latest.set(seed, kept);
      this.send(seed, kept.level, kept.peak);
      return;
    }
    if (this.asked.has(key)) return;
    this.asked.add(key);
    this.queue.push({ key, job });
    while (this.queue.length > WAITING) this.asked.delete(this.queue.shift().key);
    this._next();
  }

  // A loop started (its Loop event): send its reading again, if there is
  // one, for the core that plays it now.
  started(seed) {
    const kept = this.latest.get(seed >>> 0);
    if (kept) this.send(seed >>> 0, kept.level, kept.peak);
  }

  async _next() {
    if (this.busy || !this.queue.length || this.failed) return;
    this.busy = true;
    const { key, job } = this.queue.shift();
    this.current = key;
    try {
      const worker = await this._worker();
      // The core's bytes go once: the Worker keeps its module.
      const bytes = this.sentBytes ? null : await fetchCore();
      this.sentBytes = true;
      worker.postMessage({ type: 'measure', bytes, job });
    } catch (err) {
      this._fail(err);
    }
  }

  async _worker() {
    if (this.worker) return this.worker;
    const address = new URL('./level-worker.js', import.meta.url).href;
    const url = this.app ? await moduleWorkerUrl(address) : address;
    const worker = new Worker(url, { type: 'module' });
    worker.onmessage = (e) => this._receive(e.data);
    worker.onerror = (e) => {
      e.preventDefault?.();
      this._fail(e);
    };
    this.worker = worker;
    return worker;
  }

  _receive(m) {
    this.busy = false;
    const key = this.current;
    this.current = null;
    this.asked.delete(key);
    if (m.type === 'measured' && Number.isFinite(m.level) && Number.isFinite(m.peak)) {
      const reading = { level: m.level, peak: m.peak };
      this.kept.set(key, reading);
      this.latest.set(m.seed >>> 0, reading);
      while (this.kept.size > KEPT) this.kept.delete(this.kept.keys().next().value);
      while (this.latest.size > KEPT) this.latest.delete(this.latest.keys().next().value);
      this.made++;
      this.took = m.took;
      this.send(m.seed >>> 0, m.level, m.peak);
    }
    this._next();
  }

  // The Worker would not start or died: every loop stays on its notes'
  // level.
  _fail(err) {
    console.error(`level worker: ${(err && err.message) || err || 'would not start'}`);
    this.failed = true;
    this.busy = false;
    this.queue = [];
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }
}
