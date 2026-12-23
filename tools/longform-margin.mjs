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

/**
 * The pieces that fail the step check here (`judgeStep`) and passed it on
 * main (within the limits), or that main did not play: one line each.
 */
export function newlyFailing(pieces, mainPieces) {
  const main = new Map((mainPieces ?? []).map((p) => [pieceKey(p), p]));
  const lines = [];
  for (const p of pieces) {
    const m = main.get(pieceKey(p));
    const v = judgeStep(p, m);
    if (!v.ok && (!m || (m.stepOwn <= LIMIT_OWN && m.step <= LIMIT_ANY))) lines.push(`${pieceKey(p)}: ${p.stepOwn.toFixed(2)} / ${p.step.toFixed(2)} LU, ${v.why}; main passed it`);
  }
  return lines;
}

/**
 * A table against one kept (main's): `table` is this run's checks
 * ({ name, seen, failed, first }), `kept` main's table ({ checks, pieces }),
 * `pieces` this run's arc pieces. The arc's step check is judged piece by
 * piece (`judgeSteps`), where main's table kept its pieces. A check that main
 * fails too is lost when a piece fails here that main passed: for the step
 * check, by its pieces; for another, when more fail of as many seen. Returns the
 * checks main kept that fail here (`lost`), kept but not run here
 * (`notRun`), failing on both (`still`, pairs of main's and this run's),
 * fixed here (`fixed`), new here (`fresh`), and the step check's judgment
 * (`margin`, or null).
 */
export function judgeTable(table, kept, pieces) {
  const here = new Map(table.map((c) => [c.name, c]));
  const step = here.get(STEP_CHECK);
  const margin = step && step.failed && kept.pieces ? judgeSteps(pieces, kept.pieces) : null;
  if (margin && !margin.failed.length) here.set(STEP_CHECK, { ...step, failed: 0, first: null });
  const lost = [];
  const notRun = [];
  const still = [];
  for (const c of kept.checks) {
    const h = here.get(c.name);
    if (!h) {
      if (!c.failed) notRun.push(c);
    } else if (!c.failed && h.failed) lost.push(h);
    else if (c.failed && h.failed) {
      // Main fails it too, but a piece may fail here that main passed
      // (item 140c): then the check is lost all the same.
      const first = c.name === STEP_CHECK && kept.pieces ? newlyFailing(pieces, kept.pieces)[0] : h.seen === c.seen && h.failed > c.failed ? h.first : null;
      if (first) lost.push({ ...h, first, onMain: c.failed });
      else still.push([c, h]);
    }
  }
  const fixed = kept.checks.filter((c) => c.failed && here.get(c.name) && !here.get(c.name).failed);
  const fresh = table.filter((c) => !kept.checks.some((k) => k.name === c.name));
  return { lost, notRun, still, fixed, fresh, margin };
}
