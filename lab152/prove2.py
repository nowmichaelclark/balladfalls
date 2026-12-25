"""python prove2.py DIR choose|prove VIEW [random] : the second ruler on known mixes. `random` deals the ways to made-up words first (the control)."""
import sys,time,os; sys.path.insert(0,sys.path[0]); from ruler2 import *
D,SET,view=sys.argv[1:4]; ctl=len(sys.argv)>4; J,S,N=load(D,SET); PJ,PS,PN=load(D,'p'+SET); g=np.random.default_rng(152)
def deal(J,Y):   # the random words: each way of a word goes to a word drawn at random, everywhere
    ws=[f'{w}/{y}' for w in W for y in WAY[w]]; q=np.random.default_rng(int(os.environ.get('DEAL',1))).permutation([IX[x.split('/')[0]] for x in ws]); m=dict(zip(ws,q)); Z=np.zeros_like(Y)
    for i,j in enumerate(J):
        if j['set']=='none': Z[i,10]=1
        elif j['set']=='both': Z[i,m[f"{j['word']}/{j['way']}"]]=1
        else: Z[i]=sum(Y[i,IX[w]]*np.eye(11)[m[f'{w}/{y}']] for w,y in zip(j['words'],j['ways']))
    return Z
WAY={}
for l in open(os.path.join(sys.path[0],'../lab148/ways.txt')):
    if ' | ' in l and l[0]!='#': a=l.split(' | '); WAY.setdefault(a[0],[]).append(a[1])
T=('teach','pteach','teach2','pteach2') if os.path.exists(f'{D}/pteach2.npz') else ('teach','pteach'); r=build(D,view,teach=T,relabel=deal if ctl else None,cap=int(os.environ.get('CAP',12200))); R=r.raw(S,N); P=r.raw(PS,PN)
SPL=[[.5,.3,.2],[.6,.3,.1],[.7,.3],[.4,.3,.3],[1/3]*3]; by=lambda s,w:[i for i,j in enumerate(J) if j['set']==s and j['word']==w]; T=[]
for i in range(1000): a=SPL[i%5]; ws=[W[k] for k in g.permutation(10)[:len(a)]]; T.append((ws,a,[g.choice(by('both',w)) for w in ws]))
out=[r.read(R,ix,a,ws) for ws,a,ix in T]; got=[o[0] for o in out]; tag=view+(' RANDOM WORDS' if ctl else '')
print(f'{tag:9} by time : {fmt(score([t[1] for t in T],got))}  strength {np.mean([o[1] for o in out]):.2f}')
if not ctl: print(f'{"":9} the shares of another track: {fmt(score([t[1] for t in T[5:]+T[:5]],[got[i] if len(got[i])==len(T[(i+5)%1000][1]) else got[i] for i in range(1000)]))}') if 0 else None
sl=[label(j)[[IX[w] for w in j['words']]] for j in PJ]; pg=[r.read(P,[i],[1],j['words']) for i,j in enumerate(PJ)]; x=np.concatenate([a-a.mean() for a in sl]); y=np.concatenate([o[0]-o[0].mean() for o in pg])
print(f'{"":9} by parts: err {100*np.mean([np.abs(a-o[0]).mean() for a,o in zip(sl,pg)]):.1f} (all equal {100*np.mean([np.abs(a-a.mean()).mean() for a in sl]):.1f})  slope {(x@y)/(x@x):.2f}  r {np.corrcoef(x,y)[0,1]:.2f}  the largest right {100*np.mean([a.argmax()==o[0].argmax() for a,o in zip(sl,pg)]):.0f}  strength {np.mean([o[1] for o in pg]):.2f}')
one={'both':[],'today':[]}
for w in W:
    for s in one:
        for i in by(s,w): v=[w]+[W[k] for k in g.permutation(10) if W[k]!=w][:2]; o=r.read(R,[i],[1],v); one[s].append((o[0][0],o[1]))
no=[r.read(R,[i],[1],[W[k] for k in g.permutation(10)[:3]])[1] for i,j in enumerate(J) if j['set']=='none']; a,b=np.array(one['both']),np.array(one['today'])
print(f'{"":9} one word: share {100*a[:,0].mean():.0f}, largest in {100*(a[:,0]>.5).mean():.0f}%, strength {a[:,1].mean():.2f};  today\'s recipe alone: share {100*b[:,0].mean():.0f}, strength {b[:,1].mean():.2f};  no word: strength {np.mean(no):.2f}')
A,b=[],[]
for j,o in zip(PJ,pg):
    for i in range(len(j['words'])): A.append([(j['owner'].get(s)==i)-(s in j['owner'])/len(j['words']) for s in('style','tempo','mode','chords','tune','air','kit')]+[j['leanShares'][i]-1/len(j['words'])]); b.append(o[0][i]-1/len(j['words']))
c=np.linalg.lstsq(np.array(A,float),np.array(b),rcond=None)[0]; print(f'{"":9} what a slot is worth to it:',dict(zip(('style','tempo','mode','chords','tune','air','kit','lean'),(float(x) for x in c.round(2)))),'sum',round(float(c.sum()),2))
