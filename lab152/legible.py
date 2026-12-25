"""python legible.py DIR NAME[,NAME] : how clearly each way reads as its own word inside mixes (the share of its section that reads as its word, against the other words asked), by the sound and by the notes."""
from measure import *; from ruler import KEEP
def rows(name):
    J,S,N=load(D,name); T=tracks(J); out={}
    for k in('sound','notes'):
        raw=R[k].raw(S,N)
        for ix in T:
            ws=J[ix[0]]['words']; A=[IX[w] for w in ws]+[10]
            for i in ix:
                j=J[i]
                if not j.get('word') or not j.get('plan') or 'ways' not in j['plan']: continue
                q=R[k].one(raw,i,A); w=ws.index(j['word']); out.setdefault((j['word'],j['plan']['ways'][w]),{}).setdefault(k,[]).append(q[w]/(q.sum()+1e-9)-0*len(ws))
    return out
if __name__=='__main__':
    o={}
    for n in sys.argv[2].split(','):
        for k,v in rows(n).items():
            for h,x in v.items(): o.setdefault(k,{}).setdefault(h,[]).extend(x)
    for k in sorted(o): print(f"{k[0]:13}{k[1]:28} n {len(o[k]['sound']):4}  sound {100*np.mean(o[k]['sound']):.0f}  notes {100*np.mean(o[k]['notes']):.0f}")
