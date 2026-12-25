"""python hear.py JOBS.jsonl OUT.npz DLRENDER [workers] : render each job, hear three stretches of 8 s after the first 8 s.
A job: {id, seed, request} plays 32 s at 24 kHz (the core plays alike at every rate). Or {id, wav: path} for a track that was made elsewhere (all of it from `skip` s on is heard, in stretches of 8 s).
OUT holds X (job, stretch, measure), names, ids. The WAVs are not kept."""
import sys,json,os,subprocess,tempfile,numpy as np,soundfile as sf; from multiprocessing import Pool; from scipy.signal import resample_poly
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from ears import ears,SR
WIN=8; BIN=sys.argv[3]
def one(l):
    j=json.loads(l)
    if 'wav' in j: y,sr=sf.read(j['wav'],dtype='float32',always_2d=True); y=y[int(j.get('skip',0)*sr):]; k=len(y)//(WIN*sr)
    else:
        w=tempfile.mktemp('.wav',dir=os.environ.get('TMPD','/tmp')); r=subprocess.run([BIN,'--seed',str(j['seed']),'--request',j['request'],'--seconds','32','--rate','24000','--stereo','--wav',w],capture_output=True,text=True)
        if r.returncode: return j['id'],r.stderr[:200],None
        y,sr=sf.read(w,dtype='float32',always_2d=True); os.unlink(w); y=y[8*sr:]; k=3
    if min(np.abs(y[i*WIN*sr:(i+1)*WIN*sr]).max() for i in range(k))<1e-4: print('8 s of silence in',j['id'],j.get('request'),j.get('seed'),flush=True)
    y=y if sr==SR else resample_poly(y,SR,sr,axis=0); fs=[ears(y[i*WIN*SR:(i+1)*WIN*SR]) for i in range(k)]
    return j['id'],list(fs[0]),np.array([list(f.values()) for f in fs],'float32')
if __name__=='__main__':
    L=open(sys.argv[1]).read().strip().split('\n'); ids,X,names=[],[],None
    with Pool(int(sys.argv[4]) if len(sys.argv)>4 else 4) as p:
        for i,n,x in p.imap(one,L,chunksize=4):
            if x is None: print('FAIL',i,n,flush=True); continue
            ids.append(i); names=n; X.append(x)
    X=np.nan_to_num(np.stack(X)) if len({x.shape for x in X})==1 else np.array([np.nan_to_num(x) for x in X],object)
    np.savez_compressed(sys.argv[2],X=X,ids=np.array(ids),names=names); print('heard',len(ids),'of',len(L))
