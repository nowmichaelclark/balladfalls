import sys,numpy as np,torch,soundfile as sf,librosa
from transformers import ClapModel, ClapProcessor
D=__file__.rsplit('/',1)[0]+'/clap'
def load(threads=4):
    torch.set_num_threads(threads)
    m=ClapModel.from_pretrained(D).eval(); p=ClapProcessor.from_pretrained(D); return m,p
def text(m,p,ts):
    with torch.no_grad():
        o=m.get_text_features(**p(text=ts,return_tensors='pt',padding=True))
        o=getattr(o,'pooler_output',o)
        return torch.nn.functional.normalize(o,dim=-1).numpy()
def windows(path,start=0,secs=10,n=None):
    y,sr=sf.read(path,always_2d=True,dtype='float32'); y=y.mean(1)
    if sr!=48000: y=librosa.resample(y,orig_sr=sr,target_sr=48000,res_type='soxr_hq')
    w=secs*48000; k=len(y)//w
    return [y[i*w:(i+1)*w] for i in range(k)][:n]
def audio(m,p,ws,bs=16):
    out=[]
    with torch.no_grad():
        for i in range(0,len(ws),bs):
            o=m.get_audio_features(**p(audio=ws[i:i+bs],sampling_rate=48000,return_tensors='pt'))
            o=getattr(o,'pooler_output',o); out.append(torch.nn.functional.normalize(o,dim=-1).numpy())
    return np.concatenate(out)
