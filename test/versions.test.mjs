// A code keeps its version in the app (the known issue "The app drops a
// code's version"; docs/notes/105e-page.md, point 1). A later build adds
// members, and a version 2 code must still play its version 2 loop there,
// and share again as the same code.
//
// The later build is the dummy build (core/tests/dummy/: members that join at
// version 4, one past this build's newest, heavily weighted). This test plays the 1.0 codes
// (core/golden/frozen-codes.txt) on this build, then on the dummy build in a
// child process, through the page's own modules:
//
//   - the record that the page makes of the code (js/share.js decodeSong) is
//     the same on both builds, and both share it again as the same code;
//   - a saved record with no version (a Library entry from before this fix)
//     is a version 2 one: it plays the same loop on both builds;
//   - what the worklet and the export ask of the core (`ask` in
//     js/worklet.js and js/export-render.js, from `askOf`) makes the same
//     loop on both builds;
//   - a loop made fresh on this build is a version 3 one (openFifths joined
//     at 3, queue item 136), and one on the dummy build a version 4 one, and
//     so is its code.
//
// Needs `tools/build-core.sh --dummy` (core/target/dldummy.wasm).

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DUMMY = fileURLToPath(new URL('../core/target/dldummy.wasm', import.meta.url));
const FROZEN = new URL('../core/golden/frozen-codes.txt', import.meta.url);
const CHILD = process.argv[2] === '--child';

// One code in `EVERY`: the test stays fast, and still meets the dummy
// build's members in many of them.
const EVERY = 4;
const codes = fs.readFileSync(FROZEN, 'utf8').split('\n')
  .filter((l) => l.startsWith('loop '))
  .map((l) => l.split(' ')[1])
  .filter((_, i) => i % EVERY === 0);

const { decodeSong, encodeSong } = await import('../js/share.js');
const { newSpec, playedSpec, readLoopCode } = await import('../js/gen.js');
const { askOf } = await import('../js/request.js');
const { ask: exportAsk } = await import('../js/export-render.js');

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
const bytes = fs.readFileSync(process.env.DL_CORE_WASM || fileURLToPath(new URL('../js/dlplayer.wasm', import.meta.url)));
const worklet = new processors[0]({ numberOfOutputs: 1, processorOptions: { bytes, quality: 'full' } });
const exporter = (await WebAssembly.instantiate(await WebAssembly.compile(bytes), {})).exports;
exporter.dl_init(44100);
exporter.dl_quality(0);
exporter.dl_play_attach(0);

// What the player says of the loop that `a` asks of `core`.
function heard(core, seed, a, send) {
  core.dl_play_stop();
  send(a);
  core.dl_play_load(seed >>> 0, 0);
  core.dl_play_ready();
  const n = core.dl_play_describe();
  const out = String.fromCharCode(...new Uint8Array(core.memory.buffer, core.dl_play_about_at(), n));
  core.dl_play_stop();
  return out;
}

// Everything one build makes of the codes.
function play() {
  return codes.map((code) => {
    const spec = decodeSong(code);
    const old = { ...spec };
    delete old.version;
    const a = askOf(spec);
    return {
      code,
      spec,
      again: encodeSong(spec),
      saved: playedSpec(old),
      worklet: heard(worklet.core, spec.seed, a, (x) => worklet.ask(x)),
      export: heard(exporter, spec.seed, a, (x) => exportAsk(exporter, x)),
      // The same, drawn at the build's newest version.
      newest: heard(exporter, spec.seed, { ...a, version: null }, (x) => exportAsk(exporter, x)),
    };
  });
}

function fresh() {
  const spec = newSpec(20261009);
  return { version: spec.version, request: readLoopCode(encodeSong(spec)).request };
}

if (CHILD) {
  process.stdout.write(JSON.stringify({ played: play(), fresh: fresh() }));
} else {
  let failures = 0;
  const check = (label, ok, detail = '') => {
    console.log(ok ? `  pass  ${label}` : `  FAIL  ${label} ${detail}`);
    if (!ok) failures++;
  };
  if (!fs.existsSync(DUMMY)) {
    console.log('  FAIL  no core/target/dldummy.wasm: run tools/build-core.sh --dummy');
    process.exit(1);
  }
  const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--child'], {
    env: { ...process.env, DL_CORE_WASM: DUMMY },
    maxBuffer: 1 << 28,
    encoding: 'utf8',
  });
  if (child.status !== 0) {
    console.log(`  FAIL  the dummy build's run: ${child.stderr}`);
    process.exit(1);
  }
  const later = JSON.parse(child.stdout);
  const here = play();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const count = (test) => here.filter((h, i) => !test(h, later.played[i])).map((h) => h.code);

  console.log(`\n${codes.length} codes of 1.0, on this build and on the dummy build (version 4)`);
  // A code that a tool made may share again in another form (the page
  // writes the shortest request: js/share.js `recipe`). What matters is that
  // both builds write the same code.
  let bad = count((h, l) => h.again === l.again);
  check('each code shares again as the same code on both builds', bad.length === 0, `${bad.length} differ: ${bad.slice(0, 3).map((c) => `${c} -> ${later.played[codes.indexOf(c)].again}`).join(', ')}`);
  bad = count((h, l) => same(h.spec, l.spec));
  check('the record of each code is the same on both builds', bad.length === 0, `${bad.length} differ: ${bad.slice(0, 5).join(' ')}`);
  check('the record keeps its version (2)', here.every((h) => h.spec.version === 2) && later.played.every((l) => l.spec.version === 2));
  bad = count((h, l) => same(h.saved, l.saved));
  check('a saved record with no version plays the same loop on both builds', bad.length === 0, `${bad.length} differ: ${bad.slice(0, 5).join(' ')}`);
  bad = count((h, l) => h.worklet === l.worklet);
  check("the worklet's ask makes the same loop on both builds", bad.length === 0, `${bad.length} differ: ${bad.slice(0, 5).join(' ')}`);
  bad = count((h, l) => h.export === l.export);
  check("the export's ask makes the same loop on both builds", bad.length === 0, `${bad.length} differ: ${bad.slice(0, 5).join(' ')}`);
  // The test means something only if the dummy build draws differently at
  // its own version.
  const moved = later.played.filter((l) => l.newest !== l.export).length;
  check('the dummy build moves some of these codes at its newest version', moved > 0, `${moved} moved`);
  check('a fresh loop on this build is a version 3 one', fresh().version === 3);
  check('a fresh loop on the dummy build is a version 4 one, and so is its code', later.fresh.version === 4 && /(^|,)version=4(,|$)/.test(later.fresh.request), JSON.stringify(later.fresh));

  console.log(failures ? `\n${failures} failed` : '\nall passed');
  process.exit(failures ? 1 : 0);
}
