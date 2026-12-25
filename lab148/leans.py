"""The ways as recipes of today's kind (leans and targets): 42 more vibes in data/vibes.txt.
A recipe cannot say a tempo in bpm, bring in a voice that the profile lacks, or force a choice."""
import re
char=open('../data/characters.txt').read()
band={m[1]:(float(m[2]),float(m[3])) for m in re.finditer(r'\[character (\w+)\](?:(?!\n\[).)*?\nbpm = (\S+) (\S+)',char,re.S)}
out,ids=[],[]
n={}
for l in open('ways.txt'):
    if l[0]=='#': continue
    w,name,req=[x.strip() for x in l.split(' | ')]; n[w]=n.get(w,0)+1; i=f'{w}{n[w]}'; ids.append(i)
    p=dict(x.split('=') for x in req.split(',')); L=[f'[vibe {i}]',f'# {name}']
    st=p['style'].split('|'); lo,hi=map(float,p['bpm'].split('-')); mid=(lo+hi)/2
    t=sum(min(1,max(0,(mid-band[s][0])/(band[s][1]-band[s][0]))) for s in st)/len(st)
    L.append(f'tempo = {t:.2f}'); L.append('profiles = '+', '.join(f'{s} 60' for s in st))
    for k,f in (('voice.chords','chords'),('voice.melody','melody'),('voice.texture','texture'),('voice.bass','bass'),('scale','modes')):
        if k in p: L.append(f'{f} = '+', '.join(f'{v} 30' for v in p[k].split('|')))
    if 'layer.drums' in p: L.append('drums = '+('30' if p['layer.drums']=='on' else '0.005'))
    out.append('\n'.join(L))
f='../data/vibes.txt'; s=open(f).read()
s=re.sub(r'(\[order vibes\]\nids = (?:.*\n)(?:    .*\n)*)',lambda m:m[1]+''.join('    '+' '.join(ids[i:i+6])+'\n' for i in range(0,len(ids),6)),s)
open(f,'w').write(s.rstrip('\n')+'\n\n'+'\n\n'.join(out)+'\n')
