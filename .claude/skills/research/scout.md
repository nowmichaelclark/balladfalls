# Scout mode: look for better ways

Mikey starts it with `/research scout`, or `/research scout <area>` (for
example `/research scout reverb`). A normal research session answers one
question. A scout session has no question. It looks for new techniques,
math, tools and platform features that could solve the project's hardest
problems better than we do now. It changes no app code and no core.

## Steps

1. **Find the hard problems.** Read `ROADMAP.md`, the open items and the
   "Known issues" of `docs/QUEUE.md`, the promises in `docs/CORE.md`, and
   the Weak spots of the last 20 merged PRs (`git log -20 --merges`). Pick
   three to five problems where a better method would matter most: how it
   sounds, the voice budget and speed on phones, long pieces, the size of
   the core, or our tools. With an area, pick the problems in that area.
2. **Read how we do it now.** For each problem, read the code and the doc
   that it names (`core/README.md`, `core/docs/`). A candidate must beat
   this.
3. **Scout widely, in parallel.** Send one subagent for each problem. Tell
   each one to look in:
   - papers of the last two years: arXiv `cs.SD` and `eess.AS`, DAFx,
     ICMC, ISMIR, the AES, and the talks of the Audio Developer Conference;
   - synths, plugins and generative-music projects that solved the same
     problem, and their write-ups;
   - open-source code: DSP and music crates, Web Audio and WebAssembly
     projects (`gh search repos <words> --sort updated`, crates.io);
   - math from other fields that fits the problem (filters, oscillators,
     random processes, scheduling, compression);
   - new features in Web Audio, the browsers, WebAssembly and Rust that we
     do not use yet.
   Each subagent sends back candidates with the source URL and its date.
4. **Judge each candidate.** Write what it is, which problem it solves, and
   why it could beat what we do. Give its cost (CPU on a phone, voices,
   core size, our work), its license, and its risk. Name one cheap test that
   would prove it, for example an offline sketch, a measure with
   `tools/measure.mjs`, or an ears comparison (`tools/ears/`). Drop what
   the project already tried or decided against (`docs/DECISIONS.md`, the
   bottom of `ROADMAP.md`, `docs/inbox.md`, the wiki).
5. **Rank and keep five at most.** Rank by the gain for the cost. A
   surprise idea from outside the field is welcome if its test is cheap.
6. **Write the shortlist.** Add one line for each candidate to
   `docs/inbox.md`: `- Scout YYYY-MM-DD: <technique, or own idea> for <problem>
   (<source URL>, <date>). Test: <cheap test>. [unverified]`. If a
   technique needs explaining, write a wiki article with
   `~/dev/wiki/.claude/skills/write-article/SKILL.md`. Make one docs-only
   PR, as `/finish` says.
7. Follow "End" in `/cycle`. In the summary, give the ranked table: the
   problem, the candidate, the gain, the cost and the test.

## Rules

- Your training data is months old. A candidate from the field needs a
  source that you read in this session, with its date. Never present one
  from memory as current.
- Your own ideas are welcome: a new combination of methods, a trick that
  fits our sizes and limits, a piece of math that you work out. Mark such a
  candidate "own idea". Say the reasoning behind it, and name what you read
  that is close to it. An own idea always goes to lab mode first.
- A candidate is a proposal. It goes into the queue only when `/birdseye`
  makes an item for its test.
- Never build a sound in the app. Sketch it offline. Mikey's ears decide.
