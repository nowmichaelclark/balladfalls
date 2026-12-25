// node lab152/mix-jobs.mjs METHOD N SEED OUT.jsonl [dev|final|mikey] : N mixes made by METHOD (methods.mjs), one job a loop.
import fs from 'node:fs';
import { DEV, FINAL, MIKEY, mixes } from './sets.mjs';
import { METHODS } from './methods.mjs';
import { facts } from './notes.mjs';
import { Rng } from '../js/rng.js';
const [method, n, seed, file, which = 'dev'] = process.argv.slice(2);
let list;
if (which === 'mikey') { const r = new Rng(+seed); list = MIKEY.flatMap((m) => Array.from({ length: +n / 2 }, () => ({ split: m.words[0] === 'glacial' ? 'glacial/merry/happy' : 'bubbly/adventurous/moonlit', ...m, seed: r.seed32() }))); }
else list = mixes(which === 'final' ? FINAL : DEV, +n, +seed);
const out = [];
list.forEach((m, mix) => { for (const p of METHODS[method](m)) out.push({ id: out.length, mix, method, ...m, seed: p.seed ?? m.seed, request: p.request, t: p.t ?? 1, at: p.at, sec: p.sec, word: p.word, plan: p.plan, notes: facts(p.seed ?? m.seed, p.request) }); });
fs.writeFileSync(file, out.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(method, list.length, 'tracks', out.length, 'loops');
