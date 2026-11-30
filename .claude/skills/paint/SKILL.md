---
name: paint
description: Use when Mikey starts a Painter session (design). Brings a design into the app, or restyles a screen that is built plain. Keeps the rules of docs/PAINTER.md, shows each change as screenshots, and ends with one PR. Changes no core and no data.
disable-model-invocation: true
model: claude-opus-5-5
effort: medium
argument-hint: "[a design, a screen, or an item number]"
---

# Paint: the look and the screens

Read `.claude/skills/cycle/SKILL.md` first (the rules of every session).
Mikey makes designs with other chatbots. A Painter session brings a design
into the app, or restyles a screen that is built plain. The arguments of
this command are the design, the screen or the item, if Mikey gave one.

## Read first

1. `docs/PAINTER.md`: the rules that every design keeps, what is built
   plain, and what is not built yet.
2. `design/README.md`: the design spec and how to bake it. For the picks,
   also read `design/next-picks.md`.
3. The design that Mikey gave, or the item in `docs/QUEUE.md`. Then read
   only the code that you will change (`css/style.css`, the view in `js/`).

## Steps

1. Write in one sentence which screens change and how.
2. Hold the design against the rules in `docs/PAINTER.md`. If the design
   breaks a rule, do not break it in silence. Ask Mikey about it as a taste
   question, and build the rest.
3. Change only the look and the views. That is `css/`, `design/`, the
   icons, the themes, and the views in `js/` that do not touch playback.
   A change to the core or to `data/` is a Build item (the two tracks in
   `.claude/skills/birdseye/vibes-and-tracks.md`).
4. Show each change as screenshots or a contact sheet, in both layouts, at
   360x640 and 320x568. Mikey judges a design by eye. Bake the spec with
   `design/test-kit/bake.mjs` if you need it, and do not commit it.
5. Measure each claim. Run `node tools/a11y.mjs` (WCAG 2.2 AA) and
   `node tools/rows.mjs --app` (each control still works).
6. Update `docs/PAINTER.md`. A screen that has its design leaves "Built
   plain". A new rule that Mikey gave goes in "The rules any design keeps",
   with his name and the date.
7. Follow `/finish`: `BUILD` and `CACHE`, one PR from the latest `main`,
   and the merge.

## Done when

- The screens look as the design shows, in both layouts. The screenshots
  are in the PR.
- `tools/a11y.mjs` and `tools/rows.mjs` pass, and CI's gate is green.
- `docs/PAINTER.md` says what is designed now.

## Do not

- Do not add a setting. Anything new is a pick, a sheet or a message.
- Do not put decorative art on Now Playing, or theme the look on the name.
- Do not change how the app sounds. Write ideas in `docs/inbox.md`.

## End

Follow "End" in `/cycle`. The next type is usually Hygiene.
