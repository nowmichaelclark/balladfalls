"""python versus.py DIR BASE NAME... : forms on the same mixes, against BASE: the shares, the neighbors (1 = two different tracks), and in how many mixes the parts sit nearer."""
import sys; from unity import *
def look(n):
    J,S,N,T,out=readall(n); Zg=zz(S); d={J[ix[0]]['mix']:np.mean([np.linalg.norm(Zg[a]-Zg[b]) for a,b in zip(ix,ix[1:])])/FARR for ix in T}; A=[J[ix[0]]['shares'] for ix in T]; z=np.load(f'{D}/{n}.npz')['joins']; z=z[~np.isnan(z[:,0])]
    e=lambda k:score(A,[o[0] for o in out[k]]); low=10*np.mean([np.average(S[ix][:,0],weights=[J[i]['t'] for i in ix]) for ix in T]); return d,e('both'),e('sound'),np.mean([o[1] for o in out['both']]),np.median(abs(z[:,2])),np.quantile(abs(z[:,2]),.9),low
if __name__=='__main__':
    b=None
    for n in sys.argv[2:]:
        r=look(n); b=b or r; K=[k for k in r[0] if k in b[0]]; q=np.array([r[0][k]-b[0][k] for k in K]); bs=[g.choice(q,len(q)).mean() for _ in range(2000)]
        print(f'{n:12} {len(r[0])} tracks  neighbors {np.mean(list(r[0].values())):.2f}'+(f' ({q.mean():+.3f}, 95% {np.quantile(bs,.025):+.3f} to {np.quantile(bs,.975):+.3f}; nearer in {100*np.mean(q<0):.0f}% of mixes, the same in {100*np.mean(abs(q)<1e-3):.0f}%)' if r is not b else '')); print(f'    both  {fmt(r[1])}  strength {r[3]:.2f}\n    sound {fmt(r[2])}\n    loudness over a join {r[4]:.1f} LU (worst tenth {r[5]:.1f}); under 120 Hz {r[6]:.2f} dB')
