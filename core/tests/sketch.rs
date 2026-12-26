//! The sketch build's levers: choices forced, constants
//! moved, the sketch slot. Only with `--features sketch`; the app's build
//! has none of it (`tools/build-core.sh --check` holds the bytes).
#![cfg(feature = "sketch")]
// Steps and notes are whole or exact thirds the levers place, and the loops' sizes are
// a few hundred: the casts are safe and the compares are of values copied, not computed.
#![allow(clippy::float_cmp, clippy::cast_possible_truncation, clippy::cast_sign_loss, clippy::cast_precision_loss)]

use dlcore::generator::Generator;
use dlcore::tuning;

const SEED: u32 = 982_035_031;

/// Run `body` on a thread with room for a generator (megabytes of lists).
fn big(body: fn()) {
    std::thread::Builder::new().stack_size(64 << 20).spawn(body).expect("a thread").join().expect("the test");
}

fn choice(g: &mut Generator, id: &str) -> Option<&'static str> {
    g.load(SEED, &[]);
    g.render().choice(id)
}

#[test]
fn a_forced_choice_is_drawn_and_lifting_it_restores_the_draw() {
    big(|| {
    let mut g = Box::new(Generator::new());
    let drew = choice(&mut g, "lateFloor");
    g.force("lateFloor", Some("on")).expect("a real choice and option");
    assert_eq!(choice(&mut g, "lateFloor"), Some("on"));
    g.force("lateFloor", None).expect("a real choice");
    assert_eq!(choice(&mut g, "lateFloor"), drew, "the force is lifted");
    });
}

#[test]
fn a_force_naming_nothing_real_says_so() {
    big(|| {
    let mut g = Box::new(Generator::new());
    assert_eq!(g.force("noSuchChoice", Some("on")), Err("no such choice"));
    assert_eq!(g.force("lateFloor", Some("noSuchOption")), Err("no such option"));
    });
}

#[test]
fn a_constant_moves_only_when_named_and_finite() {
    let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    assert!(!tuning::set("no.SUCH", 1.0));
    assert!(!tuning::set("bass.LIFT_DB", f64::NAN));
    assert!((tuning::get("bass.LIFT_DB", 3.0) - 3.0).abs() < f64::EPSILON, "the default until set");
    assert!(tuning::set("bass.LIFT_DB", 5.5));
    assert!((tuning::get("bass.LIFT_DB", 3.0) - 5.5).abs() < f64::EPSILON);
    // Other tests share the process: put it back.
    assert!(tuning::set("bass.LIFT_DB", 3.0));
}

// ---------------------------------------------------------------------
// The levers: forceable in a sketch build, off bit for
// bit today. They are process-wide like the constants, so a test that
// forces one holds this lock.

use dlcore::levers;
use std::sync::Mutex;

static LEVERS: Mutex<()> = Mutex::new(());

/// A few loops with drums and chords, by seed.
const SEEDS: [u32; 6] = [982_035_031, 1, 7, 42, 1_234_567, 20_261_108];

/// Make the loop of `seed`, with `lever` at `option`, and hand it to `body`;
/// the lever is put back after.
fn with(lever: &str, option: Option<&str>, seed: u32, body: impl FnOnce(&Generator)) {
    let mut g = Box::new(Generator::new());
    g.force(lever, option).expect("a real lever and option");
    g.load(seed, &[]);
    body(&g);
    g.force(lever, None).expect("a real lever");
}

/// The drums of a loop as (step, micro, instrument, velocity), in order.
fn drums(g: &Generator) -> Vec<(f64, f64, String, f64)> {
    g.render().drums.iter().map(|e| (e.step, e.micro.unwrap_or(0.0), e.inst.get().to_string(), e.vel)).collect()
}

/// The harmony's slots as (root, notes).
fn slots(g: &Generator) -> Vec<(f64, Vec<i16>)> {
    g.render().harmony.slots.iter().map(|s| (s.root_midi, s.notes.iter().copied().collect())).collect()
}

#[test]
fn the_levers_are_choices_to_force_and_off_they_change_nothing() {
    big(|| {
        let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let mut g = Box::new(Generator::new());
        for lever in &levers::LEVERS {
            assert_eq!(g.force(lever.id, Some("noSuchOption")), Err("no such option"));
            g.load(SEEDS[0], &[]);
            assert_eq!(levers::named(lever.id), Some("today"), "{} starts off", lever.id);
        }
        for seed in SEEDS {
            let plain = Box::new({
                let mut g = Generator::new();
                g.load(seed, &[]);
                (drums(&g), slots(&g))
            });
            // Forced on and lifted again: the loop is the plain one.
            let (lever, option) = ("planingSevenths", "on");
            g.force(lever, Some(option)).expect("a lever");
            g.load(seed, &[]);
            assert_eq!(levers::named(lever), Some(option));
            g.force(lever, None).expect("a lever");
            g.load(seed, &[]);
            assert_eq!((drums(&g), slots(&g)), *plain, "{lever} lifted, seed {seed}");
        }
    });
}

#[test]
fn planing_sevenths_are_major_sevenths_a_whole_step_or_a_minor_third_apart() {
    big(|| {
        let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        for seed in SEEDS {
            with("planingSevenths", Some("on"), seed, |g| {
                let s = slots(g);
                assert!(s.len() >= 2, "a progression, seed {seed}");
                for (root, notes) in &s {
                    let pcs: Vec<i16> = {
                        let mut v: Vec<i16> = notes.iter().map(|n| (n - *root as i16).rem_euclid(12)).collect();
                        v.sort_unstable();
                        v
                    };
                    assert_eq!(pcs, vec![0, 4, 7, 11], "a major seventh on {root}: {notes:?}, seed {seed}");
                }
                for pair in s.windows(2) {
                    let by = (pair[1].0 - pair[0].0).abs();
                    assert!(by == 2.0 || by == 3.0, "roots {} then {} (seed {seed})", pair[0].0, pair[1].0);
                }
                // The chords layer plays them.
                assert!(g.render().chords.iter().any(|e| e.vel != 0.0));
            });
        }
    });
}

// ---------------------------------------------------------------------
// The constants: slowOpening's wait and fade, and the
// loop's tuning.

use dlcore::Core;
use dlcore::player::{Player, Request};

/// The seconds lateFloor makes the kit and the bass wait in the loop of
/// `seed` when it is forced on, with the constants as they stand.
fn wait_of(seed: u32) -> f64 {
    let mut g = Box::new(Generator::new());
    g.force("lateFloor", Some("on")).expect("a real choice");
    g.load(seed, &[]);
    let late = g.settings().late.expect("lateFloor forced on");
    late.bars * g.spec().steps_per_bar * 60.0 / g.spec().bpm / 4.0
}

#[test]
fn a_slow_opening_can_wait_past_thirty_seconds_and_the_same_draw_stays_in_order() {
    big(|| {
        let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let seeds = [SEEDS.as_slice(), &[3, 5, 11, 13, 17, 19, 23, 29]].concat();
        let today: Vec<f64> = seeds.iter().map(|&s| wait_of(s)).collect();
        // The data's wait is 8 to 30 s, to a whole round of two bars.
        let bar = |seed: u32| {
            let mut g = Box::new(Generator::new());
            g.load(seed, &[]);
            g.spec().steps_per_bar * 60.0 / g.spec().bpm / 4.0
        };
        for (&seed, &w) in seeds.iter().zip(&today) {
            assert!(w <= 30.0 + 2.0 * bar(seed), "{w} s, seed {seed}");
        }
        assert!(tuning::set("latefloor.SECONDS_MAX", 90.0));
        let slow: Vec<f64> = seeds.iter().map(|&s| wait_of(s)).collect();
        assert!(tuning::set("latefloor.SECONDS_MAX", 30.0));
        let back: Vec<f64> = seeds.iter().map(|&s| wait_of(s)).collect();
        assert_eq!(back, today, "the data's own top is the draw as it was");
        for ((&seed, &was), &now) in seeds.iter().zip(&today).zip(&slow) {
            assert!(now >= was - 1e-9, "the same draw reaches further, seed {seed}: {was} then {now}");
            assert!(now <= 90.0 + 2.0 * bar(seed), "{now} s, seed {seed}");
        }
        assert!(slow.iter().any(|&w| w > 45.0), "some loop waits past 45 s: {slow:?}");
    });
}

/// `seconds` of the loop of `seed` through the player, lateFloor forced on,
/// mono at 22,050 Hz, and the frame the kit arrives at.
fn opening(seed: u32, seconds: f64) -> (Vec<f32>, usize) {
    const RATE: f64 = 22_050.0;
    let mut core = Box::new(Core::new());
    let mut player = Box::new(Player::new());
    player.start(&mut core, RATE, 1, true).expect("a player");
    player.force_choice("lateFloor", Some("on")).expect("a real choice");
    player.load(seed, &Request::new());
    player.ready(&mut *core);
    let g = player.generator();
    let late = g.settings().late.expect("lateFloor forced on");
    let arrives = (late.drums.min(late.bass) * 60.0 / g.spec().bpm / 4.0 * RATE) as usize;
    let mut out = vec![0.0f32; (seconds * RATE) as usize];
    for chunk in out.chunks_mut(512) {
        player.render(&mut core, &mut [chunk]).expect("a render");
    }
    (out, arrives)
}

fn rms(x: &[f32]) -> f64 {
    (x.iter().map(|v| f64::from(*v).powi(2)).sum::<f64>() / x.len().max(1) as f64).sqrt()
}

#[test]
fn the_floor_fades_up_over_the_fade_and_nothing_before_it_moves() {
    const RATE: usize = 22_050;
    let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    // A wait of exactly the data's low end (8 s, to two bars), so the render
    // is short.
    assert!(tuning::set("latefloor.SECONDS_MAX", 8.0));
    let seed = SEEDS[0];
    let (plain, arrives) = std::thread::Builder::new().stack_size(256 << 20).spawn(move || opening(seed, 24.0)).expect("a thread").join().expect("a render");
    assert!(tuning::set("latefloor.FADE", 6.0));
    let (faded, same) = std::thread::Builder::new().stack_size(256 << 20).spawn(move || opening(seed, 24.0)).expect("a thread").join().expect("a render");
    assert!(tuning::set("latefloor.FADE", 0.0));
    assert!(tuning::set("latefloor.SECONDS_MAX", 30.0));
    assert_eq!(arrives, same);
    assert!(arrives > 4 * RATE && arrives < 12 * RATE, "arrives at frame {arrives}");
    // The core plays the first notes a little ahead of the step, so the
    // floor's frame is the step's, give or take the render-ahead.
    let before = arrives.saturating_sub(RATE / 2);
    assert!(plain[..before] == faded[..before], "nothing before the floor moves");
    let (a, b) = (arrives + RATE / 2, arrives + 5 * RATE / 2);
    assert!(rms(&faded[a..b]) < 0.8 * rms(&plain[a..b]), "the fade is quieter at first: {} against {}", rms(&faded[a..b]), rms(&plain[a..b]));
    // Past the fade, the floor is at its level again.
    let (c, d) = (arrives + 8 * RATE, arrives + 10 * RATE);
    assert!(d <= plain.len());
    assert!((rms(&faded[c..d]) / rms(&plain[c..d]) - 1.0).abs() < 0.15, "{} against {}", rms(&faded[c..d]), rms(&plain[c..d]));
}

#[test]
fn the_tuning_offset_moves_a_note_by_its_cents_and_zero_is_a_440() {
    use dlcore::blocks::midi_to_freq;
    let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    assert!((midi_to_freq(69.0) - 440.0).abs() < 1e-12);
    assert!(tuning::set("master.CENTS", 100.0));
    assert!((midi_to_freq(69.0) - 466.163_761_518_089_9).abs() < 1e-6);
    assert!(tuning::set("master.CENTS", -40.0));
    let flat = midi_to_freq(60.0);
    assert!(tuning::set("master.CENTS", 0.0));
    let at = midi_to_freq(60.0);
    assert!((flat / at - 2f64.powf(-40.0 / 1200.0)).abs() < 1e-9, "{}", flat / at);
}

// ---------------------------------------------------------------------
// A retune at every chord (`chords.RETUNE`).

use dlcore::block::{Event, event};
use dlcore::player::host::Host;
use dlcore::{CHORDS, EXTRA, Key, Tap};

/// The core, with the retunes the chords channel is sent written down.
struct Retunes<'a> {
    core: &'a mut Core,
    chords: &'a mut Vec<(f64, Vec<f64>)>,
}

impl Host for Retunes<'_> {
    fn frame(&self) -> u64 {
        self.core.next_frame()
    }
    fn key(&mut self, key: Key) {
        self.core.key(key);
    }
    fn note(&mut self, voice: u32, channel: u32, time: f64, midi: f64, dur: f64, vel: f64, parts: u32, extra: [f64; EXTRA]) {
        self.core.note(voice, channel, time, midi, dur, vel, parts, extra);
    }
    fn event(&mut self, channel: u32, e: Event) {
        if channel == CHORDS && e.kind == event::RETUNE {
            self.chords.push((e.time, e.chord().to_vec()));
        }
        self.core.event(channel, e);
    }
    fn damp(&mut self, channel: u32, time: f64) {
        self.core.damp(channel, time);
    }
    fn set(&mut self, channel: u32, block: usize, setting: usize, value: f64, time: f64) {
        self.core.set(channel, block, setting, value, time);
    }
    fn route(&mut self, channel: u32, block: usize, setting: usize, from: Option<Tap>, time: f64) {
        self.core.route(channel, block, setting, from, time);
    }
    fn param(&mut self, id: u32, op: u32, value: f64, time: f64, tau: f64) {
        self.core.param(id, op, value, time, tau);
    }
    fn bass_lift(&mut self, db: f64) {
        self.core.bass_lift(db);
    }
    fn steal(&mut self, channel: u32, key: Key, from: f64, to: f64) {
        self.core.steal(channel, key, from, to);
    }
    fn fade_all(&mut self, from: f64, to: f64) {
        self.core.fade_all(from, to);
    }
    fn space_range(&mut self, which: usize, lo: f64, hi: f64) {
        self.core.space_range(which, lo, hi);
    }
}

/// The retunes of the chords channel in the first `seconds` of the loop of
/// `seed`, and whether the loop has the organ, and its slots' chords.
fn retunes(seed: u32, seconds: f64) -> (Vec<(f64, Vec<f64>)>, bool, usize) {
    let mut core = Box::new(Core::new());
    let mut player = Box::new(Player::new());
    player.start(&mut core, 22_050.0, 1, true).expect("a player");
    player.load(seed, &Request::new());
    player.ready(&mut *core);
    let organ = player.generator().settings().organ.is_some();
    let slots = player.generator().render().harmony.slots.len();
    let mut chords = Vec::new();
    let mut out = vec![0.0f32; (seconds * 22_050.0) as usize];
    core.render_with(&mut [&mut out], |core| {
        player.decide(&mut Retunes { core, chords: &mut chords });
    })
    .expect("a render");
    (chords, organ, slots)
}

#[test]
fn the_chords_hear_every_chord_with_the_constant_on_and_no_organ_and_nothing_with_it_off() {
    let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    let ran = std::thread::Builder::new()
        .stack_size(256 << 20)
        .spawn(|| {
            let mut checked = 0;
            for seed in &SEEDS[..4] {
                let seed = *seed;
                let (today, organ, _) = retunes(seed, 8.0);
                assert!(tuning::set("chords.RETUNE", 1.0));
                let (every, same, slots) = retunes(seed, 8.0);
                assert!(tuning::set("chords.RETUNE", 0.0));
                assert_eq!(organ, same);
                if organ {
                    assert_eq!(every, today, "the organ keeps its own retunes, seed {seed}");
                    continue;
                }
                assert!(today.is_empty(), "no retune without the organ today, seed {seed}");
                assert!(!every.is_empty() && slots > 0, "a retune a chord, seed {seed}");
                for (_, chord) in &every {
                    assert!(!chord.is_empty() && chord.len() <= event::NOTES);
                    assert!(chord.windows(2).all(|w| w[0] < w[1]), "low to high, each once: {chord:?}");
                }
                checked += 1;
            }
            checked
        })
        .expect("a thread")
        .join()
        .expect("the test");
    assert!(ran > 0, "some loop has no organ");
}

// ---------------------------------------------------------------------
// dropSpotlight's route (`dlrender --route sketch=drums`): a layer's signal
// into the sketch block's mod, as the kick's is into the bass's duck.

#[test]
fn a_layer_routes_into_the_sketch_exactly_when_the_sketch_declares_a_mod() {
    std::thread::Builder::new().stack_size(256 << 20).spawn(routes).expect("a thread").join().expect("the test");
}

fn routes() {
    use dlcore::block::Block;
    use dlcore::blocks::{own, sketch::Sketch};
    use dlcore::{BASS_CHANNEL, DRUMS_CHANNEL, MELODY};
    let mut core = Box::new(Core::new());
    let drums = Some(Tap { channel: DRUMS_CHANNEL, block: None });
    // The shape the lever calls, into a block that has a mod.
    assert!(core.route(BASS_CHANNEL, own::SUB_DUCK, 0, drums, 0.0));
    let declares = !<Sketch as Block>::MODS.is_empty();
    for channel in [MELODY, CHORDS, BASS_CHANNEL, DRUMS_CHANNEL] {
        assert_eq!(core.route(channel, own::SKETCH, 0, drums, 0.0), declares, "channel {channel}");
    }
    assert!(!core.route(MELODY, own::SKETCH, <Sketch as Block>::MODS.len(), drums, 0.0), "no mod past the last");
}

// ---------------------------------------------------------------------
// The two bass constants of item 153.

/// A bass note of 0.9 s at A2 (110 Hz), alone, and its level at `hz` from
/// `from` seconds on, over 0.1 s (whole cycles of 110 Hz).
fn bass_at(voice: u32, from: f64, hz: f64) -> f64 {
    use dlcore::block::{Context, NO_EXTRA, Note, Play, solo};
    const RATE: f64 = 48_000.0;
    let mut waves = Box::new(dlcore::wave::Waves::new());
    waves.build(RATE as f32, &mut Box::new(dlcore::wave::Fft::new()));
    let noise = vec![0.0f32; 48_000];
    let cx = Context { rate: RATE, waves: &waves, noise: &noise };
    let mut note = Note::probe(dlcore::BASS, dlcore::BASS_CHANNEL, 45.0, voice, NO_EXTRA);
    note.dur = 0.9;
    // The pluck's click: its two draws.
    (note.extra[0], note.extra[1]) = (0.5, 0.5);
    let mut out = Vec::new();
    let mut block = Box::new(dlcore::blocks::bass::Bass::new());
    solo(&mut *block, &note, &cx, 3.0, Play::Mono, |b| out.extend_from_slice(b));
    let start = ((note.time + from) * RATE) as usize;
    let (mut re, mut im) = (0.0, 0.0);
    for (n, x) in out[start..start + 4800].iter().enumerate() {
        let turn = std::f64::consts::TAU * hz * n as f64 / RATE;
        re += f64::from(*x) * turn.cos();
        im += f64::from(*x) * turn.sin();
    }
    re.hypot(im)
}

#[test]
fn a_plucked_bass_leaves_no_harmonics_behind_and_a_soft_sub_has_no_saw() {
    use dlcore::blocks::bass::{PLUCKBASS, SUB};
    // The wave tables are built on the stack: a thread with room for them.
    big(|| {
    let _held = LEVERS.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    let db = |a: f64, b: f64| 20.0 * (a / b).log10();
    // The pluck, 0.6 s in: its 2nd partial against its fundamental.
    let ring = || db(bass_at(PLUCKBASS, 0.6, 220.0), bass_at(PLUCKBASS, 0.6, 110.0));
    let today = ring();
    assert!(tuning::set("bass.PLUCK_TAIL", 1.0));
    let fixed = ring();
    assert!(tuning::set("bass.PLUCK_TAIL", 0.0));
    assert!(today > 15.0, "today the harmonics outlast the pluck: {today}");
    assert!(fixed < 3.0, "they fall with it: {fixed}");
    // The sub, held: its fundamental stays, its 6th partial goes.
    let sub = |hz| bass_at(SUB, 0.3, hz);
    let (f, sixth) = (sub(110.0), sub(660.0));
    assert!(tuning::set("bass.SUB_SOFT", 1.0));
    let (soft_f, soft_sixth) = (sub(110.0), sub(660.0));
    assert!(tuning::set("bass.SUB_SOFT", 0.0));
    assert!(db(soft_f, f).abs() < 1.0, "nearly the same fundamental: {}", db(soft_f, f));
    assert!(db(soft_sixth, sixth) < -20.0, "no saw: {}", db(soft_sixth, sixth));
    });
}
