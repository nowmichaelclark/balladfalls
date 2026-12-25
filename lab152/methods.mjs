// The ways to make a mix. Each takes { words, shares, seed } and gives the loops of the track: [{ request, t (its share of the time), plan }].
import { WAYS, wayOf } from '../lab148/ways.mjs';
import { Rng } from '../js/rng.js';
import { DEAL, KEY, partsRequest } from './parts.mjs';
export const HOLD = 'breathTempo=today', ask = (words, shares) => words.map((w, i) => `${w}=${+shares[i].toFixed(3)}`).join(',');
// what each slot is worth (ruler2.py, SLOT); the lean is dealt by the shares themselves
export const WORTH = { style: 0.30, tempo: 0.18, mode: 0.10, tune: 0.08, kit: 0.06, chords: 0.05, air: 0.03 }, LEAN = 0.20;
const pick = (r, a) => a[Math.floor(r.f() * a.length)];
/** the owners of the slots whose worth comes nearest to the shares (one of the three nearest, drawn) */
export function dealSlots(r, ways, shares, worth = WORTH, lean = LEAN) {
  const n = ways.length, best = [];
  const walk = (k, owner, got) => {
    if (k === DEAL.length) { const t = got.reduce((a, b) => a + b, 0), e = got.reduce((a, g, i) => a + Math.abs(g / t - shares[i]), 0); best.push([e, { ...owner }]); return; }
    const s = DEAL[k]; let any = false;
    for (let i = 0; i < n; i++) if (ways[i].parts[KEY[s]]) { any = true; got[i] += worth[s]; owner[s] = i; walk(k + 1, owner, got); got[i] -= worth[s]; }
    if (!any) { owner[s] = null; walk(k + 1, owner, got); }
  };
  walk(0, {}, shares.map((x) => x * lean)); best.sort((a, b) => a[0] - b[0]); return pick(r, best.slice(0, 3));
}
export const METHODS = {
  // the app now: the words with their weights
  today: ({ words, shares }) => [{ request: `${ask(words, shares)},${HOLD}` }],
  // item 148's advice, for the comparison: the whole loop is one word, drawn by the shares, as one of its ways
  oneword: ({ words, shares, seed }) => { let u = new Rng(seed ^ 0x11).f(), i = 0; while (i < words.length - 1 && u > shares[i]) u -= shares[i++]; return [{ request: `${words[i]},${wayOf(seed, words[i]).request},${HOLD}`, plan: words[i] }]; },
  // round 1: whole musical parts by the shares, the parts that matter most first
  parts: ({ words, shares, seed }) => { const r = new Rng(seed ^ 0x21), ways = words.map((w) => pick(r, WAYS[w])), [e, owner] = dealSlots(r, ways, shares); return [{ request: partsRequest(words, ways, owner, shares), plan: { owner, off: +e.toFixed(3), ways: ways.map((w) => w.name) } }]; },
};
