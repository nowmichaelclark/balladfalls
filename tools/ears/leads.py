#!/usr/bin/env python3
"""Check a synthesis's leads on the stems, before an idea is built on a card's number.

    python3 -P leads.py open  WORKDIR [WORKDIR ...]   chords with truly no third
    python3 -P leads.py rise  WORKDIR [WORKDIR ...]   bass notes that swell in
    python3 -P leads.py pulse WORKDIR [WORKDIR ...]   chord layers that pulse in time
    python3 -P leads.py echo  WORKDIR [WORKDIR ...]   drum "echoes" that are only the beat
    python3 -P leads.py held  WORKDIR [WORKDIR ...]   one high note held while the chords change
    python3 -P leads.py rise|pulse|held FILE.wav ...  the same on a render (rise, pulse: one layer's
                                                      stem; held: a mix with no drums and no bass)
    python3 -P leads.py --selftest

`--middle S` reads only the middle S seconds of each track, and `--part K/N`
only each Nth track from the Kth (0 first): a few light parts side by side.
A WORKDIR is album.py's (its album folders, each with `stems/`). A track whose
stem check calls the stem void is skipped. One track is in memory at a time.

open   techniques of the chord tool: it says "5", "sus2" or "sus4" where a soft
       third may hide. Over those chords, the third's level (minor or major)
       against the root's, from spectral peaks 120-900 Hz in the `other` stem.
       A chord counts as open when both thirds are 12 dB or more under the
       root (a single note's 5th harmonic alone is a major third).
rise   10-90% rise of each bass note (35-400 Hz, a peak 8 dB or more over the
       valley before it): the 25th, 50th and 75th percentile in ms, and the
       notes. The recovery from a kick's duck also reads as a slow rise.
pulse  the strongest 2-12 Hz line of the 150-4000 Hz envelope, over 10 s
       windows: its rate, its depth (1 = the level's own mean), its share of the
       envelope's movement, and how often a window has the same rate.
echo   each drum echo of techniques.json in beats: near 1/4, 1/2, 1, 3/2 or 2
       it is as likely the rhythm.
held   the share of the real chord changes (two pitch classes or more leave or
       enter) that lie in a run of four or more under one note of 350-2000 Hz,
       the longest run and its note. A note that is a harmonic of a lower held
       note does not count. Whether it is held or struck again is not read.
"""
import json
import os
import re
import sys

import numpy as np

NOTES = 'C C# D D# E F F# G G# A A# B'.split()


def load(p):
    try:
        with open(p) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def tracks(works):
    for w in works:
        albums = [w] if os.path.exists(os.path.join(w, 'pick.json')) else [os.path.join(w, a) for a in sorted(os.listdir(w))]
        for a in albums:
            if not os.path.isdir(a):
                continue
            for t in sorted(os.listdir(a)):
                d = os.path.join(a, t)
                if os.path.exists(os.path.join(d, 'theory.json')):
                    yield os.path.basename(a), t, d, os.path.join(a, 'stems', t)


def void(d, stem):
    for f in load(os.path.join(d, 'stem_check.json')).get('flags', []):
        if f.startswith('drums and bass are empty') and stem in ('drums', 'bass'):
            return True
        if f.startswith('bass stem is') and stem == 'bass':
            return True
        if f.startswith('other stem holds') and stem == 'other':
            return True
    return False


MIDDLE = 0.0    # --middle: the seconds read from the middle of a file; 0 reads it whole


def start(p):
    """Where `mono` starts reading, in seconds."""
    import soundfile as sf
    return max(0.0, (sf.info(p).duration - MIDDLE) / 2) if MIDDLE else 0.0


def mono(p):
    import soundfile as sf
    sr = sf.info(p).samplerate
    x, sr = sf.read(p, start=int(start(p) * sr), frames=int(MIDDLE * sr) if MIDDLE else -1, dtype='float32', always_2d=True)
    return x.mean(1), sr


def thirds(x, sr, segs):
    """(seconds, minor third, major third) in dB against the root, per (t0, t1, root)."""
    from scipy.signal import decimate, stft
    y = decimate(x, 4, ftype='fir').astype('float32')
    r = sr / 4
    f, t, z = stft(y, r, nperseg=16384, noverlap=8192, window='blackmanharris')
    m = (f > 120) & (f < 900)
    p = np.abs(z[m]) ** 2
    pc = np.round(12 * np.log2(f[m] / 440) + 69).astype(int) % 12
    q = np.zeros_like(p)
    q[1:-1] = np.where((p[1:-1] > p[:-2]) & (p[1:-1] > p[2:]), p[1:-1], 0)
    c = np.stack([q[pc == k].sum(0) for k in range(12)])
    out = []
    for a, b, k in segs:
        i = (t >= a) & (t < b)
        if i.sum() < 2:
            continue
        v = c[:, i].mean(1)
        ref = max(v[k], 1e-20)
        out.append((b - a, 10 * np.log10(v[(k + 3) % 12] / ref + 1e-9), 10 * np.log10(v[(k + 4) % 12] / ref + 1e-9)))
    return out


def rise(x, sr):
    from scipy.signal import butter, find_peaks, sosfiltfilt
    y = sosfiltfilt(butter(3, [35, 400], btype='band', fs=sr, output='sos'), x).astype('float32')
    h = sr // 200
    n = len(y) // h
    e = np.convolve(np.sqrt((y[:n * h].reshape(n, h) ** 2).mean(1)), np.ones(5) / 5, 'same')
    db = 20 * np.log10(e + 1e-6)
    pk, _ = find_peaks(db, height=np.percentile(db, 95) - 14, prominence=6, distance=30)
    out = []
    for p in pk:
        lo = max(0, p - 400)
        v = lo + int(np.argmin(db[lo:p + 1]))
        if db[p] - db[v] < 8:
            continue
        s = e[v:p + 1]
        q = (s - s[0]) / (s[-1] - s[0])
        i90 = int(np.argmax(q >= .9))
        low = np.where(q[:i90 + 1] <= .1)[0]
        out.append((i90 - (int(low[-1]) if len(low) else 0)) * 5)
    return [int(np.percentile(out, k)) for k in (25, 50, 75)] + [len(out)] if len(out) >= 8 else None


def pulse(x, sr):
    from scipy.signal import butter, sosfilt
    z = sosfilt(butter(3, [150, 4000], btype='band', fs=sr, output='sos'), x)
    h = sr // 100
    n = len(z) // h
    e = np.sqrt((z[:n * h].reshape(n, h) ** 2).mean(1))
    w, rows = 1024, []
    fq = np.fft.rfftfreq(w, .01)
    m, band = (fq > 2) & (fq < 12), (fq > .2) & (fq < 16)
    for i in range(0, len(e) - w + 1, w // 2):
        s = e[i:i + w]
        if s.mean() < 1e-5:
            continue
        a = np.abs(np.fft.rfft((s / s.mean() - 1) * np.hanning(w))) * 4 / w
        k = np.where(m)[0][np.argmax(a[m])]
        rows.append((fq[k], a[k], (a[k - 1:k + 2] ** 2).sum() / (a[band] ** 2).sum()))
    if not rows:
        return None
    b = np.array(rows)
    hz = np.median(b[:, 0])
    return {'hz': round(float(hz), 2), 'depth': round(float(np.median(b[:, 1])), 2),
            'share': round(float(np.median(b[:, 2])), 2), 'steady': round(float((abs(b[:, 0] - hz) < .15).mean()), 2)}


def held(x, sr, seg):
    """The high note held over the changes between the chords `seg` ({t0, t1}, seconds)."""
    from scipy.signal import decimate, stft
    y = decimate(x, 4, ftype='fir').astype('float32')
    f, t, z = stft(y, sr / 4, nperseg=8192, noverlap=6144, window='blackmanharris')
    m = (f > 95) & (f < 2100)
    p = np.abs(z[m]).astype('float32')
    top = p.max(0)
    q = np.zeros_like(p, bool)
    q[1:-1] = (p[1:-1] > p[:-2]) & (p[1:-1] > p[2:])
    q &= (p > top * 10 ** (-18 / 20)) & (top > np.percentile(top, 95) * 10 ** (-30 / 20))
    nn = np.round(69 + 12 * np.log2(f[m] / 440)).astype(int)
    lo, n = nn.min(), nn.max() - nn.min() + 1
    g = np.zeros((n, p.shape[1]))
    i, j = np.where(q)
    g[nn[i] - lo, j] = 1
    s = [c for c in seg if c['t1'] - c['t0'] >= .6]
    stay, when = [], []
    for u, v in zip(s, s[1:]):
        a = g[:, (t >= max(u['t0'], u['t1'] - 1.5)) & (t < u['t1'] - .1)]
        b = g[:, (t > v['t0'] + .1) & (t <= min(v['t1'], v['t0'] + 1.5))]
        if a.shape[1] < 4 or b.shape[1] < 4:
            continue
        a, b = a.mean(1) >= .55, b.mean(1) >= .55
        ca, cb = ({(k + lo) % 12 for k in np.where(w)[0]} for w in (a, b))
        if ca and cb and len(ca ^ cb) >= 2:
            stay.append(a & b)
            when.append(v['t0'])
    real = len(stay)
    if real < 8:
        return {'changes': real}
    h = np.array(stay).T
    cover, best = np.zeros(real, bool), (0, None, None)
    for k in range(max(0, 65 - lo), n):
        i = 0
        while i < real:
            j = i
            while j < real and h[k, j]:
                j += 1
            low = [k - d for d in (12, 19, 24, 28, 31, 34, 36) if k >= d]
            if j - i >= 4 and not any(h[d, i:j].mean() >= .7 for d in low):
                cover[i:j] = True
                if j - i > best[0]:
                    best = (j - i, f'{NOTES[(k + lo) % 12]}{(k + lo) // 12 - 1}', round(float(when[i]), 1))
            i = max(j, i + 1)
    return {'changes': real, 'held': round(float(cover.mean()), 2), 'run': best[0], 'note': best[1], 'from': best[2]}


def beats(delay, beat):
    q = delay / beat
    return round(q, 2), min(abs(q - v) for v in (.25, .5, 1, 1.5, 2)) < .04


def selftest():
    sr = 44100
    t = np.arange(sr * 40) / sr
    chord = sum(np.sin(2 * np.pi * f * t) for f in (220, 329.63, 440))
    r = thirds(chord.astype('float32'), sr, [(2, 38, 9)])[0]
    assert max(r[1:]) < -12, r
    r = thirds((chord + .5 * np.sin(2 * np.pi * 277.18 * t)).astype('float32'), sr, [(2, 38, 9)])[0]
    assert r[2] > -12, r
    p = pulse((np.sin(2 * np.pi * 440 * t) * (1 + .3 * np.sin(2 * np.pi * 4 * t))).astype('float32'), sr)
    assert abs(p['hz'] - 4) < .1 and .25 < p['depth'] < .35 and p['steady'] == 1, p
    for ms, lo, hi in ((15, 0, 60), (400, 270, 360)):   # 10-90% of a straight 400 ms ramp is 320 ms
        env = np.minimum((t % 2) / (ms / 1000), 1) * np.where(t % 2 < 1.4, 1, np.exp(-(t % 2 - 1.4) / .05))
        q = rise((np.sin(2 * np.pi * 65 * t) * env).astype('float32'), sr)
        assert lo <= q[1] <= hi, (ms, q)
    # five chords of saws, 3 s each: no held note, a held E5, a held low A2 (its harmonics are high notes)
    k = (t // 3).astype(int) % 5
    seg = [{'t0': 3.0 * i, 't1': 3.0 * i + 3} for i in range(13)]
    saw = lambda n: sum(np.sin(2 * np.pi * 440 * 2 ** ((n - 69) / 12) * h * t) / h for h in range(1, 7))
    x = sum((k == i) * sum(saw(n) for n in c) for i, c in enumerate(((57, 60, 64), (53, 57, 60), (55, 59, 62), (50, 53, 57), (52, 55, 59))))
    for add, want in ((0, 0), (1.6 * np.sin(2 * np.pi * 659.26 * t), 1), (1.6 * saw(45), 0)):
        r = held((.05 * (x + add)).astype('float32'), sr, seg)
        assert r['held'] == want, r
    assert beats(.489, .488) == (1.0, True) and not beats(.599, .508)[1]
    print('ok')


def main():
    global MIDDLE
    if sys.argv[1:] == ['--selftest']:
        return selftest()
    argv, part = sys.argv[1:], (0, 1)
    while len(argv) > 1 and argv[-2] in ('--middle', '--part'):
        if argv[-2] == '--middle':
            MIDDLE = float(argv[-1])
        else:
            part = tuple(int(v) for v in argv[-1].split('/'))
        argv = argv[:-2]
    if len(argv) < 2 or argv[0] not in ('open', 'rise', 'pulse', 'echo', 'held'):
        sys.exit(__doc__)
    cmd, args = argv[0], argv[1:]
    if args[0].endswith('.wav'):
        for p in args[part[0]::part[1]]:
            x, sr = mono(p)
            if cmd == 'held':
                sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
                import librosa
                import theory
                seg = theory.chords(librosa.resample(x, orig_sr=sr, target_sr=theory.SR))['segments']
                print(os.path.basename(p), held(x, sr, seg), flush=True)
            else:
                print(os.path.basename(p), {'rise': rise, 'pulse': pulse}[cmd](x, sr))
        return None
    for album, track, d, stems in list(tracks(args))[part[0]::part[1]]:
        name = f'{album[:18]:18} {track[:30]:30}'
        th = load(os.path.join(d, 'theory.json'))
        if cmd == 'open':
            if void(d, 'other'):
                continue
            seg = (th.get('chords') or {}).get('segments') or []
            op = [s for s in seg if re.search(r'(5|sus2|sus4)$', s['chord'])]
            share = sum(s['t1'] - s['t0'] for s in op) / max(1e-9, sum(s['t1'] - s['t0'] for s in seg))
            if share < .3:
                continue
            x, sr = mono(os.path.join(stems, 'other.wav'))
            o = np.array(thirds(x, sr, [(s['t0'], s['t1'], NOTES.index(re.match(r'[A-G]#?', s['chord'])[0])) for s in op]))
            if len(o):
                true = o[np.maximum(o[:, 1], o[:, 2]) < -12, 0].sum() / o[:, 0].sum() * share
                print(name, f'labelled open {share:.0%}, no third {true:.0%}', flush=True)
        elif cmd == 'held':
            if not void(d, 'other'):
                p = os.path.join(stems, 'other.wav')
                x, sr = mono(p)
                t0, t1 = start(p), start(p) + len(x) / sr
                seg = [{'t0': s['t0'] - t0, 't1': s['t1'] - t0} for s in (th.get('chords') or {}).get('segments') or []
                       if s['t0'] >= t0 and s['t1'] <= t1]
                print(name, held(x, sr, seg), f'(read from {t0:.0f} s)', flush=True)
        elif cmd == 'echo':
            m = (th.get('meter') or {}).get('period_s')
            for e in ((load(os.path.join(d, 'techniques.json')).get('echoes') or {}).get('drums') or {}).get('delays', []):
                if e.get('reliable') and m and not void(d, 'drums'):
                    q, near = beats(e['delay_s'], m)
                    print(name, f"{e['delay_s'] * 1000:.0f} ms = {q} beats", '(the beat)' if near else '')
        else:
            stem = 'bass' if cmd == 'rise' else 'other'
            if not void(d, stem):
                print(name, (rise if cmd == 'rise' else pulse)(*mono(os.path.join(stems, stem + '.wav'))), flush=True)
    return None


if __name__ == '__main__':
    main()
