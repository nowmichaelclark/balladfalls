"""python hear.py JOBS.jsonl OUTDIR DLRENDER K/N : render, measure by ear, embed. One worker of N; resumes."""
import sys,json,os,subprocess,numpy as np,librosa
sys.path.insert(0,os.environ['CLAPLIB']); import claplib,torch
jobs,out,binr,part=sys.argv[1:]; k,n=map(int,part.split('/')); os.makedirs(out,exist_ok=True)
SR=22050; m,p=claplib.load(1)
def ears(st):
    """The definitions of tools/ears/analyze.py, with an STFT chroma and no harmonic split (that one takes 15 s a loop)."""
    y=st.mean(1); f={}
    S=np.abs(librosa.stft(y,n_fft=4096,hop_length=1024))**2; fr=librosa.fft_frequencies(sr=SR,n_fft=4096); e=S.sum(0); loud=e>np.percentile(e,20)
    sp=S[:,loud].sum(1); tot=sp.sum()
    for nm,(lo,hi) in dict(sub=(0,120),low=(120,500),mid=(500,2000),pres=(2000,5000),air=(5000,SR/2)).items(): f[nm]=float(np.log10(1e-6+sp[(fr>=lo)&(fr<hi)].sum()/tot))
    c=(fr[:,None]*S).sum(0)/np.maximum(S.sum(0),1e-12); f['centroid']=float(np.log2(np.median(c[loud])))
    oc=np.log2(np.maximum(c[loud],20)); f['bright_spread']=float(np.percentile(oc,90)-np.percentile(oc,10))
    f['width']=float(10*np.log10(np.mean((st[:,0]-st[:,1])**2)/np.mean((st[:,0]+st[:,1])**2)+1e-6))
    f['crest']=float(20*np.log10(np.abs(y).max()/np.sqrt(np.mean(y**2)))); rms=librosa.feature.rms(y=y,frame_length=2048,hop_length=512)[0]; r=20*np.log10(np.maximum(rms,1e-6))
    f['level_spread']=float(np.percentile(r,90)-np.percentile(r,10)); f['fall']=float(np.percentile(np.diff(r),20)); f['rise']=float(np.percentile(np.diff(r),98))
    env=librosa.onset.onset_strength(y=y,sr=SR,hop_length=512); on=librosa.onset.onset_detect(onset_envelope=env,sr=SR,hop_length=512); f['onsets']=float(np.log1p(len(on)/(len(y)/SR)))
    ac=librosa.autocorrelate(env-env.mean(),max_size=int(4*SR/512)); ac=ac/max(ac[0],1e-9); lo=int(.25*SR/512); f['pulse']=float(ac[lo:].max()); f['pulse_lag']=float(np.log2((lo+ac[lo:].argmax())*512/SR))
    ch=librosa.feature.chroma_stft(S=S,sr=SR,n_fft=4096,hop_length=1024); cn=ch/np.maximum(ch.max(0,keepdims=True),1e-9); f['classes']=float((cn>.5).sum(0)[loud].mean())
    k2=int(2*SR/1024); g=ch.shape[1]//k2; seg=ch[:,:g*k2].reshape(12,g,k2).mean(2); seg/=np.maximum(np.linalg.norm(seg,axis=0,keepdims=True),1e-9); f['harmony_move']=float(1-(seg[:,1:]*seg[:,:-1]).sum(0).mean())
    M=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); m_=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]); cm=ch.mean(1)
    a=max(np.corrcoef(np.roll(M,i),cm)[0,1] for i in range(12)); b=max(np.corrcoef(np.roll(m_,i),cm)[0,1] for i in range(12)); f['major_lean']=float(a-b); f['key_clear']=float(max(a,b))
    return f
import soundfile as sf
for i,l in enumerate(open(jobs)):
    if i%n!=k: continue
    j=json.loads(l); o=f"{out}/{j['id']}.npz"
    if os.path.exists(o): continue
    w=f"{out}/tmp{k}.wav"; r=subprocess.run([binr,'--seed',str(j['seed']),'--request',j['request'],'--seconds','38','--rate','48000','--stereo','--wav',w],capture_output=True,text=True)
    if r.returncode: print('FAIL',j['id'],r.stderr[:200],flush=True); continue
    y,_=sf.read(w,dtype='float32'); y=y[8*48000:]                      # the first 8 s (the layers come in) are left out
    E=claplib.audio(m,p,[y[a*480000:(a+1)*480000].mean(1) for a in range(3)])
    st=librosa.resample(y.T,orig_sr=48000,target_sr=SR,res_type='soxr_mq').T
    f=ears(st); np.savez(o,emb=E,ears=np.array(list(f.values()),'float32'),names=list(f))
    print(j['id'],flush=True)
