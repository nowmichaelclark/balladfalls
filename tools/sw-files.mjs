// sw.js lists every file that the app loads (cycle lessons, 2026-12-01).
//
// The Android APK bundles exactly the files of sw.js's FILES list
// (android/app/build.gradle.kts, bundleApp). A file that the app loads and
// that the list does not name is a 404 in the APK, and the offline copy
// misses it too. Item 124b lost a CI run to this: two new js/ files were
// not in the list. A rule in a doc was not enough, so this check holds it.
//
// It starts at index.html and follows each static reference to a file:
// `import ... from './x.js'`, `import('./x.js')`, `new URL('./x.js',
// import.meta.url)` (workers, the worklet, the .wasm), `addModule('./x.js')`
// and `<script src>`. A name built at run time (`../data/${name}.txt`) is not
// followed. It fails when a file that it reaches is not in FILES, or when
// FILES names a file that does not exist.
//
//   node tools/sw-files.mjs        (CI: the docs workflow; tools/gate.sh docs)
//
// Exits 1 on a missing file.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// FILES in sw.js: each './path' string between `const FILES = [` and `];`.
const sw = readFileSync(join(root, 'sw.js'), 'utf8');
const block = sw.match(/const FILES = \[([\s\S]*?)\];/);
if (!block) {
  console.error('sw-files: no `const FILES = [...]` in sw.js');
  process.exit(1);
}
const listed = new Set();
for (const m of block[1].matchAll(/^\s*'\.\/([^']*)'/gm)) listed.add(m[1]);

// The references that load a file. Only relative paths count: a bare name
// is a package or a Node module, never a file of the app.
const REFS = [
  /\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bimport\s*\(\s*['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bimport\s+['"](\.{1,2}\/[^'"]+)['"]/g,
  /\bnew URL\(\s*['"](\.{1,2}\/[^'"]+)['"]/g,
  /\baddModule\(\s*['"](\.{1,2}\/[^'"]+)['"]/g,
];
// Comment lines often name a file as prose ("from './x.js'"), so skip them.
const code = (text) => text.split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

const reached = new Set();
const missing = [];
function visit(rel, from) {
  if (reached.has(rel)) return;
  if (!existsSync(join(root, rel))) {
    // A reference in code to a file that is not there: the app would 404.
    missing.push(`${rel} (named in ${from}) does not exist`);
    return;
  }
  reached.add(rel);
  if (!rel.endsWith('.js')) return;
  const text = code(readFileSync(join(root, rel), 'utf8'));
  for (const re of REFS) {
    for (const m of text.matchAll(re)) {
      const next = relative(root, resolve(root, dirname(rel), m[1].split(/[?#]/)[0]));
      visit(next, rel);
    }
  }
}

const html = readFileSync(join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) visit(m[1].replace(/^\.\//, ''), 'index.html');
for (const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
  for (const re of REFS) for (const r of m[1].matchAll(re)) visit(r[1].replace(/^\.\//, ''), 'index.html');
}

for (const rel of [...reached].sort()) {
  if (!listed.has(rel)) missing.push(`${rel} is loaded by the app but is not in sw.js's FILES`);
}
for (const rel of [...listed].sort()) {
  if (rel && !existsSync(join(root, rel))) missing.push(`sw.js's FILES names ${rel}, which does not exist`);
}

if (missing.length) {
  for (const line of missing) console.error(`sw-files: ${line}`);
  console.error('\nAdd each file that the app loads to FILES in sw.js (the APK bundles that list),'
    + ' and bump CACHE and BUILD.');
  process.exit(1);
}
console.log(`sw-files: the app loads ${reached.size} files, and sw.js lists each one (${listed.size} in FILES).`);
