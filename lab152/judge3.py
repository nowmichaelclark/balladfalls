"""python judge3.py DIR [NAME...] : a third judge on other DATA: forests taught only on the loops of choose, pchoose, prove and pprove (their own seeds; no ruler of the lab was taught on them), by the sound and by the notes.
Its exam: known mixes built from the one-word loops of teach2, which it never met."""
import sys; sys.path.insert(0,sys.path[0]); from ruler2 import *
D=sys.argv[1]; P=[load(D,t) for t in('choose','pchoose','prove','pprove')]; J=sum([p[0] for p in P],[]); I=[i for i,j in enumerate(J) if j['set']!='today']; Y=np.stack([label(J[i]) for i in I]); X=np.vstack([p[1] for p in P])[I]; N=np.vstack([p[2] for p in P])[I]
R={'sound':Ruler2((X,Y),None),'notes':Ruler2(None,(N,Y))}; print('taught on',len(I),'loops')
J,S,Nn=load(D,'teach2'); g=np.random.default_rng(152); by=lambda w:[i for i,j in enumerate(J) if j['set']=='both' and j['word']==w]; SPL=[[.5,.3,.2],[.6,.3,.1],[.7,.3],[.4,.3,.3],[1/3]*3]; T=[]
for i in range(1000): a=SPL[i%5]; ws=[W[k] for k in g.permutation(10)[:len(a)]]; T.append((ws,a,[g.choice(by(w)) for w in ws]))
for v,r in R.items(): raw=r.raw(S,Nn); print(f'known mixes  {v:6}{fmt(score([t[1] for t in T],[r.read(raw,ix,a,ws)[0] for ws,a,ix in T]))}')
for n in sys.argv[2:]:
    J,S,N=load(D,n); d={}; [d.setdefault(j['mix'],[]).append(i) for i,j in enumerate(J)]; T=list(d.values())
    for v,r in R.items(): raw=r.raw(S,N); o=[r.read(raw,ix,[J[i].get('t',1) for i in ix],J[ix[0]]['words']) for ix in T]; print(f"{n:12} {v:6}{fmt(score([J[ix[0]]['shares'] for ix in T],[x[0] for x in o]))}  strength {np.mean([x[1] for x in o]):.2f}")
