"""python clear.py DIR OUT.json KEEP(ways a word) TRACKS... : how clearly each way tells its word, by the sound half and the notes half together (means of the two), on loops the rulers were not taught on:
one-word loops of `choose` and `prove` against two other words drawn at random, and the sections of tuning TRACKS against their real neighbors. OUT gets the clearest ways of each word."""
from measure import *
WY=json.load(open(f'{D}/ways.json')); wayname=lambda j:next(n for q,n in WY[j['word']].items() if q in j['request'])
g=np.random.default_rng(3); o={}
def add(k,s,n): o.setdefault(k,[]).append((s,n))
for name in('choose','prove'):
    J,S,N=load(D,name); raw={k:R[k].raw(S,N) for k in('sound','notes')}
    for i,j in enumerate(J):
        if j['set']!='both': continue
        for _ in range(4):
            A=[IX[j['word']]]+[IX[w] for w in g.permutation([w for w in W if w!=j['word']])[:2]]+[10]; q=[R[k].one(raw[k],i,A) for k in('sound','notes')]; add((j['word'],wayname(j)),*[x[0]/(x.sum()+1e-9) for x in q])
for name in sys.argv[4:]:
    J,S,N=load(D,name); raw={k:R[k].raw(S,N) for k in('sound','notes')}
    for i,j in enumerate(J):
        A=[IX[w] for w in j['words']]+[10]; w=j['words'].index(j['word']); q=[R[k].one(raw[k],i,A) for k in('sound','notes')]
        for _ in range(3): add((j['word'],j['plan']['ways'][w]),*[x[w]/(x.sum()+1e-9) for x in q])
out={}; full={}
for w in W:
    v=sorted([(np.mean(np.mean(x,0)),np.mean(x,0),k[1],len(x)) for k,x in o.items() if k[0]==w],key=lambda a:-a[0]); out[w]=[a[2] for a in v[:int(sys.argv[3])]]; full[w]={a[2]:round(float(a[0]),3) for a in v}; print(f'{w:13}','; '.join(f'{a[2]} {100*a[1][0]:.0f}/{100*a[1][1]:.0f} ({a[3]})' for a in v))
json.dump(out,open(sys.argv[2],'w')); json.dump(full,open(sys.argv[2].replace('.json','-full.json'),'w'))
