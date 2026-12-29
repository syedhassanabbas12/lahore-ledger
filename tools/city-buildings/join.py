import numpy as np,glob,csv,json,re,time,shapely,pickle
from shapely import Polygon,prepare,contains_xy
from pyproj import Transformer
from rasterio.features import rasterize
from affine import Affine
t0=time.time();X0,Y1,W,H=405300,3508800,31100,28300
h=np.zeros((H,W),'u2');p=np.zeros((H,W),'u1')
for f in glob.glob('gob/t_*.npz'):
    d=np.load(f);a,b=d['h'],d['p'];c=int(round((float(d['x'])-X0)/2));r=int(round((Y1-float(d['y']))/2))
    r0,c0=max(0,r),max(0,c);r1,c1=min(H,r+6250),min(W,c+6250)
    if r1<=r0 or c1<=c0: continue
    np.maximum(h[r0:r1,c0:c1],a[r0-r:r1-r,c0-c:c1-c],out=h[r0:r1,c0:c1]);np.maximum(p[r0:r1,c0:c1],b[r0-r:r1-r,c0-c:c1-c],out=p[r0:r1,c0:c1])
print('mosaic',time.time()-t0,flush=True);
bd=Polygon(json.load(open('../lahore-ledger/data/lahore.json'))['border']).buffer(0);prepare(bd)
rows=[];wkt=[];conf=[]
with open('gob/lahore.csv') as f:
    r=csv.reader(f);next(r)
    lat=[];lon=[]
    for q in r:
        lat.append(float(q[0]));lon.append(float(q[1]));conf.append(float(q[3]));wkt.append(q[4])
lat=np.array(lat);lon=np.array(lon);conf=np.array(conf,'f4');ok=contains_xy(bd,lon,lat)
print('all',len(lat),'inside',ok.sum(),'conf',np.percentile(conf[ok],[1,10,50,90]),flush=True)
g=shapely.from_wkt(np.array(wkt,dtype=object)[ok]);conf=conf[ok];del wkt,lat,lon,rows
T=Transformer.from_crs(4326,32643,always_xy=True)
u=shapely.transform(g,lambda c:np.column_stack(T.transform(c[:,0],c[:,1])));area=shapely.area(u)
print('types',set(shapely.get_type_id(g).tolist()),'area',np.percentile(area,[1,10,50,90,99]),time.time()-t0,flush=True)
n=len(u);wkb=shapely.to_wkb(g);del g
import gc
cy=shapely.get_y(shapely.centroid(u));order=np.argsort(-cy);bb=shapely.bounds(u);cnt=np.zeros(n,int);hm=np.zeros(n);hp=np.zeros(n);pm=np.zeros(n)
for s0 in range(0,n,40000):
    ix=order[s0:s0+40000];q=bb[ix];r0=max(0,int((Y1-q[:,3].max())/2));r1=min(H,int((Y1-q[:,1].min())/2)+1);c0=max(0,int((q[:,0].min()-X0)/2));c1=min(W,int((q[:,2].max()-X0)/2)+1);k=len(ix)
    lab=rasterize(((u[i],a+1) for a,i in enumerate(ix)),out_shape=(r1-r0,c1-c0),transform=Affine(2,0,X0+2*c0,0,-2,Y1-2*r0),dtype='int32')
    m=lab>0;L=lab[m]-1;hv=h[r0:r1,c0:c1][m]/200;pv=p[r0:r1,c0:c1][m]/250;ct=np.bincount(L,minlength=k)
    w=np.bincount(L,pv+1e-3,k);hm[ix]=np.bincount(L,hv*(pv+1e-3),k)/np.maximum(w,1e-9);pm[ix]=np.bincount(L,pv,k)/np.maximum(ct,1)
    o=np.lexsort((hv,L));Ls=L[o];hv=hv[o];st=np.searchsorted(Ls,np.arange(k));hp[ix]=np.where(ct>0,hv[np.minimum(st+(ct*.8).astype(int),len(hv)-1)],0);cnt[ix]=ct;del lab;gc.collect()
print('no cells',(cnt==0).sum(),'mean h',np.percentile(hm,[5,25,50,75,95,99.9]),'p80',np.percentile(hp,[5,50,95,99.9]),'presence',np.percentile(pm,[5,25,50]),time.time()-t0,flush=True)
pickle.dump(dict(g=wkb,area=area,conf=conf,hm=hm,hp=hp,pm=pm,cnt=cnt),open('gob/b.pkl','wb'))
