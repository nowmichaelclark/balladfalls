"""The sound of a stretch as numbers. ears(st, sr): st is frames x 2. Follows tools/ears/analyze.py's definitions where it has them."""
import numpy as np
SR=24000; N=2048; H=512; W=np.hanning(N).astype('float32'); F=np.fft.rfftfreq(N,1/SR)
def _mel(n=26,lo=40,hi=10500):
    m=lambda f:2595*np.log10(1+f/700); e=700*(10**(np.linspace(m(lo),m(hi),n+2)/2595)-1); M=np.zeros((n,len(F)),'float32')
    for i in range(n): M[i]=np.clip(np.minimum((F-e[i])/(e[i+1]-e[i]),(e[i+2]-F)/(e[i+2]-e[i+1])),0,None); M[i]/=max(M[i].sum(),1e-9)
    return M
MEL=_mel(); BANDS=dict(sub=(20,120),low=(120,500),mid=(500,2000),pres=(2000,5000),air=(5000,11025)); PC=np.round(12*np.log2(np.maximum(F,1)/261.63)).astype(int)%12; CH=(F>100)&(F<2500)
KM=np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); Km=np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
def spec(y):
    n=1+(len(y)-N)//H; i=np.arange(N)[None]+H*np.arange(n)[:,None]; return np.abs(np.fft.rfft(y[i]*W,axis=1)).astype('float32')**2
def ears(st):
    y=st.mean(1); f={}; S=spec(y); e=S.sum(1)+1e-12; loud=e>=np.percentile(e,20); sp=S[loud].sum(0); tot=sp.sum()+1e-12
    for k,(a,b) in BANDS.items(): f[k]=np.log10(1e-6+sp[(F>=a)&(F<b)].sum()/tot)
    M=np.log10(S@MEL.T+1e-9); mm=M[loud].mean(0); mm=mm-mm.mean(); ms=M[loud].std(0)
    from scipy.fft import dct
    for i,v in enumerate(dct(mm,norm='ortho')[1:14]): f[f'shape{i}']=v
    for i,v in enumerate(dct(ms,norm='ortho')[:5]): f[f'move{i}']=v
    c=(S@F)/e; oc=np.log2(np.maximum(c[loud],20)); f['centroid']=np.median(oc); f['bright_spread']=np.percentile(oc,90)-np.percentile(oc,10)
    f['flat']=np.mean(np.log10(S[loud][:,5:]+1e-9).mean(1)-np.log10(S[loud][:,5:].mean(1)+1e-9))
    f['width']=10*np.log10(np.mean((st[:,0]-st[:,1])**2)/(np.mean((st[:,0]+st[:,1])**2)+1e-12)+1e-6); rms=np.sqrt(np.mean(y**2)+1e-12); f['crest']=20*np.log10(np.abs(y).max()/rms+1e-9)
    r=10*np.log10(e); f['level_spread']=np.percentile(r,90)-np.percentile(r,10); d=np.diff(r); f['fall']=np.percentile(d,20); f['rise']=np.percentile(d,98)
    fl=np.maximum(np.diff(M,axis=0),0); on=fl.mean(1); lo=fl[:,:6].mean(1); hi=fl[:,18:].mean(1); th=on.mean()+on.std(); pk=(on[1:-1]>on[:-2])&(on[1:-1]>=on[2:])&(on[1:-1]>th); sec=len(y)/SR
    f['onsets']=np.log1p(pk.sum()/sec); f['flux']=np.log10(on.mean()+1e-6); f['flux_lo']=np.log10(lo.mean()+1e-6); f['flux_hi']=np.log10(hi.mean()+1e-6)
    a=on-on.mean(); A=np.abs(np.fft.rfft(a*np.hanning(len(a)),4096))**2; q=np.fft.rfftfreq(4096,H/SR); t=A[(q>.3)&(q<16)].sum()+1e-12
    for k,(x,z) in dict(p1=(.3,1),p2=(1,2),p4=(2,4),p8=(4,8),p16=(8,16)).items(): f[k]=np.log10(1e-3+A[(q>=x)&(q<z)].sum()/t)
    ac=np.fft.irfft(np.abs(np.fft.rfft(a,2*len(a)))**2)[:len(a)]; ac/=ac[0]+1e-12; L=int(.25*SR/H); U=min(int(3*SR/H),len(ac)); f['pulse']=ac[L:U].max(); f['pulse_lag']=np.log2((L+ac[L:U].argmax())*H/SR)
    C=np.stack([S[:,CH&(PC==k)].sum(1) for k in range(12)],1); C/=C.sum(1,keepdims=True)+1e-12; cn=C/(C.max(1,keepdims=True)+1e-9); f['classes']=(cn>.4).sum(1)[loud].mean()
    k=int(2*SR/H); g=max(2,len(C)//k); seg=np.stack([x.mean(0) for x in np.array_split(C,g)]); seg/=np.linalg.norm(seg,axis=1,keepdims=True)+1e-9; f['harmony_move']=1-(seg[1:]*seg[:-1]).sum(1).mean()
    cm=C[loud].mean(0); a_=max(np.corrcoef(np.roll(KM,i),cm)[0,1] for i in range(12)); b_=max(np.corrcoef(np.roll(Km,i),cm)[0,1] for i in range(12)); f['major']=a_-b_; f['key_clear']=max(a_,b_)
    return f
