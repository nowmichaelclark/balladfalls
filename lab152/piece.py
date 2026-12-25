"""python piece.py DIR DLRENDER(lab) NAME[,NAME] [tracks] : is a track one piece? For `today-long` it plays the app's own long pieces (no word asked) and cuts them where a track's sections would be.
near: how far two sections side by side are apart, over sections of different tracks (the sound measures). step: the change of level over a join, dB. hole: the quietest half second within 2 s of a join against the track's own level, dB.
pulse: tempo ratio between neighbors off the grid 1, 2, 1/2. low: energy under 120 Hz, dB of the whole."""
import sys,json,os,subprocess,tempfile,numpy as np,soundfile as sf; from multiprocessing import Pool
sys.path.insert(0,sys.path[0]); from ears import ears,SR
D,BIN,names=sys.argv[1:4]; K=int(sys.argv[4]) if len(sys.argv)>4 else 40
def half(m): c=np.r_[0,np.cumsum(m.astype('float64')**2)]; i=np.arange(0,len(m),SR//20); w=SR//4; return (c[np.minimum(i+w,len(m))]-c[np.maximum(i-w,0)])/(SR//2)
def play(g):
    w=tempfile.mktemp('.wav',dir=D); a=[BIN,'--seed',str(g[0]['seed']),'--request',g[0]['request'],'--seconds',f"{sum(j['t'] for j in g)+.2:.2f}",'--rate',str(SR),'--stereo','--wav',w]
    for j in g[1:]:
        if j.get('request'): a+=['--then',f"{j['at']}:{j['seed']}:{j['request']}"]
    subprocess.run(a,capture_output=True,check=True); y,_=sf.read(w,dtype='float32',always_2d=True); os.unlink(w); return y
def one(g):
    y=play(g); m=y.mean(1); c=np.cumsum([0]+[j['t'] for j in g]); X=[]
    for a,b in zip(c,c[1:]): a,b=max(a,4)*SR,b*SR; n=max(1,round((b-a)/SR/8)); e=np.linspace(a,b,n+1).astype(int); X.append(np.nan_to_num(np.mean([list(ears(y[p:q]).values()) for p,q in zip(e,e[1:])],0)))
    r=np.sqrt(half(m)+1e-12); db=20*np.log10(r); at=lambda t:int(t*20); lev=20*np.log10(np.sqrt(np.mean(m[4*SR:]**2))+1e-9)
    st=[10*np.log10(np.mean(m[int((t+.5)*SR):int((t+8)*SR)]**2)+1e-12)-10*np.log10(np.mean(m[int((t-8)*SR):int(t*SR)]**2)+1e-12) for t in c[1:-1]]; ho=[db[at(t-2):at(t+2)].min()-lev for t in c[1:-1]]; return np.array(X),st,ho
if __name__=='__main__':
    T=np.load(f'{D}/teach.npz'); J=[json.loads(l) for l in open(f'{D}/teach.jsonl')]; N=np.nan_to_num(T['X'].astype('float64').mean(1))[[i for i,j in enumerate(J) if j['set']=='none']]; m,sd=N.mean(0),N.std(0)+1e-6
    for name in names.split(','):
        if name=='today-long':
            g=np.random.default_rng(7); G=[[dict(seed=int(s),request='bars=endless,breathTempo=today' if k==0 else None,t=t) for k,t in enumerate((38,45,38,30))] for s in g.integers(1,2**31,K)]
        else: d={}; [d.setdefault(j['mix'],[]).append(j) for j in map(json.loads,open(f'{D}/{name}.jsonl'))]; G=[v for v in d.values() if len(v)>1][:K]
        with Pool(4) as p: R=p.map(one,G,chunksize=1)
        Z=[np.clip((x-m)/sd,-5,5) for x,_,_ in R]; near=np.mean([np.linalg.norm(z[i]-z[i+1]) for z in Z for i in range(len(z)-1)]); far=np.mean([np.linalg.norm(a[0]-b[-1]) for i,a in enumerate(Z) for j,b in enumerate(Z) if i!=j])
        st=np.abs(np.concatenate([r[1] for r in R])); ho=np.concatenate([r[2] for r in R]); off=[min(abs(np.log2(a/b)-k) for k in(-1,0,1)) for g in G for a,b in zip([j['notes'][10] for j in g] if 'notes' in g[0] else [],[j['notes'][10] for j in g][1:] if 'notes' in g[0] else []) for a,b in [(2**a,2**b)]]
        print(f"{name:12} {len(G)} tracks: near {near/far:.2f}; step over a join {np.median(st):.1f} dB (worst tenth {np.quantile(st,.9):.1f}); hole {np.median(ho):.1f} dB (worst tenth {np.quantile(ho,.1):.1f}); off the pulse {100*np.mean(np.array(off)>.03) if off else 0:.0f}%; low {10*np.mean([z[:,0].mean() for z,_,_ in R]):.2f} dB")
