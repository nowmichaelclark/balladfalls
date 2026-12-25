import json,sys,numpy as np,warnings; warnings.filterwarnings('ignore')
from sklearn.ensemble import RandomForestClassifier as RF; from sklearn.model_selection import cross_val_predict
D=[json.loads(l) for f in sys.argv[1:] for l in open(f)]; X=np.array([d['d'] for d in D]); W=sorted({w for d in D for w in d['words']})
ix=lambda s,w=None,g=None:np.array([i for i,d in enumerate(D) if d['set']==s and (w is None or d['words'][0]==w) and (g is None or d.get('group')==g)],int); N=ix('none')
rf=lambda:RF(150,min_samples_leaf=5,class_weight='balanced',random_state=1,n_jobs=2)
for arm in('today','ways'):
    hit,alone={},{}
    for w in W:
        K=np.r_[ix(arm,w),N]; y=np.r_[np.ones(len(K)-len(N)),np.zeros(len(N))]; s=cross_val_predict(rf(),X[K],y,cv=4,method='predict_proba')[:,1]; line=np.quantile(s[y==0],.8)
        alone[w]=(s[y==1]>line).mean(); hit[w]=rf().fit(X[K],y).predict_proba(X)[:,1]>line
    print(f'== detectors taught by {arm}; alone',{w:round(100*alone[w]) for w in W})
    for g in('mikey','mix3','mix5','mix8'):
        for m in('average','lead','soft','one'):
            I=ix(m,None,g)
            if not len(I): continue
            h=[[hit[w][i] for w in D[i]['words']] for i in I]; n=np.array([sum(x) for x in h]); k=len(h[0]); p=np.mean(sum(h,[])); u=np.mean([hit[w][i] for i in I for w in W if w not in D[i]['words']]); a=np.mean([alone[w] for i in I for w in D[i]['words']])
            used=''
            if m!='average': used='  lead word heard %d%%, the others %d%%'%(100*np.mean([hit[D[i]['by'][0]][i] for i in I]),100*np.mean([hit[w][i] for i in I for w in D[i]['words'] if w!=D[i]['by'][0]]))
            if m=='lead': used+='  words that got a part: heard %d%%, left out: %s'%(100*np.mean([hit[w][i] for i in I for w in D[i]['by']]),'-' if all(len(D[i]['by'])==k for i in I) else '%d%%'%(100*np.mean([hit[w][i] for i in I for w in D[i]['words'] if w not in D[i]['by']])))
            print(f'  {g:6}{m:8} picked heard {100*p:.0f}%, not picked {100*u:.0f}%, carried {k*(p-.2)/(a-.2):.2f} words; loops with 0,1,2,3+',[round(100*np.mean(n==j)) for j in(0,1,2)],round(100*np.mean(n>=3)),'; 2 or more',round(100*np.mean(n>=2)),used)
    n0=np.array([[hit[w][i] for w in W] for i in N]); print('  no word at all: a random three gives 2 or more',round(100*np.mean([(n0[:,np.random.default_rng(t).permutation(10)[:3]].sum(1)>=2).mean() for t in range(40)])))
