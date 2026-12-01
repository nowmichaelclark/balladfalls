#!/usr/bin/env python3
"""Fit the trim's estimate (queue item 124b): `[loudness estimate]` in
data/loudness.txt, a loop's level and its peak from its notes.

    python3 -P tools/trim-fit.py [--seeds 1,2,3,4,5,6] [--n 60] [--seconds 60]
        [--dlrender PATH]

It renders `--n` loops of each corpus seed with native dlrender, stereo at
full quality, with the trim held at rest (`--meter --trim-off`), and reads
from each line the notes' powers by layer (`notes=`), the level's gain, the
space, and the loudness and true peak at no trim. Loops with a late floor
are left out (their first minute plays without it). Never fit on the
checks' corpus (20261009): tools/trim.mjs measures that one.

The level: least squares over LUFS at no trim, as 10 log10 of the
layers' powers weighted (one weight in dB a layer, held near 0), plus an
offset, a dB a unit of space, and the gain. The peak: the true peak less
the level (the peak-to-loudness ratio), linear in each layer's share of the
weighted power (the texture's share is the rest). It prints the section to
paste, and how close the fit comes. Needs numpy and scipy.
"""

import argparse
import os
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from scipy.optimize import least_squares

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAYERS = ['drums', 'bass', 'chords', 'melody', 'texture']


def render(dlrender, seed, n, seconds):
    out = subprocess.run([dlrender, '--corpus', f'{seed}:{n}', '--seconds', str(seconds), '--stereo', '--meter', '--trim-off'],
                         capture_output=True, text=True, check=True).stdout
    rows = []
    for line in out.strip().split('\n'):
        d = dict(re.findall(r'(\w+)=(\S+)', line))
        rows.append({
            'name': d['name'],
            'notes': np.array([float(x) for x in d['notes'].split(',')]),
            'gain': float(d['gain']), 'space': float(d['space']), 'early': float(d['early']),
            'lufs': float(d['lufs']), 'tp': float(d['tp']),
        })
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--seeds', default='1,2,3,4,5,6')
    ap.add_argument('--n', type=int, default=60)
    ap.add_argument('--seconds', type=float, default=60)
    ap.add_argument('--dlrender')
    a = ap.parse_args()
    dlrender = a.dlrender
    if not dlrender:
        subprocess.run(['cargo', 'build', '--release', '--example', 'dlrender'], cwd=os.path.join(ROOT, 'core'), check=True, stdout=subprocess.DEVNULL)
        dlrender = os.path.join(ROOT, 'core', 'target', 'release', 'examples', 'dlrender')
    seeds = [int(s) for s in a.seeds.split(',')]
    with ThreadPoolExecutor(max_workers=min(len(seeds), max(1, (os.cpu_count() or 2) - 1))) as pool:
        rows = [r for part in pool.map(lambda s: render(dlrender, s, a.n, a.seconds), seeds) for r in part]
    rows = [r for r in rows if r['early'] == 0 and np.isfinite(r['lufs'])]
    if len(rows) < 20:
        sys.exit(f'{len(rows)} loops: too few to fit')
    powers = np.array([10 ** (r['notes'] / 10) for r in rows])
    lufs = np.array([r['lufs'] for r in rows])
    gain = np.array([r['gain'] for r in rows])
    space = np.array([r['space'] for r in rows])

    def level(th):
        w = 10 ** (th[:5] / 10)
        return 10 * np.log10((powers * w).sum(axis=1) + 1e-12) + th[5] + th[6] * space + gain

    th = least_squares(lambda th: np.r_[level(th) - lufs, 0.01 * th[:5]], np.zeros(7)).x
    e = lufs - level(th)
    weighted = powers * 10 ** (th[:5] / 10)
    share = weighted / weighted.sum(axis=1, keepdims=True)
    ratio = np.array([r['tp'] for r in rows]) - lufs
    x = np.c_[np.ones(len(rows)), share[:, :4]]
    b, *_ = np.linalg.lstsq(x, ratio, rcond=None)
    pe = ratio - x @ b
    print(f'{len(rows)} loops of corpus seeds {a.seeds}, {a.n} each, {a.seconds:g} s, stereo, full quality, no late floor')
    print(f'the level: residual sd {e.std():.2f} dB; within 1 dB {100 * np.mean(abs(e) <= 1):.0f}%, within 2 dB {100 * np.mean(abs(e) <= 2):.0f}%')
    print(f'the peak over the level: residual sd {pe.std():.2f} dB; 90% and 95% of loops within {np.percentile(pe, 90):.2f} and {np.percentile(pe, 95):.2f} dB over it\n')
    print('[loudness estimate]')
    for name, v in zip(LAYERS, th[:5]):
        print(f'{name} = {v:.2f}')
    print(f'offset = {th[5]:.2f}\nspace = {th[6]:.2f}')
    print(f'peak = {b[0]:.2f}')
    for name, v in zip(LAYERS[:4], b[1:]):
        print(f'peak_{name} = {v:.2f}')
    print('margin = (keep: about the 95th percentile above)')


if __name__ == '__main__':
    main()
