//! The trim through the player (queue item 124b): a render ahead in a
//! second core reads a loop's level with the trim off, and the core that
//! plays takes the loop's trim from that reading, from its first step, or,
//! when the reading comes after the loop started, by one glide at
//! `[loudness trim] rate` at most.

use dlcore::Core;
use dlcore::blocks::limiter::LIMITER;
use dlcore::blocks::meter::{INTEGRATED_LUFS, TRUE_PEAK_DB};
use dlcore::player::{Player, Request, START};
use dlcore::trim::{TRIM_DB, TRIM_LEVEL, TRIM_MEASURED};

/// A thread with room for two cores and two players.
fn roomy(f: impl FnOnce() + Send + 'static) {
    let stack = (std::mem::size_of::<Core>() + std::mem::size_of::<Player>()) * 8 + (16 << 20);
    std::thread::Builder::new().stack_size(stack).spawn(f).expect("a thread").join().expect("the test");
}

/// shaisk-sha, a short loop with no late floor.
const SEED: u32 = 1_027_928_796;
const RATE: f64 = 22_050.0;

// A few seconds of frames, a whole positive number.
#[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
fn play(core: &mut Core, player: &mut Player, seconds: f64) {
    let frames = (seconds * RATE).ceil() as usize;
    let mut left = vec![0.0f32; frames];
    let mut right = vec![0.0f32; frames];
    player.render(core, &mut [&mut left, &mut right]).expect("a render");
}

/// A player at `RATE`, stereo, full quality.
fn started(trim_off: bool) -> (Box<Core>, Box<Player>) {
    let mut core = Box::new(Core::new());
    let mut player = Box::new(Player::new());
    player.start(&mut core, RATE, 2, true).expect("a player");
    player.set_trim(trim_off);
    (core, player)
}

/// The render ahead, as a host makes it: the loop's level and true peak.
fn measured() -> (f64, f64) {
    let (mut core, mut player) = started(true);
    player.load(SEED, &Request::new());
    player.ready(&mut *core);
    let from = player.ahead_from();
    assert!(from == 0.0, "the test loop has no late floor: {from}");
    play(&mut core, &mut player, 0.25);
    assert!(core.trim(TRIM_DB).abs() < 1e-9, "the trim off is 0 dB: {}", core.trim(TRIM_DB));
    core.meter_reset();
    let seconds = player.ahead_seconds();
    play(&mut core, &mut player, seconds);
    (core.meter(INTEGRATED_LUFS), core.meter(TRUE_PEAK_DB))
}

/// The trim a reading asks for: the target's, or where the budget holds
/// it back, the held budget's.
fn wanted(level: f64, peak: f64) -> f64 {
    let free = (LIMITER.target - level).clamp(LIMITER.low, LIMITER.high);
    let peak = peak + LIMITER.ahead_margin;
    if LIMITER.ceiling + LIMITER.budget - peak < free { (LIMITER.ceiling + LIMITER.held_budget - peak).max(LIMITER.low) } else { free }
}

#[test]
fn a_reading_before_the_start_sets_the_trim_from_the_first_step() {
    roomy(|| {
        let (level, peak) = measured();
        let (mut core, mut player) = started(false);
        player.set_measured(&mut *core, SEED, level, peak);
        player.load(SEED, &Request::new());
        player.ready(&mut *core);
        play(&mut core, &mut player, START + 0.1);
        assert!((core.trim(TRIM_MEASURED) - level).abs() < 1e-9, "{} against {level}", core.trim(TRIM_MEASURED));
        let want = wanted(level, peak);
        assert!((core.trim(TRIM_DB) - want).abs() < 1e-6, "{} against {want}", core.trim(TRIM_DB));
        // It holds.
        play(&mut core, &mut player, 10.0);
        assert!((core.trim(TRIM_DB) - want).abs() < 1e-6);
    });
}

#[test]
fn a_late_reading_glides_once_at_the_rate() {
    roomy(|| {
        let (level, peak) = measured();
        let (mut core, mut player) = started(false);
        player.load(SEED, &Request::new());
        player.ready(&mut *core);
        play(&mut core, &mut player, 1.0);
        assert!(core.trim(TRIM_MEASURED).is_nan(), "on its notes' level first");
        let notes = core.trim(TRIM_DB);
        // The reading comes a second in; the trim glides there.
        player.set_measured(&mut *core, SEED, level, peak);
        // The rate over the frames the core rendered between readings: a
        // half second is not a whole number of blocks, so a reading can
        // hold a block more than half a second of the glide.
        let mut last = notes;
        let mut at = core.next_frame();
        let mut fastest = 0.0f64;
        for _ in 0..40 {
            play(&mut core, &mut player, 0.5);
            let t = core.trim(TRIM_DB);
            let now = core.next_frame();
            #[allow(clippy::cast_precision_loss)] // frames, exact
            let seconds = (now - at) as f64 / RATE;
            fastest = fastest.max((t - last).abs() / seconds);
            last = t;
            at = now;
        }
        assert!(fastest <= LIMITER.rate + 1e-6, "{fastest} dB a second");
        assert!((core.trim(TRIM_LEVEL) - level).abs() < 1e-9);
        let want = wanted(level, peak);
        assert!((last - want).abs() < 1e-6, "{last} against {want} (from {notes})");
    });
}
