// The long pieces' step check against main, for a tone change (item 130,
// tools/longform-margin.mjs). Run with:  node test/longform-margin.test.mjs
//
// What it holds: a piece within the limits passes; a piece past them
// passes when it plays the same notes as on main and steps at most 0.3 LU
// past main's own step there; a piece whose notes changed keeps the fixed
// limits; the cases that stopped items 126, 127 and 129 read as Mikey's
// decision of 2026-12-06 says; and a check that main fails too is lost when
// a piece fails that main passed (item 140c).

import assert from 'node:assert/strict';
import { STEP_CHECK, judgeStep, judgeSteps, judgeTable, notesHash } from '../tools/longform-margin.mjs';

const piece = (seed, length, stepOwn, step, notes = 'n1') => ({ seed, length, stepOwn, step, notes });

// Within the limits: passes, with or without main.
assert.equal(judgeStep(piece(1, 'bars=64', 1.9, 2.9), undefined).ok, true);

// A tone change: the same notes, past the limit, within main's + 0.3.
// Item 129's lowpass on main at e1f9a8b (CI run 47613743585):
// 2541830973 at 256 bars, 2.02 LU own; main 1.98 (both measured locally).
assert.equal(judgeStep(piece(2541830973, 'bars=256', 2.02, 2.02), piece(2541830973, 'bars=256', 1.98, 1.98)).ok, true);
// Item 129's allpasses: 176315227 at 1024 bars, 3.28 any; main 2.99.
assert.equal(judgeStep(piece(176315227, 'bars=1024', 1.99, 3.28), piece(176315227, 'bars=1024', 1.95, 2.99)).ok, true);
// Item 127's -2 dB shelf (draft #68, closed): 176315227 at 256
// bars, 3.45 any against main's 2.61; past the margin.
assert.equal(judgeStep(piece(176315227, 'bars=256', 1.91, 3.45), piece(176315227, 'bars=256', 1.95, 2.61)).ok, false);
// Past main's + 0.3: fails.
assert.equal(judgeStep(piece(176315227, 'bars=1024', 1.95, 3.30), piece(176315227, 'bars=1024', 1.95, 2.99)).ok, false);
// Item 127's -3 dB shelf at 1024 bars: 4.24 any against main's 2.99.
assert.equal(judgeStep(piece(176315227, 'bars=1024', 2.35, 4.24), piece(176315227, 'bars=1024', 1.95, 2.99)).ok, false);

// The notes changed: the fixed limits hold, however close to main.
const moved = judgeStep(piece(1877895177, 'bars=64', 2.06, 2.06, 'n2'), piece(1877895177, 'bars=64', 1.97, 1.97, 'n1'));
assert.equal(moved.ok, false);
assert.match(moved.why, /notes changed/);
// No hash (a table from before item 130): the fixed limits hold.
const bare = (stepOwn) => ({ seed: 1, length: 'bars=64', stepOwn, step: stepOwn });
assert.equal(judgeStep(bare(2.06), bare(1.97)).ok, false);
// No such piece on main: the fixed limits hold.
assert.equal(judgeStep(piece(9, 'bars=64', 2.06, 2.06), undefined).ok, false);

// A run: each piece judged against main's piece of the same seed and length.
const run = judgeSteps(
  [piece(1, 'bars=64', 1.5, 1.5), piece(2, 'bars=256', 2.1, 2.1), piece(3, 'bars=256', 2.1, 2.1, 'n9')],
  [piece(1, 'bars=64', 1.5, 1.5), piece(2, 'bars=256', 1.9, 1.9), piece(3, 'bars=256', 1.9, 1.9)],
);
assert.equal(run.byMargin.length, 1);
assert.match(run.byMargin[0], /^2 bars=256/);
assert.equal(run.failed.length, 1);
assert.match(run.failed[0], /^3 bars=256: .*notes changed/);

// The notes hash: a bass note's rise alone (swellBass, PR #108) is the same
// note; its velocity, or the same value on another voice, is not.
const note = (voice, vel, rise) => `note ${voice} 2 x3ffd 38 x3ff9 ${vel} 1 nan nan nan ${rise} nan nan nan nan nan nan nan nan`;
const struck = notesHash(`event 1\n${note(22, 'x3fe1', 'nan')}`);
assert.equal(notesHash(note(22, 'x3fe1', 'x3fd70a3d70a3d70a')), struck);
assert.notEqual(notesHash(note(22, 'x3fe2', 'nan')), struck);
assert.notEqual(notesHash(note(14, 'x3fe1', 'x3fd7')), notesHash(note(14, 'x3fe1', 'nan')));

// The table against main's (item 140c): main already fails the step check on
// one piece. A run that fails it on that piece and on one main passed loses
// the check; a run that fails it on the old piece alone keeps it.
{
  const mainPieces = [piece(1, 'bars=256', 2.5, 2.5, 'a'), piece(2, 'bars=256', 1.5, 1.5, 'b')];
  const kept = { checks: [{ name: STEP_CHECK, seen: 2, failed: 1, first: '1 bars=256' }], pieces: mainPieces };
  const old = [piece(1, 'bars=256', 2.6, 2.6, 'a2'), piece(2, 'bars=256', 1.5, 1.5, 'b')];
  const both = [piece(1, 'bars=256', 2.6, 2.6, 'a2'), piece(2, 'bars=256', 2.4, 2.4, 'b2')];
  const tableOf = (failed) => [{ name: STEP_CHECK, seen: 2, failed, first: '1 bars=256' }];
  assert.equal(judgeTable(tableOf(1), kept, old).lost.length, 0, 'the old piece alone: the check is kept');
  const lost = judgeTable(tableOf(2), kept, both).lost;
  assert.equal(lost.length, 1, 'a new piece fails that main passed: the check is lost');
  assert.match(lost[0].first, /^2 bars=256/);
}
// Another check keeps no pieces: more of its pieces fail than on main, of
// as many seen, and one of them passed on main.
{
  const kept = { checks: [{ name: 'played: x', seen: 10, failed: 1, first: 's1' }] };
  assert.equal(judgeTable([{ name: 'played: x', seen: 10, failed: 1, first: 's1' }], kept, []).lost.length, 0);
  assert.equal(judgeTable([{ name: 'played: x', seen: 10, failed: 2, first: 's1' }], kept, []).lost.length, 1);
}

console.log('longform-margin: ok');
