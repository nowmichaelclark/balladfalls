//! openFifths (queue item 136; Ears 135's sketch, approved by Mikey
//! 2026-12-21): the chords that sound are open, the root, the fifth and the
//! octave, with a 9 for a fourth note, and no third. Such a chord is neither
//! major nor minor, so it sounds calm and open.
//!
//! Only the chords layer opens (`Render::finish_part`, once the choices are
//! drawn and the chords' octave has moved them). The progression's slots
//! and the harmony's events keep their thirds, so the tune, the bass and the
//! texture, which read them, keep every note: the trap of the sketch's
//! folder (`tools/ears/sketches/ears19/README.md`). A chord of the layer is
//! one of its slot's, in any octave: a block chord is the slot's chord
//! whole, and an arpeggio's event is one of its notes, which opens to the
//! note in the same place of the open chord, in the octave nearest it.
//!
//! The sketch opened the chords before the chords' octave moved them. A move
//! of less than an octave down takes a chord's top notes an octave down by
//! the line of the chord with its thirds (`render::lower`), and an open
//! chord's octave then lands on its root: one note twice. Opened after the
//! move, every open chord has its notes once, centred where today's chord
//! sits (`Render::chord_shift`). This is where the core differs from the
//! sketch.
//!
//! Every note stays in the chord's scale (the loop's mode, or the slot's
//! spelled one): with no perfect fifth over the root the chord takes the
//! fourth, with no 9 in the scale it has three notes at most, and with
//! neither a fifth nor a fourth it stays as it is. The open chord sits in the
//! octave nearest the chord's own middle, as the sketch's `open_chord` does.
//! Nothing here draws, so no stream of the loop moves.

use super::js;
use super::list::List;
use super::plan::{ChordEvent, Harmony, Notes, Slot};
use super::spec::Spec;

/// The open chord's steps over its root: the root, the middle (the fifth, or
/// the fourth), the octave and the 9.
const NINTH: f64 = 14.0;

#[allow(clippy::cast_possible_truncation)] // MIDI notes, whole and small
fn note(x: f64) -> i16 {
    x as i16
}

fn mean(notes: &[i16]) -> f64 {
    let mut s = 0.0;
    for &n in notes {
        s += f64::from(n);
    }
    s / js::num(notes.len())
}

/// A pitch class, 0 to 11.
fn pc(n: i16) -> i16 {
    n.rem_euclid(12)
}

/// Whether MIDI note `x` is in slot `slot`'s scale: its spelled steps, or
/// the loop's mode, over the loop's tonic.
fn in_scale(slot: &Slot, spec: &Spec, x: f64) -> bool {
    let scale = slot.steps.as_ref().map_or(spec.steps(), |s| &s[..]);
    scale.iter().any(|&s| ((spec.root + s - x) % 12.0 + 12.0) % 12.0 == 0.0)
}

/// Slot `slot`'s chord opened: as many notes as it has, up to four (the
/// root, the fifth or the fourth, the octave, the 9 where the scale has it),
/// moved by whole octaves so its middle is nearest `centre`. `None` where its
/// scale has neither a perfect fifth nor a perfect fourth over the root, or
/// for a chord of no notes: the chord stays as it is.
#[must_use]
pub fn opened(slot: &Slot, spec: &Spec, centre: f64) -> Option<Notes> {
    let root = js::round(slot.root_midi);
    let middle = if in_scale(slot, spec, root + 7.0) {
        7.0
    } else if in_scale(slot, spec, root + 5.0) {
        5.0
    } else {
        return None;
    };
    let mut open: Notes = List::new();
    for (i, step) in [0.0, middle, 12.0, NINTH].iter().enumerate() {
        if i < slot.notes.len() && (i < 3 || in_scale(slot, spec, root + step)) {
            open.push(note(root + step));
        }
    }
    if open.is_empty() {
        return None;
    }
    let shift = note(js::round((centre - mean(&open)) / 12.0) * 12.0);
    for n in open.iter_mut() {
        *n += shift;
    }
    Some(open)
}

/// The slot whose chord event `e` plays: the slot it is struck in, or the
/// one before (an arpeggio's late notes run past their slot's end), where
/// every note of the event is one of that slot's, in any octave. `None` for
/// an event of no notes, or one that is no slot's chord.
fn slot_of<'a>(h: &'a Harmony, e: &ChordEvent) -> Option<&'a Slot> {
    if e.notes.is_empty() {
        return None;
    }
    let here = h.slot_at(e.step);
    let before = h.slot_at(here.start_step - 1.0);
    [here, before].into_iter().find(|s| e.notes.iter().all(|&n| s.notes.iter().any(|&m| pc(m) == pc(n))))
}

/// Open the chords layer `chords` over harmony `h`, once the chords' octave
/// has moved them. A block chord (every pitch class of its slot's chord)
/// becomes the open chord whole, centred where it was. Each note of any
/// other event (an arpeggio's, one note an event) becomes the open note in
/// its place of the slot's chord (the last open note for a place past the
/// open chord's size, which a chord of five notes has), in the octave
/// nearest it. An event that is no slot's chord stays as it is.
pub fn open_chords(h: &Harmony, spec: &Spec, chords: &mut [ChordEvent]) {
    for e in chords.iter_mut() {
        let Some(slot) = slot_of(h, e) else { continue };
        let Some(open) = opened(slot, spec, mean(&e.notes)) else { continue };
        let whole = slot.notes.iter().all(|&m| e.notes.iter().any(|&n| pc(m) == pc(n)));
        if whole {
            e.notes = open;
            continue;
        }
        let last = open.len() - 1;
        for n in e.notes.iter_mut() {
            let at = slot.notes.iter().position(|&m| pc(m) == pc(*n)).unwrap_or(0);
            let to = open[at.min(last)];
            *n = to + note(js::round(f64::from(*n - to) / 12.0) * 12.0);
        }
    }
}
