import sys;sys.path.insert(0,'.')
import pickle,shapely,numpy as np,math
from plan2 import *
d=pickle.load(open('gob/b.pkl','rb'));g=shapely.from_wkb(d['g'])
la0,lo0=31.52092874,74.35132871;kx=111320*math.cos(math.radians(la0));ky=110860
sel=np.array([1]);c=shapely.centroid(g);x=(shapely.get_x(c)-lo0)*kx;z=-(shapely.get_y(c)-la0)*ky
s=np.where((x>-160)&(x<240)&(z>-130)&(z<260))[0];L=shapely.transform(g[s],lambda q:np.column_stack([(q[:,0]-lo0)*kx,-(q[:,1]-la0)*ky]));print('near',len(s))
P=[(b,shapely.Polygon(b['r']).buffer(0)) for b in B2 if b['id'] not in UNSEEN]
base=lambda b,p:shapely.transform(p,lambda q:q-np.array([[LEAN[0]*b['h']*-1*-1,-LEAN[1]*b['h']]]))
# best global shift between Google outlines and mine
U=shapely.union_all(L);best=max(((shapely.union_all([shapely.transform(p,lambda q:q+[dx,dz]) for _,p in P]).intersection(U).area,dx,dz) for dx in range(-14,15,2) for dz in range(-14,15,2)));print('shift',best,'mine',sum(p.area for _,p in P))
R=[]
for b,p in P:
    q=shapely.transform(p,lambda v:v+[best[1],best[2]]);ar=np.array([a.intersection(q).area for a in L])
    if ar.sum()<.3*p.area: print('no match',b['id'],round(ar.sum()/p.area,2));continue
    k=s;hh=(d['hp'][k]*ar).sum()/ar.sum();R.append((b['id'],b['h'],round(hh,1),round((d['hm'][k]*ar).sum()/ar.sum(),1),int((ar>5).sum())))
for r in R: print(*r)
a=np.array([(r[1],r[2],r[3]) for r in R]);print('n',len(a),'corr',np.corrcoef(a.T).round(2)[0],'median diff',np.median(a[:,1]-a[:,0]),np.median(a[:,2]-a[:,0]),'MAE',abs(a[:,1]-a[:,0]).mean(),abs(a[:,2]-a[:,0]).mean())
