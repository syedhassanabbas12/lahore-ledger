# Lahore's buildings (Google Open Buildings v3 outlines, 2.5D Temporal 2023 heights) as small gzipped vector tiles.
import pickle,shapely,numpy as np,math,gzip,os,shutil,sys,time
OUT='../lahore-ledger/public/b';shutil.rmtree(OUT,ignore_errors=True);t0=time.time()
d=pickle.load(open('gob/b.pkl','rb'));area,hp,pm,conf=d['area'],d['hp'],d['pm'],d['conf']
ok=(area>=18)&~((pm<.12)&(hp<2.5));H=np.clip(np.where(hp<3,3,hp),3,120);H=np.round(H*2).astype(int)
print('kept',ok.sum(),'of',len(ok),flush=True)
g=shapely.from_wkb(d['g'][ok]);H=H[ok];area=area[ok];del d
g,pi=shapely.get_parts(g,return_index=True);H=H[pi];area=area[pi]
r=shapely.get_exterior_ring(g);xy,ri=shapely.get_coordinates(r,return_index=True);st=np.searchsorted(ri,np.arange(len(r)+1))
mx=(xy[:,0]+180)/360;s=np.sin(np.radians(xy[:,1]));my=.5-np.log((1+s)/(1-s))/(4*math.pi)
cx=(np.minimum.reduceat(mx,st[:-1])+np.maximum.reduceat(mx,st[:-1]))/2;cy=(np.minimum.reduceat(my,st[:-1])+np.maximum.reduceat(my,st[:-1]))/2
def vi(n):
    o=bytearray()
    while n>127:o.append(n&127|128);n>>=7
    o.append(n);return bytes(o)
V=[vi(i) for i in range(70000)]
v=lambda n:V[n] if n<70000 else vi(n)
ld=lambda tag,b:v(tag<<3|2)+v(len(b))+b
tot={}
for z,ext,keep in((13,4096,(area>=200)|(H>=24)),(14,4096,(area>=70)|(H>=24)),(15,2048,area>0)):
    n=2**z;ids=np.where(keep)[0];tx=np.floor(cx[ids]*n).astype(int);ty=np.floor(cy[ids]*n).astype(int);o=np.lexsort((-H[ids],ty,tx));ids,tx,ty=ids[o],tx[o],ty[o]
    br=np.flatnonzero(np.r_[True,(np.diff(tx)!=0)|(np.diff(ty)!=0),True]);sz=[];fe=[]
    for a,b in zip(br[:-1],br[1:]):
        X,Y=tx[a],ty[a];hs=np.unique(H[ids[a:b]]);hi={h:k for k,h in enumerate(hs.tolist())};F=[]
        for i in ids[a:b].tolist():
            q=slice(st[i],st[i+1]-1);px=np.round((mx[q]*n-X)*ext).astype(int).tolist();py=np.round((my[q]*n-Y)*ext).astype(int).tolist()
            pts=[p for k,p in enumerate(zip(px,py)) if k==0 or p!=(px[k-1],py[k-1])]
            if len(pts)>1 and pts[0]==pts[-1]: pts.pop()
            if len(pts)<3: continue
            A=sum(pts[k-1][0]*pts[k][1]-pts[k][0]*pts[k-1][1] for k in range(len(pts)))
            if A==0: continue
            if A<0: pts.reverse()
            c=[9,(pts[0][0]<<1)^(pts[0][0]>>63),(pts[0][1]<<1)^(pts[0][1]>>63),(len(pts)-1)<<3|2];lx,ly=pts[0]
            for x,y in pts[1:]: dx,dy=x-lx,y-ly;c+=[(dx<<1)^(dx>>63),(dy<<1)^(dy>>63)];lx,ly=x,y
            c.append(15);F.append(ld(2,ld(2,b'\0'+v(hi[int(H[i])]))+b'\x18\x03'+ld(4,b''.join(map(v,c)))))
        if not F: continue
        lay=ld(1,b'b')+b''.join(F)+ld(3,b'h')+b''.join(ld(4,(b'\x28'+v(int(h)))) for h in hs)+b'\x28'+v(ext)+b'\x78\x02'
        out=gzip.compress(ld(3,lay),9,mtime=0);os.makedirs(f'{OUT}/{z}/{X}',exist_ok=True);open(f'{OUT}/{z}/{X}/{Y}.bin','wb').write(out);sz.append(len(out));fe.append(len(F))
    print(z,'tiles',len(sz),'features',sum(fe),'max in tile',max(fe),'MB',round(sum(sz)/1e6,1),'biggest KB',max(sz)//1000,round(time.time()-t0),flush=True)
