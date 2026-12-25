// The ways to make a mix. Each takes { words, shares, seed } and gives the loops of the track: [{ request, t (its share of the time), plan }].
import fs from 'node:fs';
import { WAYS, wayOf } from '../lab148/ways.mjs';
import { Rng } from '../js/rng.js';
import { newSpec as SPEC, render } from '../tools/gen-lib.mjs';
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
const band = (w) => w.parts.bpm.split('-').map(Number), gap = (x, [lo, hi]) => x < lo ? Math.log2(lo / x) : x > hi ? Math.log2(x / hi) : 0;
/** one pulse for all: a tempo, and each word plays at it, at half or at double (the same grid), as near to its own band as it can */
export function onePulse(r, ways, shares) {
  const best = [];
  for (let t = 40; t <= 146; t++) { let e = 0; const m = ways.map((w, i) => { const c = [1, 0.5, 2].map((k) => [gap(t * k, band(w)) + (k === 1 ? 0 : 0.02), k]).filter(([, k]) => t * k >= 36 && t * k <= 160).sort((a, b) => a[0] - b[0])[0]; e += shares[i] * c[0]; return c[1]; }); best.push([e, t, m]); }
  best.sort((a, b) => a[0] - b[0]); const near = best.filter((b) => b[0] < best[0][0] + 0.01); return pick(r, near);
}
const KEYS = 'C|C#|D|D#|E|F|F#|G|G#|A|A#|B'.split('|');
/** the order of a track: the largest word is home, and each other word is a visit from it */
export function visits(shares) {
  const o = shares.map((_, i) => i).sort((a, b) => shares[b] - shares[a]), [h, ...rest] = o, out = [];
  if (Math.abs(shares[o[0]] - shares[o[o.length - 1]]) < 0.02) return o.map((i) => [i, shares[i]]);
  if (rest.length === 1) return [[h, shares[h] / 2], [rest[0], shares[rest[0]]], [h, shares[h] / 2]];
  for (const i of rest) out.push([h, shares[h] / rest.length], [i, shares[i]]); return out;
}
/** sections of whole phrases whose time comes nearest to the shares, the whole between lo and hi seconds */
export function lay(plan, phraseSec, lo = 100, hi = 190) {
  let best = null; for (let total = lo; total <= hi; total += 2) { const n = plan.map(([i, s]) => Math.max(1, Math.round((s * total) / phraseSec[i]))), sec = n.map((k, j) => k * phraseSec[plan[j][0]]), t = sec.reduce((a, b) => a + b, 0); if (t > hi * 1.15) continue;
    const e = plan.reduce((a, [, s], j) => a + Math.abs(sec[j] / t - s), 0) + 0.0002 * t; if (!best || e < best.e) best = { e, sec, n }; } return best; }
const CLEAR = JSON.parse(fs.readFileSync(new URL('./results/clear-ways.json', import.meta.url)));
export const METHODS = {
  // round 5 without a choice among candidates: home's voices, only the three clearest ways of a word, and the asked times as they are
  clear: (m) => threads(m, ['tune', 'chords', 'bass'], (w, n) => CLEAR[w].includes(n)),
  // the app now: the words with their weights
  today: ({ words, shares }) => [{ request: `${ask(words, shares)},${HOLD}` }],
  // item 148's advice, for the comparison: the whole loop is one word, drawn by the shares, as one of its ways
  oneword: ({ words, shares, seed }) => { let u = new Rng(seed ^ 0x11).f(), i = 0; while (i < words.length - 1 && u > shares[i]) u -= shares[i++]; return [{ request: `${words[i]},${wayOf(seed, words[i]).request},${HOLD}`, plan: words[i] }]; },
  // round 1: whole musical parts by the shares, the parts that matter most first
  parts: ({ words, shares, seed }) => { const r = new Rng(seed ^ 0x21), ways = words.map((w) => pick(r, WAYS[w])), [e, owner] = dealSlots(r, ways, shares); return [{ request: partsRequest(words, ways, owner, shares), plan: { owner, off: +e.toFixed(3), ways: ways.map((w) => w.name) } }]; },
  // round 6 without a choice among candidates: the clear ways, the tune in every part, the asked times as they are
  plain: (m) => threads(m, ['sung'], (w, n) => CLEAR[w].includes(n)),
  // round 3: a track of sections, one tune, one key, one pulse; each word has its share of the time, and the largest is home
  time: ({ words, shares, seed }) => {
    const r = new Rng(seed ^ 0x31), ways = words.map((w) => pick(r, WAYS[w])), [off, bpm, m] = onePulse(r, ways, shares), key = SPEC(seed, HOLD).root, asks = words.map((w, i) => `${w},${text({ ...ways[i].parts, bpm: `${Math.round(bpm * m[i])}` })},theme=${seed},key=${KEYS[key]},${HOLD}`);
    return track(words, shares, asks, words.map(() => seed), { bpm, m, off: +off.toFixed(3), ways: ways.map((w) => w.name) });
  },
  // round 4: the same track, with threads that go through all of it (the voices, the tone, the air and the kit of home)
  threadV: (m) => threads(m, ['tune']), threadVV: (m) => threads(m, ['tune', 'chords', 'bass']), threadT: (m) => threads(m, ['tune', 'chords', 'bass', 'tone']), threadA: (m) => threads(m, ['tune', 'chords', 'bass', 'tone', 'air', 'kit']),
};
/** can the request name this voice? (hum and vowel cannot be asked) */
const can = (layer, v) => { try { SPEC(1, `voice.${layer}=${v}`); return !!v; } catch { return false; } };
const VOICE = { tune: 'melody', chords: 'chords', bass: 'bass', air: 'texture' };
/** the loops of a track where the named threads of home hold in every section: one loop a word, with one key, one tune and one pulse */
export function loops({ words, shares, seed }, keep, usable = () => true) {
  const r = new Rng(seed ^ 0x31), ways = words.map((w) => pick(r, WAYS[w].filter((x) => usable(w, x.name)))), [off, bpm, m] = onePulse(r, ways, shares), key = SPEC(seed, HOLD).root, h = shares.indexOf(Math.max(...shares));
  const req = (i, over) => `${words[i]},${text({ ...ways[i].parts, bpm: `${Math.round(bpm * m[i])}`, ...over })},theme=${seed},key=${KEYS[key]},${HOLD}`;
  const home = SPEC(seed, req(h, {})), p = render(home), over = {}, voice = (l) => { const e = p.tracks[l].find((n) => n.vel > 0) ?? p.tracks[l][0]; return e?.voice ?? e?.kind; };
  for (const k of keep) if (VOICE[k]) { const v = voice(VOICE[k]); const n = { bell: 'bells', drop: 'drops' }[v] ?? v; if (k === 'air' ? can('texture', n) : can(VOICE[k], v)) over[`voice.${VOICE[k]}`] = k === 'air' ? n : v; } else if (k === 'sung') over['layer.melody'] = home.mutes.melody || !p.tracks.melody.length ? 'off' : 'on'; else if (k === 'kit') over['layer.drums'] = home.mutes.drums || !p.tracks.drums.length ? 'off' : 'on'; else if (k === 'tone') for (const [a, b] of Object.entries(home.tone)) over[`edit.${a}`] = +b.toFixed(2);
  return { requests: words.map((_, i) => req(i, i === h ? {} : over)), plan: { bpm, m, off: +off.toFixed(3), keep, ways: ways.map((w) => w.name) } };
}
export function threads(m, keep, usable) { const { requests, plan } = loops(m, keep, usable); return track(m.words, m.shares, requests, m.words.map(() => m.seed), plan); }
const text = (parts) => Object.entries(parts).map(([k, v]) => `${k}=${v}`).join(',');
/** the sections of a track as jobs: `at` is when to ask for the section (half a bar before its phrase line) */
export const phraseOf = (s) => ((s.bars % 4 === 0 ? 4 : s.bars % 2 === 0 ? 2 : s.bars) * s.stepsPerBar * 15) / s.bpm;
export function track(words, shares, asks, seeds, plan) {
  const sp = asks.map((a, i) => SPEC(seeds[i], a)), phrase = sp.map((s) => { const b = s.bars % 4 === 0 ? 4 : s.bars % 2 === 0 ? 2 : s.bars; return (b * s.stepsPerBar * 15) / s.bpm; }), bar = sp.map((s) => (s.stepsPerBar * 15) / s.bpm);
  const order = visits(shares), l = lay(order, phrase); let at = 0;
  return order.map(([i], j) => { const o = { request: asks[i], seed: seeds[i], word: words[i], t: +l.sec[j].toFixed(3), at: j ? +(at - Math.min(0.8 * phrase[order[j - 1][0]], Math.max(1.5, bar[order[j - 1][0]] / 2))).toFixed(3) : 0, sec: j, plan }; at += l.sec[j]; return o; });
}

// ---- phase 2: the plain form with parts that sit closer together (no choice among candidates, no ruler in the app)
const FULL = JSON.parse(fs.readFileSync(new URL('./results/clear-ways-full.json', import.meta.url))), TABLE = new URL('./results/way-distance.json', import.meta.url), FAR = fs.existsSync(TABLE) ? JSON.parse(fs.readFileSync(TABLE)) : null;
/** one tempo for all: the tempo with the least share-weighted distance to the ways' own bands */
const oneTempo = (r, ways, shares) => { const b = []; for (let t = 40; t <= 146; t++) b.push([ways.reduce((e, w, i) => e + shares[i] * gap(t, band(w)), 0), t, ways.map(() => 1)]); b.sort((x, y) => x[0] - y[0]); return pick(r, b.filter((x) => x[0] < b[0][0] + 0.01)); };
/** the track: home's way is drawn from its clear three; `visit(home's way, word)` gives the visit's way; tempo 'one' or 'pulse'; `hold` names layers of home that go through the track */
export function closer(m, { visit, tempo = 'pulse', hold = [], same } = {}) {
  const { shares, seed } = m, h = shares.indexOf(Math.max(...shares)), words = same ? m.words.map(() => m.words[h]) : m.words, r = new Rng(seed ^ 0x31), clear = (w) => WAYS[w].filter((x) => CLEAR[w].includes(x.name)), drawn = words.map((w) => pick(r, clear(w)));
  const ways = same === 'way' ? words.map(() => drawn[h]) : same === 'word' ? words.map((w, i) => clear(w)[(clear(w).indexOf(drawn[h]) + ((i - h + 3) % 3)) % 3]) : words.map((w, i) => i === h || !visit ? drawn[i] : visit(drawn[h], w, m.words[h]));
  const [off, bpm, k] = (tempo === 'one' ? oneTempo : onePulse)(r, ways, shares), key = SPEC(seed, HOLD).root, seeds = words.map((_, i) => same === 'way' && i !== h ? (seed + 7919 * (i + 1)) >>> 0 : seed);
  const req = (i, over) => `${words[i]},${text({ ...ways[i].parts, bpm: `${Math.round(bpm * k[i])}`, ...over })},theme=${seed},key=${KEYS[key]},${HOLD}`, home = SPEC(seed, req(h, {})), p = render(home), over = { 'layer.melody': home.mutes.melody || !p.tracks.melody.length ? 'off' : 'on' };
  for (const l of hold) { if (l === 'drums') { over['layer.drums'] = home.mutes.drums || !p.tracks.drums.length ? 'off' : 'on'; continue; } const e = p.tracks[l].find((n) => n.vel > 0) ?? p.tracks[l][0], v = e?.voice ?? e?.kind, n = { bell: 'bells', drop: 'drops' }[v] ?? v; if (home.mutes[l] || !p.tracks[l].length) over[`layer.${l}`] = 'off'; else if (can(l, l === 'texture' ? n : v)) { over[`voice.${l}`] = l === 'texture' ? n : v; over[`layer.${l}`] = 'on'; } }
  return track(words, shares, words.map((_, i) => req(i, i === h ? {} : over)), seeds, { bpm, m: k, off: +off.toFixed(3), hold, ways: ways.map((w) => w.name) });
}
/** the way of `w` that fits home's tempo best: any way that is clear enough (0.59 or more) */
const fits = (hw, w) => { const mid = (x) => Math.sqrt(band(x)[0] * band(x)[1]); return WAYS[w].filter((x) => FULL[w][x.name] >= 0.59).sort((a, b) => Math.abs(Math.log2(mid(a) / mid(hw))) - Math.abs(Math.log2(mid(b) / mid(hw))))[0]; };
/** the clear way of `w` nearest to home's way in the fixed table */
const nearest = (hw, w, home) => WAYS[w].filter((x) => CLEAR[w].includes(x.name)).sort((a, b) => FAR[`${home}/${hw.name}`][`${w}/${a.name}`] - FAR[`${home}/${hw.name}`][`${w}/${b.name}`])[0];
Object.assign(METHODS, { sameway: (m) => closer(m, { same: 'way' }), sameword: (m) => closer(m, { same: 'word' }), p0: (m) => closer(m), onetempo: (m) => closer(m, { visit: fits, tempo: 'one' }), near: (m) => closer(m, { visit: nearest }) });
Object.assign(METHODS, { holdair: (m) => closer(m, { hold: ['texture'] }), holdbass: (m) => closer(m, { hold: ['bass'] }) });
// what passed, together: near ways, and one tempo where the ways allow it (no gap over 0.06 octaves), else the pulse. Only ways with a clearness of 0.75 or more.
const over2 = (a, b) => Math.max(0, Math.log2(Math.max(a[0], b[0]) / Math.min(a[1], b[1]))), sure = (w) => WAYS[w].filter((x) => FULL[w][x.name] >= 0.75), dist = (a, hw, w, x) => FAR[`${a}/${hw.name}`][`${w}/${x.name}`];
const steady = (hw, w, home) => (sure(w).length ? sure(w) : WAYS[w].filter((x) => CLEAR[w].includes(x.name))).sort((a, b) => dist(home, hw, w, a) + 3 * Math.min(1, over2(band(hw), band(a)) / 0.12) - dist(home, hw, w, b) - 3 * Math.min(1, over2(band(hw), band(b)) / 0.12))[0];
METHODS.steady = (m) => { const one = closer(m, { visit: steady, tempo: 'one' }); return one[0].plan.off < 0.02 ? one : closer(m, { visit: steady }); };
