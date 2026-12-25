"""Judge 3 again, with no shared seed: today's loops, the ways and the word+way of one job share a seed, so each fold leaves its seeds out of the teaching."""
import os,sys,io,contextlib,numpy as np
os.environ['ARMS']=''; os.environ.pop('MIX',None); sys.argv=['judge.py','../jobs.jsonl','../heard']
src=open('lab148/judge.py').read().split("if os.environ.get('CLAPLIB')")[0]; exec(src)
from sklearn.model_selection import KFold
T=idx('today'); y=np.array([W.index(D[i]['words'][0]) for i in T]); seed=np.array([D[i]['seed'] for i in T]); arms={a:{D[i]['seed']:i for i in idx(a)} for a in('today','leans','ways','both')}
R={a:[] for a in arms}; margin={}
for rep in range(5):
    got={a:[] for a in arms}
    for tr,te in StratifiedKFold(4,shuffle=True,random_state=rep).split(T,y):
        m=clf().fit(X[T[tr]],y[tr])
        for a,at in arms.items():
            I=[at[s] for s in seed[te] if s in at]; p=m.predict_proba(X[I])
            for i,q in zip(I,p):
                w=D[i]['words'][0]; got[a].append((w,q.argmax()==W.index(w),q[W.index(w)]>max(q[W.index(v)] for v in NEAR[w])))
                if a in('ways','both'): margin.setdefault((w,D[i]['way']),[]).append(got[a][-1][2])
    for a in arms: R[a].append((np.mean([g[1] for g in got[a]]),np.mean([g[2] for g in got[a]]),{w:np.mean([g[1] for g in got[a] if g[0]==w]) for w in W}))
for a in arms: print(a,'named by a judge taught by today: %.0f%% (se %.1f); beats both neighbors %.0f%% (chance 33)'%(100*np.mean([r[0] for r in R[a]]),se(np.mean([r[0] for r in R[a]]),len(arms[a])),100*np.mean([r[1] for r in R[a]])),{w:round(100*np.mean([r[2][w] for r in R[a]])) for w in W})
# paired: the same seeds, today against word+way
print('ways that beat both neighbors least and most often (n about 16 to 20 loops each):'); s=sorted((round(100*np.mean(v)),k) for k,v in margin.items()); print([f'{k[0]}: {k[1]} {p}' for p,k in s[:12]]); print([f'{k[0]}: {k[1]} {p}' for p,k in s[-8:]])
