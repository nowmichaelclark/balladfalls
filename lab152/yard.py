"""python yard.py DIR DLRENDER(lab) [tracks] : the yardstick for "one piece": the app's own long pieces (no word asked), cut where a track's sections would be, by the same numbers as measure.py."""
import sys,json,os; D,BIN=sys.argv[1:3]; K=int(sys.argv[3]) if len(sys.argv)>3 else 48; import numpy as np
sys.argv=[sys.argv[0],D,BIN,'x']; sys.path.insert(0,sys.path[0]); import piece; from multiprocessing import Pool
def one(s): return piece.one([dict(seed=int(s),request='bars=endless,breathTempo=today' if k==0 else None,t=t) for k,t in enumerate((38,45,38,30))])
if __name__=='__main__':
    T=np.load(f'{D}/teach.npz'); J=[json.loads(l) for l in open(f'{D}/teach.jsonl')]; N=np.nan_to_num(T['X'].astype('float64').mean(1))[[i for i,j in enumerate(J) if j['set']=='none']]; m,sd=N.mean(0),N.std(0)+1e-6
    with Pool(4) as p: R=p.map(one,np.random.default_rng(7).integers(1,2**31,K),chunksize=1)
    Z=[np.clip((r[0]-m)/sd,-5,5) for r in R]; near=np.mean([np.linalg.norm(z[i]-z[i+1]) for z in Z for i in range(len(z)-1)]); far=np.mean([np.linalg.norm(a[0]-b[-1]) for i,a in enumerate(Z) for j,b in enumerate(Z) if i!=j]); q=np.array([(a,b) for r in R for a,b in zip(r[1],r[2])])
    print(f'the app\'s own long pieces, {K}: neighbors {near/far:.2f} apart ({near:.1f} raw); step over a join {np.median(abs(q[:,0])):.1f} dB (worst tenth {np.quantile(abs(q[:,0]),.9):.1f}); hole {np.median(q[:,1]):.1f} dB (worst tenth {np.quantile(q[:,1],.1):.1f})')
