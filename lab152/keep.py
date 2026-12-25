"""python keep.py DIR OUT IN... : of each mix's candidates, keep the track that the steering ruler (notes only, taught on seeds of its own) reads nearest to the shares, with strength."""
import sys,json,pickle,numpy as np; sys.path.insert(0,sys.path[0]); from ruler2 import *; from ruler import KEEP
D,OUT=sys.argv[1:3]; r=pickle.load(open(f'{D}/ruler-steer.pkl','rb')); J=[json.loads(l) for f in sys.argv[3:] for l in open(f'{D}/{f}.jsonl')]; N=np.array([j['notes'] for j in J],float)[:,KEEP]; raw=r.raw(None,N); G={}

for i,j in enumerate(J): G.setdefault(j['mix'],{}).setdefault(j['cand'],[]).append(i)
out=[]; c0,c1=[],[]
for m in sorted(G):
    best=None
    for c,ix in G[m].items():
        x,g=r.read(raw,ix,[J[i]['t'] for i in ix],J[ix[0]]['words']); e=np.abs(x-np.array(J[ix[0]]['shares'])).mean()+.3*max(0,.95-g); c0.append(e)
        if best is None or e<best[0]: best=(e,ix,x,g)
    c1.append(best[0]); out+= [{**J[i],'steer':[round(float(v),3) for v in best[2]],'steerStrength':round(float(best[3]),2)} for i in best[1]]
for k,j in enumerate(out): j['id']=k
open(f'{D}/{OUT}.jsonl','w').write('\n'.join(json.dumps(j) for j in out)+'\n'); print(OUT,len(G),'tracks; steering cost of a candidate',round(np.mean(c0),3),', of the kept one',round(np.mean(c1),3))
