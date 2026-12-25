"""python noword.py DIR : loops with no word at all, scored against the shares that the tracks of `today` asked (what chance gives)."""
import sys; sys.path.insert(0,sys.path[0]); from measure import *
J,S,N=load(D,'prove'); I=[i for i,j in enumerate(J) if j['set']=='none']; T=[json.loads(l) for l in open(f'{D}/today.jsonl')]
for k,r in R.items():
    raw=r.raw(S,N); g=[r.read(raw,[I[i%len(I)]],[1],t['words']) for i,t in enumerate(T)]; print(f'  no word, {k:6}{fmt(score([t["shares"] for t in T],[x[0] for x in g]))}  strength {np.mean([x[1] for x in g]):.2f}')
