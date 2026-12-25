// How a loop starts in the app: at its measured level, or on the guess from
// its notes (item 124b's trim, known issue K5). It drives the real page in
// headless Chromium and reads the trim from the core that plays.
//
// Run with:  node tools/start-level.mjs [--throttle 5] [--n 5] [--wait 3] [--lite] [--paths first,next,pick,library,album] [--json FILE]
//
//   first     Play on a fresh page
//   next      Next, `--wait` seconds after the last loop is at its level
//   pick      a vibe changed, then Next `--wait` seconds later
//   library   a saved loop opened from the Library
//   album     Next inside an album
//
// A start a line:
//
//   guess    the trim that the loop started with, less the trim that it
//            settled at, in dB: over 0 is too loud. 0: it started right
//   reading  seconds from the loop's start to its measured level
//   right    seconds from the start until the trim is within 0.5 dB
//
// `--throttle F` slows the page's main thread F times (CDP), and the second
// core's render F times: js/level-worker.js is served with a wait after each
// render. The audio thread is not slowed. A phone is not measured.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n\nimport')[0].replace(/^\/\/ ?/gm, ''));
  process.exit(0);
}
const opt = (name, dflt) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : dflt);
const throttle = Number(opt('--throttle', 5));
const n = Number(opt('--n', 5));
const wait = Number(opt('--wait', 3));
const lite = argv.includes('--lite');
const paths = opt('--paths', 'first,next,pick,library,album').split(',');
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.join(ROOT, name === '/' ? 'index.html' : name);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404).end(); return; }
  let body = fs.readFileSync(file);
  if (name === '/js/level-worker.js' && throttle > 1) {
    const line = 'const { level, peak } = measure(x, m.job);';
    const text = body.toString();
    if (!text.includes(line)) throw new Error('js/level-worker.js changed: the throttle has no place');
    body = text.replace(line, `${line} const until = started + (performance.now() - started) * ${throttle}; while (performance.now() < until);`);
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
});
await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
const url = `http://127.0.0.1:${server.address().port}/`;

// In the page: find the port of the core that plays, ask it for its trim
// ten times a second, and keep each loop's start.
function watch(isLite) {
  const S = { starts: [], port: null };
  window.__starts = S;
  try {
    const k = 'driftloom.prefs.v1';
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), lite: isLite, view: 'now' }));
  } catch { /* no storage */ }
  const post = MessagePort.prototype.postMessage;
  MessagePort.prototype.postMessage = function (m, ...rest) {
    if (m && String(m.type).startsWith('play') && S.port !== this) {
      S.port = this;
      this.addEventListener('message', (e) => hear(e.data));
    }
    return post.call(this, m, ...rest);
  };
  const LOOP = 4; // KIND.loop (js/player.js)
  function hear(m) {
    const now = performance.now();
    if (m.type === 'events') {
      const ev = m.events || [];
      for (let i = 0; i < ev.length; i += 4) if (ev[i + 1] === LOOP) S.starts.push({ seed: ev[i + 2], at: now, trims: [] });
    } else if (m.type === 'pong' && m.id === 'start-level' && m.loudness) {
      const [db, , measured, aim] = m.loudness.trim;
      const s = S.starts[S.starts.length - 1];
      if (s) s.trims.push([(now - s.at) / 1000, db, aim, Number.isFinite(measured)]);
    }
  }
  setInterval(() => { if (S.port) post.call(S.port, { type: 'ping', id: 'start-level' }); }, 100);
}

const SEED_LIBRARY = `(async () => {
  const g = await import('/js/gen.js');
  const store = await import('/js/storage.js');
  const ids = [];
  for (let i = 0; i <= ${n}; i++) ids.push(store.save(g.newSpec(1000 + i * 7919)).id);
  store.ensureAlbums();
  store.setAlbumIds(store.createAlbum('Start level').id, ids);
})()`;

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

async function open() {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  await page.addInitScript(watch, lite);
  await page.goto(url);
  await page.waitForTimeout(1500);
  if (throttle > 1) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: throttle });
  return page;
}

// Wait until start number `k` is at its measured level, and read it.
async function settled(page, k) {
  for (let i = 0; i < 250; i++) {
    const s = await page.evaluate((j) => window.__starts.starts[j] || null, k);
    const last = s && s.trims[s.trims.length - 1];
    if (last && last[0] > 2.5 && last[3] && Math.abs(last[1] - last[2]) < 0.005) {
      const aim = last[2];
      const guessed = s.trims.findLast((t) => !t[3] && t[0] > 1.3);
      const reading = s.trims.find((t) => t[3])[0];
      return {
        seed: s.seed,
        // The first second is the change's crossfade: the aim is then the old loop's.
        guess: guessed ? guessed[2] - aim : reading > 0.35 ? NaN : 0,
        reading,
        right: (s.trims.findLast((t) => Math.abs(t[1] - aim) > 0.5) || [0])[0],
        trim: aim,
      };
    }
    await sleep(100);
  }
  throw new Error('no measured level in 25 seconds');
}

const RUNS = {
  async first() {
    const out = [];
    for (let i = 0; i < n; i++) {
      const page = await open();
      await page.click('#playBtn');
      out.push(await settled(page, 0));
      await page.context().close();
    }
    return out;
  },
  async next(change) {
    const page = await open();
    await page.click('#playBtn');
    await settled(page, 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      if (change) await change(page, i);
      await sleep(wait * 1000);
      const k = await page.evaluate(() => window.__starts.starts.length);
      await page.evaluate(() => document.querySelector('#nextBtn').click());
      out.push(await settled(page, k));
    }
    await page.context().close();
    return out;
  },
  pick() {
    return RUNS.next(async (page, i) => {
      if (!(await page.evaluate(() => !document.querySelector('#viewVibes').hidden))) {
        await page.evaluate(() => { document.querySelector('#vibesBtn').click(); });
        await sleep(300);
        await page.evaluate(() => { document.querySelector('#picksList .pk-line-mood .pk-val').click(); });
        await sleep(300);
      }
      await page.evaluate((j) => { [...document.querySelectorAll('#vibesList button')].filter((b) => b.offsetParent)[2 + 3 * j].click(); }, i);
    });
  },
  async album() {
    const page = await open();
    await page.evaluate(SEED_LIBRARY);
    const press = async (selector) => { await page.locator(selector).first().click(); await sleep(500); };
    await press('#libraryBtn');
    await press('[data-tab="albums"]');
    await press('#libPane .lrow.album:has-text("Start level") .lrow-main');
    await press('#libPane .lrow .lrow-main');
    await settled(page, 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      await sleep(wait * 1000);
      const k = await page.evaluate(() => window.__starts.starts.length);
      await page.evaluate(() => document.querySelector('#nextBtn').click());
      out.push(await settled(page, k));
    }
    await page.context().close();
    return out;
  },
  async library() {
    const page = await open();
    await page.evaluate(SEED_LIBRARY);
    await page.click('#playBtn');
    await settled(page, 0);
    await page.evaluate(() => { document.querySelector('#libraryBtn').click(); });
    await sleep(500);
    await page.evaluate(() => { document.querySelector('[data-tab="loops"]').click(); });
    await sleep(500);
    const out = [];
    for (let i = 0; i < n; i++) {
      await sleep(wait * 1000);
      const k = await page.evaluate(() => window.__starts.starts.length);
      await page.evaluate((j) => { document.querySelectorAll('#libPane .lrow .lrow-main')[j].click(); }, i);
      out.push(await settled(page, k));
    }
    await page.context().close();
    return out;
  },
};

const all = {};
await Promise.all(paths.map(async (p) => {
  try { all[p] = await (p === 'next' ? RUNS.next() : RUNS[p]()); } catch (e) { all[p] = []; console.error(`${p}: ${e.message}`); process.exitCode = 1; }
}));
const f = (x, w = 6) => x.toFixed(2).padStart(w);
console.log(`throttle ${throttle}, ${lite ? 'lite' : 'full'}, ${wait} s before each press`);
for (const p of paths) {
  for (const s of all[p]) console.log(`${p.padEnd(8)} seed ${String(s.seed).padStart(10)}  guess ${f(s.guess)} dB  reading ${f(s.reading)} s  right ${f(s.right)} s  trim ${f(s.trim)} dB`);
}
if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(all, null, 1));
await browser.close();
server.close();
