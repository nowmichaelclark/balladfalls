//! A loop from its seed, on the player: `dlrender --seed`
//! and `--corpus`. No note list: the core's own generator makes the loop,
//! its own sequencer plays it, pass after pass, wandering as the app's
//! does. Each render prints one line: the loop, how it was rendered, and
//! the hashes of what reached the speakers, FNV-1a over the output's float
//! samples (the 32-bit one over their words that `tools/measure.mjs` and
//! `tools/baseline.mjs` keep, and the 64-bit one over their bytes the
//! golden lists use). `--calls` writes every call the player made to the
//! core, as `tools/player.mjs --calls` writes the page's, to diff the two.

// Frame counts and rates here are bounded by the render's own length; a
// whole number is told from the rest exactly, as JavaScript tells it.
#![allow(clippy::cast_possible_truncation, clippy::cast_sign_loss, clippy::cast_precision_loss, clippy::float_cmp)]

use std::fmt::Write as _;

use dlcore::block::Event;
use dlcore::block::event::RETUNE;
use dlcore::generator::rng::Rng;
use dlcore::player::host::Host;
use dlcore::player::{Player, Request, Work};
use dlcore::{Core, EXTRA, Key, Tap};

use crate::notelist::{Fnv, wav, wav_channels};

/// Lab 152 (never merges): the loops that follow in the same track (`--then SECONDS:SEED:REQUEST`), each from the
/// first phrase line after its time, and how long the old loop's notes fall (`--cross S`).
pub static THEN: std::sync::OnceLock<(Vec<(f64, u32, String)>, f64)> = std::sync::OnceLock::new();

/// How a loop is rendered.
#[derive(Clone)]
#[allow(clippy::struct_excessive_bools)] // each a switch of its own on the command line
pub struct Way {
    pub seconds: f64,
    pub rate: f64,
    pub full: bool,
    pub layout: u32,
    pub wander: f64,
    /// The wander's salt (`--salt`; `Player::set_wander_salt`):
    /// 0, every code's own wander.
    pub salt: u32,
    pub vibes: Vec<String>,
    /// The request as text (`--request`; `Request::parse`), the vibes of
    /// `--vibes` added to it.
    pub request: Option<String>,
    /// The sketch build's levers (`--force`, `--set`,
    /// `--sketch`, `--pin`; `clip.rs`): choices forced, named constants
    /// moved, the sketch block's layer, settings pinned.
    pub clip: crate::clip::Clip,
    /// Add what the loop drew among its choices to the line (`choices=`).
    pub choices: bool,
    /// How long the track plays (`--track`; the app's length slider): at its
    /// end the core's own next loop follows, as in the app.
    pub track: Option<dlcore::player::Track>,
    /// Add the core's loudness meter to the line (`--meter`): integrated,
    /// last and loudest short-term loudness, the true peak, and the most
    /// the limiter took off.
    pub meter: bool,
    /// The level before the limiter raised by this factor (`--hot DB`), to
    /// drive the limiter on real loops: 1 for the loop as it is.
    pub hot: f64,
    /// The trim held at rest (`--trim-off`): the loop's level with no
    /// trim, as `tools/trim-fit.py` fits the estimate on.
    pub trim_off: bool,
    /// The loop's first seconds measured first by a second core, as the
    /// app's page does (`--ahead`; `Player::set_measured`).
    pub ahead: bool,
}

impl Way {
    /// What it asks the player for: `--request`'s text, with `--vibes`'s.
    ///
    /// # Errors
    /// The request's line, where it cannot be met.
    pub fn request(&self) -> Result<Request, String> {
        let text = self.request.as_deref().unwrap_or("");
        let mut request = Request::parse(text).map_err(|why| format!("--request {text}: {why}"))?;
        for id in &self.vibes {
            request = request.with_vibe(id).ok_or_else(|| format!("no vibe '{id}'"))?;
        }
        Ok(request)
    }

    /// The line's description of it.
    pub fn describe(&self) -> String {
        let vibes = if self.vibes.is_empty() { String::new() } else { format!(" vibes={}", self.vibes.join(",")) };
        let request = self.request.as_ref().map_or(String::new(), |r| format!(" request={r}"));
        format!(
            "quality={} layout={} seconds={} rate={} wander={}{vibes}{request}",
            if self.full { "full" } else { "lite" },
            if self.layout == 2 { "stereo" } else { "mono" },
            self.seconds,
            self.rate,
            self.wander
        )
    }
}

/// A rendered loop: its name, its hash line, and its samples (interleaved
/// in stereo).
pub struct Rendered {
    pub line: String,
    pub samples: Vec<f32>,
    pub calls: Option<String>,
}

/// `tools/measure.mjs`'s fingerprint: FNV-1a over the samples' words.
fn words32(samples: impl Iterator<Item = f32>) -> String {
    let mut h: u32 = 0x811c_9dc5;
    for s in samples {
        h ^= s.to_bits();
        h = h.wrapping_mul(0x0100_0193);
    }
    format!("{h:08x}")
}

/// A number as the call lists write it (`tools/player.mjs`, `num`): a whole
/// number in decimal, NaN 'nan', anything else 'x' and its bits.
fn num(out: &mut String, x: f64) {
    if x.is_nan() {
        out.push_str("nan");
    } else if x == x.trunc() && x.abs() <= 9_007_199_254_740_992.0 {
        if x == 0.0 && x.is_sign_negative() {
            out.push_str("-0");
        } else {
            let _ = write!(out, "{}", x as i64);
        }
    } else {
        let _ = write!(out, "x{:016x}", x.to_bits());
    }
}

fn nums(out: &mut String, head: &str, xs: &[f64]) {
    out.push_str(head);
    for &x in xs {
        out.push(' ');
        num(out, x);
    }
    out.push('\n');
}

/// The core, with every call the player makes to it written down.
struct Tracer<'a> {
    core: &'a mut Core,
    lines: &'a mut String,
    /// Settings a clip pins: (block, setting, value), whatever the loop sets.
    pins: &'a [(usize, usize, f64)],
    /// The level before the limiter times this (`--hot`): 1, or more to
    /// drive the limiter.
    hot: f64,
    /// Parameters held for the whole render (`--hold`): the player's calls
    /// to them are dropped.
    holds: &'a [(u32, f64)],
    /// Voices whose notes are dropped (`--drop`).
    drops: &'a [u32],
}

impl Host for Tracer<'_> {
    fn frame(&self) -> u64 {
        self.core.next_frame()
    }
    fn key(&mut self, key: Key) {
        nums(self.lines, "key", &[f64::from(key.seed), f64::from(key.pass), f64::from(key.step), f64::from(key.ord)]);
        self.core.key(key);
    }
    fn note(&mut self, voice: u32, channel: u32, time: f64, midi: f64, dur: f64, vel: f64, parts: u32, extra: [f64; EXTRA]) {
        if self.drops.contains(&voice) {
            return;
        }
        let mut xs = vec![f64::from(voice), f64::from(channel), time, midi, dur, vel, f64::from(parts)];
        xs.extend_from_slice(&extra);
        nums(self.lines, "note", &xs);
        self.core.note(voice, channel, time, midi, dur, vel, parts, extra);
    }
    fn event(&mut self, channel: u32, event: Event) {
        if event.kind == RETUNE {
            let mut xs = vec![f64::from(channel), event.time];
            xs.extend_from_slice(&event.notes);
            nums(self.lines, "retune", &xs);
        } else {
            nums(self.lines, "event", &[f64::from(channel), f64::from(event.kind), event.time, event.value]);
        }
        self.core.event(channel, event);
    }
    fn damp(&mut self, channel: u32, time: f64) {
        nums(self.lines, "damp", &[f64::from(channel), time]);
        self.core.damp(channel, time);
    }
    fn set(&mut self, channel: u32, block: usize, setting: usize, value: f64, time: f64) {
        let value = self.pins.iter().find(|p| p.0 == block && p.1 == setting).map_or(value, |p| p.2);
        nums(self.lines, "set", &[f64::from(channel), block as f64, setting as f64, value, time]);
        self.core.set(channel, block, setting, value, time);
    }
    fn route(&mut self, channel: u32, block: usize, setting: usize, from: Option<Tap>, time: f64) {
        let from_channel = from.map_or(f64::from(u32::MAX), |t| f64::from(t.channel));
        nums(self.lines, "route", &[f64::from(channel), block as f64, setting as f64, from_channel, time]);
        self.core.route(channel, block, setting, from, time);
    }
    fn param(&mut self, id: u32, op: u32, value: f64, time: f64, tau: f64) {
        if self.holds.iter().any(|h| h.0 == id) {
            return;
        }
        let value = if id == dlcore::LEVEL { value * self.hot } else { value };
        nums(self.lines, "param", &[f64::from(id), f64::from(op), value, time, tau]);
        self.core.param(id, op, value, time, tau);
    }
    fn bass_lift(&mut self, db: f64) {
        nums(self.lines, "lift", &[db]);
        self.core.bass_lift(db);
    }
    #[allow(clippy::cast_precision_loss)] // a setting's number, under 32
    fn space_range(&mut self, which: usize, lo: f64, hi: f64) {
        nums(self.lines, "space", &[which as f64, lo, hi]);
        self.core.space_range(which, lo, hi);
    }
    fn steal(&mut self, channel: u32, key: Key, from: f64, to: f64) {
        nums(self.lines, "steal", &[f64::from(channel), f64::from(key.seed), f64::from(key.pass), f64::from(key.step), f64::from(key.ord), from, to]);
        self.core.steal(channel, key, from, to);
    }
    fn fade_all(&mut self, from: f64, to: f64) {
        nums(self.lines, "fade", &[from, to]);
        self.core.fade_all(from, to);
    }
}

/// The seeds of the corpus `seed` draws (`Rng(seed).seed32()` a loop, as
/// `tools/measure.mjs` and `tools/gen-golden.mjs` draw it): its first `n`.
#[must_use]
pub fn corpus(seed: u32, n: usize) -> Vec<u32> {
    let mut r = Rng::new(seed);
    (0..n).map(|_| r.seed32()).collect()
}

/// Render the loop of `seed` as `way` says: started as the web host starts
/// a core, the loop made at once (`Player::ready`), then rendered, its
/// steps decided before each block.
pub fn render_seed(seed: u32, way: &Way, calls: bool) -> Result<Rendered, String> {
    let request = way.request()?;
    let frames = (way.seconds * way.rate).ceil() as usize;
    // A core and a player are megabytes each: built in a thread with room
    // for them on its stack, as the test host builds a core.
    let stack = (std::mem::size_of::<Core>() + std::mem::size_of::<Player>()) * 4 + (16 << 20);
    // A render ahead (`--ahead`): a second core plays the loop's first
    // seconds with no trim, and its meter's reading goes to the player.
    let measured = if way.ahead { Some(crate::notelist::roomy(stack, || measure_ahead(seed, way, &request))?) } else { None };
    // Lab 152: the loops that follow in the track are measured ahead too, each request once.
    let mut read: Vec<(u32, String, (f64, f64))> = Vec::new();
    let mut levels = Vec::new();
    if let (true, Some((then, _))) = (way.ahead, THEN.get()) {
        for (_, s, text) in then {
            let found = read.iter().find(|r| r.0 == *s && r.1 == *text).map(|r| r.2);
            let level = if let Some(l) = found {
                l
            } else {
                let r = Request::parse(text).map_err(str::to_string)?;
                let l = crate::notelist::roomy(stack, || measure_ahead(*s, way, &r))?;
                read.push((*s, text.clone(), l));
                l
            };
            levels.push(level);
        }
    }
    crate::notelist::roomy(stack, || render_on(seed, way, &request, frames, calls, measured, &levels))
}

/// The render ahead, as the page's Worker makes it (`js/export-render.js`'s
/// `measure`): a second core and player, the trim off, the loop made, its
/// late floor waited for where it comes in soon (`Player::ahead_from`),
/// then `Player::ahead_seconds` metered. Its integrated loudness (a
/// mono render's as two speakers hear it) and true peak.
fn measure_ahead(seed: u32, way: &Way, request: &Request) -> Result<(f64, f64), String> {
    use dlcore::blocks::meter::{INTEGRATED_LUFS, TRUE_PEAK_DB};
    let mut core = Box::new(Core::new());
    let mut player = Box::new(Player::new());
    let mut lines = String::new();
    core.init(way.rate);
    core.quality(way.full);
    if way.layout == 2 {
        core.set_layout(2);
    }
    player.set_wander(way.wander);
    player.set_wander_salt(way.salt);
    way.clip.apply(&mut core, &mut player)?;
    way.clip.hold(&mut core);
    {
        let mut host = Tracer { core: &mut core, lines: &mut lines, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
        player.attach(&mut host, way.rate, way.full);
        player.set_trim(true);
        player.load(seed, request);
        player.ready(&mut host);
    }
    let from = player.ahead_from();
    let seconds = player.ahead_seconds();
    let mut play = |core: &mut Core, seconds: f64| -> Result<(), String> {
        let frames = (seconds * way.rate).ceil() as usize;
        let mut left = vec![0.0f32; frames];
        let mut right = vec![0.0f32; if way.layout == 2 { frames } else { 0 }];
        let mut out: Vec<&mut [f32]> = if way.layout == 2 { vec![&mut left, &mut right] } else { vec![&mut left] };
        let mut block = String::new();
        core.render_with(&mut out, |core| {
            block.clear();
            let mut host = Tracer { core, lines: &mut block, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
            player.decide(&mut host);
        })
        .map_err(|e| e.message().to_string())
    };
    if from > 0.0 {
        play(&mut core, dlcore::player::START + from)?;
    }
    core.meter_reset();
    play(&mut core, seconds)?;
    let speakers = if way.layout == 2 { 0.0 } else { 10.0 * 2f64.log10() };
    Ok((core.meter(INTEGRATED_LUFS) + speakers, core.meter(TRUE_PEAK_DB)))
}

#[allow(clippy::too_many_lines)] // one render, as the web host plays it, step by step
fn render_on(seed: u32, way: &Way, request: &Request, frames: usize, calls: bool, measured: Option<(f64, f64)>, levels: &[(f64, f64)]) -> Result<Rendered, String> {
    let mut core = Box::new(Core::new());
    let mut player = Box::new(Player::new());
    let mut lines = String::new();
    core.init(way.rate);
    core.quality(way.full);
    if way.layout == 2 {
        core.set_layout(2);
    }
    player.set_wander(way.wander);
    player.set_wander_salt(way.salt);
    way.clip.apply(&mut core, &mut player)?;
    way.clip.hold(&mut core);
    {
        let mut host = Tracer { core: &mut core, lines: &mut lines, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
        player.attach(&mut host, way.rate, way.full);
        player.set_trim(way.trim_off);
        if let Some((lufs, tp)) = measured {
            player.set_measured(&mut host, seed, lufs, tp);
        }
        // The track's end handed over as the app's is: the
        // core makes its own next loop there, from seeds of its own.
        if let Some(track) = way.track {
            player.set_track(&host, track);
            player.set_draws(1);
        }
        player.load(seed, request);
        player.ready(&mut host);
    }
    let channels = if way.clip.stem.is_some() { 1 } else { way.layout as usize };
    let mut trim_words = String::new();
    let mut left = vec![0.0f32; frames];
    let mut right = vec![0.0f32; if channels == 2 { frames } else { 0 }];
    if let Some(stem) = way.clip.stem {
        // One channel as it goes into the mix, a block at a time, as
        // `Core::render_with` decides before each.
        let mut done = 0;
        while done < frames {
            let mut block = String::new();
            {
                let mut host = Tracer { core: &mut core, lines: &mut block, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
                player.decide(&mut host);
            }
            lines.push_str(&block);
            let frame = core.next_frame();
            let take = dlcore::QUANTUM.min(frames - done);
            left[done..done + take].copy_from_slice(&core.process(frame)[stem as usize][..take]);
            done += take;
        }
    } else {
        let mut out: Vec<&mut [f32]> = if channels == 2 { vec![&mut left, &mut right] } else { vec![&mut left] };
        let mut block = String::new();
        let mut held = Held::new(way.rate);
        let (then, cross) = THEN.get().map_or((&[][..], 1.0), |t| (&t.0[..], t.1));
        let mut asked = 0;
        core.render_with(&mut out, |core| {
            if let Some((at, seed, text)) = then.get(asked)
                && core.next_frame() as f64 >= at * way.rate
            {
                if let Ok(r) = Request::parse(text) {
                    player.change(*seed, &r, dlcore::player::Moment::Phrase, dlcore::player::Handover::Crossfade(cross));
                } else {
                    eprintln!("--then: cannot ask {text}");
                }
                if let Some(&(level, peak)) = levels.get(asked) {
                    let mut host = Tracer { core: &mut *core, lines: &mut block, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
                    player.set_measured(&mut host, *seed, level, peak);
                }
                asked += 1;
            }
            while let Some(e) = player.event() {
                if !then.is_empty() && e.kind == dlcore::player::events::Kind::Loop {
                    println!("loop at {:.3}", e.time);
                }
            }
            if way.meter {
                held.block(core);
            }
            let frame = core.next_frame();
            block.clear();
            let decided = {
                let mut host = Tracer { core, lines: &mut block, pins: &way.clip.pins, hot: way.hot, holds: &way.clip.holds, drops: &way.clip.drops };
                player.decide(&mut host)
            };

            if matches!(decided, Work::Steps(_)) {
                let _ = writeln!(lines, "at {frame}");
            }
            lines.push_str(&block);
        })
        .map_err(|e| e.message().to_string())?;
        trim_words = held.words();
    }
    if player.budget_full() > 0 {
        return Err(format!("the voice budget's list ran out of room ({} holds refused)", player.budget_full()));
    }
    let name = player.generator().spec().name.as_str().to_string();
    let mut line = format!("seed={seed} name={name} {} frames={frames}", way.describe());
    let samples: Vec<f32> = if channels == 2 {
        let _ = write!(line, " left={} right={}", words32(left.iter().copied()), words32(right.iter().copied()));
        left.iter().zip(&right).flat_map(|(&l, &r)| [l, r]).collect()
    } else {
        let _ = write!(line, " out={}", words32(left.iter().copied()));
        left
    };
    let mut h = Fnv::new();
    h.samples(&samples);
    let _ = write!(line, " hash={}{}", h.hex(), if way.meter { meter_words(&mut core) } else { String::new() });
    if way.meter {
        line.push_str(&trim_words);
        line.push_str(&notes_words(&player));
    }
    // The render ahead's reading (`--ahead`): the level and true peak a
    // second core measured, as the app's native core must read them too
    // (queue item 124d).
    if let Some((lufs, tp)) = measured {
        let _ = write!(line, " ahead={lufs:.3},{tp:.3}");
    }
    if way.choices {
        // The options the loop drew other than today's, as the old
        // index listed them: `lateFloor`, or `kick:soft`.
        let mut drawn: Vec<String> = dlcore::generator::data::CHOICES
            .iter()
            .filter_map(|c| {
                let option = player.generator().render().choice(c.id)?;
                (Some(option) != c.options.first().map(|o| o.0)).then(|| if option == "on" { c.id.to_string() } else { format!("{}:{option}", c.id) })
            })
            .collect();
        // The sketch levers that are no choice, where a clip
        // forced one.
        #[cfg(feature = "sketch")]
        drawn.extend(dlcore::levers::LEVERS.iter().filter_map(|l| {
            let option = dlcore::levers::named(l.id)?;
            (option != "today").then(|| if option == "on" { l.id.to_string() } else { format!("{}:{option}", l.id) })
        }));
        // The progression's kind, drawn outside the
        // choices: `planingSevenths` where the loop planes.
        if dlcore::generator::planing::planes(player.generator().spec()) && !drawn.iter().any(|d| d == "planingSevenths") {
            drawn.push("planingSevenths".to_string());
        }
        // The low bell, drawn outside the choices:
        // `lowBell`, or `lowBell:swell`.
        match player.generator().settings().low_bell {
            1 => drawn.push("lowBell".to_string()),
            2 => drawn.push("lowBell:swell".to_string()),
            _ => {}
        }
        // dropSpotlight: the bell in the floor drops alone.
        if player.generator().settings().spotlight {
            drawn.push("dropSpotlight".to_string());
        }
        // twang, drawn outside the choices: `twang:soft`.
        if let Some(kind) = dlcore::generator::choices::TWANG_KINDS.get(usize::from(player.generator().settings().twang)).filter(|_| player.generator().settings().twang != 0) {
            drawn.push(format!("twang:{}", kind.0));
        }
        let _ = write!(line, " choices={}", if drawn.is_empty() { "-".to_string() } else { drawn.join(",") });
    }
    Ok(Rendered { line, samples, calls: calls.then_some(lines) })
}

/// The WAV of a render.
#[must_use]
pub fn wav_of(r: &Rendered, way: &Way) -> Vec<u8> {
    // `--from` trims the head of the clip: rendered from the start, written
    // from there (as the old renderer did), so a loop's state is the
    // one it has by then.
    let layout = if way.clip.stem.is_some() { 1 } else { way.layout };
    let skip = ((way.clip.from * way.rate) as usize * layout as usize).min(r.samples.len());
    let samples = &r.samples[skip..];
    if layout == 2 { wav_channels(samples, way.rate, 2) } else { wav(samples, way.rate) }
}

/// What a loop costs to play from its seed, block by block (`--costs`): the
/// load spread across blocks as a real-time host plays it (`Player::load`,
/// no `ready`), each block's work timed (the player's `decide`, then the
/// core's block), each block's least time over `runs` renders kept (the
/// work is the same every run; the machine's own interruptions are not).
pub struct Costs {
    /// The blocks the load took, and when its first step fell.
    pub load_blocks: usize,
    /// The worst block's whole time, and its parts' worst: a load's stage,
    /// a pass drawn, steps decided, the core's own block.
    pub worst_block: f64,
    pub worst_load: f64,
    pub worst_pass: f64,
    pub worst_steps: f64,
    pub worst_audio: f64,
    /// The load's stage that cost the most.
    pub worst_stage: String,
    /// The time in all: generating (the load and the passes), deciding the
    /// steps, the core's blocks; and the audio's length.
    pub generating: f64,
    pub deciding: f64,
    pub audio: f64,
    pub seconds: f64,
}

/// Time playing the loop of `seed` as `way` says, `runs` times.
pub fn cost_seed(seed: u32, way: &Way, runs: usize) -> Result<Costs, String> {
    let request = way.request()?;
    let blocks = (way.seconds * way.rate / dlcore::QUANTUM as f64).ceil() as usize;
    let stack = (std::mem::size_of::<Core>() + std::mem::size_of::<Player>()) * 4 + (16 << 20);
    crate::notelist::roomy(stack, || {
                let mut best: Vec<(f64, f64, Work)> = vec![(f64::INFINITY, f64::INFINITY, Work::None); blocks];
                let mut stages: Vec<Option<dlcore::generator::Stage>> = vec![None; blocks];
                let mut core = Box::new(Core::new());
                let mut player = Box::new(Player::new());
                for _ in 0..runs.max(1) {
                    core.init(way.rate);
                    core.quality(way.full);
                    if way.layout == 2 {
                        core.set_layout(2);
                    }
                    player.set_wander(way.wander);
                    player.set_wander_salt(way.salt);
                    player.attach(&mut *core, way.rate, way.full);
                    player.load(seed, &request);
                    for (b, st) in best.iter_mut().zip(stages.iter_mut()) {
                        *st = (player.state() == dlcore::player::State::Loading).then(|| player.generator().stage());
                        let t0 = std::time::Instant::now();
                        let work = player.decide(&mut *core);
                        let t1 = std::time::Instant::now();
                        let frame = core.next_frame();
                        core.process(frame);
                        let t2 = std::time::Instant::now();
                        let (d, p) = ((t1 - t0).as_secs_f64(), (t2 - t1).as_secs_f64());
                        *b = (b.0.min(d), b.1.min(p), work);
                    }
                }
                let mut c = Costs {
                    load_blocks: best.iter().take_while(|b| matches!(b.2, Work::Load | Work::None)).count(),
                    worst_block: 0.0,
                    worst_load: 0.0,
                    worst_pass: 0.0,
                    worst_steps: 0.0,
                    worst_audio: 0.0,
                    worst_stage: String::new(),
                    generating: 0.0,
                    deciding: 0.0,
                    audio: 0.0,
                    seconds: blocks as f64 * dlcore::QUANTUM as f64 / way.rate,
                };
                for (&(d, p, work), st) in best.iter().zip(&stages) {
                    if work == Work::Load && d > c.worst_load {
                        c.worst_stage = st.map_or_else(|| "first pass".to_string(), |s| format!("{s:?}"));
                    }
                    c.worst_block = c.worst_block.max(d + p);
                    c.worst_audio = c.worst_audio.max(p);
                    c.audio += p;
                    match work {
                        Work::Load => {
                            c.worst_load = c.worst_load.max(d);
                            c.generating += d;
                        }
                        Work::Pass => {
                            c.worst_pass = c.worst_pass.max(d);
                            c.generating += d;
                        }
                        Work::Steps(_) => {
                            c.worst_steps = c.worst_steps.max(d);
                            c.deciding += d;
                        }
                        Work::None => c.deciding += d,
                    }
                }
                Ok(c)
            })
}

/// The core's loudness meter, as words for the line (`--meter`):
/// integrated, last and loudest short-term loudness, the true peak, and the
/// most the limiter took off since the start; then the trim (queue item
/// 124b): the trim at the end, the loop's level it reads and that level if
/// a render ahead measured it (LUFS at no trim), and the loop's own
/// target.
fn meter_words(core: &mut Core) -> String {
    use dlcore::blocks::meter::{INTEGRATED_LUFS, SHORT_LUFS, SHORT_MAX_LUFS, TRUE_PEAK_DB};
    use dlcore::trim::{TRIM_DB, TRIM_LEVEL, TRIM_MEASURED, TRIM_TARGET};
    format!(
        " lufs={:.3} short={:.3} shortmax={:.3} tp={:.3} limit={:.3} trim={:.3} level={:.3} measured={:.3} target={:.3}",
        core.meter(INTEGRATED_LUFS),
        core.meter(SHORT_LUFS),
        core.meter(SHORT_MAX_LUFS),
        core.meter(TRUE_PEAK_DB),
        core.deepest(1),
        core.trim(TRIM_DB),
        core.trim(TRIM_LEVEL),
        core.trim(TRIM_MEASURED),
        core.trim(TRIM_TARGET)
    )
}

/// The trim and the limiter as they play (`--meter`): the trim read every
/// half second, and the blocks the limiter took anything off.
struct Held {
    every: usize,
    seconds: f64,
    blocks: usize,
    limited: usize,
    last: f64,
    fastest: f64,
}

impl Held {
    fn new(rate: f64) -> Self {
        let every = ((rate / 2.0) / dlcore::QUANTUM as f64).round().max(1.0) as usize;
        Held { every, seconds: (every * dlcore::QUANTUM) as f64 / rate, blocks: 0, limited: 0, last: f64::NAN, fastest: 0.0 }
    }

    /// Before each block: the last block's limiter, and every half second
    /// the trim, once the loop's level has arrived.
    fn block(&mut self, core: &Core) {
        if self.blocks > 0 && core.reduction(1) < -0.001 {
            self.limited += 1;
        }
        // (Before the first loop's level arrives, the trim is at rest: its
        // step to the loop's is in the silence before its first note.)
        if self.blocks.is_multiple_of(self.every) && core.trim(dlcore::trim::TRIM_LEVEL).is_finite() {
            let t = core.trim(dlcore::trim::TRIM_DB);
            if self.last.is_finite() && t.is_finite() {
                self.fastest = self.fastest.max((t - self.last).abs() / self.seconds);
            }
            self.last = t;
        }
        self.blocks += 1;
    }

    /// The share of blocks the limiter took anything off, and the trim's
    /// fastest move, in dB a second.
    fn words(&self) -> String {
        format!(" limited={:.4} trimrate={:.3}", self.limited as f64 / self.blocks.max(1) as f64, self.fastest)
    }
}

/// The loop's notes as the trim's estimate reads them
/// (`generator::level`): each layer's mean power in dB (drums, bass,
/// chords, melody, texture), its level's gain in dB, its space, what a
/// render ahead's seconds play against it, its peak by its notes, and when
/// a late floor is all in. `tools/trim-fit.py` fits `[loudness estimate]`
/// from these; `tools/trim.mjs` reads a loop's level from `opens` on.
fn notes_words(player: &Player) -> String {
    let g = player.generator();
    let p = dlcore::generator::level::powers(g.spec(), g.render());
    let l = dlcore::generator::level::estimate(g.spec(), g.render(), g.settings(), player.ahead_seconds());
    let db = |x: f64| 10.0 * x.max(1e-12).log10();
    let gain = 20.0 * (dlcore::player::synth::VOLUME * g.settings().level.get()).log10();
    // When a late floor is all in (its drums and its bass arrived, and
    // faded in), in seconds from the loop's first step; 0 for none.
    let opens = g.settings().late.map_or(0.0, |l| l.drums.max(l.bass) * 15.0 / g.spec().bpm + l.fade);
    format!(
        " notes={:.2},{:.2},{:.2},{:.2},{:.2} gain={gain:.3} space={:.3} early={:.3} peak={:.3} opens={opens:.2}",
        db(p[0]),
        db(p[1]),
        db(p[2]),
        db(p[3]),
        db(p[4]),
        g.spec().tone[1],
        l.early,
        l.peak
    )
}
