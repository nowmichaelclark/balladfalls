// node lab152/basses.mjs KEY.json DIR(of NN.calls, from dlrender --calls) : the bass voices that the page's clips really played, clip by clip and part by part, from the player's own calls.
import fs from 'node:fs'; import { newSpec, render } from '../tools/gen-lib.mjs'; 
const [keyFile, dir] = process.argv.slice(2), key = JSON.parse(fs.readFileSync(keyFile)), num = (t) => t.startsWith('x') ? Buffer.from(t.slice(1).padStart(16, '0'), 'hex').readDoubleBE(0) : Number(t);
const mod = fs.readFileSync(new URL('../core/src/blocks/mod.rs', import.meta.url), 'utf8'), names = {};
for (const part of ['voices', 'pooled']) for (const [, name, n] of (mod.match(new RegExp(`\\n\\s*${part} \\{\\s*\\n([^}]*)\\}`))?.[1] ?? '').matchAll(/\b([A-Z][A-Z0-9_]*) (\d+)\b/g)) names[n] = name.toLowerCase();
const mm = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
for (const c of key) {
  const N = fs.readFileSync(`${dir}/${c.clip}.calls`, 'utf8').split('\n').filter((l) => l.startsWith('note ')).map((l) => l.split(' ')).map((p) => ({ v: num(p[1]), ch: num(p[2]), t: num(p[3]), midi: num(p[4]), dur: num(p[5]), vel: num(p[6]), kind: p[7] })).filter((n) => n.ch === 2 && n.t < c.seconds), J = c.joins.length ? c.joins : [0.05];
  console.log(`clip ${c.clip} (${c.arm}, ${c.words.map((w, i) => `${w} ${Math.round(100 * c.shares[i])}`).join(', ')}), ${mm(c.seconds)} long`);
  J.forEach((a, k) => { const b = J[k + 1] ?? c.seconds, by = {}; for (const n of N) if (n.t >= a - 0.01 && n.t < b - 0.01) (by[`${names[n.v] ?? `voice ${n.v}`} kind ${n.kind}`] ??= []).push(n); const rec = [...new Set(render(newSpec(c.seed, c.requests[k])).tracks.bass.filter((n) => n.vel > 0).map((n) => n.voice))].join('+');
    const s = Object.entries(by).map(([v, x]) => `${v} ${x.length} notes, ${mm(x[0].t)} to ${mm(Math.min(c.seconds, x.at(-1).t + x.at(-1).dur))}, midi ${Math.min(...x.map((n) => n.midi))}-${Math.max(...x.map((n) => n.midi))}, mean vel ${(x.reduce((q, n) => q + n.vel, 0) / x.length).toFixed(2)}`); console.log(`  part ${k + 1}, ${c.order[k] ?? 'the whole mix'}, ${mm(a)} to ${mm(b)}: ${s.join(' + ') || 'no bass'}; the record's bass voice: ${rec}`); });
}
