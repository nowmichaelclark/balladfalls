"""The rulers of lab 152. A track is a list of (loop vector, seconds share); a loop vector is its sound (mean of its stretches) and its notes.
Two kinds: `unmix` (how far a track lies from 'no word' toward each asked word's centre, least squares, no share under 0) and
`votes` (a classifier's posterior over the ten words and none, kept to the asked words, corrected by the confusion it shows on loops it did not learn from)."""
import json,sys,numpy as np,warnings; warnings.filterwarnings('ignore')
from scipy.optimize import nnls; from sklearn.linear_model import LogisticRegression; from sklearn.ensemble import ExtraTreesClassifier; from sklearn.model_selection import cross_val_predict,StratifiedKFold
W=['happy','joyful','merry','glacial','bubbly','adventurous','moonlit','peaceful','heartwarming','mysterious']; IX={w:i for i,w in enumerate(W)}
# the numbers that come from a table of voices (attack, brightness) nearly name the voice that was asked for, so no ruler reads them
NAMES='lift energy warmth room ground edge height bounce tang oddness bpm twelve kit hats kicks tuneRate tuneDur tuneSpan tuneHigh chordSec chordDur chordHigh bassRate bassDur airRate mode warm space wobble swing tuneAtt tuneBri chordAtt chordBri bassAtt airAtt airBri tune air'.split()
KEEP=[i for i,n in enumerate(NAMES) if n[-3:] not in('Att','Bri')]
def load(d,name,sound=True):
    J=[json.loads(l) for l in open(f'{d}/{name}.jsonl')]; N=np.array([j['notes'] for j in J],'float64')[:,KEEP]
    if not sound: return J,np.zeros((len(J),0)),N
    z=np.load(f'{d}/{name}.npz',allow_pickle=True); assert list(z['ids'])==[j['id'] for j in J]; return J,z['X'].astype('float64').mean(1),N
class Ruler:
    def __init__(s,S,N,y,view='both',kind='unmix',shrink=.3,seed=0,ways=None):
        """y: 0..9 a word, 10 no word. ways: a finer label for each loop (a word is then the sum of its ways)"""
        s.view,s.kind=view,kind; X=s.cat(S,N); s.m=X.mean(0); s.sd=X.std(0)+1e-6; Z=s.z(X); s.y=y
        s.C=np.stack([Z[y==k].mean(0) for k in range(11)]); R=Z-s.C[y]; cov=R.T@R/len(R); d=len(cov); cov=(1-shrink)*cov+shrink*np.eye(d)*np.trace(cov)/d; s.L=np.linalg.cholesky(np.linalg.inv(cov)).T
        s.M=(s.L@(s.C[:10]-s.C[10]).T); s.o=s.L@s.C[10]
        if kind=='unmix': s.own=np.ones(10); s.own=np.array([np.mean([s._un(z,[k]).sum() for z in Z[y==k]]) for k in range(10)])
        else:
            mk={'lr':lambda:LogisticRegression(C=.3,max_iter=2000),'trees':lambda:ExtraTreesClassifier(300,min_samples_leaf=2,random_state=seed,n_jobs=2,class_weight='balanced')}
            fine=np.array(y if ways is None else ways); s.of={f:k for f,k in zip(fine,y)}; s.clf=[mk[k]().fit(Z,fine) for k in kind.split('+')]
            s.P=np.zeros((len(y),11))
            for tr,te in StratifiedKFold(5,shuffle=True,random_state=seed).split(Z,y): s.P[te]=np.mean([s._sum(mk[k]().fit(Z[tr],fine[tr]),Z[te]) for k in kind.split('+')],0)
            s.conf=np.stack([s.P[y==k].mean(0) for k in range(11)])
    def _sum(s,c,Z): P=c.predict_proba(Z); return np.stack([P[:,[s.of[f]==k for f in c.classes_]].sum(1) for k in range(11)],1)
    def cat(s,S,N): return S if s.view=='sound' else N if s.view=='notes' else np.hstack([S,N])
    def z(s,X): return np.clip((X-s.m)/s.sd,-5,5)
    def _un(s,z,A): return nnls(s.M[:,A],s.L@z-s.o)[0]
    def post(s,S,N): return np.mean([s._sum(c,s.z(s.cat(S,N))) for c in s.clf],0)
    def read(s,S,N,t,words):
        """one track: S, N rows are its parts, t their share of the time. -> (shares of the asked words, strength)"""
        A=[IX[w] for w in words]; t=np.asarray(t)/np.sum(t)
        if s.kind=='unmix': r=s._un((t[:,None]*s.z(s.cat(S,N))).sum(0),A)/s.own[A]; return (r/r.sum() if r.sum()>1e-9 else np.ones(len(A))/len(A)),r.sum()
        p=(t[:,None]*s.post(S,N)).sum(0); K=A+[10]                                  # the asked words and 'no word'; the rest is noise
        B=s.conf[K][:,:]; w=1/np.sqrt(s.conf.mean(0)+.01); r=nnls(np.vstack([(B*w).T,3*np.ones(len(K))]),np.r_[p*w,3])[0]; a=r[:-1]; return (a/a.sum() if a.sum()>1e-9 else np.ones(len(A))/len(A)),a.sum()
def uneven(a): return len(a)==2 and max(a)>.6 or min(a)<.25
def score(asked,got):
    """err: points off, all splits; err_uneven: on 50/30/20, 60/30/10 and 70/30. On those: top (the largest measures largest), order (all three in order, three-word mixes). lost: a word under a third of its share. slope: points measured for a point asked"""
    e=[np.abs(np.subtract(a,g)).mean()*100 for a,g in zip(asked,got)]; un=[i for i,a in enumerate(asked) if uneven(a)]; top=[np.argmax(got[i])==np.argmax(asked[i]) for i in un]
    od=[all(got[i][p]>got[i][q] for p in range(3) for q in range(3) if asked[i][p]>asked[i][q]) for i in un if len(asked[i])==3]; lost=[g<a/3 for A,G in zip(asked,got) for a,g in zip(A,G)]
    a=np.concatenate([np.array(x)-np.mean(x) for x in asked]); g=np.concatenate([np.array(x)-np.mean(x) for x in got]); return dict(err=np.mean(e),err_uneven=np.mean([e[i] for i in un]),top=100*np.mean(top),order=100*np.mean(od),lost=100*np.mean(lost),slope=(a@g)/(a@a))
def fmt(d): return '  '.join(f'{k} {v:.2f}' if k in('slope','strength') else f'{k} {v:.1f}' for k,v in d.items())
