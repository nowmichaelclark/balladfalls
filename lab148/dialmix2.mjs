// Added after the first results: `soft` = the lead word's whole way, and every picked word leaning as today; `one` = one of the picked words alone, its way.
import fs from 'node:fs';
import { newSpec } from '../tools/gen-lib.mjs';
import { measureSpec, scaled, loadScale, DIALS } from '../tools/dials.mjs';
import { Rng } from '../js/rng.js';
import { WORDS, wayOf } from './ways.mjs';
const [k] = [+process.argv[2]], scale = loadScale(), r = new Rng(991 + k), out = [];
const pick = (m) => { const a = [...WORDS]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, m); };
for (const [g, m] of [['mix3', 3], ['mix5', 5], ['mix8', 8]]) for (let i = 0; i < 250; i++) for (const set of ['soft', 'one']) {
  const words = pick(m), seed = r.seed32(), way = wayOf(seed, words[0]).request, d = scaled(measureSpec(newSpec(seed, `${set === 'soft' ? words.join(',') + ',' : ''}${way},breathTempo=today`), scale).raw, scale);
  out.push(JSON.stringify({ set, group: g, words, by: [words[0]], d: DIALS.map((x) => +(d[x] ?? 0.5).toFixed(3)) }));
}
fs.writeFileSync(process.argv[3], out.join('\n') + '\n');
