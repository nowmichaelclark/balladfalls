// node lab148/dialmix.mjs K/N OUT : the ten dials of many loops: each word alone (today, ways, both), no word, and the mixes.
import fs from 'node:fs';
import { newSpec } from '../tools/gen-lib.mjs';
import { measureSpec, scaled, loadScale, DIALS } from '../tools/dials.mjs';
import { Rng } from '../js/rng.js';
import { WAYS, WORDS, askOf } from './ways.mjs';
const [k, n] = process.argv[2].split('/').map(Number), scale = loadScale(), r = new Rng(4814 + k), out = [];
const put = (o, seed, request) => { const s = newSpec(seed, request), d = scaled(measureSpec(s, scale).raw, scale); out.push(JSON.stringify({ ...o, bpm: s.bpm, d: DIALS.map((x) => +(d[x] ?? 0.5).toFixed(3)) })); };
const pick = (m) => { const a = [...WORDS]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, m); };
const c = (x) => Math.ceil(x / n);
for (let i = 0; i < c(1200); i++) { const s = r.seed32(); put({ set: 'none', words: [] }, s, askOf(s, [], 'none').request); }
for (const w of WORDS) for (let i = 0; i < c(240); i++) for (const m of ['today', 'ways', 'both']) { const s = r.seed32(), a = askOf(s, [w], m); put({ set: m, words: [w], way: a.way }, s, a.request); }
for (const [g, m] of [['mikey', 3], ['mix3', 3], ['mix5', 5], ['mix8', 8]]) for (let i = 0; i < c(500); i++) for (const meth of ['average', 'lead']) {
  const words = g === 'mikey' ? ['bubbly', 'adventurous', 'moonlit'] : pick(m), s = r.seed32(), a = askOf(s, words, meth); put({ set: meth, group: g, words, by: a.by && Object.keys(a.by) }, s, a.request);
}
fs.writeFileSync(process.argv[3], out.join('\n') + '\n');
