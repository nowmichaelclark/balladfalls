// node lab152/teach-jobs.mjs DIR : the loops that teach the rulers, the ones that choose, the ones that prove. Seeds of their own each.
import fs from 'node:fs';
import { Rng } from '../js/rng.js';
import { WORDS } from './sets.mjs';
import { WAYS, askOf } from '../lab148/ways.mjs';
import { facts } from './notes.mjs';
const dir = process.argv[2];
for (const [name, master, n, none] of [['teach', 152001, 100, 300], ['steer', 152011, 60, 200], ['choose', 152002, 32, 120], ['prove', 152003, 40, 160], ['teach2', 152004, 120, 200]]) {
  if (process.argv[3] && process.argv[3] !== name) continue;
  const r = new Rng(master), out = [];
  const add = (set, word, seed) => { const a = askOf(seed, word ? [word] : [], set); out.push({ id: out.length, set, word, seed, request: a.request, way: a.way, notes: facts(seed, a.request) }); };
  for (let i = 0; i < none; i++) add('none', null, r.seed32());
  for (const w of WORDS) for (let i = 0; i < n; i++) { let s; const want = WAYS[w][i % WAYS[w].length].name; do s = r.seed32(); while (askOf(s, [w], 'both').way !== want); add('both', w, s); if (name !== 'teach2') add('today', w, r.seed32()); }
  fs.writeFileSync(`${dir}/${name}.jsonl`, out.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(name, out.length);
}
