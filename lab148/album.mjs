// node lab148/album.mjs : ten loops for Mikey, drawn by a fixed seed and not picked by anyone: for five words, one loop of
// today's recipe and one of the word with a way. Order drawn too. Writes the jobs; the key is album-key.json (do not show him before he answers).
import fs from 'node:fs';
import { Rng } from '../js/rng.js';
import { askOf } from './ways.mjs';
const r = new Rng(20261225), rows = [];
for (const w of ['happy', 'merry', 'peaceful', 'adventurous', 'glacial']) for (const arm of ['today', 'both']) { const seed = r.seed32(); rows.push({ word: w, arm, seed, ...askOf(seed, [w], arm) }); }
for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r.f() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
fs.writeFileSync('lab148/album-key.json', JSON.stringify(rows.map((x, i) => ({ track: i + 1, ...x })), null, 1) + '\n');
