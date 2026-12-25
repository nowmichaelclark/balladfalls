"""python way-table.py DIR OUT.json : the fixed table for `near`: how far the usual sound of each way lies from that of each other way (the mean of its loops in the teaching and proving sets, 46 traits; 1 = two different tracks' distance between single loops is not used, so numbers are raw)."""
import sys,json; from measure import *
WY=json.load(open(f'{D}/ways.json')); G={}
for n in('teach','teach2','prove','choose'):
    J,S,_=load(D,n); Z=zz(S)
    for i,j in enumerate(J):
        if j['set']=='both': G.setdefault(f"{j['word']}/"+next(k for q,k in WY[j['word']].items() if q in j['request']),[]).append(Z[i])
M={k:np.mean(v,0) for k,v in sorted(G.items())}; print(len(M),'ways, loops a way',min(map(len,G.values())),'to',max(map(len,G.values())))
O={a:{b:round(float(np.linalg.norm(M[a]-M[b])),2) for b in M} for a in M}; json.dump(O,open(sys.argv[2],'w'),indent=0)
C=json.load(open(sys.path[0]+'/results/clear-ways.json')); K=[k for k in M if k.split('/')[1] in C[k.split('/')[0]]]
a=[O[h][v] for h in K for v in K if h.split('/')[0]!=v.split('/')[0]]; b=[min(O[h][f'{w}/{x}'] for x in C[w]) for h in K for w in C if w!=h.split('/')[0]]; print(f'clear ways of two words: {np.mean(a):.2f} apart at random, {np.mean(b):.2f} when the nearest of three is taken')
