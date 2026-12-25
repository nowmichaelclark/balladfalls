"""python jumps.py DIR NAME... : at the joins of tracks, how often the metre, the key's home note or the pulse (1, 2 or 1/2 of the tempo) changes, from the notes and the requests."""
import sys,json,re,numpy as np; D=sys.argv[1]; NAMES=['bpm','twelve']; 
for n in sys.argv[2:]:
    J=[json.loads(l) for l in open(f'{D}/{n}.jsonl')]; P=[(a,b) for a,b in zip(J,J[1:]) if a['mix']==b['mix']]; key=lambda j:re.search(r'key=([A-G]#?)',j['request']).group(1); r=[b['notes'][10]-a['notes'][10] for a,b in P]
    print(f"{n:10} joins {len(P)}: metre changes {np.mean([a['notes'][11]!=b['notes'][11] for a,b in P])*100:.1f}%, home note changes {np.mean([key(a)!=key(b) for a,b in P])*100:.1f}%, off the pulse {np.mean([min(abs(x-k) for k in(-2,-1,0,1,2))>.03 for x in r])*100:.1f}%, tempo doubles or halves {np.mean([abs(abs(x)-1)<.03 for x in r])*100:.0f}%, a jump of four {np.mean([abs(abs(x)-2)<.03 for x in r])*100:.0f}%; tune drawn in {np.mean([j['notes'][-2] for j in J])*100:.0f}% of parts")
