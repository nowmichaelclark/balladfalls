"""python slotweights.py DIR : how much each slot of a way makes its word heard (ruler taught by one-word loops only)."""
import sys; sys.path.insert(0,sys.path[0]); from ruler import *
D=sys.argv[1]; TJ,TS,TN=load(D,'teach'); I=[i for i,j in enumerate(TJ) if j['set'] in('both','none')]; y=np.array([10 if TJ[i]['set']=='none' else IX[TJ[i]['word']] for i in I]); wy=np.array([f"{TJ[i]['word']}/{TJ[i].get('way')}" for i in I])
J,S,N=load(D,'slots'); own=np.array([IX[j['word']] for j in J]); rows=['style','tempo','mode','chords','tune','air','kit','lean']
for v in('both','notes','sound'):
    r=Ruler(TS[I],TN[I],y,v,'trees',ways=wy); P=r.post(S,N); p=P[np.arange(len(J)),own]; z=np.mean([r.conf[10,k] for k in own]); f=np.mean([r.conf[k,k] for k in own])
    print(f'{v}: a word alone reads {100*f:.0f}, no word {100*z:.0f}'); g={}
    for s in rows:
        a=np.mean([x for x,j in zip(p,J) if j['slot']==s and j['kind']=='only']); b=np.mean([x for x,j in zip(p,J) if j['slot']==s and j['kind']=='without']); g[s]=max(0,((a-z)+(f-b))/2); print(f'  {s:7} alone +{100*(a-z):.0f}   left out -{100*(f-b):.0f}')
    t=sum(g.values()); print('  weights',{k:round(x/t,2) for k,x in g.items()})
