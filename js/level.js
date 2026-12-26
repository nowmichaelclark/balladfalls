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
// seed, and sent again when that loop starts.
//
// It also measures the loop that Next would play, while this one plays
// (`expect`, known issue K5), so that loop starts at its measured level. That
// reading is only kept: the core gets it just before the loop is asked for
// (`offer`). A Worker that will not start
// leaves every loop on its notes' level, as before.
//
// In the Android app (item 124d) the core is native, and so is the second
// core: the page's port is the native bridge's (js/native.js, `measurer`),
// with no module to send. A job's answer names its job, and one that never
// comes (a page gone in between) is given up after `GIVE_UP` ms.

import { fetchCore } from './core.js';
import { askOf } from './request.js';

// Readings kept, and jobs waiting at most (the oldest go first).
const KEPT = 16;
const WAITING = 2;
// The longest a job's answer is waited for: Lite's minute on the slowest
// phone, at the background's priority, with room to spare.
const GIVE_UP = 180000;

export class Levels {
  // `send(seed, level, peak)` hands a reading to the core that plays.
  // `port`, if given, makes the second core's port in place of a Worker:
  // the Android app's native one (js/native.js).
  constructor(send, port = null) {
    this.send = send;
    this.port = port;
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
    // The job of the loop that Next would play, while it waits. It goes
    // after the others.
    this.ahead = null;
    this.sentBytes = false;
    // The jobs' numbers, and the timer that gives up on the one being read.
    this.id = 0;
    this.timer = null;
    // For Diagnostics: the readings made and the last one's time.
    this.made = 0;
    this.took = null;
  }

  // Measure the loop of `spec`, as the core plays it (`how`: { wander,
  // salt, rate, layout, full }). A loop measured already is sent again.
  measure(spec, how) {
    if (!spec || this.failed) return;
    if (this.offer(spec, how)) return;
    const { key, job } = this._job(spec, how);
    if (this.ahead && this.ahead.key === key) this.ahead = null;
    if (this.asked.has(key)) return;
    this.asked.add(key);
    // A loop is asked for that this job is not for: let the job go.
    if (this.current && this.current.key !== key && !this.asked.has(this.current.key)) this._abandon();
    if (this.current && this.current.key === key) return;
    this.queue.push({ key, job });
    while (this.queue.length > WAITING) this.asked.delete(this.queue.shift().key);
    this._next();
  }

  // Send the core the reading of `spec`'s loop, if there is one. Return
  // whether there is.
  offer(spec, how) {
    const { key, job } = this._job(spec, how);
    const kept = this.kept.get(key);
    if (!kept) return false;
    this.latest.set(job.seed, kept);
    this.send(job.seed, kept.level, kept.peak);
    return true;
  }

  // Measure the loop that Next would play, after all others, and only keep
  // its reading. A later call replaces an earlier one that still waits. Null
  // drops it.
  expect(spec, how) {
    this.ahead = null;
    if (!spec || this.failed) return;
    const { key, job } = this._job(spec, how);
    if (this.kept.has(key) || this.asked.has(key) || (this.current && this.current.key === key)) return;
    this.ahead = { key, job };
    // A job for an expected loop that Next would not play now.
    if (this.current && !this.asked.has(this.current.key)) this._abandon();
    this._next();
  }

  // A loop is its seed and all that it asks, as it plays.
  _job(spec, how) {
    const job = { seed: spec.seed >>> 0, ask: askOf(spec), wander: how.wander || 0, salt: how.salt || 0, rate: how.rate, layout: how.layout, full: how.full };
    return { key: JSON.stringify(job), job };
  }

  // Stop the job being read. A render can't be stopped from outside, so its
  // Worker goes, and the next job starts a new one. The Android app's port
  // is the bridge's only one, so there the job runs to its end.
  _abandon() {
    if (this.port || !this.worker) return;
    clearTimeout(this.timer);
    this.worker.onmessage = null;
    this.worker.onerror = null;
    this.worker.terminate();
    this.worker = null;
    this.sentBytes = false;
    this.busy = false;
    this.current = null;
  }

  // A loop started (its Loop event): send its reading again, if there is
  // one, for the core that plays it now.
  started(seed) {
    const kept = this.latest.get(seed >>> 0);
    if (kept) this.send(seed >>> 0, kept.level, kept.peak);
  }

  async _next() {
    if (this.busy || !(this.queue.length || this.ahead) || this.failed) return;
    this.busy = true;
    const { key, job } = this.queue.shift() || this.ahead;
    if (this.ahead && this.ahead.key === key) this.ahead = null;
    const id = ++this.id;
    this.current = { key, id };
    try {
      const worker = await this._worker();
      // The core's bytes go once: the Worker keeps its module. The native
      // core needs none.
      const bytes = this.sentBytes || this.port ? null : await fetchCore();
      // Let go while it waited here (`_abandon`).
      if (!this.current || this.current.id !== id) return;
      this.sentBytes = true;
      this.timer = setTimeout(() => this._receive({ type: 'lost', id }), GIVE_UP);
      worker.postMessage({ type: 'measure', bytes, job: { ...job, id } });
    } catch (err) {
      if (this.current && this.current.id === id) this._fail(err);
    }
  }

  async _worker() {
    if (this.worker) return this.worker;
    if (this.port) {
      const port = this.port();
      port.onmessage = (e) => this._receive(e.data);
      this.worker = port;
      return port;
    }
    const address = new URL('./level-worker.js', import.meta.url).href;
    const worker = new Worker(address, { type: 'module' });
    worker.onmessage = (e) => this._receive(e.data);
    worker.onerror = (e) => {
      e.preventDefault?.();
      this._fail(e);
    };
    this.worker = worker;
    return worker;
  }

  _receive(m) {
    // An answer to a job given up on, or to another page's: not this one's.
    if (!m || !this.current || (m.id !== undefined && m.id !== this.current.id)) return;
    clearTimeout(this.timer);
    this.busy = false;
    const { key } = this.current;
    this.current = null;
    const wanted = this.asked.delete(key);
    if (m.type === 'measured' && Number.isFinite(m.level) && Number.isFinite(m.peak)) {
      const reading = { level: m.level, peak: m.peak };
      this.kept.set(key, reading);
      if (wanted) this.latest.set(m.seed >>> 0, reading);
      while (this.kept.size > KEPT) this.kept.delete(this.kept.keys().next().value);
      while (this.latest.size > KEPT) this.latest.delete(this.latest.keys().next().value);
      this.made++;
      this.took = m.took;
      if (wanted) this.send(m.seed >>> 0, m.level, m.peak);
    }
    this._next();
  }

  // The Worker would not start or died: every loop stays on its notes'
  // level.
  _fail(err) {
    console.error(`level worker: ${(err && err.message) || err || 'would not start'}`);
    this.failed = true;
    this.busy = false;
    clearTimeout(this.timer);
    this.queue = [];
    this.ahead = null;
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }
}
