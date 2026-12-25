//! swellBass (`generator::layers::bass_rise`, queue item 137): a long bass
//! note rises slowly, with no strike; a choice drawn by itself (`alone`), on
//! a stream of its own. What it holds to: it goes only to loops with a bass
//! note that would rise (`bass_rise`: long, no chug, and a voice that is not
//! plucked and has no rise of its own), for about its share of them;
//! a code made before it never draws it; and where it plays, every note of
//! the loop is the one it is without it, at its time and its velocity. Only
//! how a long bass note starts moves: chugs, short notes, `pluckbass`,
//! `fifths` and `rhodesbass` are as they were. That a rising note is held at
//! today's level is the core's own test (`lib.rs`), and that no other choice moved
//! is the generation goldens'.

#![allow(clippy::cast_precision_loss)] // counts of loops, as shares

use dlcore::blocks::bass;
use dlcore::generator::Generator;
use dlcore::generator::layers::bass_rise;
use dlcore::generator::request::Request;
use dlcore::generator::rng::Rng;
use dlcore::player::host::Host;
use dlcore::player::{Player, State};
use dlcore::block::Event;
use dlcore::{BASS, BASS_CHANNEL, EXTRA, Key, QUANTUM, Tap};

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

/// Whether the loop `g` made may have it: a bass note heard that would rise,
/// by the player's own rule.
fn may(g: &Generator) -> bool {
    let step = 60.0 / g.spec().bpm / 4.0;
    g.render().bass.iter().any(|e| e.vel != 0.0 && bass_rise(e.voice.get(), e.dur * step, e.chug) > 0.0)
}

#[test]
fn it_goes_to_its_share_of_the_loops_that_may_have_it() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut of, mut on) = (0usize, 0usize);
        for seed in corpus(1500) {
            g.load_with(seed, &Request::new());
            let plays = g.render().choice("swellBass") == Some("on");
            if may(&g) {
                of += 1;
                on += usize::from(plays);
            } else {
                assert!(!plays, "seed {seed}: no bass note that rises, and it plays");
            }
        }
        let f = on as f64 / of as f64;
        assert!(of > 600 && (0.11..=0.21).contains(&f), "{on} of {of} ({f:.3}), not near 15%");
    });
}

/// A bass drawn slow enough to rise at one tempo is too short at another:
/// the choice follows the loop as it is played, asked for or not.
#[test]
fn asked_for_it_plays_only_where_a_note_rises() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut on, mut off) = (0, 0);
        for seed in corpus(300) {
            for text in ["swellBass=on", "swellBass=on,bpm=50", "swellBass=on,bpm=120", "swellBass=on,pedalBass=on,bpm=110"] {
                g.load_with(seed, &ask(text));
                let plays = g.render().choice("swellBass") == Some("on");
                assert!(!plays || may(&g), "seed {seed}, {text}: no bass note that rises, and it plays");
                on += i32::from(plays);
                off += i32::from(!plays);
            }
        }
        assert!(on > 100 && off > 100, "{on} play it, {off} do not");
    });
}

#[test]
fn a_code_made_before_it_never_draws_it() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let old = Request::new().with_version(2).expect("version 2");
        for seed in corpus(400) {
            g.load_with(seed, &old);
            assert_eq!(g.render().choice("swellBass"), Some("today"), "seed {seed}");
        }
    });
}

#[test]
fn only_long_notes_rise() {
    let near = |a: f64, b: f64| (a - b).abs() < 1e-12;
    assert!(near(bass_rise("sub", 2.0, false), 0.36));
    assert!(near(bass_rise("moogbass", 0.5, false), 0.225), "45% of a shorter note");
    for (voice, seconds, chug) in [("sub", 0.499, false), ("round", 2.0, true), ("pluckbass", 2.0, false), ("fifths", 2.0, false), ("rhodesbass", 2.0, false)] {
        assert!(near(bass_rise(voice, seconds, chug), 0.0), "{voice}, {seconds} s, chug {chug}");
    }
}

/// A host that renders nothing and writes down every note.
#[derive(Default)]
struct Calls {
    frame: u64,
    notes: Vec<Played>,
}

/// A note as the player sends it, its numbers by their bits.
#[derive(Clone, PartialEq, Debug)]
struct Played {
    voice: u32,
    channel: u32,
    parts: u32,
    dur: f64,
    at: [u64; 3],
    extra: [u64; EXTRA],
}

impl Host for Calls {
    fn frame(&self) -> u64 {
        self.frame
    }
    fn key(&mut self, _: Key) {}
    fn note(&mut self, voice: u32, channel: u32, time: f64, midi: f64, dur: f64, vel: f64, parts: u32, x: [f64; EXTRA]) {
        self.notes.push(Played { voice, channel, parts, dur, at: [time.to_bits(), midi.to_bits(), vel.to_bits()], extra: x.map(f64::to_bits) });
    }
    fn event(&mut self, _: u32, _: Event) {}
    fn damp(&mut self, _: u32, _: f64) {}
    fn set(&mut self, _: u32, _: usize, _: usize, _: f64, _: f64) {}
    fn route(&mut self, _: u32, _: usize, _: usize, _: Option<Tap>, _: f64) {}
    fn param(&mut self, _: u32, _: u32, _: f64, _: f64, _: f64) {}
    fn bass_lift(&mut self, _: f64) {}
    fn space_range(&mut self, _: usize, _: f64, _: f64) {}
    fn steal(&mut self, _: u32, _: Key, _: f64, _: f64) {}
    fn fade_all(&mut self, _: f64, _: f64) {}
}

fn play(seed: u32, text: &str, seconds: u64) -> Vec<Played> {
    let mut player = Box::new(Player::new());
    let mut host = Calls::default();
    player.attach(&mut host, 48_000.0, true);
    player.load(seed, &ask(text));
    player.ready(&mut host);
    assert_eq!(player.state(), State::Playing);
    while host.frame < seconds * 48_000 {
        player.decide(&mut host);
        host.frame += QUANTUM as u64;
    }
    host.notes
}

#[test]
fn every_note_is_the_one_it_was_but_for_its_rise() {
    roomy(|| {
        let mut g = Box::new(Generator::new());
        let (mut swelled, mut struck) = (0, 0);
        for seed in corpus(80) {
            g.load_with(seed, &ask("swellBass=on,breathTempo=today"));
            if !may(&g) {
                continue;
            }
            let on = play(seed, "swellBass=on,breathTempo=today", 20);
            let off = play(seed, "swellBass=today,breathTempo=today", 20);
            assert_eq!(on.len(), off.len(), "seed {seed}: as many notes");
            for (x, y) in on.iter().zip(off.iter()) {
                let mut same = x.clone();
                same.extra[bass::SWELL_SLOT] = y.extra[bass::SWELL_SLOT];
                assert_eq!(&same, y, "seed {seed}: a note moved");
                let is_bass = x.voice == BASS && x.channel == BASS_CHANNEL;
                let rise = f64::from_bits(x.extra[bass::SWELL_SLOT]);
                if is_bass && x.dur >= 0.5 && !matches!(x.parts & bass::KIND, bass::FIFTHS | bass::PLUCKBASS) && x.parts & bass::CHUG == 0 {
                    assert!((rise - f64::min(0.36, 0.45 * x.dur)).abs() < 1e-12, "seed {seed}: rises {rise} s of {}", x.dur);
                    swelled += 1;
                } else {
                    assert_eq!(x, y, "seed {seed}: a note that is not a long bass note moved");
                    struck += usize::from(is_bass);
                }
            }
        }
        assert!(swelled > 100 && struck > 100, "{swelled} rose, {struck} kept the strike");
        println!("swellBass on 80 corpus loops: {swelled} bass notes rose, {struck} kept the strike");
    });
}
