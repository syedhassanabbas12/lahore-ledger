# Google outlines and heights within reach of MM Alam Road, in the walk's metres.
import pickle,shapely,numpy as np,math,json
d=pickle.load(open('gob/b.pkl','rb'));la0,lo0=31.52092874,74.35132871;kx=111320*math.cos(math.radians(la0));ky=110860
C=[(1,0),(20,91),(34,168),(50,232),(68,322),(65,392),(55,467),(40,562),(22,652),(5,742),(-20,877),(-38,992),(-65,1137),(-90,1272),(-110,1382),(-134,1500),(-145,1552),(-168,1662),(-185,1762),(-205,1872),(-225,1977),(-240,2060)]
g=shapely.from_wkb(d['g']);b=shapely.bounds(g);x=((b[:,0]+b[:,2])/2-lo0)*kx;z=-((b[:,1]+b[:,3])/2-la0)*ky
s=np.where((x>-460)&(x<360)&(z>-260)&(z<2200))[0];L=shapely.make_valid(shapely.transform(g[s],lambda q:np.column_stack([(q[:,0]-lo0)*kx,-(q[:,1]-la0)*ky])))
r=shapely.distance(L,shapely.LineString(C));out=[]
for i in np.where((r<170))[0]:
    p=L[i]
    if p.geom_type!='Polygon': p=max(getattr(p,'geoms',[p]),key=lambda q:q.area)
    if p.geom_type!='Polygon': continue
    out.append(dict(p=[[round(a,2),round(c,2)] for a,c in p.exterior.coords[:-1]],h=round(float(d['hp'][s][i]),1),m=round(float(d['hm'][s][i]),1),pm=round(float(d['pm'][s][i]),2),conf=round(float(d['conf'][s][i]),2),r=round(float(r[i]),1)))
json.dump(out,open('gob/near.json','w'));print(len(out),'near road <30:',sum(o['r']<30 for o in out),'tallest',sorted([o['h'] for o in out])[-12:])
