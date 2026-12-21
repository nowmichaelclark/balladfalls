#!/usr/bin/env python3
"""One row per deep-pass track, over many album workdirs, for a synthesis.

    python3 -P synth.py OUT.json WORKDIR [WORKDIR ...]     (a WORKDIR as album.py's)
    python3 -P synth.py --selftest

A synthesis of the album cards counts an idea over records. This reads the
JSON behind the cards (stem_check, techniques, theory, space, events) and
drops each number that the stem check calls void, so that no idea can stand on
one: a value is null when its stem is empty, and `guess` names the stems that
are thin. Prints a table, and writes every row to OUT.json. It only reads the
workdirs.
"""
import json
import os
import sys


def load(p):
    try:
        with open(p) as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def voids(check):
    """(void stems, guessed stems, no beat) from stem_check.json's flags."""
    void, guess = set(), set()
    beat = True
    for f in check.get('flags', []):
        if f.startswith('drums and bass are empty'):
            void |= {'drums', 'bass'}
            beat = False
        elif f.startswith('bass stem is near empty'):
            void.add('bass')
        elif f.startswith('bass stem is thin'):
            guess.add('bass')
        elif f.startswith('other stem holds'):
            void.add('other')
    return void, guess, beat


def row(album, track, d):
    ck, te, th, sp, ev = (load(os.path.join(d, n + '.json')) for n in
                          ('stem_check', 'techniques', 'theory', 'space', 'events'))
    void, guess, beat = voids(ck)
    ok = lambda s: s not in void
    r = {'album': album, 'track': track, 'seconds': te.get('seconds'),
         'void': sorted(void), 'guess': sorted(guess), 'beat': beat}
    pump = te.get('pumping') or {}
    r['pump'] = {s: [round(v['pump_db'], 1), round(v['lag_ms']), round(v['period_s'], 2)]
                 for s, v in pump.items() if ok(s) and beat and v.get('pump_db', 0) >= 1.5}
    tape = te.get('tape') or {}
    r['wobble'] = {s: [round(v['wobble_peak_cents'], 1), round(v['wobble_hz'], 1)]
                   for s, v in tape.items() if ok(s) and (v.get('wobble_peak_cents') or 0) >= 4}
    r['speed'] = {s: round(v['speed_move_p95_cents_per_4s'], 1) for s, v in tape.items()
                  if ok(s) and (v.get('speed_move_p95_cents_per_4s') or 0) >= 4}
    r['echo'] = {s: [[round(x['delay_s'], 3), round(x['bump_db'], 1), x['later_repeats_seen']]
                     for x in v.get('delays', []) if x.get('reliable')]
                 for s, v in (te.get('echoes') or {}).items() if ok(s)}
    r['echo'] = {s: v for s, v in r['echo'].items() if v}
    mins = (te.get('seconds') or 60) / 60
    r['sweeps_min'] = {s: [round(len(v) / mins, 1), round(max(abs(x['octaves']) for x in v), 1)]
                       for s, v in (te.get('sweeps') or {}).items() if v and (s == 'mix' or ok(s))}
    r['pan'] = {s: [round(v['pan_range_p5_p95'], 2),
                    round(1 / v['pan_cycle_hz'], 1) if v.get('pan_cycle_hz') else None]
                for s, v in (te.get('stereo_motion') or {}).items()
                if (s == 'mix' or ok(s)) and 'pan_range_p5_p95' in v}
    fd = te.get('floor_drops') or {}
    r['floor_drops'] = len(fd.get('drops', [])) if 'note' not in fd else None
    r['active'] = {s: round(v['active_share'], 2) for s, v in (te.get('stem_activity') or {}).items()}
    r['late'] = {s: v['enters'][0] for s, v in (te.get('stem_activity') or {}).items()
                 if ok(s) and v.get('enters') and v['active'][0][0] > 8}
    m = th.get('meter') or {}
    if beat:
        r['bpm'] = round(m.get('bpm') or 0)
        r['grid_bpm'] = ck.get('grid_bpm_beat')
        r['pulse'] = round(m.get('pulse_strength') or 0, 2)
        r['bar'] = m.get('beats_per_bar')
        r['off8'] = round(m['eighth_off_phase'], 2) if m.get('eighth_off_phase') else None
        r['trip'] = round(m['triplet_share'], 2) if m.get('triplet_share') else None
        r['cross'] = [x['ratio'] for x in (m.get('cross_rhythm') or {}).get('ratios_found', [])]
    if ok('bass'):
        b = th.get('bass') or {}
        r['bass'] = {k: b.get(k) for k in ('kind', 'behavior', 'behaviour', 'notes_per_s', 'repeat_share',
                                           'octave_share') if b.get(k) is not None}
    k = th.get('key') or {}
    r['key'] = [k.get('tonic'), k.get('mode'), round(k.get('collection_margin') or 0, 3)]
    if ok('other'):
        c = th.get('chords') or {}
        r['chords_min'] = round(c.get('settled_chords_per_min') or 0, 1)
        r['chord_med_s'] = round((c.get('chord_len_s') or {}).get('median') or 0, 1)
        r['top_chord'] = [[v['chord'], round(v['share'], 2)] for v in c.get('vocabulary', [])[:3]]
        co = th.get('colors') or {}
        r['colors'] = [co.get('share_with_a_color'), co.get('share_all_three'), co.get('by_color_share')]
        le = th.get('lead') or {}
        r['lead'] = {k2: le.get(k2) for k2 in ('repeat_share', 'step_share', 'leap_share',
                                               'fourth_fifth_share', 'median_abs_interval')}
    fo = th.get('form') or {}
    r['bar_s'] = fo.get('bar_s')
    r['repeats'] = [[x['bars'], round(x['similarity'], 2)] for x in fo.get('repeat_lags_bars', [])[:3]]
    r['near_dup'] = fo.get('near_duplicate_bar_share')
    mx = sp.get('mix') or {}
    r['width'] = {b: round(v['width_db'], 1) for b, v in mx.items() if 'width_db' in v}
    r['corr_all'] = round((mx.get('all') or {}).get('corr', 0), 2)
    w = sp.get('mix_width_over_time') or {}
    r['width_t'] = [w.get('p10'), w.get('p50'), w.get('p90')]
    g = []
    for s, v in (ev.get('stems') or {}).items():
        if not ok(s) or s == 'vocals':
            continue
        for q in v.get('groups', []):
            f = {n: x.get('med') for n, x in q['fingerprint'].items() if isinstance(x, dict)}
            g.append({'stem': s, 'n': q['n'], 'weight': round(q['weight'], 1), 'sil': v.get('silhouette'),
                      **{n: round(x, 2) for n, x in f.items() if x is not None}})
    r['groups'] = g
    return r


def rows_of(work):
    if os.path.exists(os.path.join(work, 'pick.json')):
        albums = [work]
    else:
        albums = sorted(os.path.join(work, a) for a in os.listdir(work))
    out = []
    for a in albums:
        if not os.path.isdir(a):
            continue
        for t in sorted(os.listdir(a)):
            d = os.path.join(a, t)
            if os.path.exists(os.path.join(d, 'theory.json')):
                out.append(row(os.path.basename(a), t, d))
    return out


def selftest():
    v, g, b = voids({'flags': ['bass stem is near empty (0.1%): bass notes, pumping and wobble are void']})
    assert v == {'bass'} and b and not g
    v, g, b = voids({'flags': ['drums and bass are empty: no beat; meter, swing and on-beat numbers are void']})
    assert v == {'drums', 'bass'} and not b
    v, g, b = voids({'flags': ['bass stem is thin (4.1%): bass notes, pumping and wobble are guesses']})
    assert not v and g == {'bass'}
    print('ok')


if __name__ == '__main__':
    if sys.argv[1:] == ['--selftest']:
        selftest()
        sys.exit()
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    rows = [r for w in sys.argv[2:] for r in rows_of(w)]
    with open(sys.argv[1], 'w') as f:
        json.dump(rows, f, indent=1)
    print(f'{len(rows)} tracks, {len({r["album"] for r in rows})} albums')
    for r in rows:
        print(f"{r['album'][:16]:16} {r['track'][:22]:22} {int(r['seconds'] or 0):4}s "
              f"void={','.join(r['void']) or '-':10} bpm={r.get('bpm', '-')} "
              f"ch/min={r.get('chords_min', '-')} width={r['width'].get('all', '-')} "
              f"pump={r['pump'] or '-'} wob={r['wobble'] or '-'} echo={r['echo'] or '-'}")
