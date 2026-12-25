// node lab152/pool.mjs OUT.jsonl THREADS(+) COUNT N SEED K/M [dev|final|mikey] [USABLE.json] : for each of N mixes, COUNT candidate tracks (one loop a word, no order or times yet). choose.py keeps one and lays it out.
import fs from 'node:fs';
import { DEV, FINAL, MIKEY, mixes } from './sets.mjs';
import { loops, visits, phraseOf } from './methods.mjs';
import { facts } from './notes.mjs';
import { newSpec } from '../tools/gen-lib.mjs';
import { Rng } from '../js/rng.js';
const [file, keep, count, n, seed, part, which = 'dev', use] = process.argv.slice(2), [k, m] = part.split('/').map(Number), can = use ? JSON.parse(fs.readFileSync(use)) : null;
const r = new Rng(+seed), list = which === 'mikey' ? MIKEY.flatMap((x) => Array.from({ length: +n / 2 }, () => ({ split: x.words[0] === 'glacial' ? 'glacial/merry/happy' : 'bubbly/adventurous/moonlit', ...x, seed: r.seed32() }))) : mixes(which === 'final' ? FINAL : DEV, +n, +seed);
const fd = fs.openSync(file, 'w');
list.forEach((x, mix) => { if (mix % m !== k) return; const q = new Rng(x.seed ^ 0x5e1ec7);
  for (let c = 0; c < +count; c++) { const s = q.seed32(), l = loops({ ...x, seed: s }, keep.split('+').filter((t) => t !== 'none'), can ? (w, name) => can[w].includes(name) : undefined);
    const sp = l.requests.map((a) => newSpec(s, a));
    fs.writeSync(fd, JSON.stringify({ mix, cand: c, split: x.split, words: x.words, shares: x.shares, seed: s, requests: l.requests, plan: l.plan, order: visits(x.shares).map(([i]) => i), phrase: sp.map(phraseOf), bar: sp.map((z) => (z.stepsPerBar * 15) / z.bpm), notes: l.requests.map((a) => facts(s, a)) }) + '\n'); } });
fs.closeSync(fd);
