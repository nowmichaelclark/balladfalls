"""python hear-tracks.py JOBS.jsonl OUT.npz DLRENDER(lab) [workers] [cross seconds] : tracks of sections, each rendered once as one piece by the core (dlrender --then).
Each job is a section: OUT has its sound (the mean of its stretches of about 8 s; the first 4 s of a track are left out). The sections' real times are written back to JOBS (`t`, `from`)."""
import sys,json,os,subprocess,tempfile,numpy as np,soundfile as sf; from multiprocessing import Pool
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from ears import ears,SR
BIN=sys.argv[3]; CROSS=sys.argv[5] if len(sys.argv)>5 else '1'
def one(g):
    w=tempfile.mktemp('.wav',dir=os.environ.get('TMPD','/tmp')); total=sum(j['t'] for j in g)+.2; a=[BIN,'--seed',str(g[0]['seed']),'--request',g[0]['request'],'--seconds',f'{total:.2f}','--rate',str(SR),'--stereo','--cross',CROSS,'--wav',w]
    for j in g[1:]: a+=['--then',f"{j['at']}:{j['seed']}:{j['request']}"]
    r=subprocess.run(a,capture_output=True,text=True)
    if r.returncode: return None,r.stderr[:300]
    L=[float(l.split()[-1]) for l in r.stdout.split('\n') if l.startswith('loop at')]; y,_=sf.read(w,dtype='float32',always_2d=True); os.unlink(w)
    if len(L)!=len(g): return None,f'{len(L)} loops of {len(g)}'
    L.append(len(y)/SR); X,T=[],[]
    for k in range(len(g)):
        a,b=(max(L[k],4) if k==0 else L[k]+.5),L[k+1]; n=max(1,round((b-a)/8)); e=np.linspace(a*SR,b*SR,n+1).astype(int); f=[ears(y[p:q]) for p,q in zip(e,e[1:]) if q-p>2*SR]
        if not f: f=[ears(y[int(L[k]*SR):int(L[k+1]*SR)])]
        X.append(np.mean([list(z.values()) for z in f],0)); T.append((L[k],L[k+1]-L[k]))
    return X,(T,list(f[0]))
if __name__=='__main__':
    J=[json.loads(l) for l in open(sys.argv[1])]; G={}; [G.setdefault(j['mix'],[]).append(j) for j in J]; bad=set(); X={}
    with Pool(int(sys.argv[4]) if len(sys.argv)>4 else 4) as p:
        for m,(x,t) in zip(G,p.imap(one,G.values(),chunksize=2)):
            if x is None: print('FAIL',m,t,flush=True); bad.add(m); continue
            for j,v,(a,d) in zip(G[m],x,t[0]): j['from'],j['t']=round(a,3),round(d,3); X[j['id']]=v; names=t[1]
    J=[j for j in J if j['mix'] not in bad]; open(sys.argv[1],'w').write('\n'.join(json.dumps(j) for j in J)+'\n')
    np.savez_compressed(sys.argv[2],X=np.nan_to_num(np.stack([X[j['id']] for j in J])).astype('float32')[:,None],ids=np.array([j['id'] for j in J]),names=names); print('heard',len(G)-len(bad),'tracks of',len(G))
