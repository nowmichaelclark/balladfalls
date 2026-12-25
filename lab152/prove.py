"""python prove.py DIR SET : the rulers on known mixes built from the loops of SET (choose, then prove once)."""
import sys,numpy as np; sys.path.insert(0,sys.path[0]); from ruler import *
D,SET=sys.argv[1:3]; kinds=(sys.argv[3] if len(sys.argv)>3 else 'both:unmix,both:lr,both:trees,both:lr+trees').split(','); refs=(sys.argv[4] if len(sys.argv)>4 else 'both,both+today').split(',')
TJ,TS,TN=load(D,'teach'); J,S,N=load(D,SET); SPL=[[.5,.3,.2],[.6,.3,.1],[.7,.3],[.4,.3,.3],[1/3]*3]
lab=lambda J:np.array([10 if j['set']=='none' else IX[j['word']] for j in J]); by=lambda s,w:[i for i,j in enumerate(J) if j['set']==s and j['word']==w]
g=np.random.default_rng(152); T=[]
for i in range(600):
    a=SPL[i%5]; ws=[W[k] for k in g.permutation(10)[:len(a)]]; T.append((ws,a,[g.choice(by('both',w)) for w in ws]))
NO=[i for i,j in enumerate(J) if j['set']=='none']
def run(r,tag):
    got,st=[],[]
    for ws,a,ix in T: x,q=r.read(S[ix],N[ix],a,ws); got.append(x); st.append(q)
    print(f'{tag:26} known by time: {fmt(score([t[1] for t in T],got))}  strength {np.mean(st):.2f}')
    # one word: with two others asked beside it, its share; no word: the strength
    one=[]; ns=[]; td=[]
    for w in W:
        for s,o in(('both',one),('today',td)):
            for i in by(s,w): v=[w]+[W[k] for k in g.permutation(10) if W[k]!=w][:2]; x,q=r.read(S[[i]],N[[i]],[1],v); o.append((x[0],q))
    for i in NO: ns.append(r.read(S[[i]],N[[i]],[1],[W[k] for k in g.permutation(10)[:3]])[1])
    one,td=np.array(one),np.array(td); print(f'{"":26} one word: its share {100*one[:,0].mean():.0f} (strength {one[:,1].mean():.2f}), the largest in {100*(one[:,0]>.5).mean():.0f}%;  today alone {100*td[:,0].mean():.0f} ({td[:,1].mean():.2f}); no word: strength {np.mean(ns):.2f}'); return got
eq=[np.ones(len(t[1]))/len(t[1]) for t in T]; print(f'{"all equal":26} {fmt(score([t[1] for t in T],eq))}')
for ref in refs:
    I=np.array([j['set'] in ref.split('+')+['none'] for j in TJ]); y=lab(TJ)
    for k in kinds:
        v,kd=k.split(':'); wy=np.array([f"{j['word']}/{j['way'] if j['set']=='both' else j['set']}" for j in TJ]); r=Ruler(TS[I],TN[I],y[I],v,kd,ways=wy[I]); got=run(r,f'{ref} {k}')
    # the two controls, on the last kind
    q=np.random.default_rng(1); out=[]
    for t in range(3):   # words dealt at random: each loop of a word keeps its word's crowd size, but the ways are dealt to made-up words
        way=np.array([f"{j['word']}/{j['way']}" if j['set']=='both' else f"{j['word']}/{j['set']}" for j in TJ]); names=sorted(set(way[(y<10)&I])); m=dict(zip(names,q.permutation([IX[n.split('/')[0]] for n in names]))); yy=np.array([m.get(w,10) if k_<10 else 10 for w,k_ in zip(way,y)]); f=Ruler(TS[I],TN[I],yy[I],v,kd,ways=way[I]); out.append(score([t[1] for t in T],[f.read(S[ix],N[ix],a,ws)[0] for ws,a,ix in T]))
    print(f'{"  CONTROL random words":26} {fmt({k_:np.mean([o[k_] for o in out]) for k_ in out[0]})}')
    p=np.arange(len(T)); sh=[np.roll(np.array(t[1]),1) for t in T]; print(f'{"  CONTROL another order":26} {fmt(score(sh,got))}')
