// What a new choice moved in the generation goldens (item 136): every case of
// core/golden/generation.hashes as a git ref has it (default origin/main),
// against the tools' build of this tree (core/target/dltools.wasm:
// tools/build-core.sh --tools).
//
//   node tools/choice-goldens.mjs CHOICE [--ref REF] [--keep PART,...]
//
// A new choice adds itself to every record's choices, so every case's
// `choices` part and its passes move. Beyond those, a case may move only
// where it plays the choice (its option is not today's). The parts in
// --keep (default melody: the tune, note for note) must move in no case.
// Prints, for each set of cases, how many play the choice, and each case
// that broke a rule. Exits 1 if any did.

import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { casesOf, fnv1a64 } from './gen-golden-lib.mjs';
import * as gen from './gen-lib.mjs';

const args = process.argv.slice(2);
const choice = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--ref' && args[args.indexOf(a) - 1] !== '--keep');
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
if (!choice) {
  console.error('usage: node tools/choice-goldens.mjs CHOICE [--ref REF] [--keep PART,...]');
  process.exit(2);
}
const ref = opt('--ref', 'origin/main');
const keep = opt('--keep', 'melody').split(',');
const text = execFileSync('git', ['show', `${ref}:core/golden/generation.hashes`], { encoding: 'utf8', maxBuffer: 64 << 20 });
const cases = casesOf(text);
gen.open();

const sets = {};
const bad = [];
for (const c of cases) {
  const p = gen.parts(c.seed, c.request, true);
  const option = (/^\{(.*)\}$/.exec(p.choices) || [])[1]?.split(',').find((kv) => kv.startsWith(`${choice}:`))?.split(':')[1]?.replace(/"/g, '');
  if (option == null) {
    console.error(`${c.name}: no ${choice} in its choices; is the tools' build current?`);
    process.exit(2);
  }
  const plays = option !== 'today';
  const moved = gen.PARTS.filter((k) => k !== 'choices' && fnv1a64(p[k]) !== c.want[k]);
  const s = (sets[c.set] ||= { cases: 0, plays: 0, moved: 0 });
  s.cases++;
  s.plays += plays;
  s.moved += moved.length > 0;
  if (moved.length && !plays) bad.push(`${c.name}: does not play ${choice}, and moved ${moved.join(', ')}`);
  const kept = moved.filter((k) => keep.includes(k));
  if (kept.length) bad.push(`${c.name}: moved ${kept.join(', ')}, which no case may move`);
}
console.log(`${choice} in the generation goldens, against ${ref}`);
console.log('  set          cases  play it  moved beyond the choices');
for (const [name, s] of Object.entries(sets)) console.log(`  ${name.padEnd(12)} ${String(s.cases).padStart(5)}  ${String(s.plays).padStart(7)}  ${String(s.moved).padStart(6)}`);
for (const line of bad.slice(0, 40)) console.log(`  FAIL  ${line}`);
if (bad.length > 40) console.log(`  ... and ${bad.length - 40} more`);
console.log(bad.length ? `${bad.length} broke a rule` : `every case that moved plays ${choice}; no case moved ${keep.join(', ')}`);
process.exit(bad.length ? 1 : 0);
