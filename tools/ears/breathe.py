#!/usr/bin/env python3
"""Does the tempo breathe? A beat that leans in and relaxes, read twice (queue item 145a).

    python3 -P breathe.py [--part K/N] FOLDER_OR_FILE ...    whole mixes, their middle 90 s
    python3 -P breathe.py --selftest

`range` is the 10th to 90th percentile of the local tempo, in percent, over 6 s
windows. `lo` and `hi` are the same from the sound under 500 Hz and over 900 Hz,
and `agree` is their correlation. A track breathes when the beat is clear (0.15),
all three ranges are 1.5% or more, and the halves agree (0.6). It misses music in
free time: with no clear beat it makes no claim. Run parts side by side.
"""
import os
import sys

import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt, stft

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import leads as L  # noqa: E402


def down(x, sr, r=11025):
    from math import gcd
    g=gcd(int(sr),r); return resample_poly(x, r//g, int(sr)//g).astype('float32'), r

def flux(x, sr):
    y,r=down(x,sr); f,t,z=stft(y,r,nperseg=512,noverlap=512-110)
    a=np.log1p(1000*np.abs(z)/ (np.abs(z).max()+1e-9)); d=np.maximum(0,np.diff(a,axis=1)).sum(0)
    return d-np.convolve(d,np.ones(50)/50,'same'), r/110

def path(d, fr, p0=None):
    w=int(6*fr); hop=int(fr); ac=[]
    for i in range(0,len(d)-w,hop):
        s=d[i:i+w]*np.hanning(w); q=np.fft.irfft(np.abs(np.fft.rfft(s,2*w))**2)[:w]; ac.append(q/(q[0]+1e-9))
    A=np.array(ac); P=np.arange(.3,1.1,.002)*fr
    C=np.array([sum(np.interp(P*k,np.arange(w),q) for k in (1,2,3,4))/4 for q in A])
    if p0 is None: p0=P[np.argmax(np.median(C,0))]
    m=(P>p0*.88)&(P<p0*1.12); D=C[:,m]; pp=P[m]/p0
    cost=((pp[:,None]-pp[None,:])/.01)**2*.05
    S=D[0].copy(); B=[]
    for row in D[1:]:
        v=S[None,:]-cost; j=v.argmax(1); B.append(j); S=v[np.arange(len(pp)),j]+row
    k=int(S.argmax()); r=[k]
    for j in B[::-1]: k=int(j[k]); r.append(k)
    r=r[::-1]; return pp[r], float(np.median([D[i,k] for i,k in enumerate(r)])), p0
def judge(x, sr):
    y,r=down(x,sr)
    lo=sosfiltfilt(butter(4,500,fs=r,output='sos'),y); hi=sosfiltfilt(butter(4,900,btype='high',fs=r,output='sos'),y)
    d,fr=flux(y,r); c,cl,p0=path(d,fr)
    a,ca,_=path(flux(lo,r)[0],fr,p0); b,cb,_=path(flux(hi,r)[0],fr,p0)
    rng=lambda q:float(np.percentile(q,90)-np.percentile(q,10))*100
    cor=float(np.corrcoef(a,b)[0,1]) if a.std()>1e-4 and b.std()>1e-4 else 0.
    return {'beat':round(float(p0/fr),2),'range':round(rng(c),1),'lo':round(rng(a),1),'hi':round(rng(b),1),'agree':round(cor,2),'clear':round(cl,2)}
def breathes(q):
    return q['clear'] >= .15 and q['agree'] >= .6 and min(q['lo'], q['hi'], q['range']) >= 1.5


def tone(fq,dur,sr,dec=2.): 
    t=np.arange(int(dur*sr))/sr; return sum(np.sin(2*np.pi*fq*k*t)/k**2 for k in (1,2,3))*np.exp(-t*dec)*np.minimum(1,t/.004)
hz=lambda m:440*2**((m-69)/12)
def put(x,t,s,sr):
    i=int(t*sr); s=s[:max(0,len(x)-i)]; x[i:i+len(s)]+=s

def selftest():
    sr=44100
    for name,A,T in (('steady',0,10),('10 s 4%',.0637,10),('20 s 6%',.19,20)):
        x=np.zeros(150*sr)
        for i in range(290):
            t=i*.5+A/2*np.sin(np.pi*i/T)+.1
            put(x,t,tone(hz(60+[0,4,7,12][i%4]),.4,sr,6),sr)
            n=np.random.default_rng(i).normal(size=2000)*np.exp(-np.arange(2000)/300)*.4; put(x,t,n,sr)
        print(name,judge(x,sr))

def mixes(root, k, n):
    """Up to five tracks of 100 s or more from each folder of audio under `root`, the kth of every n."""
    import soundfile as sf
    jobs = []
    for r, _, fs in sorted(os.walk(root)):
        ok = []
        for f in sorted(fs):
            if f.lower().endswith(('.flac', '.mp3', '.wav', '.ogg', '.opus')):
                try:
                    if sf.info(os.path.join(r, f)).duration >= 100:
                        ok.append(os.path.join(r, f))
                except Exception as e:
                    print('cannot read', f, repr(e)[:60], file=sys.stderr)
        m = len(ok)
        jobs += [ok[i] for i in sorted({int((j + .5) * m / 5) for j in range(5)})] if m else []
    return jobs[k::n]


def main():
    if sys.argv[1:] == ['--selftest']:
        return selftest()
    argv, k, n = sys.argv[1:], 0, 1
    if argv[:1] == ['--part']:
        k, n = map(int, argv[1].split('/'))
        argv = argv[2:]
    if not argv:
        sys.exit(__doc__)
    L.MIDDLE = 90
    for p in argv:
        for f in mixes(p, k, n) if os.path.isdir(p) else [p]:
            v = judge(*L.mono(f))
            print('BREATHES' if breathes(v) else '-       ', os.path.basename(os.path.dirname(f))[:30].ljust(30),
                  os.path.basename(f)[:36].ljust(36), v, flush=True)


if __name__ == '__main__':
    main()
