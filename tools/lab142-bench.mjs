// Lab 142: the player's time on several builds of js/dlplayer.wasm, in Node.
//
//   node tools/lab142-bench.mjs NAME=FILE.wasm... [--n 12] [--runs 7] [--seconds 45]
//        [--corpus 20261009] [--lite]
//
// Each loop is played on every build in turn, in a new order each run; a
// block's time is its least over the runs. The first name is the baseline.
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { player } from './play-lib.mjs';
import { Rng } from '../js/rng.js';

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? Number(argv[i + 1]) : d; };
const builds = argv.filter((a) => a.includes('=')).map((a) => { const [name, file] = a.split('='); return { name, file: path.resolve(file) }; });
const N = flag('--n', 12), RUNS = flag('--runs', 7), SECONDS = flag('--seconds', 45), FROM = flag('--corpus', 20261009);
const full = !argv.includes('--lite');
const RATE = 44100, blocks = Math.ceil((SECONDS * RATE) / 128);

function once(seed, file, best) {
  const x = player(seed, { full, module: file });
  for (let b = 0; b < blocks; b++) {
    const t0 = performance.now();
    x.dl_play_process(b * 128);
    const t = performance.now() - t0;
    if (t < best[b]) best[b] = t;
  }
}
const r = new Rng(FROM);
const seeds = Array.from({ length: N }, () => r.seed32());
// Warm the engine's compiled code on every build before any timing.
for (const b of builds) once(seeds[0], b.file, new Float64Array(blocks).fill(Infinity));

const total = builds.map(() => 0);
console.log(`# ${full ? 'full' : 'lite'}, corpus ${FROM}:${N}, ${SECONDS} s a loop, least of ${RUNS} runs a block; ms a loop, then against ${builds[0].name}`);
seeds.forEach((seed, i) => {
  const best = builds.map(() => new Float64Array(blocks).fill(Infinity));
  for (let run = 0; run < RUNS; run++) {
    for (let k = 0; k < builds.length; k++) {
      const j = (k + run + i) % builds.length;
      once(seed, builds[j].file, best[j]);
    }
  }
  const sums = best.map((b) => b.reduce((a, v) => a + v, 0));
  sums.forEach((s, j) => { total[j] += s; });
  console.log(`${i} seed=${seed} ` + sums.map((s, j) => `${builds[j].name}=${s.toFixed(1)}${j ? ` (${((100 * s) / sums[0] - 100).toFixed(1)}%)` : ''}`).join(' '));
});
const perBlock = (ms) => (1000 * ms) / (N * blocks);
console.log('all ' + total.map((s, j) => `${builds[j].name}: ${perBlock(s).toFixed(1)} us a block${j ? ` (${((100 * s) / total[0] - 100).toFixed(1)}%)` : ''}`).join(', '));
