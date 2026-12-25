// node lab152/mixcheck.mjs DIR DLRENDER NAME K/M COUNT TOOLS OUT.json : full renders (48 kHz) of COUNT tracks of NAME, read by the app's own tools: tools/fidelity.mjs (clicks, low hits) and tools/mixreview.mjs (the balance). TOOLS is the tools folder of a fresh main.
import fs from 'node:fs'; import { execFileSync, spawnSync } from 'node:child_process';
const [D, bin, name, part, count, tools, out] = process.argv.slice(2), [k, m] = part.split('/').map(Number), G = new Map(), rows = [];
for (const l of fs.readFileSync(`${D}/${name}.jsonl`, 'utf8').trim().split('\n')) { const j = JSON.parse(l); (G.get(j.mix) ?? G.set(j.mix, []).get(j.mix)).push(j); }
for (const [mix, g] of [...G].filter(([x]) => x < +count && x % m === k)) {
  const wav = `${D}/mc-${name}-${k}.wav`, a = ['--seed', g[0].seed, '--request', g[0].request, '--seconds', g[0].at === undefined ? 90 : Math.round(g.reduce((s, j) => s + j.t, 0)), '--rate', 48000, '--stereo', '--ahead', '--cross', 4, '--wav', wav]; for (const j of g.slice(1)) a.push('--then', `${j.at}:${j.seed}:${j.request}`);
  execFileSync(bin, a.map(String)); const t = spawnSync('node', [`${tools}/fidelity.mjs`, '--wav', wav], { encoding: 'utf8' }).stdout; spawnSync('node', [`${tools}/mixreview.mjs`, '--wav', wav, '--json', `${wav}.json`]); const r = JSON.parse(fs.readFileSync(`${wav}.json`)), q = (r.rows)[0];
  rows.push({ mix, clicks: +(/(\d+) clicks/.exec(t)?.[1] ?? -1), hits: +(/low hits against the loudness: (-?[\d.]+)/.exec(t)?.[1]), bass: q.balance.bass, lowMid: q.balance.lowMid, lufs: q.lufs }); }
fs.writeFileSync(out, JSON.stringify(rows));
