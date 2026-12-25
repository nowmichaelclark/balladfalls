// node lab152/cands.mjs METHOD COUNT N SEED OUT.jsonl K/M [dev|final|mikey] : for each of N mixes, COUNT candidate tracks by METHOD (each on a seed of its own), notes only.
import fs from 'node:fs';
import { DEV, FINAL, MIKEY, mixes } from './sets.mjs';
import { METHODS } from './methods.mjs';
import { facts } from './notes.mjs';
import { Rng } from '../js/rng.js';
const [method, count, n, seed, file, part, which = 'dev'] = process.argv.slice(2), [k, m] = part.split('/').map(Number);
const r = new Rng(+seed), list = which === 'mikey' ? MIKEY.flatMap((x) => Array.from({ length: +n / 2 }, () => ({ split: x.words[0] === 'glacial' ? 'glacial/merry/happy' : 'bubbly/adventurous/moonlit', ...x, seed: r.seed32() }))) : mixes(which === 'final' ? FINAL : DEV, +n, +seed);
const fd = fs.openSync(file, 'w');
list.forEach((x, mix) => { if (mix % m !== k) return; const q = new Rng(x.seed ^ 0x5e1ec7);
  for (let c = 0; c < +count; c++) { const s = q.seed32(); METHODS[method]({ ...x, seed: s }).forEach((p, i) => fs.writeSync(fd, JSON.stringify({ id: 0, mix, cand: c, part: i, method, split: x.split, words: x.words, shares: x.shares, seed: p.seed ?? s, request: p.request, t: p.t ?? 1, at: p.at, sec: p.sec, word: p.word, plan: p.plan, notes: facts(p.seed ?? s, p.request) }) + '\n')); } });
fs.closeSync(fd);
