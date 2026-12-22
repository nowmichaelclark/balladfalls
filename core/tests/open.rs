//! openFifths (`generator::open`, queue item 136): the chords that sound
//! open to the root, the fifth (or the fourth) and the octave, with a 9 for
//! a fourth note, and no third; a choice drawn by itself (`alone`), on a
//! stream of its own. What it holds to: it goes only to loops that play a
//! chord and hold no colorTone colors, for about its share of them; a code
//! made before it never draws it; where it plays, every chord that opens
//! has no third, no note twice, and every note in its chord's scale; and
//! nothing the loop plays but the chords layer's notes moves: the harmony
//! keeps its thirds, so the tune, the bass and the kit are note for note as
//! without it. That no other choice moved is the generation goldens' (the
//! PR has the count).

#![allow(clippy::cast_precision_loss, clippy::float_cmp)] // counts of loops, as shares; steps copied, not computed

use dlcore::generator::Generator;
use dlcore::generator::request::Request;
use dlcore::generator::rng::Rng;

fn roomy(f: impl FnOnce() + Send + 'static) {
    std::thread::Builder::new().stack_size(64 << 20).spawn(f).expect("a thread").join().expect("the test");
}

/// The seeds of the batch's corpus (corpus seed 20261009), its first `n`.
fn corpus(n: usize) -> Vec<u32> {
    let mut r = Rng::new(20_261_009);
    (0..n).map(|_| r.seed32()).collect()
}

fn ask(t: &str) -> Request {
    Request::parse(t).expect("a request")
}

fn pc(x: f64) -> f64 {
    ((x % 12.0) + 12.0) % 12.0
}

#[test]
fn it_goes_to_its_share_of_the_loops_that_may_have_it() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut of, mut on) = (0usize, 0usize);
        for seed in corpus(1500) {
            g.load_with(seed, &Request::new());
            let r = g.render();
            let plays = r.choice("openFifths") == Some("on");
            if r.plays_chord() && r.choice("colorTone") != Some("on") {
                of += 1;
                on += usize::from(plays);
            } else {
                assert!(!plays, "seed {seed}: no chord, or colorTone's colors, and it plays");
            }
        }
        let f = on as f64 / of as f64;
        assert!(of > 1000 && (0.11..=0.21).contains(&f), "{on} of {of} ({f:.3}), not near 15%");
    });
}

#[test]
fn a_code_made_before_it_never_draws_it() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let old = Request::new().with_version(2).expect("version 2");
        for seed in corpus(400) {
            g.load_with(seed, &old);
            assert_eq!(g.render().choice("openFifths"), Some("today"), "seed {seed}");
        }
    });
}

#[test]
fn nothing_but_the_chords_notes_moves() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let mut a = Box::new(Generator::new());
        let mut opened = 0;
        for seed in corpus(200) {
            g.load_with(seed, &ask("openFifths=on"));
            a.load_with(seed, &ask("openFifths=today"));
            let (on, off) = (g.render(), a.render());
            assert_eq!(on.chords.len(), off.chords.len(), "seed {seed}");
            for (x, y) in on.chords.iter().zip(off.chords.iter()) {
                assert!(x.step == y.step && x.dur == y.dur && x.vel == y.vel && x.voice == y.voice, "seed {seed}: a chord moved in time");
                opened += usize::from(x.notes[..] != y.notes[..]);
            }
            assert_eq!(on.harmony.slots.len(), off.harmony.slots.len(), "seed {seed}");
            for (x, y) in on.harmony.slots.iter().zip(off.harmony.slots.iter()) {
                assert!(x.notes[..] == y.notes[..] && x.root_midi == y.root_midi, "seed {seed}: the progression moved");
            }
            for (x, y) in on.harmony.events.iter().zip(off.harmony.events.iter()) {
                assert!(x.notes[..] == y.notes[..], "seed {seed}: the harmony moved");
            }
            assert_eq!(on.melody.len(), off.melody.len(), "seed {seed}");
            for (x, y) in on.melody.iter().zip(off.melody.iter()) {
                assert!(x.step == y.step && x.midi == y.midi && x.vel == y.vel, "seed {seed}: the tune moved");
            }
            for (x, y) in on.bass.iter().zip(off.bass.iter()) {
                assert!(x.step == y.step && x.midi == y.midi && x.vel == y.vel, "seed {seed}: the bass moved");
            }
            for (x, y) in on.drums.iter().zip(off.drums.iter()) {
                assert!(x.step == y.step && x.vel == y.vel && x.inst == y.inst, "seed {seed}: the kit moved");
            }
            assert_eq!(on.chord_shift, off.chord_shift, "seed {seed}: the chords' octave");
        }
        assert!(opened > 1000, "only {opened} chords opened");
    });
}

#[test]
fn an_open_chord_has_no_third_and_stays_in_its_scale() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let mut a = Box::new(Generator::new());
        let (mut opened, mut fourths) = (0, 0);
        for seed in corpus(300) {
            g.load_with(seed, &ask("openFifths=on"));
            a.load_with(seed, &ask("openFifths=today"));
            let (on, off) = (g.render(), a.render());
            let spec = g.spec();
            for (x, y) in on.chords.iter().zip(off.chords.iter()) {
                if x.notes[..] == y.notes[..] {
                    continue;
                }
                opened += 1;
                // The slot it was the chord of, by today's notes.
                let slot = [on.harmony.slot_at(y.step), on.harmony.slot_at(on.harmony.slot_at(y.step).start_step - 1.0)]
                    .into_iter()
                    .find(|s| y.notes.iter().all(|n| s.notes.iter().any(|m| pc(f64::from(*m) - f64::from(*n)) == 0.0)))
                    .unwrap_or_else(|| panic!("seed {seed}: a chord of no slot"));
                let scale = slot.steps.as_ref().map_or(spec.steps(), |s| &s[..]);
                for (i, n) in x.notes.iter().enumerate() {
                    assert!(!x.notes[..i].contains(n), "seed {seed}: {n} twice in an open chord {:?}", &x.notes[..]);
                }
                for &n in x.notes.iter() {
                    let iv = pc(f64::from(n) - slot.root_midi);
                    assert!([0.0, 2.0, 5.0, 7.0].contains(&iv), "seed {seed}: {iv} over the root in an open chord {:?}", &x.notes[..]);
                    assert!(scale.iter().any(|&s| pc(spec.root + s - f64::from(n)) == 0.0), "seed {seed}: {n} out of the scale");
                    fourths += usize::from(iv == 5.0);
                }
            }
        }
        assert!(opened > 1000, "only {opened} chords opened");
        println!("openFifths on 300 corpus loops: {opened} chords opened, {fourths} fourths");
    });
}
