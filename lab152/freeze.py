"""python freeze.py DIR : teach the rulers once and keep them (rulers.pkl): both (the ruler), sound, notes, and steer (notes only, on seeds of its own)."""
import sys,pickle; sys.path.insert(0,sys.path[0]); from ruler2 import *
D=sys.argv[1]; which=sys.argv[2]; t=('teach','pteach','teach2','pteach2')
r=build(D,'notes',nteach='nsteer') if which=='steer' else build(D,which,teach=t); pickle.dump(r,open(f'{D}/ruler-{which}.pkl','wb'),4); print('kept',which)
