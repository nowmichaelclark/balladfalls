// Lab 152: the word sets and the splits, dealt once. DEV is for the rounds, FINAL only for the last figures.
import { Rng } from '../js/rng.js';
export const WORDS = ['happy', 'joyful', 'merry', 'glacial', 'bubbly', 'adventurous', 'moonlit', 'peaceful', 'heartwarming', 'mysterious'];
const r = new Rng(152000), shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const T = [], P = [], own = ['glacial,happy,merry', 'adventurous,bubbly,moonlit'];
for (let a = 0; a < 10; a++) for (let b = a + 1; b < 10; b++) { P.push([WORDS[a], WORDS[b]]); for (let c = b + 1; c < 10; c++) { const t = [WORDS[a], WORDS[b], WORDS[c]]; if (!own.includes([...t].sort().join(','))) T.push(t); } }
shuffle(T); shuffle(P);
export const FINAL = { triples: T.slice(0, 40), pairs: P.slice(0, 15) }, DEV = { triples: T.slice(40), pairs: P.slice(15) };
export const MIKEY = [{ words: ['glacial', 'merry', 'happy'], shares: [0.5, 0.3, 0.2] }, { words: ['bubbly', 'adventurous', 'moonlit'], shares: [1 / 3, 1 / 3, 1 / 3] }];
export const SPLITS = { '50/30/20': [0.5, 0.3, 0.2], '60/30/10': [0.6, 0.3, 0.1], '70/30': [0.7, 0.3], '40/30/30': [0.4, 0.3, 0.3], equal: [1 / 3, 1 / 3, 1 / 3] };
/** N mixes of `set`, the splits in turn, who gets which share drawn. */
export function mixes(set, n, seed) {
  const q = new Rng(seed), out = [], names = Object.keys(SPLITS);
  for (let i = 0; i < n; i++) {
    const split = names[i % names.length], shares = SPLITS[split], from = shares.length === 2 ? set.pairs : set.triples, words = [...from[Math.floor(q.f() * from.length)]];
    for (let k = words.length - 1; k > 0; k--) { const j = Math.floor(q.f() * (k + 1)); [words[k], words[j]] = [words[j], words[k]]; }
    out.push({ split, words, shares, seed: q.seed32() });
  }
  return out;
}
