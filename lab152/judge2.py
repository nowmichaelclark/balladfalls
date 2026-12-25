"""python judge2.py DIR [NAME...] : a second judge of another kind (kernel ridge in place of forests), the sound alone and the notes alone. No method was chosen or tuned with it.
It is proved on the known mixes of `prove` first, then reads the tracks of NAME. Kept in ruler-second.pkl."""
import sys,os,pickle; sys.path.insert(0,sys.path[0]); from ruler2 import *; import ruler2; from sklearn.kernel_ridge import KernelRidge
class KHalf:
    def __init__(s,X,Y,blur=0,**k):
        s.m=X.mean(0); s.sd=X.std(0)+1e-6; Z=s.z(X); n=lambda A:A+blur*np.random.default_rng(0).normal(size=A.shape); mk=lambda:KernelRidge(kernel='rbf',alpha=1.0,gamma=.25/X.shape[1]); s.f=mk().fit(n(Z),Y); s.oof=np.zeros_like(Y)
        for tr,te in KFold(4,shuffle=True,random_state=0).split(Z): s.oof[te]=mk().fit(n(Z[tr]),Y[tr]).predict(Z[te])
    def z(s,X): return np.clip((X-s.m)/s.sd,-5,5)
    def __call__(s,X): return s.f.predict(s.z(X))
D=sys.argv[1]; ruler2.Half=KHalf; f=f'{D}/ruler-second.pkl'
if os.path.exists(f): R=pickle.load(open(f,'rb'))
else: R={v:build(D,v,teach=('teach','pteach','teach2','pteach2'),cap=4000) for v in('sound','notes')}; pickle.dump(R,open(f,'wb'),4)
J,S,N=load(D,'prove'); g=np.random.default_rng(152); by=lambda w:[i for i,j in enumerate(J) if j['set']=='both' and j['word']==w]; SPL=[[.5,.3,.2],[.6,.3,.1],[.7,.3],[.4,.3,.3],[1/3]*3]; T=[]
for i in range(1000): a=SPL[i%5]; ws=[W[k] for k in g.permutation(10)[:len(a)]]; T.append((ws,a,[g.choice(by(w)) for w in ws]))
for v,r in R.items(): raw=r.raw(S,N); print(f'known mixes, {v:6}{fmt(score([t[1] for t in T],[r.read(raw,ix,a,ws)[0] for ws,a,ix in T]))}')
for n in sys.argv[2:]:
    J,S,N=load(D,n); d={}; [d.setdefault(j['mix'],[]).append(i) for i,j in enumerate(J)]; T=list(d.values())
    for v,r in R.items(): raw=r.raw(S,N); o=[r.read(raw,ix,[J[i].get('t',1) for i in ix],J[ix[0]]['words']) for ix in T]; print(f"{n:12} {v:6}{fmt(score([J[ix[0]]['shares'] for ix in T],[x[0] for x in o]))}  strength {np.mean([x[1] for x in o]):.2f}")
