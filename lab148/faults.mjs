// node lab148/faults.mjs WORD[,WORD] N : the share of loops with a fault of their word, per arm.
// Each rule is one line of the wiki page's "Faults that break the word", as notes and settings show it.
// Written before any rate was seen. A fault that notes cannot show (fear, a crowd, sweetness) has no rule.
// It also writes the settings that show if a recipe reached its way (lead profile, tempo, voices).
import { newSpec, render } from '../tools/gen-lib.mjs';
import { measureSpec, scaled, loadScale } from '../tools/dials.mjs';
import { Rng } from '../js/rng.js';
import { WAYS, askOf } from './ways.mjs';
const DARK = 'aeolian dorian phrygian harmonicMinor minorPent hirajoshi insen kumoi akebono phrygianDominant dorianSharp4'.split(' ');
const ODD = 'lydianDominant kumoi dorianSharp4 harmonicMinor akebono insen phrygian phrygianDominant hirajoshi wholeTone'.split(' ');
const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : 0;
export function facts(spec, scale) {
  const p = render(spec), d = scaled(measureSpec(spec, scale).raw, scale), t = p.tracks, sec = p.totalSteps * 60 / spec.bpm / 4;
  const mel = t.melody, m = mel.map((n) => n.midi), kit = t.drums.length > 0 && !spec.mutes?.drums;
  const slots = p.harmony.slots.map((s) => s.lengthSteps * 60 / spec.bpm / 4), beat = p.stepsPerBar === 12 ? 6 : 4;
  const kicks = new Set(t.drums.filter((n) => n.inst === 'kick').map((n) => n.step));
  const lead = Object.entries(spec.mix).sort((a, b) => b[1] - a[1])[0][0];
  return { d, kit, space: spec.tone.space, bpm: spec.bpm, scale: spec.scale, bars: spec.bars, tune: p.meta.melodyVoice, chords: p.harmony.events[0]?.voice, bass: p.meta.bassVoice, style: p.meta.bassStyle,
    lead, shatter: spec.mix.shatter || 0, c: p.choices, tuneDur: med(mel.map((n) => n.dur)), tuneRate: mel.length / sec * (p.totalSteps / ((p.cycles?.melody) || p.totalSteps)),
    span: m.length ? Math.max(...m) - Math.min(...m) : 0, hasTune: mel.length > 0, chordSec: med(slots), floor: kit && kicks.size >= p.totalSteps / beat * 0.9 && [...kicks].filter((s) => s % beat === 0).length >= p.totalSteps / beat * 0.9,
    hatRate: t.drums.filter((n) => /hat|shaker|jingle/.test(n.inst)).length / sec };
}
export const FAULTS = {
  happy: { 'minor mode': (f) => DARK.includes(f.scale), 'large empty room': (f) => f.space > 0.75, 'stab over a kit': (f) => f.kit && (f.tune === 'stab' || f.chords === 'stab') },
  joyful: { 'stab tune': (f) => f.tune === 'stab', 'slow': (f) => f.bpm < 90, 'flat line': (f) => f.span < 7, 'no third': (f) => f.c.openFifths !== 'today' },
  merry: { 'strange mode': (f) => ODD.includes(f.scale), 'long soft tune': (f) => f.tuneDur >= 6, 'sub bass under a kit': (f) => f.kit && f.bass === 'sub' },
  glacial: { 'busy tune': (f) => f.tuneRate > 2, 'chord every bar': (f) => f.chordSec < 3, 'close room': (f) => f.space < 0.4, 'bounce': (f) => f.d.bounce > 0.75, 'cozy keys': (f) => ['rhodes', 'keys'].includes(f.chords) || ['rhodes', 'keys'].includes(f.tune) },
  bubbly: { 'long notes': (f) => f.tuneDur >= 6, 'sawtooth': (f) => f.tune === 'saw', 'kick on every beat': (f) => f.floor, 'dark mode, big room': (f) => DARK.includes(f.scale) && f.space > 0.7 },
  adventurous: { 'four bars or fewer': (f) => f.bars <= 4, 'close room': (f) => f.space < 0.3, 'lullaby': (f) => ['musicbox', 'celeste'].includes(f.tune) },
  moonlit: { 'daylight': (f) => f.tune === 'whistle' || f.hatRate > 3, 'dance': (f) => f.kit && f.bpm > 100, 'no tune': (f) => !f.hasTune },
  peaceful: { 'hard kit': (f) => f.kit && f.d.energy > 0.6, 'drop': (f) => f.c.floorDrop !== 'today', 'sour notes': (f) => f.d.tang > 0.85, 'stab': (f) => f.tune === 'stab' || f.chords === 'stab' },
  heartwarming: { 'cold bell, huge room': (f) => f.space > 0.75 && ['bell', 'templebell', 'tubular', 'celeste', 'sine'].includes(f.tune), 'speed': (f) => f.bpm > 105, 'odd sounds': (f) => f.shatter > 0.3 || f.tune === 'prepared' || (ODD.includes(f.scale) && !['kumoi'].includes(f.scale)) },
  mysterious: { 'plain major': (f) => ['ionian', 'majorPent', 'mixolydian'].includes(f.scale), 'bounce in the bass': (f) => ['walk', 'pulse'].includes(f.style) && f.d.bounce > 0.7, 'two bars': (f) => f.bars <= 2, 'harsh': (f) => f.shatter > 0.3 },
};
const [words, N] = [process.argv[2].split(','), +process.argv[3]], scale = loadScale();
for (const w of words) {
  const master = new Rng(77000 + Object.keys(WAYS).indexOf(w)), seeds = Array.from({ length: N }, () => master.seed32());
  for (const arm of ['none', 'today', 'leans', 'ways', 'both']) {
    const n = {}; let any = 0, hit = { style: 0, tempo: 0, tune: 0, mode: 0, all: 0 };
    for (const s of seeds) {
      const f = facts(newSpec(s, askOf(s, [w], arm).request), scale); let bad = false;
      for (const [k, t] of Object.entries(FAULTS[w])) if (t(f)) { n[k] = (n[k] || 0) + 1; bad = true; }
      any += bad;
      const y = WAYS[w].find((x) => x.name === askOf(s, [w], 'ways').way).parts, [lo, hi] = y.bpm.split('-').map(Number), inn = (k, v) => !y[k] || y[k].split('|').includes(v);
      const h = { style: inn('style', f.lead), tempo: f.bpm >= lo && f.bpm <= hi, tune: inn('voice.melody', f.tune), mode: inn('scale', f.scale) };
      for (const k in h) hit[k] += h[k]; hit.all += Object.values(h).every(Boolean);
    }
    const pc = (x) => Math.round(100 * x / N);
    console.log(JSON.stringify({ word: w, arm, any: pc(any), faults: Object.fromEntries(Object.keys(FAULTS[w]).map((k) => [k, pc(n[k] || 0)])), reached: Object.fromEntries(Object.entries(hit).map(([k, v]) => [k, pc(v)])) }));
  }
}
