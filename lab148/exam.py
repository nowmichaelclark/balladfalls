# Rule fixed before any score was seen (2026-12-25):
#  primary: score = mean cosine over the 10 s windows and three templates; pairs yes>no in each album.
#  "5 yes and no" (heartwarming) is left out; "kind of" and "mostly" are yes; "a bit, but not really" is no.
#  Pass: 75% of the 24 pairs. Second reading: the word's score less the mean of the ten pilot words.
import claplib as c,numpy as np,glob,time
T=["this is {} music","a {} song","the music sounds {}"]
W=['happy','joyful','merry','glacial','bubbly','adventurous','moonlit','peaceful','heartwarming','mysterious']
key={'heartwarming':[0,1,0,1,None,1,1,0],'joyful':[1,0,0,1,1,0,0,None]}
m,p=c.load()
te=np.stack([c.text(m,p,[t.format(w) for w in W]) for t in T]) # T,W,d
for word,k in key.items():
    fs=sorted(glob.glob(f'exam/*{word.capitalize()}.wav')); t0=time.time()
    A=np.stack([c.audio(m,p,c.windows(f)) for f in fs]); print(word,A.shape,round(time.time()-t0,1),'s')
    S=np.einsum('lwd,tvd->ltv',A,te)/A.shape[1]   # loop,template,word
    np.save(f'exam/{word}.npy',A)
    j=W.index(word)
    def pairs(s): 
        y=[i for i in range(8) if k[i]==1]; n=[i for i in range(8) if k[i]==0]
        return sum((s[a]>s[b])+.5*(s[a]==s[b]) for a in y for b in n),len(y)*len(n)
    print(' primary',pairs(S.mean(1)[:,j]),np.round(S.mean(1)[:,j],3))
    r=S.mean(1); print(' relative',pairs(r[:,j]-r.mean(1)),np.round(r[:,j]-r.mean(1),3))
    print(' by template',[pairs(S[:,t,j])[0] for t in range(3)],'relative',[pairs(S[:,t,j]-S[:,t].mean(1))[0] for t in range(3)])
    print(' best of ten',[W[i] for i in r.argmax(1)])
