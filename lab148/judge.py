"""python judge.py JOBS.jsonl HEARD : the judges of PLAN.md on what the loops sound like."""
import sys,json,os,itertools,warnings,numpy as np; warnings.filterwarnings('ignore')
from sklearn.linear_model import LogisticRegression; from sklearn.preprocessing import StandardScaler; from sklearn.decomposition import PCA
from sklearn.pipeline import make_pipeline; from sklearn.model_selection import StratifiedKFold,cross_val_predict; from sklearn.metrics import roc_auc_score
J=[json.loads(l) for l in open(sys.argv[1])]; H=sys.argv[2]; D=[]
for j in J:
    f=f"{H}/{j['id']}.npz"
    if os.path.exists(f):
        z=np.load(f); j['ears']=z['ears']; j['emb']=z['emb'].mean(0); D.append(j)
print('loops heard',len(D)); W=['happy','joyful','merry','glacial','bubbly','adventurous','moonlit','peaceful','heartwarming','mysterious']
NEAR=dict(happy=['joyful','merry'],joyful=['merry','happy'],merry=['joyful','happy'],glacial=['moonlit','peaceful'],bubbly=['happy','joyful'],adventurous=['merry','joyful'],moonlit=['glacial','peaceful'],peaceful=['heartwarming','moonlit'],heartwarming=['peaceful','happy'],mysterious=['glacial','moonlit'])
# one description of a sound: the 21 ear measures, and 30 directions of the embedding, each half of the weight
E=np.stack([d['ears'] for d in D]); M=np.stack([d['emb'] for d in D]); none=np.array([d['set']=='none' for d in D])
sc=StandardScaler().fit(E[none]); pc=PCA(30,random_state=0).fit(M); P=pc.transform(M)
X=np.hstack([np.nan_to_num(sc.transform(E)).clip(-6,6)/np.sqrt(E.shape[1]),P/np.sqrt((P[none]**2).sum(1).mean())])
def idx(s,w=None,g=None): return np.array([i for i,d in enumerate(D) if d['set']==s and (w is None or d['words'][0]==w) and (g is None or d.get('group')==g)],int)
clf=lambda:make_pipeline(StandardScaler(),LogisticRegression(C=.05,max_iter=2000,class_weight='balanced'))
cv=StratifiedKFold(4,shuffle=True,random_state=1); se=lambda p,n:100*np.sqrt(p*(1-p)/n)
none_i=idx('none'); out={}
def pdist(A): return np.sqrt(((A[:,None]-A[None])**2).sum(-1))[np.triu_indices(len(A),1)].mean()
base=pdist(X[none_i])
for arm in os.environ.get('ARMS','').split():
    I=idx(arm)
    if len(I)<150: continue
    y=np.array([W.index(D[i]['words'][0]) for i in I]); p=cross_val_predict(clf(),X[I],y,cv=cv); ok=(p==y)
    print(f'\n== {arm}: {len(I)} loops. 1 naming, of ten: {100*ok.mean():.0f}% (se {se(ok.mean(),len(I)):.1f})',{w:round(100*ok[y==k].mean()) for k,w in enumerate(W)})
    a=[]
    for w in W:
        for v in NEAR[w]:
            K=I[(y==W.index(w))|(y==W.index(v))]; yy=np.array([D[i]['words'][0]==w for i in K]); a.append((w,v,roc_auc_score(yy,cross_val_predict(clf(),X[K],yy,cv=cv,method='decision_function'))))
    print('  against its two neighbors',round(100*np.mean([x[2] for x in a])),{f'{w}/{v}':round(100*s) for w,v,s in a})
    print('  5 variety',{w:round(pdist(X[I[y==k]])/base,2) for k,w in enumerate(W)},'mean',round(np.mean([pdist(X[I[y==k]])/base for k in range(10)]),2))
    if arm!='today' and len(idx('today'))>300:
        T=idx('today'); m=clf().fit(X[T],[W.index(D[i]['words'][0]) for i in T]); q=m.predict(X[I]); print(f'  3 taught by today: {100*(q==y).mean():.0f}%',{w:round(100*(q==y)[y==k].mean()) for k,w in enumerate(W)})
    if arm in('ways','both'):
        way=np.array([D[i]['way'] for i in I]); names=[(w,x) for w in W for x in sorted(set(way[y==W.index(w)]))]
        def lowo(assign):
            """learn without one way, then name it"""
            yy=np.array([assign[x] for x in way]); r={}
            for x in assign:
                t=way!=x; r[x]=(clf().fit(X[I][t],yy[t]).predict(X[I][~t])==assign[x]).mean()
            return r
        real={x:W.index(w) for w,x in names}; r=lowo(real); print(f'  2 a way left out is named as its word: {100*np.mean(list(r.values())):.0f}%'); print('   ',{x:round(100*v) for x,v in r.items()})
        rng=np.random.default_rng(5); C1,C2=[],[]
        for t in range(12):
            q=rng.permutation(list(real.values())); fake=dict(zip(real,q)); yy=np.array([fake[x] for x in way]); C1.append((cross_val_predict(clf(),X[I],yy,cv=cv)==yy).mean()); C2.append(np.mean(list(lowo(fake).values())))
        print(f'  CONTROL, ways dealt to random words: naming {100*np.mean(C1):.0f}% ({100*min(C1):.0f} to {100*max(C1):.0f}); a way left out {100*np.mean(C2):.0f}% ({100*min(C2):.0f} to {100*max(C2):.0f})')
if os.environ.get('CLAPLIB'):
    sys.path.insert(0,os.environ['CLAPLIB']); import claplib as c; m,p=c.load(4)
    te=np.stack([c.text(m,p,[t.format(w) for w in W]) for t in ["this is {} music","a {} song","the music sounds {}"]]).mean(0); S=M@te.T; S=(S-S[none_i].mean(0))/S[none_i].std(0)
    print('\n== 6 NO VOTE: the model, own word over no-word loops (in its spreads), and own word less the two neighbors')
    for arm in ('today','leans','ways','both'):
        I=idx(arm)
        if len(I): own=np.array([S[i,W.index(D[i]['words'][0])] for i in I]); nb=np.array([np.mean([S[i,W.index(v)] for v in NEAR[D[i]['words'][0]]]) for i in I]); print(' ',arm,round(own.mean(),2),round((own-nb).mean(),2),{w:round((own-nb)[[D[i]['words'][0]==w for i in I]].mean(),2) for w in W},'named',round(100*np.mean([S[i].argmax()==W.index(D[i]['words'][0]) for i in I])))
if not os.environ.get('MIX'): sys.exit()
print('\n== mixes. Presence: a detector for each word against no word, at the line that 20% of no-word loops pass')
def detectors(arm):
    d={}
    for w in W:
        K=np.concatenate([np.concatenate([idx(a,w) for a in arm.split('+')]),none_i]); yy=np.r_[np.ones(len(K)-len(none_i)),np.zeros(len(none_i))]; s=cross_val_predict(clf(),X[K],yy,cv=cv,method='decision_function'); line=np.quantile(s[yy==0],.8); d[w]=(clf().fit(X[K],yy),line,(s[yy==1]>line).mean())
    return d
for arm in('today','ways','today+ways+both'):
    det=detectors(arm); print(f'-- detectors taught by {arm}; a word alone is heard in',{w:round(100*det[w][2]) for w in W}); hit={w:det[w][0].decision_function(X)>det[w][1] for w in W}
    for meth in('average','lead'):
        for g in('mikey','mix3','mix5','mix8'):
            I=idx(meth,None,g)
            if not len(I): continue
            h=[[hit[w][i] for w in D[i]['words']] for i in I]; u=[[hit[w][i] for w in W if w not in D[i]['words']] for i in I]
            n=np.array([sum(x) for x in h]); lo=np.mean(sum(u,[])); k=len(h[0]); ph=np.mean(sum(h,[])); al=np.mean([det[w][2] for i in I for w in D[i]['words']]); car=k*(ph-.2)/(al-.2); L=''
            if meth=='lead': f=[next(iter(D[i]['by'])) for i in I]; oth=[hit[w][i] for i,x in zip(I,f) for w in D[i]['by'] if w!=x]; L=f'lead word {100*np.mean([hit[x][i] for i,x in zip(I,f)]):.0f}%, colors {100*np.mean(oth):.0f}% (n {len(oth)})'
            print(f'  {meth:8}{g:6} picked words heard {100*np.mean(sum(h,[])):.0f}%, words not picked {100*lo:.0f}%; carried {car:.2f}; loops with 0,1,2,3+ words',[round(100*np.mean(n==k)) for k in(0,1,2)],round(100*np.mean(n>=3)),({w:round(100*hit[w][I].mean()) for w in D[I[0]]['words']} if g=='mikey' else ''),L)
    T=idx('turns')
    for g in('mix3','mix5','mix8'):
        I=[i for i in T if D[i]['group']==g]
        if not I: continue
        own=np.mean([hit[D[i]['word']][i] for i in I]); pcs={}; [pcs.setdefault(D[i]['piece'],[]).append(i) for i in I]
        n=[sum(hit[D[i]['word']][i] for i in v) for v in pcs.values()]; near=np.mean([np.linalg.norm(X[a]-X[b]) for v in pcs.values() for a,b in zip(v,v[1:])]); rnd=np.mean([np.linalg.norm(X[a]-X[b]) for a in I for b in I if D[a]['piece']!=D[b]['piece']])
        print(f'  turns   {g:6} its own word heard in a section {100*own:.0f}%; words over the whole piece {np.mean(n):.1f}; two sections side by side are {near/rnd:.2f} as far apart as two of different pieces')
