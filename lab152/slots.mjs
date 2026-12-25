// The traits of a way that a request can carry one by one ("slots"), and which trait makes a word heard.
//   node lab152/slots.mjs OUT.jsonl N SEED : for each word and slot, N loops with that slot alone (only) and N with all but that slot (without).
import fs from 'node:fs';
import { WAYS, WORDS } from '../lab148/ways.mjs';
export const SLOTS = { style: ['style'], tempo: ['bpm'], mode: ['scale'], chords: ['voice.chords'], tune: ['voice.melody'], air: ['voice.texture'], kit: ['layer.drums'], lean: [] };
/** a way's text, only these slots */
export const cut = (way, slots) => Object.entries(way.parts).filter(([k]) => slots.some((s) => SLOTS[s].includes(k))).map(([k, v]) => `${k}=${v}`);
if (process.argv[1].endsWith('slots.mjs')) {
  const { facts } = await import('./notes.mjs'), { Rng } = await import('../js/rng.js');
  const [file, n, seed] = process.argv.slice(2), r = new Rng(+seed), out = [], all = Object.keys(SLOTS);
  for (const w of WORDS) for (let i = 0; i < +n; i++) {
    const s = r.seed32(), way = WAYS[w][i % WAYS[w].length];
    for (const slot of all) for (const kind of ['only', 'without']) {
      const slots = kind === 'only' ? [slot] : all.filter((x) => x !== slot), request = [...(slots.includes('lean') ? [w] : []), ...cut(way, slots), 'breathTempo=today'].join(',');
      out.push({ id: out.length, word: w, kind, slot, seed: s, request, notes: facts(s, request) });
    }
  }
  fs.writeFileSync(file, out.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(out.length);
}
