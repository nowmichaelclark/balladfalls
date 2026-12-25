// node lab148/jobs.mjs OUT.jsonl : every loop of the lab, with its request (Lab 148's PLAN.md).
import fs from 'node:fs';
import { Rng } from '../js/rng.js';
import { WAYS, WORDS, askOf } from './ways.mjs';
const out = [], master = new Rng(148148);
const add = (o) => out.push({ id: out.length, ...o });
const N = 40;
for (let i = 0; i < 120; i++) { const seed = master.seed32(); add({ set: 'none', words: [], seed, ...askOf(seed, [], 'none') }); }
for (const w of WORDS) for (let i = 0; i < N; i++) {
  // each way gets its share: the seed is drawn until its way is the i-th in turn, so no way is short of loops
  let seed; const want = WAYS[w][i % WAYS[w].length].name;
  do seed = master.seed32(); while (askOf(seed, [w], 'ways').way !== want);
  for (const m of ['today', 'ways', 'both', 'leans']) add({ set: m, words: [w], seed, ...askOf(seed, [w], m), slot: want });
}
const pick = (k) => { const a = [...WORDS]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(master.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, k); };
const mixes = [];
for (let i = 0; i < 30; i++) mixes.push(['mikey', ['bubbly', 'adventurous', 'moonlit']]);
for (const k of [3, 5, 8]) for (let i = 0; i < 60; i++) mixes.push([`mix${k}`, pick(k)]);
for (const [group, words] of mixes) { const seed = master.seed32(); for (const m of ['average', 'lead']) add({ set: m, group, words, seed, ...askOf(seed, words, m) }); }
for (const [k, n] of [[3, 30], [5, 18], [8, 12]]) for (let i = 0; i < n; i++) {
  const words = pick(k), seed = master.seed32();
  askOf(seed, words, 'turns').sections.forEach((s, part) => add({ set: 'turns', group: `mix${k}`, piece: `${k}-${i}`, part, words, seed, ...s }));
}
fs.writeFileSync(process.argv[2], out.map((o) => JSON.stringify(o)).join('\n') + '\n');
console.log(out.length);
