// The long pieces' step checks, judged against main for a tone change
// (item 130; Mikey, 2026-12-06, docs/DECISIONS.md). The arc's check holds
// "no step past 2 LU between neighboring units of the loop's own notes,
// 3 LU between any". A piece passes if it is within those limits, or, when
// it plays the same notes as on main, within main's own step for that
// piece plus 0.3 LU. A piece whose notes changed keeps the fixed limits.

import crypto from 'node:crypto';

/**
 * What a piece plays, as one hash: every note and hit the player sent
 * (`dlrender --calls`: "note VOICE CHANNEL TIME MIDI DUR VEL PARTS EXTRA..."),
 * before any sound is made. A bass note's rise (swellBass, the BASS voice's
 * `SWELL_SLOT` in core/src/blocks/bass.rs) is left out: a slower start is
 * the same note (Mikey, 2026-12-23, PR #108).
 */
export function notesHash(calls) {
  const BASS = '22'; // core/src/blocks/mod.rs
  const RISE = 8 + 3; // eight fields, then the extra values from 0
  const lines = calls.split('\n').filter((l) => l.startsWith('note ')).map((l) => {
    const f = l.split(' ');
    if (f[1] !== BASS || f.length <= RISE) return l;
    f[RISE] = 'nan';
    return f.join(' ');
  });
  return crypto.createHash('sha1').update(lines.join('\n')).digest('hex').slice(0, 16);
}

/** The check's name, as tools/longform.mjs makes it. */
export const STEP_CHECK = "arc played: no step past 2 LU between neighboring units of the loop's own notes, 3 LU between any (the arc's own)";
export const LIMIT_OWN = 2;
export const LIMIT_ANY = 3;
export const MARGIN = 0.3;

/** A piece's key in a table: its seed and length ("176315227 bars=1024"). */
export const pieceKey = (p) => `${p.seed} ${p.length}`;

/**
 * One piece against main's. `here` and `main` are { seed, length, step,
 * stepOwn, notes }; `main` may be missing. Returns { ok, why }.
 */
export function judgeStep(here, main) {
  const within = here.stepOwn <= LIMIT_OWN && here.step <= LIMIT_ANY;
  if (within) return { ok: true, why: 'within the limits' };
  if (!main) return { ok: false, why: 'past the limits, and main has no such piece' };
  if (!here.notes || here.notes !== main.notes) return { ok: false, why: 'past the limits, and its notes changed' };
  const own = here.stepOwn <= Math.max(LIMIT_OWN, main.stepOwn + MARGIN);
  const any = here.step <= Math.max(LIMIT_ANY, main.step + MARGIN);
  return own && any
    ? { ok: true, why: `the same notes, within main's ${main.stepOwn.toFixed(2)} / ${main.step.toFixed(2)} LU + ${MARGIN}` }
    : { ok: false, why: `the same notes, past main's ${main.stepOwn.toFixed(2)} / ${main.step.toFixed(2)} LU + ${MARGIN}` };
}

/**
 * Every piece of a run against main's pieces: the pieces that fail
 * (with why), and those that pass only by the margin.
 */
export function judgeSteps(pieces, mainPieces) {
  const main = new Map((mainPieces ?? []).map((p) => [pieceKey(p), p]));
  const failed = [];
  const byMargin = [];
  for (const p of pieces) {
    const m = main.get(pieceKey(p));
    const v = judgeStep(p, m);
    const line = `${pieceKey(p)}: ${p.stepOwn.toFixed(2)} / ${p.step.toFixed(2)} LU, ${v.why}`;
    if (!v.ok) failed.push(line);
    else if (!(p.stepOwn <= LIMIT_OWN && p.step <= LIMIT_ANY)) byMargin.push(line);
  }
  return { failed, byMargin };
}
