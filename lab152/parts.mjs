// A loop whose slots (style, tempo, mode, chords, tune, air, kit) belong to different words, each from one way of its word.
//   node lab152/parts.mjs DIR : loops with slots dealt at random, for teaching, choosing and proving a ruler ("known by parts").
import fs from 'node:fs';
import { WAYS } from '../lab148/ways.mjs';
import { cut } from './slots.mjs';
export const DEAL = ['style', 'tempo', 'mode', 'chords', 'tune', 'air', 'kit'], KEY = { style: 'style', tempo: 'bpm', mode: 'scale', chords: 'voice.chords', tune: 'voice.melody', air: 'voice.texture', kit: 'layer.drums' };
/** owner: slot -> index of its word; ways: one way a word; shares: what the words' own recipes get */
export function partsRequest(words, ways, owner, shares) {
  const lean = words.map((w, i) => [w, shares[i]]).filter(([, x]) => x > 0.004).map(([w, x]) => `${w}=${+x.toFixed(3)}`);
  return [...lean, ...DEAL.flatMap((s) => (owner[s] == null ? [] : cut(ways[owner[s]], [s]))), 'breathTempo=today'].join(',');
}
if (process.argv[1].endsWith('parts.mjs')) {
  const { facts } = await import('./notes.mjs'), { Rng } = await import('../js/rng.js'), { WORDS } = await import('./sets.mjs');
  for (const [name, master, n] of [['pteach', 152021, 1000], ['pchoose', 152022, 200], ['pprove', 152023, 300], ['psteer', 152024, 800], ['pteach2', 152025, 800]]) {
    if (process.argv[3] && process.argv[3] !== name) continue;
    const r = new Rng(master), out = [], pick = (a) => a[Math.floor(r.f() * a.length)];
    while (out.length < n) {
      const k = 2 + (out.length % 2), words = []; while (words.length < k) { const w = pick(WORDS); if (!words.includes(w)) words.push(w); }
      const ways = words.map((w) => pick(WAYS[w])), bias = words.map(() => r.f() + 0.15), sum = bias.reduce((a, b) => a + b), owner = {}, count = words.map(() => 0);
      for (const s of DEAL) { const can = words.map((_, i) => i).filter((i) => ways[i].parts[KEY[s]]); if (!can.length) continue; let u = r.f() * can.reduce((a, i) => a + bias[i], 0), j = 0; while (j < can.length - 1 && u > bias[can[j]]) u -= bias[can[j++]]; owner[s] = can[j]; count[can[j]]++; }
      const shares = bias.map((b) => b / sum), seed = r.seed32(), request = partsRequest(words, ways, owner, shares);
      out.push({ id: out.length, set: 'parts', words, ways: ways.map((w) => w.name), owner, leanShares: shares, seed, request, notes: facts(seed, request) });
    }
    fs.writeFileSync(`${process.argv[2]}/${name}.jsonl`, out.map((o) => JSON.stringify(o)).join('\n') + '\n'); console.log(name, out.length);
  }
}
