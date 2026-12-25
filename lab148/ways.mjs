// Lab 148: a word that holds several ways, and three kinds of mix. A sketch: it writes
// requests that the core already reads, so nothing in the core changes.
//   askOf(seed, words, method) -> the request text (or, for `turns`, a list of them)
// Methods: today | ways | both | leans (one word), average | lead | turns (a mix).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Rng } from '../js/rng.js';
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const WAYS = {};
for (const line of fs.readFileSync(path.join(HERE, 'ways.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [word, name, request] = line.split(' | ');
  (WAYS[word] ||= []).push({ word, name, id: `${word}${(WAYS[word].length) + 1}`, request, parts: Object.fromEntries(request.split(',').map((p) => p.split('='))) });
}
export const WORDS = Object.keys(WAYS);
const HOLD = 'breathTempo=today';
const text = (parts) => Object.entries(parts).map(([k, v]) => `${k}=${v}`).join(',');
const rngOf = (seed) => new Rng((seed ^ 0x57415953) >>> 0);
export function wayOf(seed, word) { return WAYS[word][Math.floor(rngOf(seed).f() * WAYS[word].length)]; }
// The parts that another word may color; the lead word keeps the rest (style, chords, tempo, kit).
const COLORS = ['voice.melody', 'voice.texture', 'scale'];
export function lead(seed, words) {
  const r = rngOf(seed), order = [...words];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r.f() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const first = WAYS[order[0]][Math.floor(r.f() * WAYS[order[0]].length)];
  const parts = { ...first.parts }, by = { [order[0]]: `lead: ${first.name}` }, free = [...COLORS];
  for (const w of order.slice(1)) {
    const can = free.filter((p) => WAYS[w].some((y) => y.parts[p]));
    if (!can.length) continue;
    const p = can[Math.floor(r.f() * can.length)], ys = WAYS[w].filter((y) => y.parts[p]);
    const y = ys[Math.floor(r.f() * ys.length)];
    parts[p] = y.parts[p]; free.splice(free.indexOf(p), 1); by[w] = `${p}: ${y.name}`;
  }
  return { request: `${text(parts)},${HOLD}`, by };
}
export function askOf(seed, words, method) {
  const w = words[0];
  if (method === 'none') return { request: HOLD };
  if (method === 'today' || method === 'average') return { request: `${words.join(',')},${HOLD}` };
  if (method === 'lead') return lead(seed, words);
  const way = wayOf(seed, w);
  if (method === 'ways') return { request: `${way.request},${HOLD}`, way: way.name };
  if (method === 'both') return { request: `${w},${way.request},${HOLD}`, way: way.name };
  if (method === 'leans') return { request: `${way.id},${HOLD}`, way: way.name };
  if (method === 'turns') {          // one key and one tune seed; each section is a way of its word
    const key = 'C D E F G A'.split(' ')[seed % 6];
    return { sections: words.map((x, i) => { const y = wayOf(seed + i, x); return { word: x, way: y.name, request: `theme=${seed},key=${key},${y.request},${HOLD}` }; }) };
  }
  throw new Error(method);
}
