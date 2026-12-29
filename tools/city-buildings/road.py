import pickle,shapely,numpy as np,math,json
from shapely import affinity
F='../lahore-ledger/data/mm-alam.json';j=json.load(open(F));old=j['buildings'];main=shapely.LineString(j['main'])
d=pickle.load(open('gob/b.pkl','rb'));la0,lo0=31.52092874,74.35132871;kx=111320*math.cos(math.radians(la0));ky=110860
g=shapely.from_wkb(d['g'][(d['area']>=0)]);b=shapely.bounds(g);x=((b[:,0]+b[:,2])/2-lo0)*kx;z=-((b[:,1]+b[:,3])/2-la0)*ky
s=np.where((x>-900)&(x<600)&(z>-500)&(z<2500))[0];L=shapely.transform(g[s],lambda q:np.column_stack([(q[:,0]-lo0)*kx,-(q[:,1]-la0)*ky]));L=shapely.make_valid(L);hp,area,pm=d['hp'][s],d['area'][s],d['pm'][s];del g,d
B=[affinity.translate(affinity.rotate(shapely.box(-w/2,-e/2,w/2,e/2),a,origin=(0,0)),X,Z) for X,Z,w,e,a in old[:]]
T=shapely.STRtree(L)
def score(dx,dz):
    t=0
    for q in B:
        q=affinity.translate(q,dx,dz);i=T.query(q);t+=shapely.area(shapely.intersection(L[i],q)).sum() if len(i) else 0
    return t
tot=sum(q.area for q in B);best=max((score(a,c),a,c) for a in range(-200,-80,8) for c in range(1360,1500,8));_,a0,c0=best
best=max((score(a,c),a,c) for a in range(a0-8,a0+9,2) for c in range(c0-8,c0+9,2));print('overlap',best[0]/tot,best[1:],'typical',np.median([score(best[1]+dx,best[2]+dz)/tot for dx,dz in((60,0),(-60,0),(0,60),(0,-60))]))
dx,dz=best[1:];M=shapely.transform(L,lambda q:q-[dx,dz]);dist=shapely.distance(M,main);out=[]
for i in np.where((dist<75)&(area>=60)&(pm>.15))[0]:
    r=np.array(M[i].minimum_rotated_rectangle.exterior.coords)[:4];e=r[1]-r[0];f=r[2]-r[1];w,h=np.hypot(*e),np.hypot(*f);k=min(1,(area[i]/(w*h))**.5) if area[i]/(w*h)<.75 else 1;c=r.mean(0)
    out.append([round(float(v),1) for v in(c[0],c[1],w*k,h*k,math.degrees(math.atan2(e[1],e[0])),max(3.4,hp[i]))])
out.sort(key=lambda q:-q[2]*q[3]);print(len(old),'->',len(out),'south of chowk',sum(q[1]>0 for q in out),'heights',np.percentile([q[5] for q in out],[5,50,95,100]))
j['buildings']=out;json.dump(j,open(F,'w'),separators=(',',':'))
