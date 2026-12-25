"""The ruler, second form. A forest learns from loops with known shares (one word; parts of known words; no word) how much of each word a stretch holds.
Two halves: one reads the sound, one the notes (blurred, so that no needle-thin cue such as an exact tempo band counts). The halves have one vote each.
The answer of a track is the mean over its time, corrected by the way the ruler answers known loops (a linear map, learned on loops left out of the forest)."""
import json,numpy as np; from scipy.optimize import nnls; from sklearn.ensemble import ExtraTreesRegressor; from sklearn.model_selection import KFold
from ruler import W,IX,load,score,fmt
# how much of a word each slot of a loop holds: between what slotweights.py found and equal parts (a hand's choice, made before any mix was measured)
SLOT=dict(style=.30,lean=.20,tempo=.18,mode=.10,tune=.08,kit=.06,chords=.05,air=.03)
def label(j):
    v=np.zeros(11)
    if j['set'] in('none',) or j.get('word') is None and j['set']!='parts': v[10]=1; return v
    if j['set']!='parts': v[IX[j['word']]]=1; return v
    for w,s in zip(j['words'],j['leanShares']): v[IX[w]]+=SLOT['lean']*s
    for s,o in j['owner'].items(): v[IX[j['words'][o]]]+=SLOT[s]
    return v/v.sum()
class Half:
    def __init__(s,X,Y,blur=0,trees=300,leaf=3,seed=0,jobs=2):
        g=np.random.default_rng(seed); s.m=X.mean(0); s.sd=X.std(0)+1e-6; Z=s.z(X); s.blur=blur; mk=lambda:ExtraTreesRegressor(trees,min_samples_leaf=leaf,max_features=.4,random_state=seed,n_jobs=jobs)
        n=lambda A:A+blur*g.normal(size=A.shape); s.f=mk().fit(n(Z),Y); s.oof=np.zeros_like(Y)
        for tr,te in KFold(4,shuffle=True,random_state=seed).split(Z): s.oof[te]=mk().fit(n(Z[tr]),Y[tr]).predict(Z[te])
    def z(s,X): return np.clip((X-s.m)/s.sd,-5,5)
    def __call__(s,X): return s.f.predict(s.z(X))
class Ruler2:
    def __init__(s,sound=None,notes=None,**k):
        """sound: (X, labels) or None; notes: (X, labels) or None"""
        s.h=[None if a is None else Half(*a,**{**k,'blur':b}) for a,b in((sound,0),(notes,.25))]; s.maps=[]
        for h,a in zip(s.h,(sound,notes)):
            if h is None: s.maps.append(None); continue
            Y=a[1]; B=np.linalg.lstsq(Y,h.oof,rcond=None)[0]; s.maps.append((B,1/np.sqrt(((h.oof-Y@B)**2).mean(0)+1e-5)))   # answer = share x B
    def raw(s,S,N): return [None if h is None else h(x) for h,x in zip(s.h,(S,N))]
    def one(s,raw,i,A):
        """one stretch or loop: how much of each asked word it holds (sum up to 1; what is missing is 'no word')"""
        M,v=[],[]
        for r,m in zip(raw,s.maps):
            if r is not None: B,w=m; M.append((B[A]*w).T); v.append(r[i]*w)
        return nnls(np.vstack(M+[20*np.ones((1,len(A)))]),np.r_[np.concatenate(v),20])[0][:-1]
    def read(s,raw,ix,t,words):
        """a track: each part is read alone (which word does this moment sound like?), then the parts count by their time. A part that sounds like none of the words counts less."""
        A=[IX[w] for w in words]+[10]; t=np.asarray(t,float); t=t/t.sum(); q=np.stack([s.one(raw,i,A) for i in ix]); g=q.sum(1); u=t*np.clip(g/.6,.05,1); u/=u.sum()
        return (u[:,None]*(q+1e-9)/(g+1e-9*len(words))[:,None]).sum(0),(t*g).sum()
def build(D,view='both',teach=('teach','pteach'),nteach='nteach',relabel=None,cap=None,**k):
    sound=notes=None
    if view!='notes':
        P=[load(D,t) for t in teach]; J=sum([p[0] for p in P],[]); X=np.vstack([p[1] for p in P]); I=[i for i,j in enumerate(J) if j['set']!='today']; Y=np.stack([label(j) for j in J]); sound=(X[I],(relabel or (lambda J,Y:Y))([J[i] for i in I],Y[I]))
    if view!='sound':
        J,_,X=load(D,nteach,False); I=np.random.default_rng(0).permutation(len(J))[:cap]; J=[J[i] for i in I]; Y=np.stack([label(j) for j in J]); notes=(X[I],(relabel or (lambda J,Y:Y))(J,Y))
    return Ruler2(sound,notes,**k)
