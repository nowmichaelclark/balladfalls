"""python choose.py DIR OUT UNITY(weight) CLEAR.json|- IN... : keep one candidate a mix (pool.mjs) and lay it out in time.
The steering ruler (notes only, seeds of its own) reads each word's loop once. Then the times of the sections move, a phrase at a time, until the track reads nearest to the shares;
no word gets less than 0.7 or more than 1.4 of its asked time. The cost: the error, a lack of strength, UNITY x how far neighbors' notes lie apart, and how badly the sound tells the ways used (CLEAR, measured on the tuning set)."""
import sys,json,pickle,itertools,numpy as np; sys.path.insert(0,sys.path[0]); from ruler2 import *; from ruler import KEEP
D,OUT,U,CL=sys.argv[1:5]; U=float(U); import os; MW=float(os.environ.get('CLEARW','.15')); MOST=int(os.environ.get('MOST','999')); clear=None if CL=='-' else json.load(open(CL)); r=pickle.load(open(f'{D}/ruler-steer.pkl','rb')); C=[json.loads(l) for f in sys.argv[5:] for l in open(f'{D}/{f}.jsonl')]
n0=load(D,'nteach',False)[2]; nm,ns=n0.mean(0),n0.std(0)+1e-6; z=lambda x:np.clip((x-nm)/ns,-4,4); FAR=np.mean(np.linalg.norm(z(n0[:2000])-z(n0[2000:4000]),axis=1))
N=np.array([v for c in C for v in c['notes']],float)[:,KEEP]; RAW=r.raw(None,N); at=np.cumsum([0]+[len(c['words']) for c in C]); LO,HI=100,190
def lay(c,q):
    """phrases for each section: from the asked times, one phrase more or less at a time, to the least error"""
    o=c['order']; ph=np.array([c['phrase'][i] for i in o]); a=np.array(c['shares']); k=len(a); cnt=np.array([o.count(i) for i in range(k)]); g=q.sum(1); p=q/(g[:,None]+1e-9); v=np.clip(g/.6,.05,1); best=None
    def cost(n):
        t=n*ph; T=t.sum(); w=np.bincount(o,t,minlength=k)/T
        if T<LO*.9 or T>HI*1.1: return 9,None
        if (w<.7*a-1e-9).any() or (w>1.4*a+1e-9).any(): pen=2*np.maximum(.7*a-w,w-1.4*a).clip(0).sum()
        else: pen=0
        u=w*v; u/=u.sum(); x=u@p; return np.abs(x-a).mean()+pen+.02*np.abs(w-a).sum(),x
    for total in(110,140,170):
        n=np.array([max(1,round(a[i]*total/cnt[i]/ph[j])) for j,i in enumerate(o)]); e,x=cost(n)
        for _ in range(30):
            m=[(cost(n+d)[0],s) for s,d in enumerate(np.vstack([np.eye(len(n),dtype=int),-np.eye(len(n),dtype=int)])) if (n+d).min()>=1]; b=min(m)
            if b[0]>=e-1e-6: break
            n=n+np.vstack([np.eye(len(n),dtype=int),-np.eye(len(n),dtype=int)])[b[1]]; e=b[0]
        if best is None or e<best[0]: best=(e,n,cost(n)[1])
    return best
best={}; al=[]
for ci,c in enumerate(C):
    if c['cand']>=MOST: continue
    ix=range(at[ci],at[ci+1]); A=[IX[w] for w in c['words']]+[10]; q=np.stack([r.one(RAW,i,A) for i in ix]); e,n,x=lay(c,q)
    if x is None: continue
    Z=z(N[list(ix)]); near=np.mean([np.linalg.norm(Z[a]-Z[b]) for a,b in zip(c['order'],c['order'][1:])])/FAR; g=(np.array(c['shares'])*q.sum(1)).sum(); m=0 if clear is None else sum(s*(1-clear[w][y]) for s,w,y in zip(c['shares'],c['words'],c['plan']['ways']))
    tot=e+.3*max(0,.95-g)+U*near+MW*m; al.append((e,near,m))
    if c['mix'] not in best or tot<best[c['mix']][0]: best[c['mix']]=(tot,c,n,x,g,e,near,m)
out=[]
for mix in sorted(best):
    _,c,n,x,g,e,near,m=best[mix]; t0=0
    for j,i in enumerate(c['order']):
        t=float(n[j]*c['phrase'][i]); out.append(dict(id=len(out),mix=mix,method=OUT,split=c['split'],words=c['words'],shares=c['shares'],seed=c['seed'],request=c['requests'][i],word=c['words'][i],t=round(t,3),at=round(t0-min(.8*c['phrase'][c['order'][j-1]],max(1.5,c['bar'][c['order'][j-1]]/2)),3) if j else 0,sec=j,plan=c['plan'],notes=c['notes'][i],steer=[round(float(v),3) for v in x])); t0+=t
open(f'{D}/{OUT}.jsonl','w').write('\n'.join(json.dumps(j) for j in out)+'\n'); K=np.array([b[5:8] for b in best.values()]); print(OUT,len(best),'tracks',len(out),'sections; all candidates: error, neighbors, unclear',np.round(np.mean(al,0),3),'; kept',np.round(K.mean(0),3))
