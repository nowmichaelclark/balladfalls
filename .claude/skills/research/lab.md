# Lab mode: test an idea with an experiment

Mikey starts it with `/research lab`, or `/research lab <idea>`, for example
`/research lab a cheaper reverb with a feedback delay network`. The idea can
come from a scout line in `docs/inbox.md`, from Mikey, or from you. Scout
mode reads. Lab mode builds a small prototype and measures it. It finds out
if an idea beats what the app does now, on our loops and our budget.

If Mikey gives no idea, take the first ready Research item in the queue
whose name starts with "Lab:". If there is none, take the best untested
"Scout" line in `docs/inbox.md`, and say which one you took. If there is
none, say so and propose `/research scout`.

## Steps

1. **Write the hypothesis** in one sentence: what changes, and which number
   should get better (CPU on the player, voices, loudness, a measure from
   `tools/ears/`, core size). Name what would prove it wrong.
2. **Measure the baseline.** Read the code and the doc of the part
   (`core/README.md`, `core/docs/`). Measure how the app does it now with
   the tool that fits (`tools/README.md`): `tools/measure.mjs`,
   `tools/perf.mjs`, the ears tools, or a `cargo test` in `core/`. Use fixed
   seeds. Write down the command, the seeds and the numbers.
3. **Build the prototype as a sketch.** A sound is a sketch on the core
   (`core/sketch/README.md`): one `block.rs`, built only with the `sketch`
   feature, never in the app. Other code goes on a new branch
   `lab/<short-name>` from `main`, in its own worktree. Keep the prototype
   small: the least code that tests the idea. It never merges.
4. **Measure the prototype** with the same command, seeds and settings as
   the baseline. Render the clips that Mikey must hear, and name them.
   Mikey's ears decide how it sounds. Say what you could not measure.
5. **Decide.** The idea wins, loses, waits for Mikey's ears, or needs more.
   A loss is a good result too. Say why in one paragraph, with the numbers.
6. **Record the result in the wiki**, win or lose, so nobody tries it twice.
   Write a project article `wiki/Ballad Falls/Experiments/<Title>.md` with
   `~/dev/hub/.claude/skills/write-article/SKILL.md`. Give the hypothesis,
   the method, the commands, the numbers, the decision and where the sketch
   or the branch is. List it on the page `wiki/Ballad Falls/Experiments.md`. If
   that page does not exist, make it, and link it from `Ballad Falls.md`.
7. **If it wins or waits for ears**, add one line to `docs/inbox.md`:
   `- Lab YYYY-MM-DD: <idea> (<numbers>). Sketch or branch <where>, wiki
   "Experiments/<Title>". <Needs an item / Needs Mikey's ears>.` Put the
   clips to hear in `docs/notes/for-mikey.md`. `/birdseye` makes the item.
   If the idea came from a scout line, change that line to point to the
   result.
8. Push the lab branch or the sketch folder, so that the result can be read
   again. Make one docs-only PR for the inbox line, as `/finish` says. Then
   remove the worktree (`git worktree remove <path>`). Keep the branch.
9. Follow "End" in `/cycle`.

## Rules

- Change no app code and no core on `main`. Never build a sound in the app.
- One idea per session. If you find a second idea, write a scout line.
- Compare like with like: the same seeds, settings and build.
- Do not claim that an idea is new to the world. Say "new to us", and name
  what you read that is close to it.
