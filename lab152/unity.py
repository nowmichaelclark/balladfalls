"""python unity.py DIR TRACKS... : is the measure of "one piece" fair? The distance between two stretches (the sound's 46 traits, as measure.py), on known cases. 1 = the first and the last part of two different tracks."""
import sys,json; from measure import *
from scipy.spatial.distance import cdist
def dist(A,B): return np.linalg.norm(A-B,axis=1)
X=np.nan_to_num(np.load(f'{D}/teach2.npz')['X'].astype(float)); J,S2,_=load(D,'teach2'); WY=json.load(open(f'{D}/ways.json')); I=[i for i,j in enumerate(J) if j['set']=='both']; wd={i:J[i]['word'] for i in I}; wy={i:next(n for q,n in WY[J[i]['word']].items() if q in J[i]['request']) for i in I}
F,SF,_=load(D,'final2'); T=tracks(F); Z=zz(SF); FARR=np.mean([np.linalg.norm(Z[a[0]]-Z[b[-1]]) for a in T[:80] for b in T[:80] if a is not b]); g=np.random.default_rng(5); q=zz(S2); n=X.shape[1]; print('windows a loop',n,'; one unit is',round(FARR,2))
def say(name,d): d=np.asarray(d)/FARR; print(f'{name:66} {d.mean():.2f}  (middle half {np.quantile(d,.25):.2f} to {np.quantile(d,.75):.2f})')
if __name__=='__main__':
    say('one loop, its first half against its second half',dist(zz(X[I][:,:n//2].mean(1)),zz(X[I][:,n//2:].mean(1))))
    say('one loop heard twice in a track (home, visit, home)',[np.linalg.norm(Z[a]-Z[b]) for ix in T for k,a in enumerate(ix) for b in ix[k+1:] if F[a]['word']==F[b]['word']])
    P=[(a,b) for a in I for b in g.choice(I,60) if a!=b]; dd=lambda f:[np.linalg.norm(q[a]-q[b]) for a,b in P if f(a,b)]
    say('two loops of one way, two seeds',dd(lambda a,b:wd[a]==wd[b] and wy[a]==wy[b])); say('two loops of one word, two ways',dd(lambda a,b:wd[a]==wd[b] and wy[a]!=wy[b])); say('two loops of two words',dd(lambda a,b:wd[a]!=wd[b]))
    say('two loops with no word',pdist(zz(S2[[i for i,j in enumerate(J) if j['set']=='none']])))
    GR=dict(tone=list(range(0,18))+[23,24,25,26],motion=list(range(18,23))+list(range(27,42)),harmony=[42,43,44,45])
    for nm in sys.argv[2:]:
        G,SG,_=load(D,nm); Zg=zz(SG); say(f'{nm}: a part and its neighbor',[np.linalg.norm(Zg[a]-Zg[b]) for ix in tracks(G) for a,b in zip(ix,ix[1:])])
        P=[(a,b) for ix in tracks(G) for a,b in zip(ix,ix[1:])]; print('    by kind of trait:',', '.join(f"{k} {np.mean([np.linalg.norm(Zg[a][c]-Zg[b][c]) for a,b in P])/np.mean([np.linalg.norm(Z[a[0]][c]-Z[b[-1]][c]) for a in T[:80] for b in T[:80] if a is not b]):.2f}" for k,c in GR.items()))
