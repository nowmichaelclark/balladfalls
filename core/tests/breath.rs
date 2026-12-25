//! breathTempo (`generator::breath`, queue item 146): the tempo leans in and
//! relaxes over about eight bars, every layer together; a choice drawn by
//! itself (`alone`), on a stream of its own. What it holds to: it goes only
//! to loops whose kit does not drive with a steady kick, for about its share
//! of them, gentle about twice as often as deep; a code made before it never
//! draws it; where it plays, every note of the loop is the one it is without
//! it, and only its time and its length move (but for the few at the voice
//! budget's edge); and a jump, a track's end, a change's crossfade and an
//! export's passes all land on the breathing steps. That a steady loop's
//! clock is the even one to the bit, and that each breath comes back to its
//! line, is the module's own test, and that no other choice moved is the
//! generation goldens'.

#![allow(clippy::float_cmp)] // whole steps
#![allow(clippy::cast_precision_loss)] // counts of loops and steps, as numbers
#![allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // whole numbers, not negative

use std::time::Instant;

use dlcore::block::Event;
use dlcore::generator::Generator;
use dlcore::generator::breath::{Breath, Clock};
use dlcore::generator::kit::is_kick;
use dlcore::generator::request::Request;
use dlcore::generator::rng::Rng;
use dlcore::player::host::Host;
use dlcore::player::{Handover, Jump, Kind, Moment, Player, START, State, Track};
use dlcore::{Core, EXTRA, Key, QUANTUM, Tap};

const RATE: f64 = 48_000.0;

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

fn plays(g: &Generator) -> bool {
    g.render().choice("breathTempo") != Some("today")
}

/// Whether asking for it plays it: the loop may have it.
fn may(g: &mut Generator, seed: u32) -> bool {
    g.load_with(seed, &ask("breathTempo=gentle"));
    plays(g)
}

#[test]
fn it_goes_to_its_share_gentle_twice_as_often_as_deep() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut of, mut gentle, mut deep, mut kept_out) = (0usize, 0usize, 0usize, 0usize);
        for seed in corpus(3000) {
            let may = may(&mut g, seed);
            g.load_with(seed, &Request::new());
            let option = g.render().choice("breathTempo");
            of += usize::from(may);
            kept_out += usize::from(!may);
            match option {
                Some("gentle") => gentle += 1,
                Some("deep") => deep += 1,
                other => assert_eq!(other, Some("today")),
            }
            assert!(may || option == Some("today"), "seed {seed}: a steady kick, and it breathes");
        }
        let f = (gentle + deep) as f64 / of as f64;
        println!("of 3000 loops {kept_out} have a steady kick; of the others {gentle} are gentle and {deep} deep ({f:.3})");
        assert!((0.11..=0.21).contains(&f), "{gentle} and {deep} of {of} ({f:.3}), not near 15%");
        let ratio = gentle as f64 / deep as f64;
        assert!((1.5..=2.7).contains(&ratio), "gentle {ratio:.2} times as often as deep");
        assert!(kept_out > 100, "only {kept_out} have a steady kick");
    });
}

/// Four to the floor stays steady; a loop with no kit, or no kick, may
/// breathe.
#[test]
fn a_steady_kick_keeps_it_out() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut four, mut none) = (0, 0);
        for seed in corpus(3000) {
            let may = may(&mut g, seed);
            let (spec, r) = (g.spec(), g.render());
            let kicks = |s: f64| r.drums.iter().any(|e| e.vel != 0.0 && !e.roll && e.step == s && is_kick(e.inst.get()));
            if !r.drums.iter().any(|e| e.vel != 0.0 && is_kick(e.inst.get())) {
                assert!(may, "seed {seed}: no kick, and it may not breathe");
                none += 1;
            }
            let steps = spec.cycles.of(0).filter(|&c| c > 0.0).unwrap_or(spec.bars * spec.steps_per_bar);
            if spec.steps_per_bar == 16.0 && (0..(steps / 4.0) as u32).all(|b| kicks(f64::from(b) * 4.0)) {
                assert!(!may, "seed {seed}: a kick on every beat, and it may breathe");
                four += 1;
            }
        }
        println!("{four} loops with a kick on every beat, {none} with none");
        assert!(four >= 3 && none > 500);
    });
}

#[test]
fn a_code_made_before_it_never_draws_it() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let old = Request::new().with_version(2).expect("version 2");
        for seed in corpus(400) {
            g.load_with(seed, &old);
            assert_eq!(g.render().choice("breathTempo"), Some("today"), "seed {seed}");
            assert!(g.settings().breath.steady());
        }
    });
}

/// A host that renders nothing and writes down every note and crossfade.
#[derive(Default)]
struct Calls {
    frame: u64,
    key: (u32, u32, u32, u32),
    notes: Vec<Played>,
    fades: Vec<(f64, f64)>,
}

/// A note as the player sends it: which it is, what does not move with the
/// tempo (by the bits), and what does.
#[derive(Clone, Debug)]
struct Played {
    /// Its loop's seed, its pass, its step and its place in the step.
    key: (u32, u32, u32, u32),
    same: (u32, u32, u32, u64, u64),
    time: f64,
    dur: f64,
}

impl Host for Calls {
    fn frame(&self) -> u64 {
        self.frame
    }
    fn key(&mut self, k: Key) {
        self.key = (k.seed, k.pass, k.step, k.ord);
    }
    fn note(&mut self, voice: u32, channel: u32, time: f64, midi: f64, dur: f64, vel: f64, parts: u32, _: [f64; EXTRA]) {
        self.notes.push(Played { key: self.key, same: (voice, channel, parts, midi.to_bits(), vel.to_bits()), time, dur });
    }
    fn event(&mut self, _: u32, _: Event) {}
    fn damp(&mut self, _: u32, _: f64) {}
    fn set(&mut self, _: u32, _: usize, _: usize, _: f64, _: f64) {}
    fn route(&mut self, _: u32, _: usize, _: usize, _: Option<Tap>, _: f64) {}
    fn param(&mut self, _: u32, _: u32, _: f64, _: f64, _: f64) {}
    fn bass_lift(&mut self, _: f64) {}
    fn space_range(&mut self, _: usize, _: f64, _: f64) {}
    fn steal(&mut self, _: u32, _: Key, _: f64, _: f64) {}
    fn fade_all(&mut self, from: f64, to: f64) {
        self.fades.push((from, to));
    }
}

fn playing(h: &mut Calls, seed: u32, text: &str) -> Box<Player> {
    let mut p = Box::new(Player::new());
    p.attach(h, RATE, true);
    p.load(seed, &ask(text));
    p.ready(h);
    assert_eq!(p.state(), State::Playing);
    p
}

/// One block: decided, the clock on, the events taken.
fn block(p: &mut Player, h: &mut Calls) -> Vec<dlcore::player::Event> {
    p.decide(h);
    h.frame += QUANTUM as u64;
    std::iter::from_fn(|| p.event()).collect()
}

/// Blocks until an event of `kind`, for a minute at most.
fn until(p: &mut Player, h: &mut Calls, kind: Kind) -> dlcore::player::Event {
    let most = h.frame + (60.0 * RATE) as u64;
    while h.frame < most {
        if let Some(e) = block(p, h).into_iter().find(|e| e.kind == kind) {
            return e;
        }
    }
    panic!("no {kind:?} in a minute");
}

/// The first `n` corpus loops that may breathe.
fn breathers(n: usize) -> Vec<u32> {
    let mut g = Box::new(Generator::new());
    corpus(4 * n + 40).into_iter().filter(|&s| may(&mut g, s)).take(n).collect()
}

#[test]
fn every_note_is_the_one_it_was_and_only_its_time_moves() {
    roomy(|| {
        let (mut notes, mut moved, mut most) = (0usize, 0usize, 0.0f64);
        let (mut worst, mut only) = (0.0f64, 0usize);
        for seed in breathers(150) {
            let run = |option: &str| {
                let mut h = Calls::default();
                let mut p = playing(&mut h, seed, &format!("breathTempo={option}"));
                while p.steps() < 520 {
                    block(&mut p, &mut h);
                }
                let s = p.generator().spec();
                let pass = s.bars * s.steps_per_bar;
                // To a step both have decided whole.
                h.notes.retain(|n| f64::from(n.key.1) * pass + f64::from(n.key.2) < 512.0);
                (h.notes, p.generator().settings().clock(), pass)
            };
            let (steady, even, pass) = run("today");
            for option in ["gentle", "deep"] {
                let (leaning, clock, _) = run(option);
                let id = |n: &Played| (n.key, n.same);
                let mut next = 0;
                for x in &steady {
                    let Some(k) = leaning[next..].iter().position(|y| id(y) == id(x)) else {
                        only += 1;
                        continue;
                    };
                    only += k;
                    let y = &leaning[next + k];
                    next += k + 1;
                    let at = f64::from(x.key.1) * pass + f64::from(x.key.2);
                    // Where it falls, in even steps: its step, and what is
                    // in the step or after it (a swing, a roll, a pick a
                    // beat on).
                    let at = at + (x.time - START - even.between(0.0, at)) / even.sd;
                    let shift = clock.between(0.0, at) - even.between(0.0, at);
                    let off = y.time - x.time - shift;
                    worst = worst.max(off.abs());
                    assert!(off.abs() < 0.004, "seed {seed}, {option}: {x:?} at step {at} moves {} s, its clock {shift}", y.time - x.time);
                    assert!((y.dur - x.dur).abs() <= 0.06 * x.dur, "seed {seed}, {option}: {x:?} lasts {} s", y.dur);
                    notes += 1;
                    moved += usize::from(shift != 0.0);
                    most = most.max((y.time - x.time).abs());
                }
                only += leaning.len() - next;
            }
        }
        println!("{notes} notes the same, {moved} moved, {most:.3} s at most, {:.2} ms off the clock at most; {only} in one alone", worst * 1000.0);
        // The voice budget holds what rings in seconds, so a note that just
        // finds room on the even clock may find none on the other, or the
        // other way about. With no ceiling on the budget, none does.
        assert!(only * 1000 < notes, "{only} notes of {notes} in one alone");
        assert!(moved > 100_000 && most > 0.1);
    });
}

#[test]
#[allow(clippy::many_single_char_names)] // a player, its host, an event, a step
fn a_jump_a_track_s_end_and_a_change_land_on_its_steps() {
    roomy(|| {
        for seed in breathers(6) {
            // A jump to a bar: the step it lands on is the target, and the
            // next steps fall as the clock says from there.
            let mut h = Calls::default();
            let mut p = playing(&mut h, seed, "breathTempo=deep");
            let clock = p.generator().settings().clock();
            for _ in 0..1500 {
                block(&mut p, &mut h);
            }
            assert!(p.jump(Jump::Bar(33.0)));
            let e = until(&mut p, &mut h, Kind::Jump);
            for _ in 0..64 {
                let s = until(&mut p, &mut h, Kind::Step);
                assert!((s.time - e.time - clock.between(e.step as f64, s.step as f64)).abs() < 1e-6, "seed {seed}: step {} after the jump", s.step);
            }
            // A jump to a time: the last step by then, on the breathing clock.
            assert!(p.jump(Jump::Step(4000)));
            let e = until(&mut p, &mut h, Kind::Jump);
            assert_eq!(e.step, 4000, "seed {seed}");
            let s = until(&mut p, &mut h, Kind::Step);
            assert!((s.time - e.time - clock.between(4000.0, s.step as f64)).abs() < 1e-6, "seed {seed}");

            // A track's end: at the time of its step.
            let mut h = Calls::default();
            let mut p = playing(&mut h, seed, "breathTempo=deep");
            p.set_track(&h, Track::Bars(6));
            let end = until(&mut p, &mut h, Kind::End);
            let at = end.time - START;
            let k = clock.step_by(at + 1e-6);
            assert!((clock.between(0.0, k) - at).abs() < 1e-6, "seed {seed}: the track ends on a step ({k})");
            assert_eq!(k % p.generator().spec().steps_per_bar, 0.0, "seed {seed}: on a bar");

            // A change on the next bar: the crossfade starts on one.
            let mut h = Calls::default();
            let mut p = playing(&mut h, seed, "breathTempo=deep");
            for _ in 0..2000 {
                block(&mut p, &mut h);
            }
            let spb = p.generator().spec().steps_per_bar;
            p.change(77, &Request::new(), Moment::Bar, Handover::default());
            while h.fades.is_empty() {
                block(&mut p, &mut h);
                assert!((h.frame as f64) < 60.0 * RATE, "seed {seed}: never changed");
            }
            let at = h.fades[0].0 - START;
            let k = clock.step_by(at + 1e-6);
            assert!((clock.between(0.0, k) - at).abs() < 1e-6 && k % spb == 0.0, "seed {seed}: the crossfade starts at step {k}");
        }
    });
}

/// What a pass at a time renders (an export's chunks) ends on the pass, where
/// the breathing clock has it.
#[test]
fn a_pass_at_a_time_ends_on_the_pass() {
    roomy(|| {
        let mut buf = vec![0.0f32; 1 << 22];
        let mut right = vec![0.0f32; 1 << 22];
        for seed in breathers(2) {
            let mut core = Box::new(Core::new());
            let mut p = Box::new(Player::new());
            p.start(&mut core, RATE, 2, true).expect("a player");
            p.load(seed, &ask("breathTempo=deep"));
            p.ready(&mut *core);
            let clock = p.generator().settings().clock();
            let s = p.generator().spec();
            let pass = s.bars * s.steps_per_bar;
            let mut at = 0;
            for n in 1..4 {
                let frames = p.pass_frames(&core).expect("a loop plays") as usize;
                p.render(&mut core, &mut [&mut buf[..frames], &mut right[..frames]]).expect("a render");
                at += frames;
                let end = at as f64 / RATE - START;
                assert!((end - clock.between(0.0, f64::from(n) * pass)).abs() < 2.0 / RATE, "seed {seed}: pass {n} ends at {end}");
            }
        }
    });
}

/// The mean tempo is the loop's own, and every step falls where the one
/// function says, played from the first.
#[test]
fn it_plays_its_clock_and_keeps_its_mean() {
    roomy(|| {
        for seed in breathers(6) {
            let mut h = Calls::default();
            let mut p = playing(&mut h, seed, "breathTempo=deep");
            let clock = p.generator().settings().clock();
            let spb = p.generator().spec().steps_per_bar;
            let mut last = (0.0, 0.0);
            while p.steps() < 100 * spb as u64 {
                for e in block(&mut p, &mut h).into_iter().filter(|e| e.kind == Kind::Step) {
                    let k = e.step as f64;
                    assert!((e.time - START - clock.between(0.0, k)).abs() < 1e-6, "seed {seed}: step {k}");
                    last = (k, e.time - START);
                }
            }
            let mean = last.1 / last.0 / clock.sd;
            assert!((mean - 1.0).abs() < 0.002, "seed {seed}: a mean step {mean} of the loop's own");
        }
    });
}

/// The time of a step costs the same wherever it is: nothing is walked.
#[test]
fn step_one_billion_costs_what_step_one_does() {
    let clock = Clock::new(0.2, Breath::of(77, Some("deep"), 16.0));
    let cost = |from: f64| {
        let mut best = f64::INFINITY;
        for _ in 0..20 {
            let t = Instant::now();
            let mut sum = 0.0;
            for i in 0..2000 {
                sum += clock.span(from + f64::from(i), 1.0);
            }
            assert!((sum - 400.0).abs() < 20.0, "{sum}");
            best = best.min(t.elapsed().as_secs_f64());
        }
        best
    };
    let (near, far) = (cost(1.0), cost(1e9));
    println!("2000 steps from step 1: {:.1} us, from step 1e9: {:.1} us", near * 1e6, far * 1e6);
    assert!(far < 3.0 * near, "{far} s against {near}");
}
