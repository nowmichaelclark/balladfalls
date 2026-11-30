# The docs: a map

This page says what each doc is for and who reads it. Each session type
reads only its own docs, so that a session starts fast. CI checks the size of each live
doc and every pointer into `docs/` and `design/` (`node tools/check-docs.mjs`).

The wiki explains how the parts work inside and why they are that way. Read
the Ballad Falls pages of the Workshop Wiki
(<https://nowmichaelclark.github.io/hub/>). The repository keeps only what
the work needs now.

## Start here, by session type

Mikey starts a session with `/<type>`. Each type is a skill in
`.claude/skills/`. `/cycle` picks the next type from the queue's "Next session".

| Session | Start at | Then read |
|---|---|---|
| Any session | `AGENTS.md` (in the root) | the skill of your type, below |
| Build, Fix, Tune, Hygiene | `docs/QUEUE.md`, down to "Work" | the skill (`/build`, `/fix`, `/tune`, `/hygiene`); `core/AGENTS.md` if you touch `core/`; the notes of your item in `docs/notes/` |
| Research | `.claude/skills/research/SKILL.md` | `tools/ears/README.md`; the wiki page "What the ears found" |
| Bird's-eye | `.claude/skills/birdseye/SKILL.md` | `docs/BIRDSEYE.md`, `docs/DECISIONS.md`, `docs/QUEUE.md`, `ROADMAP.md` |
| Paint (design) | `.claude/skills/paint/SKILL.md` | `docs/PAINTER.md`, `design/README.md`, `design/next-picks.md` |

## The live docs

| Doc | What it is | Who reads it |
|---|---|---|
| `AGENTS.md`, `CLAUDE.md` | What Ballad Falls is, the rules for all work, how Claude talks to Mikey, and the list of skills. `CLAUDE.md` imports `AGENTS.md`. | everyone |
| `.claude/skills/` | The skills: one for each session type (`cycle`, `build`, `fix`, `tune`, `hygiene`, `research`, `paint`, `birdseye`) and three helpers (`finish`, `plain-style`, `verify`). `cycle` holds the cycle and the model table. | every session |
| `README.md` | The front page: what the app is, how it works, the folders, and how to run it. | everyone |
| `core/README.md` | How a host drives the core, how the sound is built, and how to add a block. | core sessions |
| `core/AGENTS.md` | The rules for work in `core/`, and the rules for new sounds. | core sessions |
| `core/golden/README.md` | The golden renders: stored results that the tests compare with. | core sessions |
| `docs/QUEUE.md` | The work queue: the phase, the next session, what waits on Mikey, the work table (50 lines at most), the open items and the known issues. | all sessions |
| `docs/DONE.md` | One line for each PR merged since 1.0. | every session (to add), Bird's-eye |
| `docs/inbox.md` | Ideas for later, one line each. Bird's-eye sorts them. | anyone (to add), Bird's-eye |
| `docs/notes/` | One file for each open note from a session. `for-mikey.md` is the one list of what waits for Mikey's ears, phone, accounts or a decision. | Bird's-eye, Mikey |
| `tools/README.md` | The toolbox: the build and test commands, then each tool, what it is for, how to run it, and its limits. | all sessions |
| `tools/ears/` | The tools that measure a record and a render in the same way, and their measurements (`data.csv`). | research |
| `docs/BIRDSEYE.md` | The memory of Bird's-eye: what Mikey has heard, the methods that work, and the current state. | Bird's-eye |
| `docs/DECISIONS.md` | What Mikey decided: one dated line for each decision, by topic. | all sessions |
| `ROADMAP.md` | What is still ahead, what was decided against, and the rules for contributions. | Bird's-eye |
| `docs/CORE.md` | The core's charter: ten promises, each with its measure. | Bird's-eye, core sessions |
| `docs/LONGFORM.md` | Long pieces: the design as built, the piece map and how to read it. The history and the pieces to hear are in the wiki. | Build, Bird's-eye |
| `docs/MOODS.md`, `docs/VIBES.md` | The mood words, and the vibe recipes. The source of the vibes is `data/vibes.txt`. `docs/VIBES.md` says how to edit one. | Bird's-eye, Tune |
| `docs/ALBUMS.md` | The listening albums that wait for Mikey's answers. | Bird's-eye |
| `docs/PAINTER.md`, `design/` | What there is to design, the design spec, and the brief for the picks. | Paint |
| `android/README.md` | The Android app: what is in it, how to build it, the ids and the name, releases and their signing, and F-Droid. | Build, Fix |
| `data/` | The generation data as plain text: profiles, vibes, moods, voices, choices and codes. The core compiles it in, and the page reads it for its labels and ranges. `js/data.js` describes the format. | Build, Bird's-eye (vibes) |
| `CHANGELOG.md` | What changed for listeners, in plain words, for each release. | everyone |
| `Mikey's Thoughts.md` | Mikey's own notes. | Mikey |

## Old pointers

Some text left the repository after 1.0 (2026-11-26). `docs/archived.txt`
lists each removed path and the commit where you can still read it. Older
history is in the archived
[driftloom](https://github.com/nowmichaelclark/driftloom) repository.

Some docs and comments name a queue item ("item 46") or a session ("session
30g"). These names point to the old text: `docs/archive/queue-items.md` for
items and `docs/sessions/` for sessions. Read them at the commit that
`docs/archived.txt` names.
