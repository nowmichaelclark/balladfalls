//! The render ahead (queue item 124d): every loop at one level in the app,
//! as on the web. A second core and player, never the engine's, play a
//! loop's first seconds with the trim off on a thread of their own, at a
//! low priority, and read the meter. The page hands the reading to the core
//! that plays (`playMeasured`, `Player::set_measured`), as it hands the
//! reading of its Worker in a browser (`js/level.js`).
//!
//! The measurement is `js/export-render.js`'s `measure` and `dlrender
//! --ahead`'s `measure_ahead`, call for call: the same core gives the same
//! reading (CI holds it to `dlrender --ahead`'s, to three decimals, here
//! and on the emulator).
//!
//! The audio thread never meets this: the second core is this thread's
//! alone, it shares no lock with `fill`, and its jobs and answers wait
//! under a mutex that only the bridge's thread and this one take.

use std::collections::VecDeque;
use std::fmt::Write as _;
use std::ptr;
use std::sync::{Condvar, Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use dlcore::Core;
use dlcore::blocks::meter::{INTEGRATED_LUFS, TRUE_PEAK_DB};
use dlcore::player::{Player, Request, START};

use crate::engine::{CHUNK, CORE, PLAYER};
use crate::json::{Value, number, string};

/// The jobs that may wait at once (the page keeps two waiting and one being
/// read): the oldest go first.
const WAITING: usize = 4;

/// A loop to measure, as the core that plays will play it.
#[derive(Clone, Copy)]
pub struct Job {
    /// The page's number for the job, said back with its answer.
    pub id: f64,
    pub seed: u32,
    pub request: Request,
    /// How far each pass wanders, and its salt.
    pub wander: f64,
    pub salt: u32,
    pub rate: f64,
    /// 1 mono, 2 stereo.
    pub layout: u32,
    /// The full mix, or Lite's.
    pub full: bool,
}

impl Job {
    /// The page's `measure` message's job (`js/level.js`): `{ id, seed,
    /// ask, wander, salt, rate, layout, full }`.
    #[must_use]
    pub fn of(j: &Value) -> Job {
        Job {
            id: j.get("id").num_or_zero(),
            seed: j.get("seed").u32(),
            request: crate::bridge::ask(j.get("ask")).request,
            wander: j.get("wander").num_or_zero(),
            salt: j.get("salt").u32(),
            rate: j.get("rate").num(),
            layout: if j.get("layout").u32() == 2 { 2 } else { 1 },
            full: j.get("full").truthy(),
        }
    }

    /// A line `dlrender --corpus ... --ahead --meter` printed (`seed=`,
    /// `quality=`, `layout=`, `rate=`, `wander=`; no request), as a job.
    /// None for a line without a seed or a rate.
    #[must_use]
    pub fn of_line(line: &str) -> Option<Job> {
        let word = |k: &str| line.split(' ').find_map(|w| w.strip_prefix(k).and_then(|w| w.strip_prefix('=')));
        Some(Job {
            id: 0.0,
            seed: word("seed")?.parse().ok()?,
            request: Request::new(),
            wander: word("wander").and_then(|w| w.parse().ok()).unwrap_or(0.0),
            salt: word("salt").and_then(|w| w.parse().ok()).unwrap_or(0),
            rate: word("rate")?.parse().ok()?,
            layout: if word("layout") == Some("stereo") { 2 } else { 1 },
            full: word("quality") != Some("lite"),
        })
    }
}

/// How the render ahead's thread shares the processor: it renders `BURST`
/// seconds of audio, then rests `REST` times as long as that took, so it
/// takes a sixth of one core at most. Flat out, on CI's emulator, it made
/// the audio thread's callbacks 16% slower (the caches and the memory are
/// shared); the item allows 5% (queue item 124d). The reading is the same,
/// and comes later: about 6 s on the emulator for a loop at full quality.
const BURST: f64 = 0.5;
const REST: f64 = 5.0;

/// A second core and player, and the planes they render into.
pub struct Measurer {
    core: Box<Core>,
    player: Box<Player>,
    planes: Vec<[f32; CHUNK]>,
    /// Rest between bursts (`REST`), or render straight through (a test's,
    /// or `NativeCore.measureLine`'s).
    paced: bool,
}

impl Default for Measurer {
    fn default() -> Self {
        Self::new()
    }
}

impl Measurer {
    /// A core and a player of their own (megabytes each: made on the heap,
    /// copied from the engine's templates, never on a stack).
    #[must_use]
    pub fn new() -> Measurer {
        let mut core = Box::<Core>::new_uninit();
        let mut player = Box::<Player>::new_uninit();
        // SAFETY: the templates are plain data (no pointers but to
        // statics), so their copies are a core and a player of their own.
        let (core, player) = unsafe {
            ptr::copy_nonoverlapping(&raw const CORE.0, core.as_mut_ptr(), 1);
            ptr::copy_nonoverlapping(&raw const PLAYER.0, player.as_mut_ptr(), 1);
            (core.assume_init(), player.assume_init())
        };
        Measurer { core, player, planes: vec![[0.0; CHUNK]; 2], paced: false }
    }

    /// A measurer that rests between its bursts (`BURST`, `REST`), as the
    /// render ahead's thread does beside the audio thread.
    #[must_use]
    pub fn paced() -> Measurer {
        Measurer { paced: true, ..Measurer::new() }
    }

    /// Measure `job`'s loop: its integrated loudness (LUFS; a mono
    /// render's as two speakers hear it, 3.01 dB over its one channel) and
    /// true peak (dBTP), at no trim. Each job starts from a fresh core and
    /// player, so no loop's state carries into the next.
    ///
    /// # Errors
    ///
    /// The core's refusal, in plain words.
    pub fn measure(&mut self, job: &Job) -> Result<(f64, f64), &'static str> {
        // SAFETY: as in `new`; the old core and player are plain data, with
        // nothing to drop.
        unsafe {
            ptr::copy_nonoverlapping(&raw const CORE.0, &raw mut *self.core, 1);
            ptr::copy_nonoverlapping(&raw const PLAYER.0, &raw mut *self.player, 1);
        }
        let Measurer { core, player, planes, paced } = self;
        let paced = *paced;
        let (core, player) = (&mut **core, &mut **player);
        player.start(core, job.rate, job.layout, job.full).map_err(|_| "the core can't play at that rate or layout")?;
        if !core.mixing() {
            return Err("no mix at that rate");
        }
        player.set_trim(true);
        player.set_wander(job.wander);
        player.set_wander_salt(job.salt);
        player.load(job.seed, &job.request);
        player.ready(core);
        // Where the open loop starts, and how long it is measured
        // (`Player::ahead_from`, `Player::ahead_seconds`).
        let from = player.ahead_from();
        let seconds = player.ahead_seconds();
        let layout = job.layout as usize;
        let mut play = |core: &mut Core, seconds: f64| -> Result<(), &'static str> {
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss, reason = "seconds of audio in frames, far inside usize")]
            let mut left = (seconds * job.rate).ceil() as usize;
            #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss, reason = "half a second in frames")]
            let burst = (BURST * job.rate) as usize;
            let mut began = Instant::now();
            let mut done = 0;
            while left > 0 {
                let n = left.min(CHUNK);
                let [l, r] = &mut planes[..] else { unreachable!("two planes") };
                let mut both: [&mut [f32]; 2] = [&mut l[..n], &mut r[..n]];
                player.render(core, &mut both[..layout]).map_err(|_| "the core would not render")?;
                left -= n;
                done += n;
                if paced && done >= burst {
                    std::thread::sleep(began.elapsed().mul_f64(REST));
                    began = Instant::now();
                    done = 0;
                }
            }
            Ok(())
        };
        // A late floor that comes in soon is waited for: the seconds
        // measured are the open loop's (the lead-in, START, first).
        if from > 0.0 {
            play(core, START + from)?;
        }
        core.meter_reset();
        play(core, seconds)?;
        let speakers = if job.layout == 2 { 0.0 } else { 10.0 * 2f64.log10() };
        Ok((core.meter(INTEGRATED_LUFS) + speakers, core.meter(TRUE_PEAK_DB)))
    }
}


/// The jobs waiting, the answers waiting for the page, and the page they
/// belong to.
struct Queue {
    jobs: VecDeque<Job>,
    answers: Vec<String>,
    /// Counts the pages: a job's answer is the page's only while this is
    /// the number it was asked under.
    page: u64,
    /// The thread is there (it is started at the first job).
    started: bool,
}

static QUEUE: Mutex<Queue> = Mutex::new(Queue { jobs: VecDeque::new(), answers: Vec::new(), page: 0, started: false });
static WAKE: Condvar = Condvar::new();

fn queue() -> MutexGuard<'static, Queue> {
    QUEUE.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Measure `job`'s loop on the render ahead's thread; its answer waits for
/// `take`. The oldest of too many waiting is dropped. Returns false if the
/// thread could not start.
pub fn ask(job: &Job) -> bool {
    let mut q = queue();
    q.jobs.push_back(*job);
    while q.jobs.len() > WAITING {
        q.jobs.pop_front();
    }
    if !q.started {
        let made = std::thread::Builder::new().name("dl-ahead".into()).spawn(run);
        if made.is_err() {
            q.jobs.clear();
            return false;
        }
        q.started = true;
    }
    WAKE.notify_one();
    true
}

/// The page went or a new one began: its jobs waiting and its answers are
/// dropped, and the job being read is not answered.
pub fn forget() {
    let mut q = queue();
    q.jobs.clear();
    q.answers.clear();
    q.page += 1;
}

/// The answers waiting for the page: `measured` (`{ type, id, seed, level,
/// peak, took }`) or `unmeasured` (`{ type, id, seed, message }`).
pub fn take() -> Vec<String> {
    std::mem::take(&mut queue().answers)
}

/// The render ahead's thread: one job at a time, in order, for as long as
/// the app runs. It runs at the background's priority, under every thread
/// that draws or plays.
fn run() {
    lower_priority();
    let mut m = Measurer::paced();
    loop {
        let (job, page) = {
            let mut q = queue();
            loop {
                if let Some(job) = q.jobs.pop_front() {
                    break (job, q.page);
                }
                q = WAKE.wait(q).unwrap_or_else(PoisonError::into_inner);
            }
        };
        let began = Instant::now();
        let reading = m.measure(&job);
        let took = began.elapsed().as_secs_f64() * 1000.0;
        let mut q = queue();
        if q.page == page {
            q.answers.push(answer(&job, reading, took));
        }
    }
}

/// The answer to a job the thread could not take (it would not start).
#[must_use]
pub fn refused(job: &Job) -> String {
    answer(job, Err("the render ahead's thread would not start"), 0.0)
}

/// The answer to `job`, as the page's Worker posts it (`js/level-worker.js`).
fn answer(job: &Job, reading: Result<(f64, f64), &'static str>, took: f64) -> String {
    let mut s = String::new();
    match reading {
        Ok((level, peak)) => {
            s.push_str("{\"type\":\"measured\",\"id\":");
            number(&mut s, job.id);
            let _ = write!(s, ",\"seed\":{},\"level\":", job.seed);
            number(&mut s, level);
            s.push_str(",\"peak\":");
            number(&mut s, peak);
            s.push_str(",\"took\":");
            number(&mut s, took);
        }
        Err(why) => {
            s.push_str("{\"type\":\"unmeasured\",\"id\":");
            number(&mut s, job.id);
            let _ = write!(s, ",\"seed\":{},\"message\":", job.seed);
            string(&mut s, why);
        }
    }
    s.push('}');
    s
}

/// This thread at Android's background priority (nice 10,
/// `THREAD_PRIORITY_BACKGROUND`). The audio thread is the stream's, on its
/// own policy; this only keeps the render ahead under the page and the UI.
fn lower_priority() {
    #[cfg(unix)]
    {
        unsafe extern "C" {
            fn setpriority(which: i32, who: u32, prio: i32) -> i32;
        }
        // SAFETY: PRIO_PROCESS (0) of "who" 0 is the calling thread on
        // Linux; nothing is passed by pointer.
        let _ = unsafe { setpriority(0, 0, 10) };
    }
}

/// A reading as the tests and the emulator's check write it:
/// `ahead=LEVEL,PEAK`, three decimals, as `dlrender --ahead` prints it.
#[must_use]
pub fn words(reading: (f64, f64)) -> String {
    format!("ahead={:.3},{:.3}", reading.0, reading.1)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wait_for(n: usize) -> Vec<String> {
        let mut got = Vec::new();
        for _ in 0..600 {
            got.extend(take());
            if got.len() >= n {
                break;
            }
            std::thread::sleep(std::time::Duration::from_millis(100));
        }
        got
    }

    /// The lines `dlrender --corpus ... --ahead --meter` printed
    /// (`DL_AHEAD_LINES`: CI's build job sets it, one a line): each loop
    /// measured here reads what it read, to three decimals.
    #[test]
    fn the_reading_is_dlrenders() {
        let Ok(lines) = std::env::var("DL_AHEAD_LINES") else { return };
        let mut m = Measurer::new();
        let mut n = 0;
        for line in lines.lines().filter(|l| l.contains("ahead=")) {
            let job = Job::of_line(line).expect("a dlrender line");
            let want = line.split(' ').find(|w| w.starts_with("ahead=")).expect("an ahead= word");
            let got = words(m.measure(&job).expect("a reading"));
            assert_eq!(want, got, "{line}");
            n += 1;
        }
        assert!(n >= 2, "at least two loops: {n}");
    }

    /// The thread answers each job with its id, the same reading twice for
    /// the same loop; a page that went gets no answer.
    #[test]
    fn the_thread_answers_and_forgets() {
        let job = |id: f64, seed: u32| Job { id, seed, request: Request::new(), wander: 1.0, salt: 0, rate: 48_000.0, layout: 2, full: true };
        forget();
        assert!(ask(&job(1.0, 7)));
        assert!(ask(&job(2.0, 7)));
        let got = wait_for(2);
        assert_eq!(got.len(), 2, "{got:?}");
        let read = |s: &str| crate::json::parse(s).expect("json");
        let (a, b) = (read(&got[0]), read(&got[1]));
        assert_eq!(a.get("type").str(), Some("measured"));
        assert_eq!((a.get("id").num(), b.get("id").num()), (1.0, 2.0));
        assert_eq!(a.get("seed").u32(), 7);
        assert!(a.get("level").num() < -5.0 && a.get("level").num() > -60.0, "{}", got[0]);
        assert_eq!((a.get("level").num(), a.get("peak").num()), (b.get("level").num(), b.get("peak").num()));
        // The job asked before the page went is dropped, or read and not
        // answered; the next page's comes alone, after it.
        assert!(ask(&job(3.0, 8)));
        forget();
        assert!(ask(&job(4.0, 8)));
        let got = wait_for(1);
        std::thread::sleep(std::time::Duration::from_millis(200));
        let got: Vec<f64> = got.into_iter().chain(take()).map(|s| read(&s).get("id").num()).collect();
        assert_eq!(got, [4.0]);
    }
}
