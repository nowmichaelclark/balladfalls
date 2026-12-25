"""python hear-tracks.py JOBS.jsonl OUT.npz DLRENDER(lab) [workers] [cross seconds] : tracks of sections, each rendered once as one piece by the core (dlrender --then).
Each job is a section: OUT has its sound (the mean of its stretches of about 8 s; the first 4 s of a track are left out). The sections' real times are written back to JOBS (`t`, `from`)."""
import sys,json,os,subprocess,tempfile,numpy as np,soundfile as sf; from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from ears import ears,SR
BIN=sys.argv[3]; CROSS=sys.argv[5] if len(sys.argv)>5 else '1'
def weigh(y):
    """the loudness meter's weighting (BS.1770), for any rate"""
    from scipy.signal import lfilter
    f0,G,Q=1681.974450955533,3.999843853973347,.7071752369554196; K=np.tan(np.pi*f0/SR); Vh=10**(G/20); Vb=Vh**.4996667741545416; a0=1+K/Q+K*K; b=[(Vh+Vb*K/Q+K*K)/a0,2*(K*K-Vh)/a0,(Vh-Vb*K/Q+K*K)/a0]; a=[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0]; y=lfilter(b,a,y,axis=0)
    f0,Q=38.13547087602444,.5003270373238773; K=np.tan(np.pi*f0/SR); a0=1+K/Q+K*K; return lfilter([1,-2,1],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0],y,axis=0)
def half(m): c=np.r_[0,np.cumsum(m.astype('float64')**2)]; i=np.arange(0,len(m),SR//20); w=SR//4; return (c[np.minimum(i+w,len(m))]-c[np.maximum(i-w,0)])/(SR//2)   # the mean square of the half second around each twentieth
def one(g):
    w=tempfile.mktemp('.wav',dir=os.environ.get('TMPD','/tmp')); total=sum(j['t'] for j in g)+.2; a=[BIN,'--seed',str(g[0]['seed']),'--request',g[0]['request'],'--seconds',f'{total:.2f}','--rate',str(SR),'--stereo','--cross',CROSS,'--wav',w]+(['--ahead'] if os.environ.get('AHEAD') else [])
    for j in g[1:]: a+=['--then',f"{j['at']}:{j['seed']}:{j['request']}"]
    r=subprocess.run(a,capture_output=True,text=True)
    if r.returncode: return None,r.stderr[:300]
    L=[float(l.split()[-1]) for l in r.stdout.split('\n') if l.startswith('loop at')]; y,_=sf.read(w,dtype='float32',always_2d=True); os.unlink(w)
    if len(L)!=len(g): return None,f'{len(L)} loops of {len(g)}'
    L.append(len(y)/SR); X,T=[],[]
    if min(b-a for a,b in zip(L,L[1:]))<2: return None,'a part under 2 s: planned '+str([j['t'] for j in g])+' starts '+str(L)
    for k in range(len(g)):
        a,b=(max(L[k],4) if k==0 else L[k]+.5),L[k+1]; n=max(1,round((b-a)/8)); e=np.linspace(a*SR,b*SR,n+1).astype(int); f=[ears(y[p:q]) for p,q in zip(e,e[1:]) if q-p>2*SR]
        if not f: f=[ears(y[int(L[k]*SR):int(L[k+1]*SR)])]
        X.append(np.mean([list(z.values()) for z in f],0)); T.append((L[k],L[k+1]-L[k]))
    m=y.mean(1); r=20*np.log10(np.sqrt(half(m)+1e-12)); lev=20*np.log10(np.sqrt(np.mean(m[4*SR:]**2))+1e-9); db=lambda a,b:10*np.log10(np.mean(m[int(a*SR):int(b*SR)]**2)+1e-12)
    k=(weigh(y)**2).sum(1); lk=lambda a,b:10*np.log10(np.mean(k[int(a*SR):int(b*SR)])+1e-12)
    JO=[(np.nan,)*3]+[(db(t+.5,t+8)-db(t-8,t),r[int((t-2)*20):int((t+2)*20)].min()-lev,lk(t+1,min(t+16,len(k)/SR))-lk(max(t-16,2),t)) for t in L[1:-1]]   # each join: the change of level, and the quietest half second near it against the track
    return X,(T,list(f[0]),JO)
if __name__=='__main__':
    J=[json.loads(l) for l in open(sys.argv[1])]; G={}; [G.setdefault(j['mix'],[]).append(j) for j in J]; bad=set(); X={}; Q={}
    with Pool(int(sys.argv[4]) if len(sys.argv)>4 else 4) as p:
        for m,(x,t) in zip(G,p.imap(one,G.values(),chunksize=2)):
            if x is None: print('FAIL',m,t,flush=True); bad.add(m); continue
            for j,v,(a,d),q in zip(G[m],x,t[0],t[2]): Q[j['id']]=q; j['from'],j['t']=round(a,3),round(d,3); X[j['id']]=v; names=t[1]
    J=[j for j in J if j['mix'] not in bad]; open(sys.argv[1],'w').write('\n'.join(json.dumps(j) for j in J)+'\n')
    np.savez_compressed(sys.argv[2],X=np.nan_to_num(np.stack([X[j['id']] for j in J])).astype('float32')[:,None],joins=np.array([Q[j['id']] for j in J]),ids=np.array([j['id'] for j in J]),names=names); print('heard',len(G)-len(bad),'tracks of',len(G))
