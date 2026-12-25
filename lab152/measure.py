"""python measure.py DIR NAME[,NAME] [-v] : what the tracks of NAME.jsonl hold, by the frozen rulers. A track is every job with the same `mix`; a job counts by its `t`."""
import sys,pickle,os; sys.path.insert(0,sys.path[0]); from ruler2 import *
D=sys.argv[1]; V='-v' in sys.argv; R={k:pickle.load(open(f'{D}/ruler-{k}.pkl','rb')) for k in('both','sound','notes')}
from scipy.spatial.distance import pdist
TS=load(D,'teach'); none=[i for i,j in enumerate(TS[0]) if j['set']=='none']; m,sd=TS[1][none].mean(0),TS[1][none].std(0)+1e-6; zz=lambda X:np.clip((X-m)/sd,-5,5); base=pdist(zz(TS[1][none])).mean(); SUB,LOW=0,1
def tracks(J): d={}; [d.setdefault(j['mix'],[]).append(i) for i,j in enumerate(J)]; return list(d.values())
def readall(name):
    J,S,N=load(D,name); T=tracks(J); out={}
    for k,r in R.items(): raw=r.raw(S,N); out[k]=[r.read(raw,ix,[J[i].get('t',1) for i in ix],J[ix[0]]['words']) for ix in T]
    return J,S,N,T,out
if __name__=='__main__':
    for name in sys.argv[2].split(','):
        J,S,N,T,out=readall(name); A=[J[ix[0]]['shares'] for ix in T]; sp=[J[ix[0]]['split'] for ix in T]; ws=[J[ix[0]]['words'] for ix in T]; print(f'== {name}: {len(T)} tracks')
        for k in R: print(f'  {k:6}{fmt(score(A,[o[0] for o in out[k]])) if len(set(map(tuple,A)))>2 else ""}  strength {np.mean([o[1] for o in out[k]]):.2f}')
        for q in dict.fromkeys(sp):
            I=[i for i,x in enumerate(sp) if x==q]; g=np.array([out['both'][i][0] for i in I]); st=np.mean([out['both'][i][1] for i in I]); print(f'    {q:24} asked {[round(100*x) for x in A[I[0]]]} measured {[round(100*x) for x in g.mean(0)]} (spread {[round(100*x) for x in g.std(0)]}); error a track {100*np.abs(g-np.array(A[I[0]])).mean():.1f}; largest right {100*np.mean(g.argmax(1)==0):.0f}; strength {st:.2f}')
        ZS=np.stack([zz(S[max(ix,key=lambda i:J[i].get('t',1))]) for ix in T]); v=[pdist(ZS[[i for i in range(len(T)) if sp[i]==q and (set(ws[i])==set(ws[T.index(T[i])]))]]).mean() for q in dict.fromkeys(sp)]
        lows=np.array([np.average(S[ix][:,:2],0,weights=[J[i].get('t',1) for i in ix]) for ix in T]); print(f'  energy under 120 Hz {10*lows[:,0].mean():.2f} dB, 120 to 500 Hz {10*lows[:,1].mean():.2f} dB (of the whole); in the worst tenth {10*np.quantile(lows[:,0],.9):.2f} and {10*np.quantile(lows[:,1],.9):.2f}; the longest parts of the tracks lie {np.mean(v)/base:.2f} of the catalog apart')
        z=np.load(f'{D}/{name}.npz')
        if max(map(len,T))>1:
            q=z['joins'] if 'joins' in z else np.zeros((1,2)); q=q[~np.isnan(q[:,0])]; Z=zz(S); near=np.mean([np.linalg.norm(Z[a]-Z[b]) for ix in T for a,b in zip(ix,ix[1:])]); far=np.mean([np.linalg.norm(Z[a[0]]-Z[b[-1]]) for a in T[:80] for b in T[:80] if a is not b]); print(f'  one piece: neighbors {near/far:.2f} apart ({near:.1f} raw); step over a join {np.median(abs(q[:,0])):.1f} dB (worst tenth {np.quantile(abs(q[:,0]),.9):.1f}); hole {np.median(q[:,1]):.1f} dB (worst tenth {np.quantile(q[:,1],.1):.1f})'+(f'; loudness over a join {np.median(abs(q[:,2])):.1f} LU (worst tenth {np.quantile(abs(q[:,2]),.9):.1f})' if q.shape[1]>2 else ''))
        if V:
            q={w:[] for w in W}; [q[w].append((a,g)) for x,a_,o in zip(ws,A,out['both']) for w,a,g in zip(x,a_,o[0])]; print('  by word, measured less asked, and how often lost:',{w:(round(100*np.mean([g-a for a,g in x])),f'{100*np.mean([g<a/3 for a,g in x]):.0f}%') for w,x in q.items() if x})
