#!/usr/bin/env node
// The live docs stay small (/cycle, "Rules of every session"): each session
// type loads only its own docs, so every one has a size limit. Over a limit,
// the fix is to take what is finished out of the live docs, not to raise the
// limit. It also checks that every pointer into docs/ and design/ resolves
// (docs/archived.txt), and the skills in .claude/skills/ (as Broken Friends'
// tools/check-docs.py does): a size limit for each file, the frontmatter, the
// model and effort of a session skill, and every repo path that a skill names.
//
//   node tools/check-docs.mjs          check the limits (CI runs this)
//   node tools/check-docs.mjs --list   print the size of every live doc too
//
// A KB is 1024 bytes. Exits 1 if a file is over its limit or missing, or a
// pointer is broken.

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const KB = 1024;
// File -> limit in KB. docs/README.md is the map of who reads what.
const LIMITS = {
  'AGENTS.md': 6,
  'core/AGENTS.md': 10,
  'docs/QUEUE.md': 32, // every session reads it (status, rules, its item)
  'docs/notes/for-mikey.md': 20,
  'docs/BIRDSEYE.md': 12,
  'docs/DECISIONS.md': 24,
};
const LIVE = ['CLAUDE.md', 'README.md', 'ROADMAP.md', 'docs/README.md', 'docs/DONE.md', 'docs/CORE.md',
  'docs/MOODS.md', 'docs/VIBES.md', 'docs/ALBUMS.md', 'docs/PAINTER.md'];

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const size = (file) => readFileSync(join(root, file)).length;
const kb = (bytes) => (bytes / KB).toFixed(1).padStart(6) + ' KB';

let failed = false;
for (const [file, limit] of Object.entries(LIMITS)) {
  if (!existsSync(join(root, file))) {
    console.log(`MISSING  ${file}`);
    failed = true;
    continue;
  }
  const bytes = size(file);
  const over = bytes > limit * KB;
  if (over) failed = true;
  console.log(`${over ? 'OVER   ' : 'ok     '} ${file.padEnd(20)} ${kb(bytes)}  (limit ${limit} KB)${over ? '  over by ' + kb(bytes - limit * KB).trim() : ''}`);
}
// Each other open note in docs/notes/. A session reads only the notes of its
// item, but Bird's-eye reads them all. A long note is a sign to finish it.
const NOTE_LIMIT = 16;
for (const name of readdirSync(join(root, 'docs/notes')).sort()) {
  if (!name.endsWith('.md') || name === 'for-mikey.md' || name === 'README.md') continue;
  const file = `docs/notes/${name}`;
  const bytes = size(file);
  const over = bytes > NOTE_LIMIT * KB;
  if (over) failed = true;
  console.log(`${over ? 'OVER   ' : 'ok     '} ${file.padEnd(20)} ${kb(bytes)}  (limit ${NOTE_LIMIT} KB)${over ? '  over by ' + kb(bytes - NOTE_LIMIT * KB).trim() : ''}`);
}
// The queue's status page (from "## Phase" to the first item, "## 75." or
// "## Known issues") is the short page a session reads first. It has the
// shape of Broken Friends' plan/STATE.md (decision of 2026-11-30): these
// headings, in this order, and 50 lines at most. ~/dev/tools/status.py and
// /cycle read the headings.
const STATUS_LINES = 50;
const STATUS_HEADINGS = ['Phase', 'Next session', 'Waits on Mikey', 'Work'];
{
  const queue = readFileSync(join(root, 'docs/QUEUE.md'), 'utf8').split('\n');
  const start = queue.findIndex((line) => line.startsWith('## Phase'));
  const end = queue.findIndex((line, i) => i > start && /^## (\d|K\d|Known issues)/.test(line));
  const lines = start < 0 ? 0 : (end < 0 ? queue.length : end) - start;
  const found = queue.filter((line) => line.startsWith('## ')).map((line) => line.slice(3));
  const missing = STATUS_HEADINGS.filter((h, i) => !found.some((f) => f.startsWith(h))
    || found.findIndex((f) => f.startsWith(h)) < found.findIndex((f) => f.startsWith(STATUS_HEADINGS[Math.max(0, i - 1)])));
  const over = start < 0 || lines > STATUS_LINES || missing.length > 0;
  if (over) failed = true;
  console.log(`${over ? 'OVER   ' : 'ok     '} ${'docs/QUEUE.md status'.padEnd(20)} ${String(lines).padStart(6)} lines (limit ${STATUS_LINES})${missing.length ? '  missing or out of order: ' + missing.join(', ') : ''}`);
}
if (process.argv.includes('--list')) {
  console.log('');
  for (const file of LIVE) if (existsSync(join(root, file))) console.log(`         ${file.padEnd(20)} ${kb(size(file))}`);
}
if (failed) {
  console.error('\nA live doc is over its limit: take the finished parts out. Do not raise the limit.');
}

// The skills (.claude/skills/<name>/SKILL.md), as Broken Friends checks them.
const SKILL_MD = 6; // KB for each SKILL.md
const SKILL_MD_OWN = { cycle: 8 }; // a SKILL.md that has a reason to be larger
const SKILL_OTHER = 8; // KB for each other .md file in a skill folder
const SESSION_SKILLS = new Set(['build', 'fix', 'tune', 'hygiene', 'research', 'paint', 'birdseye']);
// A repo path in backticks that a skill, AGENTS.md or the docs map names.
const REPO_PATH = /`((?:\.claude|\.github|docs|core|tools|js|data|test|design|android|css|icons|fastlane|old-address)\/[^`\s]*|AGENTS\.md|CLAUDE\.md|README\.md|ROADMAP\.md|CHANGELOG\.md|sw\.js|wrangler\.jsonc)`/g;
const skillProblems = [];
const skillRows = [];
function checkSize(rel, limit) {
  const bytes = size(rel);
  skillRows.push(`${rel.padEnd(46)} ${kb(bytes)}  (limit ${limit} KB)`);
  if (bytes > limit * KB) skillProblems.push(`${rel} is ${(bytes / KB).toFixed(1)} KB (limit ${limit} KB)`);
}
function frontmatter(rel) {
  // The simple "key: value" lines between the first two "---" lines, or null.
  const lines = readFileSync(join(root, rel), 'utf8').split('\n');
  if (lines[0].trim() !== '---') return null;
  const meta = {};
  for (const line of lines.slice(1)) {
    if (line.trim() === '---') return meta;
    const m = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (m) meta[m[1]] = m[2].trim();
  }
  return null;
}
function checkPaths(rel, onlyNew) {
  for (const m of readFileSync(join(root, rel), 'utf8').matchAll(REPO_PATH)) {
    const p = m[1].replace(/[.,:;]+$/, '');
    if (/[<*{]|NNN|\.\.\./.test(p)) continue; // a pattern, not a file
    if (onlyNew && !p.startsWith('.claude/')) continue;
    if (!existsSync(join(root, p))) skillProblems.push(`${rel} names \`${p}\`, which does not exist`);
  }
}
const skillsDir = join(root, '.claude/skills');
const skillFolders = existsSync(skillsDir)
  ? readdirSync(skillsDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
  : [];
for (const name of skillFolders) {
  const rel = `.claude/skills/${name}/SKILL.md`;
  if (!existsSync(join(root, rel))) {
    skillProblems.push(`.claude/skills/${name} has no SKILL.md`);
    continue;
  }
  checkSize(rel, SKILL_MD_OWN[name] ?? SKILL_MD);
  for (const other of readdirSync(join(skillsDir, name))) {
    if (other !== 'SKILL.md' && other.endsWith('.md')) checkSize(`.claude/skills/${name}/${other}`, SKILL_OTHER);
  }
  const meta = frontmatter(rel);
  if (!meta) {
    skillProblems.push(`${rel} has no frontmatter`);
    continue;
  }
  if (meta.name !== name) skillProblems.push(`${rel}: name is '${meta.name}', not '${name}'`);
  const desc = meta.description ?? '';
  if (!desc) skillProblems.push(`${rel} has no description`);
  else if (!/^["']/.test(desc) && /: | #/.test(desc)) skillProblems.push(`${rel}: an unquoted description must not hold ": " (YAML breaks)`);
  else if (desc.length > 400) skillProblems.push(`${rel}: the description has ${desc.length} characters (limit 400)`);
  if (SESSION_SKILLS.has(name)) {
    if (meta['disable-model-invocation'] !== 'true') skillProblems.push(`${rel}: a session skill needs disable-model-invocation: true`);
    for (const key of ['model', 'effort']) if (!meta[key]) skillProblems.push(`${rel}: a session skill needs ${key}`);
  } else if ('disable-model-invocation' in meta) {
    skillProblems.push(`${rel}: only the session skills disable model invocation`);
  }
  for (const other of readdirSync(join(skillsDir, name))) {
    if (other.endsWith('.md')) checkPaths(`.claude/skills/${name}/${other}`, false);
  }
}
for (const file of ['AGENTS.md', 'docs/README.md', 'docs/QUEUE.md', 'tools/README.md']) checkPaths(file, true);
if (process.argv.includes('--list')) for (const row of skillRows) console.log(`         ${row}`);
if (skillProblems.length) {
  failed = true;
  for (const p of skillProblems) console.log(`SKILL   ${p}`);
  if (skillProblems.some((p) => p.includes('limit'))) console.error('\nA skill file is over its limit: take the finished parts out. Do not raise the limit.');
} else {
  console.log(`ok      ${skillFolders.length} skills: sizes, frontmatter, names, model and effort, and every path they name`);
}

// Pointers into docs/ and design/ resolve (the slim after 1.0): every such
// path named in a tracked text file is a file or folder here now, or is on
// docs/archived.txt (a path removed from the tree, still readable at the
// commit that file names).
const tracked = execSync('git ls-files', { cwd: root, encoding: 'utf8' }).trim().split('\n');
const here = new Set(tracked);
for (const f of tracked) {
  const parts = f.split('/');
  for (let i = 1; i < parts.length; i++) here.add(parts.slice(0, i).join('/'));
}
const archived = readFileSync(join(root, 'docs/archived.txt'), 'utf8').split('\n')
  .map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
const isArchived = (p) => archived.some((a) => (a.endsWith('/') ? p === a.slice(0, -1) || p.startsWith(a) : p === a));
const TEXT = /\.(md|mjs|js|rs|kt|kts|yml|yaml|sh|py|html|toml|jsonc|in|txt)$/;
const POINTER = /(?<![\w./-])((?:docs|design)\/[A-Za-z0-9_.\/-]*[A-Za-z0-9_\/])([-<*{]?)/g;
const broken = [];
for (const file of tracked) {
  if (!TEXT.test(file) || file === 'docs/archived.txt' || !existsSync(join(root, file))) continue;
  const text = readFileSync(join(root, file));
  if (text.length > 512 * KB) continue; // baked pages (design/*.html) quote old paths as they were
  for (const m of text.toString('utf8').matchAll(POINTER)) {
    if (m[2] || /-[A-Z]\./.test(m[1])) continue; // a pattern: docs/notes/<item>-<name>.md, batch-N.md
    const p = m[1].replace(/[./]+$/, '');
    if (!here.has(p) && !isArchived(p)) broken.push(`${file}: ${p}`);
  }
}
if (broken.length) {
  console.log(`\nBROKEN  ${broken.length} pointer(s) into docs/ or design/:`);
  for (const line of broken) console.log(`  ${line}`);
  console.error('\nFix each pointer, or add a path removed on purpose to docs/archived.txt.');
  failed = true;
} else {
  console.log('ok      every pointer into docs/ and design/ resolves (or is on docs/archived.txt)');
}
if (failed) process.exit(1);
