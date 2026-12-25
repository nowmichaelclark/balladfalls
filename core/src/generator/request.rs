//! What a host asks of the next loop, beside its seed (promise 11's
//! request): `readRequest` and `parseRequest` in
//! `js/generator.js`, read the same way.
//!
//! One shape for everyone: the app's picks, a developer's code and a game's
//! events build the same request, and whatever it leaves out is drawn from
//! the seed as ever (a request of nothing is the loop the seed makes). It
//! holds the vibes, with or without weights (a game steers by a friend's
//! mood and the time of day; the core never knows what a friend is), the
//! tempo, pinned or a range, a theme (a seed whose loop this one bends: a
//! friend keeps its tune as the day changes), the pins (`Pins`) and the
//! length (`Length`: a piece of any number of bars, or
//! Endless), the home notes and the modes (each a set to
//! choose from, one note or mode being the pin) and the style (
//! the profiles, one or a set), the voices of each layer (a set to choose
//! from) and the layers on or off.
//!
//! **Bends, never breaks.** A request is checked as it is built: a vibe the
//! core does not have, a bad weight or a tempo outside `TEMPO_LIMIT` is
//! refused there, with a short plain ASCII line (the "can't do that" a host
//! shows), so a request the generator is handed can always be met.
//!
//! **As text** (`parse`): items split by commas, each a vibe (`glacial`),
//! a vibe and its weight (`glacial=0.7`), the tempo (`bpm=77`,
//! `bpm=70-85`), the theme (`theme=1234`) or a pin (`organ=on`,
//! `arc.period=240`; `Pins`), the length (`bars=1024`, `bars=endless`) and the journey a long piece takes
//! (`journey=arc`, `journey=wander`), the
//! key (`key=D`, `key=D|G`) and the mode (`scale=dorian`,
//! `scale=dorian|aeolian`), the style (`style=tide`, `style=tide|shrine`),
//! a layer's voices (`voice.melody=kalimba|marimba`) and a layer on or off
//! (`layer.drums=off`, `layer.melody=on`) and the version it is drawn at
//! (`version=2`; a share code's); empty or `-` for nothing. The generation goldens, `dlrender --request` and the
//! wasm hosts write it so.
//!
//! **A code's edits** (`Edits`): what a listener changed in a
//! loop after it was made, which a share code carries and a load must make
//! again: a layer's seed (`edit.seed.drums=1234`), a layer re-rolled (its seed
//! and always played, `edit.roll.drums=1234`: `rerollLayer`), the tone
//! (`edit.warmth=0.6`, `edit.space=0.5`, `edit.wobble=0.4`) and the tempo the
//! slider set (`edit.bpm=88`). They are not asks: every draw is made as the
//! seed and the request make it, and the edits then overwrite the spec, as the
//! app overwrites its own.

use super::data::{self, ARC, CHOICES, ECHO, KICK, LATEFLOOR, PADSWEEP, SUBDUCK, TUNING, VIBE_COUNT};
use super::js;
use super::theory::SCALES;
use crate::space;

/// The tempos the core plays, in bpm: what a share code's tempo byte holds
/// (`TEMPO_LIMIT`).
pub const TEMPO_LIMIT: [f64; 2] = [32.0, 190.0];

/// The line for a vibe the core does not have.
pub const NO_SUCH_VIBE: &str = "no such vibe";
/// The line for a weight that is not a number of 0 or more.
pub const BAD_WEIGHT: &str = "a bad weight";
/// The line for a tempo that is not a number.
pub const BAD_TEMPO: &str = "a bad tempo";
/// The line for a theme that is not a seed (a whole number from 0 to
/// 4294967295).
pub const BAD_THEME: &str = "a bad theme";
/// The line for a tempo outside `TEMPO_LIMIT`.
pub const TEMPO_OUT: &str = "tempo must be 32 to 190 bpm";
/// The line for a length that is not a whole number of bars from 1 to
/// `LENGTH_MOST`, nor `endless`.
pub const BAD_LENGTH: &str = "a bad length";
/// The line for a journey that is neither `arc` nor `wander`.
pub const NO_SUCH_JOURNEY: &str = "no such journey";
/// The line for a key that is no note.
pub const NO_SUCH_KEY: &str = "no such key";
/// The line for a mode the core does not have.
pub const NO_SUCH_SCALE: &str = "no such scale";

/// The line for a style that is no profile.
pub const NO_SUCH_STYLE: &str = "no such style";

/// The line for a layer that is none of the five.
pub const NO_SUCH_LAYER: &str = "no such layer";
/// The line for a voice a layer does not offer.
pub const NO_SUCH_VOICE: &str = "no such voice";
/// The line for a layer asked to be anything but on or off.
pub const BAD_LAYER: &str = "a bad layer";
/// The line for the one request that cannot be met: every layer off.
pub const ALL_LAYERS_OFF: &str = "all layers off";
/// The line for a layer's seed that is not a whole number from 0 to
/// 4294967295.
pub const BAD_SEED: &str = "a bad seed";
/// The line for a tone that is not a number from 0 to 1.
pub const BAD_TONE: &str = "a bad tone";
/// The line for an edit the core does not know.
pub const NO_SUCH_EDIT: &str = "no such edit";

/// The first version of the share codes: version 1 was the
/// old `DL1-` codes, which nothing reads now.
pub const FIRST_VERSION: u32 = 2;
/// The line for a code, or a version asked, from a newer build than this
/// one. The host says whose build: no app's name is written here.
pub const NEEDS_NEWER: &str = "needs a newer version";
/// The line for a version before the first.
pub const BAD_VERSION: &str = "a bad version";

/// The tone's three parts in the spec's order (`Spec::tone`), as the edits
/// name them.
pub const TONE_NAMES: [&str; 3] = ["warmth", "space", "wobble"];

/// What a listener changed in a loop after it was made (the
/// module's doc): each set or not. A share code carries them and a load makes
/// them again, after every draw (`Edits::apply`). All zero bytes when nothing
/// is set: `Option`'s `None` is.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Edits {
    /// Each layer's seed set, in the core's layer order.
    seeds: [Option<u32>; 5],
    /// The layers re-rolled (`forceLayers`), a bit each: always played,
    /// whatever their own chances draw.
    rolled: u8,
    /// The tone set, in `TONE_NAMES`' order.
    tone: [Option<f64>; 3],
    /// The tempo set, in bpm.
    bpm: Option<f64>,
}

impl Edits {
    /// Nothing changed.
    pub const NONE: Edits = Edits { seeds: [None; 5], rolled: 0, tone: [None; 3], bpm: None };

    /// Whether anything is set.
    #[must_use]
    pub fn any(&self) -> bool {
        *self != Edits::NONE
    }

    /// The seed set for layer `layer` (the core's order), if one is.
    #[must_use]
    pub fn seed(&self, layer: usize) -> Option<u32> {
        self.seeds.get(layer).copied().flatten()
    }

    /// The layers re-rolled, a bit each in the core's layer order.
    #[must_use]
    pub fn rolled(&self) -> u8 {
        self.rolled
    }

    /// The tone's part `which` (`TONE_NAMES`' order) set, if it is.
    #[must_use]
    pub fn tone(&self, which: usize) -> Option<f64> {
        self.tone.get(which).copied().flatten()
    }

    /// The tempo set, if it is.
    #[must_use]
    pub fn bpm(&self) -> Option<f64> {
        self.bpm
    }

    /// Overwrite the spec as the app overwrites its own: `layerSeeds`,
    /// `forceLayers` (`Spec::rolled`), `tone` and `bpm`. Nothing else moves:
    /// the edits come after every draw.
    pub fn apply(&self, spec: &mut super::spec::Spec) {
        for (layer, seed) in self.seeds.iter().enumerate() {
            if let Some(s) = *seed {
                spec.layer_seeds[layer] = s;
            }
        }
        spec.rolled |= self.rolled;
        for (k, t) in self.tone.iter().enumerate() {
            if let Some(t) = *t {
                spec.tone[k] = t;
            }
        }
        if let Some(b) = self.bpm {
            spec.bpm = b;
        }
    }
}

impl Default for Edits {
    fn default() -> Self {
        Edits::NONE
    }
}

/// The layers' names in the core's order (`Layer`).
pub const LAYER_NAMES: [&str; 5] = ["drums", "bass", "chords", "melody", "texture"];

/// The voices a layer can be asked for, in each list's frozen order (append
/// only; `VOICE_ORDER` in `js/characters.js`): the order a share code numbers
/// them in and `Request::voices` takes its bits in. The names the layer's
/// pools draw from, less the choir's (vowel, hum and choir): the rarities
/// stay rare, and are not offered until Mikey says so. The drums' voice is
/// the kit, the texture's its kind (less "none": that is the layer left
/// out).
pub const VOICE_ORDER: [&[&str]; 5] = [
    &[
        "brush",
        "tape",
        "hand",
        #[cfg(feature = "dummy")]
        "dummykit",
    ],
    &["sub", "round", "pluckbass", "moogbass", "fifths", "rhodesbass"],
    &[
        "keys", "pad", "harp", "accordion", "piano", "rhodes", "moogpad", "softpad", "analogpad", "prepared", "musicbox", "kalimba", "marimba",
        "templebell", "tubular", "stab", "nylon",
    ],
    &[
        "pluck", "bell", "keys", "saw", "ocarina", "flute", "harp", "musicbox", "fiddle", "accordion", "piano", "sine", "rhodes", "moog", "whistle",
        "softpad", "analoglead", "prepared", "celeste", "kalimba", "marimba", "templebell", "tubular", "stab", "panflute",
    ],
    &["bells", "swell", "drops", "chime", "wind", "waves"],
];

/// What a layer is asked: left to chance, always played, or left out.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LayerAsk {
    /// Drawn as ever.
    Chance,
    /// Never left out by its own chances, and playing throughout.
    On,
    /// Left out: muted, as the listener's mute would, and unmuted the same.
    Off,
}

/// The profiles in their frozen order (`PROFILE_ORDER`): the order a share
/// code numbers them in and `Request::styles` takes its bits in.
pub const PROFILE_ORDER: [&str; 16] = [
    "dust", "glade", "thaw", "haven", "bloom", "vapor", "halcyon", "clockwork", "shatter", "undertow", "grove", "hollow", "shrine", "tide", "cinder",
    "wayfare",
];

/// Every style, as `styles` holds them: a bit each by place in
/// `PROFILE_ORDER`.
pub const STYLES_ALL: u32 = (1 << PROFILE_ORDER.len()) - 1;

/// The home notes by name, either spelling of a black key (`KEY_NAMES`): a
/// note's number, C being 0.
const KEY_NAMES: [(&str, u8); 17] = [
    ("C", 0),
    ("C#", 1),
    ("Db", 1),
    ("D", 2),
    ("D#", 3),
    ("Eb", 3),
    ("E", 4),
    ("F", 5),
    ("F#", 6),
    ("Gb", 6),
    ("G", 7),
    ("G#", 8),
    ("Ab", 8),
    ("A", 9),
    ("A#", 10),
    ("Bb", 10),
    ("B", 11),
];

/// Every home note asked, as `keys` holds them: twelve bits, C the lowest.
pub const KEYS_ALL: u32 = 0xfff;
/// Every mode, as `scales` holds them: a bit each by its place in
/// `theory::SCALES`.
pub const SCALES_ALL: u32 = (1 << SCALES.len()) - 1;

/// The longest length a request holds, in bars: 2^53 - 1, the largest whole
/// number below which a double (and so the JavaScript) holds every whole
/// number exactly, so a length written longer never rounds into range. No
/// cap on the music: at 190 bpm in 2/4 it is some seventy million years.
pub const LENGTH_MOST: f64 = 9_007_199_254_740_991.0;

/// How long the piece asked for is (promise 11): a number of
/// bars, any whole number from 1 up, or one that never ends.
// The discriminants start at 1 so that an `Option<Length>` that is `None` is
// all zero bytes (the niche is 0): a spec, and the player holding one, start
// as zeros, which the module keeps as `.bss`.
#[derive(Clone, Copy, Debug, PartialEq)]
#[repr(u8)]
pub enum Length {
    /// This many bars, a whole number from 1 to `LENGTH_MOST`.
    Bars(f64) = 1,
    /// Never ends.
    Endless = 2,
}

/// The journey a long piece takes (`longform`): an arc, as
/// a symphony's, or the long slow wander. Asked, it is the piece's; left
/// out, the piece draws one from its seed, leaned by its vibes.
// From 1, as `Length`'s: none asked is all zero bytes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Journey {
    /// Themes that return changed, a build and a release, related keys, a
    /// close.
    Arc = 1,
    /// Long held states, one thing moving at a time.
    Wander = 2,
}

impl Journey {
    /// The journey's name, as a request writes it.
    #[must_use]
    pub const fn name(self) -> &'static str {
        match self {
            Journey::Arc => "arc",
            Journey::Wander => "wander",
        }
    }
}

/// A request: the vibes asked, each with its weight or none, the tempo
/// asked, and the pins. Plain data, `Copy`, about two kilobytes: a host
/// keeps one and hands it to each load.
#[derive(Clone, Copy)]
pub struct Request {
    /// Whether each vibe (by its number, `data::VIBES`) is asked.
    asked: [bool; VIBE_COUNT],
    /// Each asked vibe's weight; NaN where it was asked without one. Read
    /// only where `asked` is true, so an unasked vibe's slot is zero, and a
    /// request of nothing is all zero bytes.
    weights: [f64; VIBE_COUNT],
    /// The tempo asked, [low, high] in whole bpm (equal when pinned).
    tempo: Option<[f64; 2]>,
    /// The theme: the seed whose loop this one bends.
    theme: Option<u32>,
    /// The named settings fixed.
    pins: Pins,
    /// The length asked.
    length: Option<Length>,
    /// The home notes asked: a bit each, C the lowest; 0 for
    /// none asked.
    keys: u32,
    /// The modes asked: a bit each by its place in
    /// `theory::SCALES`; 0 for none asked.
    scales: u32,
    /// The styles asked: a bit each by place in
    /// `PROFILE_ORDER`; 0 for none asked.
    styles: u32,
    /// The voices asked of each layer, in the core's layer
    /// order: a bit each by place in the layer's `VOICE_ORDER`; 0 for none.
    voices: [u32; 5],
    /// The layers asked on, a bit each in the core's layer order.
    layers_on: u8,
    /// The layers asked off.
    layers_off: u8,
    /// A code's edits.
    edits: Edits,
    /// The journey asked of a long piece.
    journey: Option<Journey>,
    /// The version the loop is drawn at: a share code's,
    /// whose draws see only what existed then (`data::joined`); 0, this
    /// build's newest, for a loop no code asked for.
    version: u32,
    /// Lab 152: the styles with their weights (`mix=tide:0.5+vapor:0.5`), by place in `PROFILE_ORDER`; all 0 for none.
    pub lab_mix: [f64; 32],
    /// Lab 152: a layer's own style and word (`by.melody=tide:merry`), each its number plus one; 0 for none.
    pub lab_by: [[u8; 2]; 5],
}

impl Request {
    /// Nothing asked for: the loop the seed makes.
    #[must_use]
    pub const fn new() -> Self {
        Request { asked: [false; VIBE_COUNT], weights: [0.0; VIBE_COUNT], tempo: None, theme: None, pins: Pins::NONE, length: None, keys: 0, scales: 0, styles: 0, voices: [0; 5], layers_on: 0, layers_off: 0, edits: Edits::NONE, journey: None, version: 0, lab_mix: [0.0; 32], lab_by: [[0; 2]; 5] }
    }

    /// The same, drawn at `version`: what a share code of
    /// that version plays, its pools holding only what had joined by then
    /// (`data/codes.txt`). A code's own reading sets it; a host need not.
    ///
    /// # Errors
    /// `NEEDS_NEWER` for a version past this build's newest
    /// (`data::CODE_NEWEST`), `BAD_VERSION` for one before the first (2).
    pub fn with_version(mut self, version: u32) -> Result<Self, &'static str> {
        if version > data::CODE_NEWEST {
            return Err(NEEDS_NEWER);
        }
        if version < FIRST_VERSION {
            return Err(BAD_VERSION);
        }
        self.version = version;
        Ok(self)
    }

    /// The version the loop is drawn at: 0 for this build's newest.
    #[must_use]
    pub fn version(&self) -> u32 {
        self.version
    }

    /// A request of nothing, drawn at the same version: a theme's own loop,
    /// held to what its code could draw.
    #[must_use]
    pub const fn nothing_at(&self) -> Self {
        let mut r = Request::new();
        r.version = self.version;
        r
    }

    /// The same, with pin number `number` (`Pins`) at `value` (a word by its
    /// place in the pin's list).
    ///
    /// # Errors
    /// `NO_SUCH_SETTING`, `BAD_SETTING` or `SETTING_OUT` (`Pins::with`).
    pub fn with_pin(mut self, number: usize, value: f64) -> Result<Self, &'static str> {
        self.pins = self.pins.with(number, value)?;
        Ok(self)
    }

    /// The pins asked.
    #[must_use]
    pub fn pins(&self) -> &Pins {
        &self.pins
    }

    /// The same, bending the loop of `seed`: the loop made
    /// keeps that loop's profile mix, its key and mode, its metre and its
    /// tune, and the vibes, the tempo, the pins and the load's own seed bend
    /// the rest. The load's seed the theme's own and nothing else asked is
    /// the theme's loop.
    #[must_use]
    pub fn with_theme(mut self, seed: u32) -> Self {
        self.theme = Some(seed);
        self
    }

    /// The theme asked.
    #[must_use]
    pub fn theme(&self) -> Option<u32> {
        self.theme
    }

    /// The same, with the vibe numbered `index` (`data::VIBES`) asked
    /// without a weight, as a listener picks it (a number the core does not
    /// have is left out, as the app's selection leaves out names).
    #[must_use]
    pub fn with(mut self, index: usize) -> Self {
        if index < VIBE_COUNT {
            self.asked[index] = true;
            self.weights[index] = f64::NAN;
        }
        self
    }

    /// The same, with the vibe called `id` ("glacial", as `data/vibes.txt`
    /// names it); `None` for a vibe the core does not have.
    #[must_use]
    pub fn with_vibe(self, id: &str) -> Option<Self> {
        data::vibe_index(id).map(|i| self.with(i))
    }

    /// The same, with the vibe numbered `index` asked at `weight`: the share
    /// of the loop it steers. Shares adding up to more than 1 are scaled to
    /// add up to 1, less is a lighter touch, 0 leaves the vibe out; once any
    /// vibe has a weight, one asked without counts 1. Past five vibes the
    /// five heaviest steer.
    ///
    /// # Errors
    /// `NO_SUCH_VIBE` for a number the core does not have, `BAD_WEIGHT` for
    /// a weight that is not a finite number of 0 or more.
    pub fn with_weight(mut self, index: usize, weight: f64) -> Result<Self, &'static str> {
        if index >= VIBE_COUNT {
            return Err(NO_SUCH_VIBE);
        }
        if !weight.is_finite() || weight < 0.0 {
            return Err(BAD_WEIGHT);
        }
        self.asked[index] = true;
        self.weights[index] = weight;
        Ok(self)
    }

    /// The same, with the tempo asked: `lo` to `hi` bpm, each rounded to a
    /// whole bpm (the low first, whichever way they come); pinned when they
    /// are equal. The loop's tempo is drawn across the range from its seed,
    /// and its profile leans toward one whose band holds it.
    ///
    /// # Errors
    /// `BAD_TEMPO` for a tempo that is not a finite number, `TEMPO_OUT` for
    /// one outside `TEMPO_LIMIT`.
    pub fn with_tempo(mut self, lo: f64, hi: f64) -> Result<Self, &'static str> {
        if !lo.is_finite() || !hi.is_finite() {
            return Err(BAD_TEMPO);
        }
        let (mut a, mut b) = (js::round(lo), js::round(hi));
        if a > b {
            core::mem::swap(&mut a, &mut b);
        }
        if a < TEMPO_LIMIT[0] || b > TEMPO_LIMIT[1] {
            return Err(TEMPO_OUT);
        }
        self.tempo = Some([a, b]);
        Ok(self)
    }

    /// The same, with the length asked: a piece of `bars`
    /// bars, or Endless. A length of up to `piece::SECTION_BARS` bars is the
    /// loop's own; a longer one, or Endless, is the loop as drawn played
    /// section after section, each drawn as a wandering pass is
    /// (`generator::piece` says how).
    ///
    /// # Errors
    /// `BAD_LENGTH` for a number of bars that is not whole, or not from 1 to
    /// `LENGTH_MOST`.
    pub fn with_length(mut self, length: Length) -> Result<Self, &'static str> {
        if let Length::Bars(n) = length
            && !((1.0..=LENGTH_MOST).contains(&n) && js::floor(n) == n)
        {
            return Err(BAD_LENGTH);
        }
        self.length = Some(length);
        Ok(self)
    }

    /// The length asked.
    #[must_use]
    pub fn length(&self) -> Option<Length> {
        self.length
    }

    /// The same, with the journey a long piece takes pinned:
    /// it plays that one whatever its seed and vibes would draw. A
    /// loop of up to 32 bars has no journey, and plays as it does without.
    #[must_use]
    pub fn with_journey(mut self, journey: Journey) -> Self {
        self.journey = Some(journey);
        self
    }

    /// The journey asked.
    #[must_use]
    pub fn journey(&self) -> Option<Journey> {
        self.journey
    }

    /// The same, with the home notes asked: a set to choose
    /// from, a bit each (C the lowest), one note being a pinned key. The
    /// loop's key is its seed's own where that is in the set, else one of
    /// them drawn from the seed. 0 asks for nothing.
    ///
    /// # Errors
    /// `NO_SUCH_KEY` for a bit past B.
    pub fn with_keys(mut self, keys: u32) -> Result<Self, &'static str> {
        if keys & !KEYS_ALL != 0 {
            return Err(NO_SUCH_KEY);
        }
        self.keys = keys;
        Ok(self)
    }

    /// The home notes asked, a bit each (0 for none).
    #[must_use]
    pub fn keys(&self) -> u32 {
        self.keys
    }

    /// The same, with the modes asked: a set to choose from,
    /// a bit each by its place in `theory::SCALES`. The loop's mode is its
    /// seed's own where that is in the set, else one of them drawn from the
    /// seed, leaning toward the ones its profiles and vibes favor. 0 asks for
    /// nothing.
    ///
    /// # Errors
    /// `NO_SUCH_SCALE` for a bit past the last mode.
    pub fn with_scales(mut self, scales: u32) -> Result<Self, &'static str> {
        if scales & !SCALES_ALL != 0 {
            return Err(NO_SUCH_SCALE);
        }
        self.scales = scales;
        Ok(self)
    }

    /// The modes asked, a bit each (0 for none).
    #[must_use]
    pub fn scales(&self) -> u32 {
        self.scales
    }

    /// The same, with the styles asked: the profiles to
    /// choose from, a bit each by place in `PROFILE_ORDER`, one being a
    /// pinned style. A loop whose profile mix is all inside the set stands;
    /// else each profile outside it is replaced by one of the set, drawn from
    /// the seed (`spec::ask_mix` says how). 0 asks for nothing.
    ///
    /// # Errors
    /// `NO_SUCH_STYLE` for a bit past the last profile.
    pub fn with_styles(mut self, styles: u32) -> Result<Self, &'static str> {
        if styles & !STYLES_ALL != 0 {
            return Err(NO_SUCH_STYLE);
        }
        self.styles = styles;
        Ok(self)
    }

    /// The styles asked, a bit each (0 for none).
    #[must_use]
    pub fn styles(&self) -> u32 {
        self.styles
    }

    /// The same, with the voices asked of layer `layer` (0 to 4, the core's
    /// order): a set to choose from, a bit each by place in the layer's
    /// `VOICE_ORDER`, one being a pinned voice. A voice the loop already drew
    /// inside the set stands; else one of the set is drawn from the layer's
    /// seed, leaning toward the ones the profiles favor. A voice asked of the
    /// melody or the chords is the voice they play: the choir (a rarity) is
    /// not forced by the others. 0 asks for nothing.
    ///
    /// # Errors
    /// `NO_SUCH_LAYER` for a layer past the fifth, `NO_SUCH_VOICE` for a bit
    /// past the layer's last voice.
    pub fn with_voices(mut self, layer: usize, voices: u32) -> Result<Self, &'static str> {
        let list = VOICE_ORDER.get(layer).ok_or(NO_SUCH_LAYER)?;
        if voices >> list.len() != 0 {
            return Err(NO_SUCH_VOICE);
        }
        self.voices[layer] = voices;
        Ok(self)
    }

    /// The voices asked of layer `layer`, a bit each (0 for none).
    #[must_use]
    pub fn voices(&self, layer: usize) -> u32 {
        self.voices.get(layer).copied().unwrap_or(0)
    }

    /// The same, with layer `layer` (0 to 4) asked on, off or left to chance.
    /// A layer on is never left out by its own chances (the drums that
    /// sometimes aren't there, the melody that sometimes rests, the bass
    /// that sometimes plays nothing, no texture) and plays throughout; one
    /// off is left out, muted as the listener's mute would be.
    ///
    /// # Errors
    /// `NO_SUCH_LAYER` for a layer past the fifth, `ALL_LAYERS_OFF` for the
    /// fifth layer off: the one request that cannot be met.
    pub fn with_layer(mut self, layer: usize, ask: LayerAsk) -> Result<Self, &'static str> {
        if layer >= LAYER_NAMES.len() {
            return Err(NO_SUCH_LAYER);
        }
        let bit = 1u8 << layer;
        let (on, off) = match ask {
            LayerAsk::Chance => (self.layers_on & !bit, self.layers_off & !bit),
            LayerAsk::On => (self.layers_on | bit, self.layers_off & !bit),
            LayerAsk::Off => (self.layers_on & !bit, self.layers_off | bit),
        };
        if off == (1 << LAYER_NAMES.len()) - 1 {
            return Err(ALL_LAYERS_OFF);
        }
        self.layers_on = on;
        self.layers_off = off;
        Ok(self)
    }

    /// What layer `layer` is asked.
    #[must_use]
    pub fn layer(&self, layer: usize) -> LayerAsk {
        let bit = 1u8 << layer.min(7);
        if self.layers_on & bit != 0 {
            LayerAsk::On
        } else if self.layers_off & bit != 0 {
            LayerAsk::Off
        } else {
            LayerAsk::Chance
        }
    }

    /// The layers asked on, a bit each in the core's layer order.
    #[must_use]
    pub fn layers_on(&self) -> u8 {
        self.layers_on
    }

    /// The layers asked off.
    #[must_use]
    pub fn layers_off(&self) -> u8 {
        self.layers_off
    }

    /// The same, with layer `layer`'s seed (0 to 4, the core's order) set to
    /// `seed`, and with `rolled` the layer re-rolled as well: always played,
    /// as the app's Roll button does (`rerollLayer`). A code's edit:
    /// the loop's other draws are not moved.
    ///
    /// # Errors
    /// `NO_SUCH_LAYER` for a layer past the fifth.
    pub fn with_layer_seed(mut self, layer: usize, seed: u32, rolled: bool) -> Result<Self, &'static str> {
        let slot = self.edits.seeds.get_mut(layer).ok_or(NO_SUCH_LAYER)?;
        *slot = Some(seed);
        if rolled {
            self.edits.rolled |= 1 << layer;
        }
        Ok(self)
    }

    /// The same, with the tone's part `which` (`TONE_NAMES`' order: warmth,
    /// space, wobble) set to `value`, as the Sound panel's sliders set it. A
    /// code's edit.
    ///
    /// # Errors
    /// `BAD_TONE` for a part past the third or a value outside 0 to 1.
    pub fn with_tone(mut self, which: usize, value: f64) -> Result<Self, &'static str> {
        let slot = self.edits.tone.get_mut(which).ok_or(BAD_TONE)?;
        if !(0.0..=1.0).contains(&value) {
            return Err(BAD_TONE);
        }
        *slot = Some(value);
        Ok(self)
    }

    /// The same, with the tempo set to `bpm` after the loop is drawn, as the
    /// app's tempo slider sets it (not a tempo asked: `with_tempo` asks the
    /// draws for one). A code's edit.
    ///
    /// # Errors
    /// `BAD_TEMPO` for a tempo that is not a number, `TEMPO_OUT` for one
    /// outside `TEMPO_LIMIT`.
    pub fn with_bpm(mut self, bpm: f64) -> Result<Self, &'static str> {
        if bpm.is_nan() {
            return Err(BAD_TEMPO);
        }
        if !(TEMPO_LIMIT[0]..=TEMPO_LIMIT[1]).contains(&bpm) {
            return Err(TEMPO_OUT);
        }
        self.edits.bpm = Some(bpm);
        Ok(self)
    }

    /// The code's edits.
    #[must_use]
    pub fn edits(&self) -> &Edits {
        &self.edits
    }

    /// The same request without its edits: what the draws were asked, as a
    /// theme's or a section's loop is made.
    #[must_use]
    pub fn asked(mut self) -> Self {
        self.edits = Edits::NONE;
        self
    }

    /// The same request with only its vibes: what the
    /// app's picks become when the rest of them can't be met, as the page's
    /// `drawNew` leaves a request out and keeps the moods.
    #[must_use]
    pub fn vibes_only(&self) -> Self {
        Request { asked: self.asked, weights: self.weights, version: self.version, ..Request::new() }
    }

    /// A request read from its text (the module's doc says how it is
    /// written); a vibe or a pin named twice keeps the last.
    ///
    /// # Errors
    /// `NO_SUCH_VIBE`, `BAD_WEIGHT`, `BAD_TEMPO`, `TEMPO_OUT`, `BAD_LENGTH`,
    /// `NO_SUCH_JOURNEY`, `NO_SUCH_KEY`, `NO_SUCH_SCALE`, `NO_SUCH_STYLE`, `NO_SUCH_LAYER`,
    /// `NO_SUCH_VOICE`, `BAD_LAYER`, `ALL_LAYERS_OFF`, `NO_SUCH_SETTING`, `BAD_SETTING` or
    /// `SETTING_OUT`, or for an edit `NO_SUCH_EDIT`, `BAD_SEED`, `BAD_TONE`,
    /// for the first item that is one.
    pub fn parse(text: &str) -> Result<Self, &'static str> {
        let text = text.trim();
        let mut out = Request::new();
        if text.is_empty() || text == "-" {
            return Ok(out);
        }
        for item in text.split(',') {
            let (name, value) = match item.split_once('=') {
                Some((n, v)) => (n, Some(v)),
                None => (item, None),
            };
            if let Some(edit) = name.strip_prefix("edit.") {
                out = out.with_edit_text(edit, value)?;
            } else if name == "bpm" {
                let value = value.ok_or(BAD_TEMPO)?;
                let (lo, hi) = value.split_once('-').unwrap_or((value, value));
                let (Some(lo), Some(hi)) = (whole(lo), whole(hi)) else { return Err(BAD_TEMPO) };
                out = out.with_tempo(lo, hi)?;
            } else if name == "bars" {
                let value = value.ok_or(BAD_LENGTH)?;
                let length = if value == "endless" { Length::Endless } else { Length::Bars(whole(value).ok_or(BAD_LENGTH)?) };
                out = out.with_length(length)?;
            } else if name == "journey" {
                out = out.with_journey(match value {
                    Some("arc") => Journey::Arc,
                    Some("wander") => Journey::Wander,
                    _ => return Err(NO_SUCH_JOURNEY),
                });
            } else if name == "key" {
                out.keys = keys_text(value.unwrap_or(""))?;
            } else if name == "mix" {
                for part in value.unwrap_or("").split('+') {
                    let (id, w) = part.split_once(':').ok_or(BAD_SETTING)?;
                    let i = PROFILE_ORDER.iter().position(|&p| p == id).ok_or(NO_SUCH_VIBE)?;
                    out.lab_mix[i] += decimal(w).ok_or(BAD_WEIGHT)?;
                }
            } else if let Some(layer) = name.strip_prefix("by.") {
                let l = LAYER_NAMES.iter().position(|&l| l == layer).ok_or(NO_SUCH_LAYER)?;
                let (id, word) = value.unwrap_or("").split_once(':').ok_or(BAD_SETTING)?;
                let i = PROFILE_ORDER.iter().position(|&p| p == id).ok_or(NO_SUCH_VIBE)?;
                #[allow(clippy::cast_possible_truncation)]
                {
                    out.lab_by[l] = [i as u8 + 1, data::vibe_index(word).ok_or(NO_SUCH_VIBE)? as u8 + 1];
                }
            } else if name == "scale" {
                out.scales = scales_text(value.unwrap_or(""))?;
            } else if name == "style" {
                out.styles = styles_text(value.unwrap_or(""))?;
            } else if let Some(layer) = name.strip_prefix("voice.") {
                let i = LAYER_NAMES.iter().position(|&l| l == layer).ok_or(NO_SUCH_LAYER)?;
                out = out.with_voices(i, voices_text(i, value.unwrap_or(""))?)?;
            } else if let Some(layer) = name.strip_prefix("layer.") {
                let i = LAYER_NAMES.iter().position(|&l| l == layer).ok_or(NO_SUCH_LAYER)?;
                let ask = match value {
                    Some("on") => LayerAsk::On,
                    Some("off") => LayerAsk::Off,
                    _ => return Err(BAD_LAYER),
                };
                out = out.with_layer(i, ask)?;
            } else if name == "version" {
                let v = value.and_then(whole).filter(|&x| x <= f64::from(u32::MAX)).ok_or(BAD_VERSION)?;
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // a whole number, checked in range
                let v = v as u32;
                out = out.with_version(v)?;
            } else if name == "theme" {
                let seed = value.and_then(whole).filter(|&x| x <= f64::from(u32::MAX)).ok_or(BAD_THEME)?;
                #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // a whole number, checked in range
                let seed = seed as u32;
                out = out.with_theme(seed);
            } else if is_pin_name(name) {
                let value = value.ok_or(BAD_SETTING)?;
                out.pins = out.pins.with_text(name, value)?;
            } else {
                let index = data::vibe_index(name).ok_or(NO_SUCH_VIBE)?;
                out = match value {
                    None => out.with(index),
                    Some(v) => out.with_weight(index, decimal(v).ok_or(BAD_WEIGHT)?)?,
                };
            }
        }
        Ok(out)
    }

    /// An edit read from its text (`edit.` and what follows it: `bpm`,
    /// `warmth`, `space`, `wobble`, `seed.<layer>` or `roll.<layer>`).
    fn with_edit_text(self, edit: &str, value: Option<&str>) -> Result<Self, &'static str> {
        let value = value.unwrap_or("");
        if edit == "bpm" {
            return self.with_bpm(decimal(value).ok_or(BAD_TEMPO)?);
        }
        if let Some(k) = TONE_NAMES.iter().position(|&n| n == edit) {
            return self.with_tone(k, decimal(value).ok_or(BAD_TONE)?);
        }
        let (rolled, layer) = match (edit.strip_prefix("seed."), edit.strip_prefix("roll.")) {
            (Some(l), _) => (false, l),
            (_, Some(l)) => (true, l),
            _ => return Err(NO_SUCH_EDIT),
        };
        let i = LAYER_NAMES.iter().position(|&l| l == layer).ok_or(NO_SUCH_LAYER)?;
        let seed = whole(value).filter(|&x| x <= f64::from(u32::MAX)).ok_or(BAD_SEED)?;
        #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)] // a whole number, checked in range
        let seed = seed as u32;
        self.with_layer_seed(i, seed, rolled)
    }

    /// Whether the vibe numbered `index` is asked, and its weight (`None`
    /// where it was asked without one).
    #[must_use]
    pub fn vibe(&self, index: usize) -> Option<Option<f64>> {
        match self.asked.get(index) {
            Some(true) => Some(Some(self.weights[index]).filter(|w| !w.is_nan())),
            _ => None,
        }
    }

    /// Whether any vibe is asked with a weight.
    #[must_use]
    pub fn weighted(&self) -> bool {
        (0..VIBE_COUNT).any(|i| self.asked[i] && !self.weights[i].is_nan())
    }

    /// The tempo asked, [low, high] in whole bpm.
    #[must_use]
    pub fn tempo(&self) -> Option<[f64; 2]> {
        self.tempo
    }
}

impl Default for Request {
    fn default() -> Self {
        Self::new()
    }
}

/// A key or a set of keys written with `|` between ("D|G"), as the bits
/// `Request::keys` holds.
fn keys_text(text: &str) -> Result<u32, &'static str> {
    let mut keys = 0;
    for name in text.split('|') {
        let (_, n) = KEY_NAMES.iter().find(|k| k.0 == name).ok_or(NO_SUCH_KEY)?;
        keys |= 1 << n;
    }
    Ok(keys)
}

/// A mode or a set of modes written with `|` between ("dorian|aeolian"), as
/// the bits `Request::scales` holds.
fn scales_text(text: &str) -> Result<u32, &'static str> {
    let mut scales = 0;
    for name in text.split('|') {
        scales |= 1 << SCALES.iter().position(|s| s.id == name).ok_or(NO_SUCH_SCALE)?;
    }
    Ok(scales)
}

/// A layer's voices written with `|` between ("kalimba|marimba"), as the
/// bits `Request::voices` holds.
fn voices_text(layer: usize, text: &str) -> Result<u32, &'static str> {
    let mut voices = 0;
    for name in text.split('|') {
        voices |= 1 << VOICE_ORDER[layer].iter().position(|&v| v == name).ok_or(NO_SUCH_VOICE)?;
    }
    Ok(voices)
}

/// A style or a set of styles written with `|` between ("tide|shrine"), as
/// the bits `Request::styles` holds.
fn styles_text(text: &str) -> Result<u32, &'static str> {
    let mut styles = 0;
    for name in text.split('|') {
        styles |= 1 << PROFILE_ORDER.iter().position(|&p| p == name).ok_or(NO_SUCH_STYLE)?;
    }
    Ok(styles)
}

/// Digits only, as a number (the JavaScript's `/^\d+$/` and `Number`).
fn whole(s: &str) -> Option<f64> {
    (!s.is_empty() && s.bytes().all(|b| b.is_ascii_digit())).then(|| s.parse().ok()).flatten()
}

/// Digits, then a point and digits or not (`/^\d+(\.\d+)?$/`), as a number:
/// both languages read such text to the same nearest double.
fn decimal(s: &str) -> Option<f64> {
    let (int, frac) = s.split_once('.').unwrap_or((s, "0"));
    let digits = |p: &str| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit());
    (digits(int) && digits(frac)).then(|| s.parse().ok()).flatten()
}

/// How far a band `[lo, hi]` sits from a tempo asked `[a, b]`, in bpm: 0
/// where they overlap (`tempoGap`).
#[must_use]
pub fn tempo_gap(band: [f64; 2], t: [f64; 2]) -> f64 {
    if t[0] > band[1] {
        t[0] - band[1]
    } else if band[0] > t[1] {
        band[0] - t[1]
    } else {
        0.0
    }
}

/// A profile whose band misses the asked tempo by this many bpm keeps half
/// its weight in the mix's draw (`TEMPO_PREFER`; for Mikey's ears).
const TEMPO_PREFER: f64 = 6.0;

/// The lean on a profile's weight in the mix's draw for a tempo asked
/// (`tempoLean`): 1 where its band holds it, falling away with the gap but
/// never to nothing, so no profile is ruled out.
#[must_use]
pub fn tempo_lean(t: Option<[f64; 2]>, band: [f64; 2]) -> f64 {
    let Some(t) = t else { return 1.0 };
    let d = tempo_gap(band, t) / TEMPO_PREFER;
    1.0 / (1.0 + d * d)
}

// ---------------------------------------------------------------- the pins

/// The line for a dotted name that is no setting.
pub const NO_SUCH_SETTING: &str = "no such setting";
/// The line for a pin's value that is no number, or no word it takes.
pub const BAD_SETTING: &str = "a bad setting";
/// The line for a pin's value outside what the loop could draw.
pub const SETTING_OUT: &str = "a setting outside its range";

/// Room for the choices' pins: pin numbers 0 to 15 (`CHOICE_PINS` in
/// `js/pins.js`), the first 16 choices in `data::CHOICES`' order; the
/// choices after them are pinned from `MORE_CHOICE_PINS`.
pub const CHOICE_PINS: usize = 16;
/// The settings' first number (`SETTING_PINS`).
pub const SETTING_PINS: usize = 16;
/// The space recipe's first number (`SPACE_PINS`), its settings in
/// `space::SETTINGS`' order.
pub const SPACE_PINS: usize = 48;
/// The choices past the first 16 (openFifths, queue item 136, and those
/// after it): their pins from this number on, after the space recipe's, so a
/// choice added moves no number already given (`MORE_CHOICE_PINS` in
/// `js/pins.js`). A space setting added later starts a block of its own.
pub const MORE_CHOICE_PINS: usize = 88;
/// Room for the choices past the first 16.
pub const MORE_CHOICES: usize = 8;
const _: () = assert!(SPACE_PINS + space::n::COUNT <= MORE_CHOICE_PINS, "the space recipe's pins run into the choices' second block");
/// How many pin numbers there are room for.
pub const PINS_MAX: usize = MORE_CHOICE_PINS + MORE_CHOICES;
const _: () = assert!(PINS_MAX <= 128, "the pins' bits are a u128");

/// The settings' pins, by number from `SETTING_PINS` (`js/pins.js`, the
/// same order; append only).
pub const SETTINGS: [&str; 23 + cfg!(feature = "dummy") as usize] = [
    "arc.shape",
    "arc.period",
    "arc.from",
    "arc.floor",
    "kick.note",
    "kick.short",
    "kick.long",
    "subDuck.depth",
    "subDuck.recover",
    "lateFloor.order",
    "lateFloor.seconds",
    "lateFloor.gap",
    "padSweep.lo",
    "padSweep.oct",
    "padSweep.period",
    "padSweep.q",
    "echo.beats",
    "lateFloor.fade",
    "tuning.cents",
    "progression.kind",
    "lowBell.kind",
    "lowBell.drops",
    "twang.kind",
    #[cfg(feature = "dummy")]
    "dummy.kind",
];

/// The least and the most of several ranges: what a setting drawn from
/// any of them takes.
fn span(ranges: &[[f64; 2]]) -> [f64; 2] {
    ranges.iter().fold([f64::INFINITY, f64::NEG_INFINITY], |[lo, hi], r| [js::min(lo, r[0]), js::max(hi, r[1])])
}

/// What a pin takes.
enum Allowed {
    /// One of these words, sent by its place.
    Words(data::Pool),
    /// A number in this range, a whole one if `true`.
    Range([f64; 2], bool),
    /// One of these numbers.
    Values(data::NumPool),
}

/// The request's pins (`js/pins.js`, whose doc says what a
/// pin is and does): the named settings a host fixes for the loops it asks
/// for, by number, each the value it is pinned to (a word by its place in
/// the pin's list), and which are pinned (a bit each: nothing pinned is all
/// zeros, so a core built in a static stores none of it). **A pin chooses within what the loop could
/// draw:** each is held to the data's range or list. **A pin shapes, it
/// doesn't draw:** every draw is made as ever and a pin then overrules one
/// value (`render::Render`'s choices, `load::Load`'s settings).
#[derive(Clone, Copy)]
pub struct Pins {
    values: [f64; PINS_MAX],
    pinned: u128,
}

impl Pins {
    /// Nothing pinned.
    pub const NONE: Pins = Pins { values: [0.0; PINS_MAX], pinned: 0 };

    /// The pin number of choice `index` (`data::CHOICES`): its place for the
    /// first 16, then from `MORE_CHOICE_PINS`; `None` past the room.
    #[must_use]
    pub fn choice_number(index: usize) -> Option<usize> {
        if index < CHOICE_PINS {
            Some(index)
        } else {
            (index - CHOICE_PINS < MORE_CHOICES).then_some(MORE_CHOICE_PINS + index - CHOICE_PINS)
        }
    }

    /// The choice (its place in `data::CHOICES`) that pin `number` pins, or
    /// `None` for a setting's number.
    #[must_use]
    pub fn choice_of(number: usize) -> Option<usize> {
        if number < CHOICE_PINS {
            Some(number)
        } else if (MORE_CHOICE_PINS..PINS_MAX).contains(&number) {
            Some(number - MORE_CHOICE_PINS + CHOICE_PINS)
        } else {
            None
        }
    }

    /// Pin `number`'s name ("organ", "arc.period"), or `None`; a space
    /// setting's is its name in `space::SETTINGS`, "space." before it.
    #[must_use]
    pub fn name(number: usize) -> Option<(&'static str, &'static str)> {
        if let Some(i) = Self::choice_of(number) {
            CHOICES.get(i).map(|c| ("", c.id))
        } else if number < SPACE_PINS {
            SETTINGS.get(number - SETTING_PINS).map(|&n| ("", n))
        } else {
            space::SETTINGS.get(number - SPACE_PINS).map(|s| ("space.", s.name))
        }
    }

    /// The number of the pin called `name`, or `None`.
    #[must_use]
    pub fn number(name: &str) -> Option<usize> {
        if let Some(rest) = name.strip_prefix("space.") {
            return space::SETTINGS.iter().position(|s| s.name == rest).map(|i| SPACE_PINS + i);
        }
        CHOICES
            .iter()
            .position(|c| c.id == name)
            .and_then(Self::choice_number)
            .or_else(|| SETTINGS.iter().position(|&n| n == name).map(|i| SETTING_PINS + i))
    }

    /// What pin `number` takes.
    fn allowed(number: usize) -> Option<Allowed> {
        if let Some(i) = Self::choice_of(number) {
            return CHOICES.get(i).map(|c| Allowed::Words(c.options));
        }
        if number >= SPACE_PINS {
            return space::SETTINGS.get(number - SPACE_PINS).map(|s| Allowed::Range([s.lo, s.hi], false));
        }
        let p = &ARC.period;
        let periods = [p.calm, p.bright, p.rest, p.glacial, p.glacial_near];
        let period = [
            periods.iter().fold(f64::INFINITY, |m, r| js::min(m, r[0])),
            periods.iter().fold(f64::NEG_INFINITY, |m, r| js::max(m, r[1])),
        ];
        Some(match *SETTINGS.get(number - SETTING_PINS)? {
            "arc.shape" => Allowed::Words(ARC.shapes),
            "arc.period" => Allowed::Range(period, false),
            "arc.from" => Allowed::Range([0.0, 1.0], false),
            "arc.floor" => Allowed::Range(ARC.floor, false),
            "kick.note" => Allowed::Range(KICK.note, true),
            "kick.short" => Allowed::Range(KICK.short, false),
            "kick.long" => Allowed::Range(KICK.long, false),
            // A setting a choice's options each draw from their own range
            // takes any of them; the loop then holds it to
            // the range of the option it plays (`choices`, `held`).
            "subDuck.depth" => Allowed::Range(span(&[SUBDUCK.depth, SUBDUCK.deep_depth]), false),
            "subDuck.recover" => Allowed::Range(span(&[SUBDUCK.recover, SUBDUCK.deep_recover]), false),
            "lateFloor.order" => Allowed::Words(LATEFLOOR.orders),
            "lateFloor.seconds" => Allowed::Range(span(&[LATEFLOOR.seconds, LATEFLOOR.slow_seconds]), false),
            "lateFloor.gap" => Allowed::Range([1.0, LATEFLOOR.max_gap], true),
            "padSweep.lo" => Allowed::Range(span(&[PADSWEEP.lo, PADSWEEP.wide.lo, PADSWEEP.fast.lo]), false),
            "padSweep.oct" => Allowed::Range(span(&[PADSWEEP.oct, PADSWEEP.wide.oct, PADSWEEP.fast.oct]), false),
            "padSweep.period" => Allowed::Range(span(&[PADSWEEP.period, PADSWEEP.wide.period, PADSWEEP.fast.period]), false),
            "padSweep.q" => Allowed::Range(span(&[PADSWEEP.q, PADSWEEP.wide.q, PADSWEEP.fast.q]), false),
            "echo.beats" => Allowed::Values(ECHO.beats),
            "lateFloor.fade" => Allowed::Range(LATEFLOOR.slow_fade, false),
            // tuningOffset either way, as far as the data draws it; 0 holds
            // the loop at A440.
            "tuning.cents" => Allowed::Range([-TUNING.cents[1], TUNING.cents[1]], false),
            // The progression's kind: today's, or planing.
            "progression.kind" => Allowed::Words(super::planing::KINDS),
            // lowBell's kind: none, struck or swelling.
            "lowBell.kind" => Allowed::Words(super::choices::LOW_BELL_KINDS),
            // twang's version: none, or soft.
            "twang.kind" => Allowed::Words(super::choices::TWANG_KINDS),
            #[cfg(feature = "dummy")]
            "dummy.kind" => Allowed::Words(super::choices::DUMMY_KINDS),
            // dropSpotlight: the bell on every chord, or in the drops alone.
            "lowBell.drops" => Allowed::Words(super::choices::SPOTLIGHT_KINDS),
            _ => return None,
        })
    }

    /// The words pin `number` takes, by place (a choice's options, or a
    /// setting's words), or `None` for a pin that takes a number or no pin:
    /// a share code names the word by its id.
    #[must_use]
    pub fn words(number: usize) -> Option<data::Pool> {
        match Self::allowed(number)? {
            Allowed::Words(w) => Some(w),
            _ => None,
        }
    }

    /// The range pin `number` takes, and whether only whole numbers in it,
    /// or `None` for a pin of words or of listed numbers (or no pin).
    #[must_use]
    pub fn range(number: usize) -> Option<([f64; 2], bool)> {
        match Self::allowed(number)? {
            Allowed::Range(r, whole) => Some((r, whole)),
            _ => None,
        }
    }

    /// The numbers pin `number` takes, where it takes one of a list (the
    /// echo's beats), or `None`.
    #[must_use]
    pub fn values(number: usize) -> Option<data::NumPool> {
        match Self::allowed(number)? {
            Allowed::Values(v) => Some(v),
            _ => None,
        }
    }

    /// The value pin `number` takes nearest `x`, for a number an older code
    /// holds that its range or its list has left since:
    /// `None` for a pin of words, or no pin.
    #[must_use]
    pub fn nearest(number: usize, x: f64) -> Option<f64> {
        match Self::allowed(number)? {
            Allowed::Words(_) => None,
            Allowed::Range([lo, hi], whole) => {
                // Let be where it stands (a pin of -0 keeps its sign).
                let near = if whole && js::floor(x) != x { js::round(x) } else { x };
                Some(if near < lo { lo } else if near > hi { hi } else { near })
            }
            Allowed::Values(list) => {
                let mut best: Option<f64> = None;
                for &(v, _) in list {
                    if best.is_none_or(|b| js::abs(v - x) < js::abs(b - x)) {
                        best = Some(v);
                    }
                }
                best
            }
        }
    }

    /// The same, with pin `number` at `value` (a word by its place).
    ///
    /// # Errors
    /// `NO_SUCH_SETTING` for a number that is no pin, `BAD_SETTING` for a
    /// value that is no number (or no word's place), `SETTING_OUT` for one
    /// outside what the loop could draw.
    pub fn with(mut self, number: usize, value: f64) -> Result<Self, &'static str> {
        let allowed = Self::allowed(number).ok_or(NO_SUCH_SETTING)?;
        if !value.is_finite() {
            return Err(BAD_SETTING);
        }
        let ok = match allowed {
            Allowed::Words(w) => {
                if value < 0.0 || js::floor(value) != value || value >= js::num(w.len()) {
                    return Err(BAD_SETTING);
                }
                true
            }
            Allowed::Range([lo, hi], whole) => value >= lo && value <= hi && (!whole || js::floor(value) == value),
            Allowed::Values(v) => v.iter().any(|&(x, _)| x == value),
        };
        if !ok {
            return Err(SETTING_OUT);
        }
        self.values[number] = value;
        self.pinned |= 1 << number;
        Ok(self)
    }

    /// The same, with the pin called `name` at the value `text` says (a
    /// word, or a number as `js/pins.js` reads one).
    ///
    /// # Errors
    /// As `with`.
    pub fn with_text(self, name: &str, text: &str) -> Result<Self, &'static str> {
        let number = Self::number(name).ok_or(NO_SUCH_SETTING)?;
        let value = match Self::allowed(number) {
            Some(Allowed::Words(w)) => w.iter().position(|&(x, _)| x == text).map(js::num).ok_or(BAD_SETTING)?,
            _ => number_text(text).ok_or(BAD_SETTING)?,
        };
        self.with(number, value)
    }

    /// Whether anything is pinned.
    #[must_use]
    pub fn any(&self) -> bool {
        self.pinned != 0
    }

    /// Pin `number`'s value, or `None`.
    #[must_use]
    pub fn at(&self, number: usize) -> Option<f64> {
        (number < PINS_MAX && self.pinned & (1 << number) != 0).then(|| self.values[number])
    }

    /// The setting called `name`'s pinned number (a word's place), or
    /// `None`.
    #[must_use]
    pub fn get(&self, name: &str) -> Option<f64> {
        Self::number(name).and_then(|n| self.at(n))
    }

    /// The word the pin called `name` is pinned to, or `None`.
    #[must_use]
    pub fn word(&self, name: &str) -> Option<&'static str> {
        let n = Self::number(name)?;
        let i = self.at(n)?;
        match Self::allowed(n)? {
            Allowed::Words(w) => w.get(js::index(i)).map(|x| x.0),
            _ => None,
        }
    }

    /// The option choice number `index` (`data::CHOICES`) is pinned to, by
    /// its place, or `None`.
    #[must_use]
    pub fn choice(&self, index: usize) -> Option<usize> {
        self.at(Self::choice_number(index)?).map(js::index)
    }

    /// The space recipe's setting `which` (`space::n`) pinned, or `None`.
    #[must_use]
    pub fn space(&self, which: usize) -> Option<f64> {
        self.at(SPACE_PINS + which)
    }

    /// The canonical text (`spec.pins` in `tools/gen-golden.mjs`): an object
    /// of the pins by name, sorted, each its word or its number.
    pub fn write<S: super::canon::Sink>(&self, w: &mut super::canon::Writer<S>) {
        let mut order = [0u8; PINS_MAX];
        let mut n = 0;
        for i in 0..PINS_MAX {
            if self.at(i).is_some() {
                order[n] = u8::try_from(i).unwrap_or(u8::MAX);
                n += 1;
            }
        }
        let full = |i: u8| Self::name(usize::from(i)).unwrap_or(("", ""));
        order[..n].sort_unstable_by(|&a, &b| {
            let (pa, na) = full(a);
            let (pb, nb) = full(b);
            pa.bytes().chain(na.bytes()).cmp(pb.bytes().chain(nb.bytes()))
        });
        w.obj();
        for &i in &order[..n] {
            let (prefix, name) = full(i);
            let mut key = [0u8; 64];
            let len = prefix.len() + name.len();
            if len > key.len() {
                continue;
            }
            key[..prefix.len()].copy_from_slice(prefix.as_bytes());
            key[prefix.len()..len].copy_from_slice(name.as_bytes());
            w.key_any(core::str::from_utf8(&key[..len]).unwrap_or(""));
            let number = usize::from(i);
            match Self::allowed(number) {
                Some(Allowed::Words(words)) => w.str(self.at(number).and_then(|x| words.get(js::index(x))).map_or("", |x| x.0)),
                _ => w.num(self.values[number]),
            }
        }
        w.end_obj();
    }
}

impl Default for Pins {
    fn default() -> Self {
        Self::NONE
    }
}

/// Whether `name` is a pin's (a choice's id, or a dotted setting's) rather
/// than a vibe's (`isPinName`).
#[must_use]
pub fn is_pin_name(name: &str) -> bool {
    name.contains('.') || CHOICES.iter().any(|c| c.id == name)
}

/// A pin's number as text (`/^-?\d+(\.\d+)?(e[-+]?\d+)?$/` and `Number`):
/// both languages read such text to the same nearest double.
fn number_text(s: &str) -> Option<f64> {
    let digits = |p: &str| !p.is_empty() && p.bytes().all(|b| b.is_ascii_digit());
    let body = s.strip_prefix('-').unwrap_or(s);
    let (mantissa, exp) = match body.split_once('e') {
        Some((m, e)) => (m, Some(e)),
        None => (body, None),
    };
    let (int, frac) = match mantissa.split_once('.') {
        Some((i, f)) => (i, Some(f)),
        None => (mantissa, None),
    };
    let exp_ok = exp.is_none_or(|e| digits(e.strip_prefix(['-', '+']).unwrap_or(e)));
    (digits(int) && frac.is_none_or(digits) && exp_ok).then(|| s.parse().ok()).flatten()
}
