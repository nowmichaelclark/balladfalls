"""python quick.py DIR NAME... : a first look at tracks by the notes half of the ruler alone (no rendering), with how far neighbors' notes lie apart."""
import sys; sys.path.insert(0,sys.path[0]); from ruler2 import *; import pickle; from ruler import KEEP
D=sys.argv[1]; r=pickle.load(open(f'{D}/ruler-notes.pkl','rb'))
for n in sys.argv[2:]:
    J=[json.loads(l) for l in open(f'{D}/{n}.jsonl')]; N=np.array([j['notes'] for j in J],float)[:,KEEP]; d={}; [d.setdefault(j['mix'],[]).append(i) for i,j in enumerate(J)]; T=list(d.values()); raw=r.raw(None,N); g=[r.read(raw,ix,[J[i]['t'] for i in ix],J[ix[0]]['words']) for ix in T]
    print(f"{n:16}{fmt(score([J[ix[0]]['shares'] for ix in T],[x[0] for x in g]))}  strength {np.mean([x[1] for x in g]):.2f}")
