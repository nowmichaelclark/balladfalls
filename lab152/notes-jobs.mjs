// node lab152/notes-jobs.mjs DIR : many more loops as notes only (cheap), to teach the notes half of the ruler (nteach) and the steering ruler (nsteer).
import fs from 'node:fs';
import { Rng } from '../js/rng.js';
import { WORDS } from './sets.mjs';
import { WAYS } from '../lab148/ways.mjs';
import { facts } from './notes.mjs';
import { DEAL, KEY, partsRequest } from './parts.mjs';
const dir = process.argv[2], which = process.argv[3], [name, master] = { nteach: ['nteach', 152031], nsteer: ['nsteer', 152032] }[which], r = new Rng(master), out = [], pick = (a) => a[Math.floor(r.f() * a.length)];
const add = (o, request) => { const seed = r.seed32(); out.push({ id: out.length, ...o, seed, request, notes: facts(seed, request) }); };
for (let i = 0; i < 1200; i++) add({ set: 'none', word: null }, 'breathTempo=today');
for (const w of WORDS) for (let i = 0; i < 500; i++) { const y = WAYS[w][i % WAYS[w].length]; add({ set: 'both', word: w, way: y.name }, `${w},${y.request},breathTempo=today`); }
for (let i = 0; i < 6000; i++) {
  const k = 2 + (i % 2), words = []; while (words.length < k) { const w = pick(WORDS); if (!words.includes(w)) words.push(w); }
  const ways = words.map((w) => pick(WAYS[w])), bias = words.map(() => r.f() + 0.15), sum = bias.reduce((a, b) => a + b), owner = {};
  for (const s of DEAL) { const can = words.map((_, j) => j).filter((j) => ways[j].parts[KEY[s]]); if (!can.length) continue; let u = r.f() * can.reduce((a, j) => a + bias[j], 0), j = 0; while (j < can.length - 1 && u > bias[can[j]]) u -= bias[can[j++]]; owner[s] = can[j]; }
  const shares = bias.map((b) => b / sum); add({ set: 'parts', words, ways: ways.map((y) => y.name), owner, leanShares: shares }, partsRequest(words, ways, owner, shares));
}
fs.writeFileSync(`${dir}/${name}.jsonl`, out.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(name, out.length);
