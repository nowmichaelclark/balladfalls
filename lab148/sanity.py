import claplib as c,torch,numpy as np,glob,logging
import transformers; transformers.logging.set_verbosity_info()
from transformers import ClapModel
m,info=ClapModel.from_pretrained(c.D,output_loading_info=True); print({k:(len(v),list(v)[:6]) for k,v in info.items() if hasattr(v,'__len__')})
sd=torch.load(c.D+'/pytorch_model.bin',map_location='cpu',weights_only=True)
print(len(sd),[k for k in sd if 'projection' in k or 'logit' in k],{k:float(sd[k].float().mean()) for k in sd if 'logit' in k})
ms=dict(m.state_dict()); print('missing in file',[k for k in ms if k not in sd][:10],'unused',[k for k in sd if k not in ms][:10])
print('mismatch',[k for k in ms if k in sd and not torch.allclose(ms[k].float(),sd[k].float())][:10])
m,p=c.load(); sr=48000; t=np.arange(10*sr)/sr; rng=np.random.default_rng(1)
click=np.zeros(10*sr,'float32')
for b in np.arange(0,10,.5): i=int(b*sr); n=int(.15*sr); click[i:i+n]+=(np.sin(2*np.pi*60*t[:n])*np.exp(-t[:n]*25)).astype('float32')
pad=sum(np.sin(2*np.pi*f*t)*.1 for f in (220,277,330)).astype('float32'); noise=(rng.normal(size=10*sr)*.2).astype('float32')
A=c.audio(m,p,[click,pad,noise]+[c.windows(sorted(glob.glob('exam/*.wav'))[i])[1] for i in (2,3,9)])
Tx=['a drum beat','kick drum','a sustained synth pad','white noise','a sad piano','people talking']
T=c.text(m,p,Tx); print('audio-audio\n',np.round(A@A.T,3)); print('text-text\n',np.round(T@T.T,3)); print('audio-text\n',np.round(A@T.T,3))
i=p(audio=[click],sampling_rate=48000,return_tensors='pt'); print({k:(v.shape,v.float().std().item()) for k,v in i.items()})
