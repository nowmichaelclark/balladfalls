/* dlcore.h: the Ballad Falls core, from C (docs/CORE.md, promise 4).
 *
 * Today it holds the player (queue item 82): a loop from its seed, made and
 * played inside the core with its own sequencer, as the app plays it, and
 * wandering pass after pass. The same seed and vibes make the same samples,
 * bit for bit, on every target and in the app (`?engine=player`).
 *
 * Build the library from core/ with
 *
 *     cargo rustc --release --lib --features capi --crate-type staticlib
 *
 * and link target/release/libdlcore.a; nothing else is needed (the core
 * carries its own math). examples/c/seed.c is a whole host: a seed to a WAV.
 *
 * The core never allocates. The host gives each player its memory
 * (dl_player_size() bytes, aligned to dl_player_align()) and keeps it for
 * the player's life; nothing is kept anywhere else, so a host may play as
 * many players as it gives memory for. A player is used from one thread at
 * a time: the audio thread's, typically, calling dl_player_render.
 *
 * A host's day:
 *
 *     void *memory = aligned_alloc(dl_player_align(), size);  // size: dl_player_size(), rounded up
 *     dl_player *p = dl_player_start(memory, size, 48000, 2, 1);
 *     dl_player_vibe(p, "peaceful");
 *     dl_player_load(p, 1234);       // made over the next few blocks
 *     dl_player_render(p, out, 512); // again and again
 *
 * Every call takes a null player and does nothing with it. Text the core
 * gives is plain ASCII.
 *
 * The player's calls take some 48 KB of the calling thread's stack at most
 * (45 to 47 KB measured under Emscripten with the C host's own, a loop being
 * made inside a render). Emscripten's default stack is 64 KB, so a web build
 * keeps its own big buffers off the stack or sets a bigger one
 * (-sSTACK_SIZE).
 */
#ifndef DLCORE_H
#define DLCORE_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* A core and the player on it, in the host's memory. */
typedef struct dl_player dl_player;

/* The layers, for dl_player_mute. */
enum { DL_DRUMS = 0, DL_BASS = 1, DL_CHORDS = 2, DL_MELODY = 3, DL_TEXTURE = 4 };

/* The moments a change waits for, for dl_player_change (queue item 86): as
   soon as the next loop is made, or the loop playing's next beat, bar line,
   phrase (four bars) or pass, or the track's end (queue item 94a,
   dl_player_track: the old loop rings out at a pass's end, and fades over
   the crossfade at a phrase line inside one; it waits while no length is
   set). And the crossfade's length by default, in seconds. */
enum { DL_NOW = 0, DL_BEAT = 1, DL_BAR = 2, DL_PHRASE = 3, DL_PASS = 4, DL_END = 5 };
#define DL_CROSSFADE 1.0

/* Where a player is, from dl_player_state. */
enum { DL_IDLE = 0, DL_LOADING = 1, DL_WANDERING = 2, DL_PLAYING = 3 };

/* The bytes a player takes, and the alignment they need: fixed, about 19 MB
   on a 64-bit target (the core's 17.4 MB, most of it room for its voices and
   delay lines at up to 96 kHz, and the player's 1.5 MB). */
size_t dl_player_size(void);
size_t dl_player_align(void);

/* Start a player in `memory` (`bytes` long): a core at `rate` Hz (22050 to
   96000), rendering `channels` channels (1 mono, 2 stereo), the full mix
   (`full` not 0) or the lighter one (0). Null if the memory is too small or
   misaligned, or the rate or layout is out of range. */
dl_player *dl_player_start(void *memory, size_t bytes, double rate, uint32_t channels, int full);

/* Add the vibe called `id` ("glacial", as data/vibes.txt names it) to what
   the next load asks for. 1 if the core has it, else 0. */
int dl_player_vibe(dl_player *player, const char *id);

/* The request (promise 11; queue item 85): what the next load asks for,
   beside the seed. Each of these returns NULL if it can be met, or else a
   short plain ASCII line saying why not ("tempo must be 32 to 190 bpm"),
   static and never freed, and the request is left as it was.

   Add the vibe called `id` at `weight`: the share of the loop it steers.
   Shares adding up to more than 1 are scaled to 1, less is a lighter touch,
   0 leaves it out; a vibe added with dl_player_vibe then counts 1. Past
   five vibes the five heaviest steer. */
const char *dl_player_weight(dl_player *player, const char *id, double weight);

/* Ask for a tempo, `lo` to `hi` bpm (whole bpm; equal to pin it), from 32 to
   190. The loop's tempo is drawn across it from the seed. */
const char *dl_player_ask_tempo(dl_player *player, double lo, double hi);

/* Draw the loop at share-code version `version` (data/codes.txt): a loop
   keeps the version it was made at, so that a later build, with members
   added, still plays it as it was. Unasked, the loop is drawn at this
   build's newest (dl_player_newest). "needs a newer version" past it, "a
   bad version" before the first (2). */
const char *dl_player_version(dl_player *player, uint32_t version);

/* This build's newest share-code version: the one a loop is drawn at when
   no version is asked. A host keeps it in a new loop's record. */
uint32_t dl_player_newest(void);

/* Pin a named setting (queue item 85b) by its number: the choices from 0
   in data/choices.txt's order, then the settings from 16 (arc.shape,
   arc.period, arc.from, arc.floor, kick.note, kick.short, kick.long,
   subDuck.depth, subDuck.recover, lateFloor.order, lateFloor.seconds,
   lateFloor.gap, padSweep.lo, padSweep.oct, padSweep.period, padSweep.q,
   echo.beats), then the space recipe's from 48 (core/src/space.rs), then
   the choices past the first 16 from 88 (openFifths is 88, swellBass 89,
   breathTempo 90).
   A word
   (a choice's option, an arc's shape, lateFloor's order) is its place in
   its list. Each is held to what the loop could draw ("a setting outside
   its range"). */
const char *dl_player_pin(dl_player *player, uint32_t number, double value);

/* Bend the loop of `seed` (queue item 85d): the loop the next load makes
   keeps that loop's profile mix, key and mode, metre and tune, and the vibes,
   the tempo, the pins and the load's own seed bend the rest. Load the
   theme's own seed with nothing else asked and it is the theme's loop: a
   friend keeps its tune as the day changes. */
void dl_player_theme(dl_player *player, uint32_t seed);

/* Ask for a piece `bars` bars long, any whole number from 1 up, or Endless
   with `bars` INFINITY (queue item 88). Up to 32 bars it is the loop's own
   length; past that the loop as drawn plays section after section, each
   drawn as a wandering pass is, the last of a round cut short at a bar line
   where the loop's length doesn't divide the piece's. A piece comes round
   at its end, as a loop does ("a bad length" for anything else). */
const char *dl_player_length(dl_player *player, double bars);

/* Ask for the home notes in `keys`, a bit each with C the lowest (so D or G
   is (1 << 2) | (1 << 7)), or for no key in particular with 0 (queue item 89).
   One note is a pinned key; a set is chosen from, the loop's seed's own where
   that is in it ("no such key" for a bit past B). */
const char *dl_player_keys(dl_player *player, uint32_t keys);

/* Ask for the modes in `scales`, a bit each by its place in the core's list
   (dorian, aeolian, ionian, mixolydian, lydian, phrygian, harmonicMinor,
   minorPent, majorPent, kumoi, hirajoshi, insen, wholeTone, lydianDominant,
   phrygianDominant, dorianSharp4, yo, ritusen, akebono), or for no mode in
   particular with 0 (queue item 89). One mode is a pinned scale ("no such
   scale" for a bit past the last). */
const char *dl_player_scales(dl_player *player, uint32_t scales);

/* Ask for the profiles in `styles`, a bit each by its place in the frozen
   order (dust, glade, thaw, haven, bloom, vapor, halcyon, clockwork, shatter,
   undertow, grove, hollow, shrine, tide, cinder, wayfare), or for no style in
   particular with 0 (queue item 90). One profile is a pinned style; a set is
   chosen from ("no such style" for a bit past the last). */
const char *dl_player_styles(dl_player *player, uint32_t styles);

/* Ask for the voices in `voices` of layer `layer` (0 to 4: drums, bass,
   chords, melody, texture), a bit each by its place in the layer's list, or
   for none in particular with 0 (queue item 91). The drums' voice is the kit,
   the texture's its kind. A voice asked of the melody or the chords is the
   voice they play: the choir is not forced by the others. ("no such layer",
   "no such voice"). */
const char *dl_player_voices(dl_player *player, uint32_t layer, uint32_t voices);

/* Ask for layer `layer` (0 to 4) to be left to chance (`state` 0), always
   played (1) or left out (2), muted as the listener's mute would be (queue
   item 91). "all layers off" for the fifth left out: the one request that
   cannot be met. */
const char *dl_player_layer(dl_player *player, uint32_t layer, uint32_t state);

/* Ask for what `request` says, as text, in place of what was asked since the
   last load: items split by commas, each a vibe ("glacial"), a vibe and its
   weight ("glacial=0.7"), the tempo ("bpm=77", "bpm=70-85"), the theme
   ("theme=1234"), the length ("bars=1024", "bars=endless"), the key ("key=D",
   "key=D|G"), the mode ("scale=dorian", "scale=dorian|aeolian"), the style ("style=tide",
   "style=tide|shrine"), a layer's voices ("voice.melody=kalimba|marimba"), a
   layer on or off ("layer.drums=off") or a pin
   ("organ=on", "tunedKick=long", "arc.period=240", "space.room=0.8"). */
const char *dl_player_ask(dl_player *player, const char *request);

/* Ask for the loop of `seed`, with what was asked since the last load. It
   is made a stage a block over the blocks rendered next (so no block's work
   spikes), then starts; a loop playing stops being decided at once, and
   what it has handed over plays out. */
void dl_player_load(dl_player *player, uint32_t seed);

/* Change to the loop of `seed`, with what was asked since the last load, at
   `moment` of the loop playing (DL_NOW to DL_END): the next loop is made in
   the blocks before the moment and takes its first step on it, and the old
   one's notes fall to nothing over `crossfade` seconds from there
   (DL_CROSSFADE), or ring out for a negative one. No reset, no second core.
   A moment nearer than the loop takes to make is passed for the next of its
   kind. Several changes may wait, one for each kind of moment, a later one
   in place of an earlier for the same kind or boundary; each starts at its
   own. With nothing playing it is a load. 1 if asked, 0 for no such moment. */
int dl_player_change(dl_player *player, uint32_t seed, uint32_t moment, double crossfade);

/* dl_player_change, and how long the loop's track plays once it starts
   (`kind` and `count` as dl_player_track takes them): a host arming the loop
   that follows a track's end gives it its own length this way. */
int dl_player_change_track(dl_player *player, uint32_t seed, uint32_t moment, double crossfade, uint32_t kind, uint32_t count);

/* The core's own loops (queue item 95): a host that lets the core choose
   what plays next gives it a seed to draw their seeds from (dl_player_draws;
   0, none) and the picks every one of them asks (dl_player_picks: what was
   asked since the last load, numbered `tag`). dl_player_next changes to one
   at `moment` (1 if asked); a track that ends with nothing waiting for it
   hands over to one by itself (fading over DL_END_FADE at a phrase line).
   Each plays on until the host sets its track. Its DL_LOOP event, with its
   seed, comes after a DL_OWN event carrying the picks' `tag`.
   dl_player_drop drops the change waiting for `moment`. */
#define DL_END_FADE 1.0
void dl_player_draws(dl_player *player, uint32_t seed);
void dl_player_picks(dl_player *player, uint32_t tag);
int dl_player_next(dl_player *player, uint32_t moment, double crossfade);
int dl_player_drop(dl_player *player, uint32_t moment);

/* When the next change waiting starts its loop, in seconds on the core's
   clock (frames rendered over the rate); -1 if none is worked out yet (it
   is once the next block is rendered). */
double dl_player_next_change(dl_player *player);

/* Make what is left of the loop asked for, now: for a host with no deadline
   (an offline render, a loading screen). It starts on the next block. */
void dl_player_ready(dl_player *player);

/* Render the next `frames` frames: `out` holds a pointer for each channel,
   each to `frames` floats. Any number of frames a call; the samples are the
   same whatever the split. 0, or -1 for a null player or channel. */
int dl_player_render(dl_player *player, float *const *out, size_t frames);

/* Rendering ahead (a host with no audio thread, as a web build): render in
   chunks of any size with dl_player_render; each carries on exactly where
   the last stopped, the same samples as straight through. The frames from
   the last rendered to the end of the pass playing, the chunk for a pass at
   a time; -1 while no loop plays (dl_player_ready makes one at once). */
int64_t dl_player_pass_frames(dl_player *player);

/* How long rendering the next `frames` frames will take, from the loop's
   voices, in microseconds on the reference host (WebAssembly in Node on the
   machine the core is measured on). Scale it to this device: time a chunk,
   divide by its estimate, multiply the next estimate by that. -1 for a null
   player. */
double dl_player_estimate(dl_player *player, uint64_t frames);

/* Pause: stop deciding steps; the loop stays loaded. And go on from where it
   stood, on the next block. */
void dl_player_stop(dl_player *player);
void dl_player_resume(dl_player *player);

/* The app's controls. How far each pass wanders (0 plays the loop as
   composed, 1 is the app's default, up to 2.4), from the next pass. A layer
   muted (DL_DRUMS to DL_TEXTURE) or brought back, until brought back, across
   loads. The tempo in beats a minute, from the next step (asked while a loop
   is being made, it starts at it). The listener's volume, 0 to 1 (1): a gain
   after the limiter, so it never changes the sound. */
void dl_player_wander(dl_player *player, double amount);
/* The salt on the wander's stream, from the next pass (queue item 92): send
   a new one each time a loop is played and it wanders differently each
   time; 0, the default, is the wander every code has always had. The same
   seed, request and salt make the same samples. */
void dl_player_wander_salt(dl_player *player, uint32_t salt);
void dl_player_mute(dl_player *player, uint32_t layer, int muted);
void dl_player_tempo(dl_player *player, double bpm);
void dl_player_volume(dl_player *player, double volume);

/* Where the player is: DL_IDLE, DL_LOADING, DL_WANDERING (its first pass
   being drawn) or DL_PLAYING. */
uint32_t dl_player_state(dl_player *player);

/* The loop's name into `out` (`size` bytes, NUL-terminated, cut short if it
   must be); returns the name's whole length. */
size_t dl_player_name(dl_player *player, char *out, size_t size);

/* Notes the core could not play as asked since the start (dropped, late or
   left out): 0, always, unless something is wrong. */
uint32_t dl_player_trouble(dl_player *player);

/* Queue item 124a: the loudness meter on what leaves the limiter, before
   the listener's volume (what an export writes), since the start or the last
   dl_player_meter_reset. A reading by number: momentary, short-term and
   gated integrated loudness in LUFS (ITU-R BS.1770-5), the true peak in dBTP
   (4x oversampled), and the loudest short-term and momentary so far. -inf for
   silence, NaN for no such reading. */
enum { DL_MOMENTARY = 0, DL_SHORT_TERM = 1, DL_INTEGRATED = 2, DL_TRUE_PEAK = 3, DL_SHORT_TERM_MAX = 4, DL_MOMENTARY_MAX = 5 };
double dl_player_meter(dl_player *player, uint32_t which);
void dl_player_meter_reset(dl_player *player);

/* Queue item 124b: the loop's trim, the one fixed gain before the limiter
   that puts every loop at one level. A reading by number: the trim now, in
   dB; the loop's level it reads, in LUFS with no trim; that level if a
   render ahead measured it (NaN if it is the notes'); the trim it glides to,
   in dB; and the loop's own target, in LUFS (lower where the limiting budget
   holds the trim back).
   A render ahead: a second player with the trim off makes the loop, renders
   to dl_player_ahead_from seconds after its first step, resets its meter,
   plays dl_player_ahead_seconds more and reads dl_player_meter's
   DL_INTEGRATED (a mono render's 3.01 dB up: as two speakers hear it) and
   DL_TRUE_PEAK; dl_player_measured hands them to the player that plays it,
   before or after it starts. */
enum { DL_TRIM = 0, DL_TRIM_LEVEL = 1, DL_TRIM_MEASURED = 2, DL_TRIM_AIM = 3, DL_TRIM_TARGET = 4 };
double dl_player_trim(dl_player *player, uint32_t which);
void dl_player_trim_off(dl_player *player, uint32_t off);
double dl_player_ahead_from(dl_player *player);
double dl_player_ahead_seconds(dl_player *player);
void dl_player_measured(dl_player *player, uint32_t seed, double level, double peak);

/* Queue item 94a: everything the app does, as a call or an event.
 *
 * A share code's edits, for the next load, change or re-roll (with the
 * vibes and the rest; dl_player_ask takes them as text too: "edit.roll.drums=
 * 1234", "edit.seed.bass=99", "edit.warmth=0.6", "edit.space=0.5",
 * "edit.wobble=0.4", "edit.bpm=88"): layer `layer`'s seed, re-rolled (always
 * played) with `rolled` not 0. NULL if it can be met, else why not. */
const char *dl_player_seed(dl_player *player, uint32_t layer, uint32_t seed, int rolled);

/* The loop playing made again with what was asked since the last load, in
   its place: the steps go on where they were (a layer re-rolled). With
   nothing playing it is a change now. */
void dl_player_revise(dl_player *player, uint32_t seed);

/* The tone from now: warmth, space and wobble, 0 to 1 each. */
void dl_player_tone(dl_player *player, double warmth, double space, double wobble);

/* How long the track plays, counted from now (or a new loop's first step),
   holding across loads: DL_ALWAYS (on and on), `count` whole passes
   (DL_PASSES), `count` bars to the next phrase line (DL_BARS) or `count`
   seconds on the core's clock, 1 to a day (DL_SECONDS); with DL_FADE_IN
   added for a fade in from silence at its start and DL_FADE_OUT for a fade
   to silence on a time's last second. 1 if it is a kind there is. And the
   step from the loop's load it ends at (-1 while it plays on); a change for
   DL_END starts its loop there (a time's, on its second). */
enum { DL_ALWAYS = 0, DL_PASSES = 1, DL_BARS = 2, DL_SECONDS = 3, DL_FADE_IN = 4, DL_FADE_OUT = 8 };
int dl_player_track(dl_player *player, uint32_t kind, uint32_t count);
int64_t dl_player_track_end(dl_player *player);

/* What the player tells the host, each at the time it is heard (seconds on
   the core's clock), decided up to a lookahead before: take them after each
   render (dl_player_event, 1 while one was taken) and show each at its
   time. `number` is the step in its pass (DL_STEP, DL_PHRASE), the pass
   (DL_PASS; in a piece, its round), the section (DL_SECTION, a piece's), the
   seed (DL_LOOP: a new loop's first step; DL_REVISED: the loop made again
   in place), or 0 (DL_TRACK_END: the track's end), or the picks' tag (DL_OWN:
   the loop whose DL_LOOP comes next is the core's own), or the step it goes
   on from (DL_JUMPED: dl_player_jump landed), or what each layer sounded on
   the step, as heard (DL_HEARD, after each DL_STEP: five layers in the
   layers' order, DL_HEARD_BITS bits each from the lowest; in each, the low
   DL_LOUD_BITS the loudest note's velocity as heard times DL_HEARD_ONE,
   after a long piece's levels, 0 for a note refused, muted or left out,
   and the rest the share of its level the layer was left, in sevenths);
   `step` is from the loop's load.
   256 wait at most; dl_player_events_lost counts the ones lost. */
enum { DL_STEP = 0, DL_PASS_BEGINS = 1, DL_SECTION = 2, DL_PHRASE_LINE = 3, DL_LOOP = 4, DL_REVISED = 5, DL_TRACK_END = 6, DL_OWN = 7, DL_JUMPED = 8, DL_HEARD = 9 };
#define DL_HEARD_BITS 10
#define DL_LOUD_BITS 7
#define DL_HEARD_ONE 64.0
typedef struct dl_event {
    double time;
    uint32_t kind;
    uint64_t number;
    uint64_t step;
} dl_event;
int dl_player_event(dl_player *player, dl_event *out);
uint32_t dl_player_events_lost(dl_player *player);

/* Go on from somewhere else in the loop playing (a long piece's sections,
   reached straight from the seed and the number, nothing before made): a
   section (DL_TO_SECTION, `at` a whole number), a bar (DL_TO_BAR) or a time
   in seconds (DL_TO_TIME), from the piece's start, landing on the phrase
   line at or before it (a piece's last line at most); or a step from the
   load (DL_TO_STEP, a whole number), exactly, a time's track moving with
   it. Made over a few blocks, then heard START (0.05 s) on, what played
   before falling to nothing over DL_JUMP_FADE; a DL_JUMPED event says
   where. What plays is what playing would have reached there. Paused, it
   is held, and lands as dl_player_resume goes on. 1 if asked; 0 with
   nothing playing or paused, or a place that is not a number. */
enum { DL_TO_SECTION = 0, DL_TO_BAR = 1, DL_TO_TIME = 2, DL_TO_STEP = 3 };
#define DL_JUMP_FADE 0.25
int dl_player_jump(dl_player *player, uint32_t kind, double at);

/* Where the loop playing is as heard now: the bar (from the piece's start,
   the step in it as a fraction) of `bars` (-1 for Endless), the seconds
   played and left (-1 for Endless; to the track's end where it is
   sooner), and the section. In a piece that comes round, in the round
   playing. 1, or 0 with nothing playing. */
typedef struct dl_place {
    double bar;
    double bars;
    double played;
    double left;
    uint64_t section;
} dl_place;
int dl_player_place(dl_player *player, dl_place *out);

/* Layer `layer`'s grid, of the pass being decided (read it when a pass or a
   section begins, and show it from that event's time): the loudest note on
   each step of the layer's cycle, 0 for none, into `out` (`size` doubles;
   640 is always enough). Returns the cycle's steps, 0 if nothing is made or
   `out` is too short. */
size_t dl_player_grid(dl_player *player, uint32_t layer, double *out, size_t size);

/* The loop described, plain ASCII lines of name=value (seed, name, mix,
   moods, feel, vibes, root, scale, bpm, metre, bars, tone, layer_seeds and
   the rest: what a card, a cover and a share code show), into `out` (`size`
   bytes, NUL-terminated, cut short if it must be); returns its whole
   length. */
size_t dl_player_describe(dl_player *player, char *out, size_t size);

/* The loop as composed, note by note (a MIDI export's): how many notes layer
   `layer` has, and note `index` into `out` (1, or 0 past the last): its step
   from the loop's first, its length in steps, its velocity (0 for a note
   left out), a drum hit's offset off the step and instrument ("kick",
   "hat"...), and `count` pitches, MIDI note numbers. */
typedef struct dl_note {
    double step;
    double dur;
    double vel;
    double micro;
    uint32_t count;
    double notes[8];
    char drum[16];
} dl_note;
size_t dl_player_notes(dl_player *player, uint32_t layer);
int dl_player_note(dl_player *player, uint32_t layer, size_t index, dl_note *out);

/* FLAC, the lossless export (queue item 104a): an encoder the core carries,
   for a file of what a player renders, about half a WAV's size. Like a
   player it takes the host's memory (dl_flac_size() bytes, aligned to
   dl_flac_align(); about 120 KB, the same for a minute or three hours) and
   keeps nothing anywhere else. Mono or stereo, 16 or 24 bits, 22,050 to
   192,000 Hz. A host's export:

       dl_flac *f = dl_flac_start(memory, size, 48000, 2, 24);
       fwrite(dl_flac_bytes(f, &len), 1, len, file);       // the header
       while (more) {                                      // a block at a time
           dl_player_render(p, planes, n);                 // n <= DL_FLAC_BLOCK
           dl_flac_write(f, planes, n);
           fwrite(dl_flac_bytes(f, &len), 1, len, file);   // a frame, or nothing
       }
       dl_flac_finish(f);
       fwrite(dl_flac_bytes(f, &len), 1, len, file);       // the last frame
       dl_flac_header(f, head); fseek(file, 0, SEEK_SET); fwrite(head, 1, 42, file);

   The header written first leaves the length, the frame sizes and the MD5
   unknown (zeros, which FLAC allows), so the file plays at every moment, an
   export cut off included; the last step writes them over it. A host that
   can't seek skips it and loses only the check and the length shown. A
   float becomes an integer by one rule (rounded, halves away from zero, held
   to full scale; no dither), so the same render makes the same file on
   every target. */
typedef struct dl_flac dl_flac;
enum { DL_FLAC_BLOCK = 4096, DL_FLAC_HEADER = 42 };
size_t dl_flac_size(void);
size_t dl_flac_align(void);
/* Null if the memory is too small or misaligned, or not 1 or 2 channels of
   16 or 24 bits at a rate from 22,050 to 192,000 Hz. */
dl_flac *dl_flac_start(void *memory, size_t bytes, uint32_t rate, uint32_t channels, uint32_t bits);
/* The bytes the last start, write or finish gave, and their count in `len`;
   valid until the next call on the encoder. */
const uint8_t *dl_flac_bytes(dl_flac *encoder, size_t *len);
/* Up to DL_FLAC_BLOCK frames, a pointer a channel. 0, or -1 if not started,
   finished, or too many frames. */
int dl_flac_write(dl_flac *encoder, const float *const *planes, size_t frames);
int dl_flac_finish(dl_flac *encoder);
/* The 42 bytes of the file's start into `out`, finished once dl_flac_finish
   has been called. 0, or -1 for a null encoder or `out`. */
int dl_flac_header(dl_flac *encoder, uint8_t *out);

/* Share codes, version 2 (queue item 105; core/README.md, "Share codes"):
   a loop or an album as a short run of A-Z a-z 0-9 - _, the same on every
   host. Each returns NULL, or a static plain line saying why not: "needs a
   newer version" (the host adds its app's name), "not a code", "no room for
   the code". Codes written are NUL-terminated in `out` (`room` bytes; a
   loop's is at most 4096 characters, a plain one 9). */
/* Names: a renamed loop's, a track's or an album's travels with its code, as
   UTF-8 (any script, emoji), at most 60 bytes; refused ("a name a code
   can't carry") with controls, invisible or direction characters, or
   piled-up combining marks. NULL or "" is none. */
const char *dl_code_name_ok(const char *name);
/* A loop's code: what it asks becomes what the next dl_player_load asks for;
   its seed, the layers it mutes (a bit each, drums lowest) and the wander's
   salt (0 for none) come back for the host to load, mute and salt, and its
   own name into `name` (`name_room` bytes; empty for none). Any pointer may
   be NULL. */
const char *dl_code_read(dl_player *player, const char *code, uint32_t *seed, uint32_t *mutes, uint32_t *salt, char *name, size_t name_room);
/* The code of the loop of `seed` as asked since the last load (the request
   is kept), with `mutes`, `salt` and its own `name` (NULL for none). */
const char *dl_code_write(dl_player *player, uint32_t seed, uint32_t mutes, uint32_t salt, const char *name, char *out, size_t room);
/* An album's code: its tracks' count, its seed if drawn from one
   (`from_seed` 1), its name (empty for none). Any pointer may be NULL. */
const char *dl_album_read(const char *code, size_t *count, uint32_t *seed, int *from_seed, char *name, size_t name_room);
/* Track `index` (from 0) of an album, as its own loop's code (its name in
   it, if it has one). */
const char *dl_album_track(const char *code, size_t index, char *out, size_t room);
/* How long track `index` plays before the next, as the album's maker set it:
   `kind` and `count` as dl_player_track takes them (DL_ALWAYS, or
   DL_SECONDS and `count` seconds, with DL_FADE_IN and DL_FADE_OUT added;
   either pointer may be NULL). */
const char *dl_album_pace(const char *code, size_t index, int *kind, uint32_t *count);
/* The album of `count` loops' codes, in order, named (`name` may be NULL).
   A code may carry its track's pace after it: ":t5025" 1:23:45, with "i"
   and "o" after the seconds for its fades (":t120o"), ":i" on and on
   fading in; nothing, on and on. */
const char *dl_album_write(const char *const *codes, size_t count, const char *name, char *out, size_t room);
/* The album of `count` tracks drawn from `seed`, each asked what the next
   load asks for (its edits left out), named (`name` may be NULL). */
const char *dl_album_seed(dl_player *player, uint32_t seed, size_t count, const char *name, char *out, size_t room);

#ifdef __cplusplus
}
#endif

#endif
