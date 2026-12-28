# Seamless street materials, made from scratch. Each gives a colour map and a normal+roughness map.
import numpy as np,cv2
from scipy import ndimage as nd
rng=np.random.default_rng(4)
def noise(n,beta,lo=1,hi=1e9,seed=None):
    r=np.random.default_rng(seed) if seed is not None else rng
    f=np.fft.fftfreq(n)*n;k=np.hypot(*np.meshgrid(f,f));k[0,0]=1
    a=k**(-beta/2.);a[(k<lo)|(k>hi)]=0
    x=np.fft.ifft2(np.fft.fft2(r.standard_normal((n,n)))*a).real;return (x-x.mean())/x.std()
def blur(a,s): return nd.gaussian_filter(a,s,mode='wrap')
def mix(a,b,t): t=np.clip(t,0,1)[...,None];return a*(1-t)+b*t
def rgb(h): return np.array([int(h[i:i+2],16) for i in(1,3,5)],float)/255
def save(name,col,h,rough,strength):
    gx=(np.roll(h,-1,1)-np.roll(h,1,1))*strength;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*strength
    l=np.sqrt(gx*gx+gy*gy+1);N=np.dstack([-gx/l*.5+.5,gy/l*.5+.5,1/l*.5+.5])
    cv2.imwrite(f'tex/{name}_c.png',(np.clip(col,0,1)[...,::-1]*255).astype('uint8'))
    cv2.imwrite(f'tex/{name}_n.png',(np.clip(N,0,1)[...,::-1]*255).astype('uint8'))
    cv2.imwrite(f'tex/{name}_r.png',(np.clip(rough,0,1)*255).astype('uint8'))
def worley(n,k,seed):
    r=np.random.default_rng(seed);p=r.random((k,2))*n
    from scipy.spatial import cKDTree
    t=cKDTree(p,boxsize=n);y,x=np.mgrid[0:n,0:n];d,i=t.query(np.dstack([x,y]).reshape(-1,2),k=2);return d[:,0].reshape(n,n),d[:,1].reshape(n,n),i[:,0].reshape(n,n),r
# asphalt, 4 m
n=1024
d1,d2,i,r=worley(n,26000,1);tone=r.random(26000)[i];stone=np.clip(1-d1/3.6,0,1);macro=noise(n,2.4,1,24,3);fine=noise(n,.4,60)
base=.285+.010*macro+.012*fine;c=base+(tone-.45)*.2*stone**.7
col=np.dstack([c*1.05,c*1.0,c*.94]);h=stone*.55+.12*fine+.1*tone
cr=np.abs(noise(n,2.2,2,40,9));crack=np.clip(1-cr/.035,0,1)*np.clip((noise(n,3,1,6,10)-.55)*3,0,1);col=mix(col,col*.35,crack);h-=crack*1.2
oil=np.clip(noise(n,2.8,2,14,12)-1.9,0,1);col=mix(col,col*.75,oil);save('asphalt',col,h,.93-.16*np.clip(macro,0,2)*.4-.3*oil,1.1)
# interlocking pavers, 2 m, 10x20cm herringbone-ish running bond
n=1024;y,x=np.mgrid[0:n,0:n]/n;R=20;C=10;row=np.floor(y*R);u=(x*C+.5*(row%2))%C;ci=np.floor(u);fu=u-ci;fv=y*R-row
e=np.minimum(np.minimum(fu,1-fu)*2,np.minimum(fv,1-fv));rr=np.random.default_rng(5);T=rr.random((R,C+1));K=rr.random((R,C+1));t=T[row.astype(int),ci.astype(int)];k=K[row.astype(int),ci.astype(int)]
c1=rgb('#b0a698');c2=rgb('#a39587');red=rgb('#a87563');col=mix(np.ones((n,n,3))*c1,np.ones((n,n,3))*c2,t);col=np.where((k>.86)[...,None],col*.9,col)
g=noise(n,1.2,20);m=noise(n,2.6,1,12);col*=(1+.045*g+.06*m+.09*(t-.5))[...,None];j=np.clip(1-e/.075,0,1);col=mix(col,np.ones((n,n,3))*rgb('#6d6253'),j*.85);save('paver',col,np.clip(e/.11,0,1)*2.4+.12*g+.3*t,.86-.05*g*.3,1.4)
# large footpath slabs, 2.4 m
n=512;y,x=np.mgrid[0:n,0:n]/n;u=x*4;v=y*4;fu=u%1;fv=v%1;e=np.minimum(np.minimum(fu,1-fu),np.minimum(fv,1-fv));T=rr.random((4,4))[(v).astype(int),(u).astype(int)];g=noise(n,1,16);m=noise(n,2.6,1,10)
col=np.ones((n,n,3))*rgb('#b9b1a4')*(1+.05*g+.05*m+.12*(T-.5))[...,None];col=mix(col,np.ones((n,n,3))*rgb('#6f675b'),np.clip(1-e/.018,0,1)*.9);save('slab',col,np.clip(e/.025,0,1)*1.6+.15*g,.8+.03*g,1.2)
# painted plaster, 4 m, with rain streaks
g=noise(n,1.6,6);f=noise(n,.3,60);m=noise(n,2.6,1,8);s=nd.gaussian_filter1d(noise(n,.6,2,90),46,axis=0,mode='wrap');s/=s.std()
c=.93+.018*g+.018*m-.022*np.clip(s,0,3);save('plaster',np.dstack([c,c*.992,c*.975]),.35*f+.5*g,np.full((n,n),.9),.55)
# concrete
c=.62+.035*g+.05*m-.03*np.clip(s,0,3)+.012*f;pits=(noise(n,.2,70)>2.7);c=c-pits*.12;save('concrete',np.dstack([c,c*.985,c*.955]),.3*f+.5*g-pits*2,.86+.03*g,.8)
# brick, 1.8 x 1.8 m, 24 courses
n=1024;y,x=np.mgrid[0:n,0:n]/n;R=24;C=8;row=np.floor(y*R);u=(x*C+.5*(row%2))%C;ci=np.floor(u).astype(int);fu=u%1;fv=y*R-row;e=np.minimum(np.minimum(fu,1-fu)*3,np.minimum(fv,1-fv));T=rr.random((R,C))[row.astype(int),ci];g=noise(n,1.2,12);w=e+.02*noise(n,1.4,20)
col=mix(np.ones((n,n,3))*rgb('#a2573c'),np.ones((n,n,3))*rgb('#7c3b2a'),T)*(1+.08*g+.05*noise(n,2.5,1,8))[...,None];j=np.clip((.12-w)/.05,0,1);col=mix(col,np.ones((n,n,3))*rgb('#b3a693')*(1+.05*g)[...,None],j);save('brick',col,np.clip(w/.15,0,1)*2.2+.35*g+.4*T,.9-.06*T,1.6)
# stone cladding tiles 2.4 m
n=512;y,x=np.mgrid[0:n,0:n]/n;row=np.floor(y*8);u=(x*4+.5*(row%2))%4;fu=u%1;fv=y*8-row;e=np.minimum(np.minimum(fu,1-fu)*2,np.minimum(fv,1-fv));T=rr.random((8,4))[row.astype(int),u.astype(int)];v1=noise(n,2.3,2);v2=nd.gaussian_filter1d(noise(n,1.6,3),5,axis=1,mode='wrap')
col=mix(np.ones((n,n,3))*rgb('#d6c5a5'),np.ones((n,n,3))*rgb('#c2aa84'),.5+.2*v2+.5*(T-.5))*(1+.02*v1)[...,None];col=mix(col,col*.55,np.clip(1-e/.03,0,1));save('stone',col,np.clip(e/.05,0,1)*1.5+.15*v1,.62+.05*v1,1.1)
# grass 3 m
n=1024;acc=np.zeros((n,n),'f4');ht=np.zeros((n,n),'f4');r=np.random.default_rng(8);A=np.zeros((n,n,3),'f4');A[:]=np.array([.20,.21,.10])
im=np.zeros((n*2,n*2,3),'f4')
A=np.tile(A,(1,1,1));lay=np.zeros((n+80,n+80,3),'f4');lay[:]=(.13,.16,.07);hh=np.zeros((n+80,n+80),'f4')
for k in range(42000):
    x0,y0=r.integers(0,n,2);a=r.normal(0,.9);L=r.uniform(9,26);x1=x0+np.sin(a)*L;y1=y0+np.cos(a)*L;z=k/42000;t=r.random();g0=np.array([.30,.37,.14])*(1-t)+np.array([.47,.47,.22])*t;c=g0*(.45+.62*z)*r.uniform(.85,1.12)
    for ox in(0,-n)if x0>n-40 else(0,):
        for oy in(0,-n)if y0>n-40 else(0,):
            cv2.line(lay,(int(x0+ox+40),int(y0+oy+40)),(int(x1+ox+40),int(y1+oy+40)),(float(c[0]),float(c[1]),float(c[2])),2,cv2.LINE_AA)
G=lay[40:n+40,40:n+40];m=noise(n,2.8,1,10,21);G=G*(1+.1*m)[...,None];save('grass',G,blur(G.sum(2),.7)*3,np.full((n,n),.95),1.0)
# dusty ground 5 m
n=512;g=noise(n,1.7,3);f=noise(n,.5,40);d1,d2,i,r=worley(n,900,30);p=np.clip(1-d1/3.2,0,1)*(r.random(900)[i]>.5);col=np.ones((n,n,3))*rgb('#a18a6c')*(1+.07*g+.05*f)[...,None];col=mix(col,np.ones((n,n,3))*rgb('#877a68'),p*.8);save('dust',col,.3*f+.5*g+p*2,np.full((n,n),.96),.9)
# polished marble-look floor 2.4m (4 tiles)
y,x=np.mgrid[0:n,0:n]/n;v=np.abs(noise(n,2.4,2,60,31));vein=np.clip(1-v/.09,0,1)**2;e=np.minimum(np.minimum((x*4)%1,1-(x*4)%1),np.minimum((y*4)%1,1-(y*4)%1));col=np.ones((n,n,3))*rgb('#e6dfd3')*(1+.02*noise(n,2.4,1,20))[...,None];col=mix(col,np.ones((n,n,3))*rgb('#b3a691'),vein*.45);col=mix(col,col*.6,np.clip(1-e/.01,0,1));save('marble',col,np.clip(e/.012,0,1),.2+.06*vein+.02*noise(n,1.5,3),.6)
# wood, 1.6 m, grain along v
gr=nd.gaussian_filter1d(noise(n,1.0,4),34,axis=0,mode='wrap');gr/=gr.std();f=nd.gaussian_filter1d(noise(n,.2,50),12,axis=0,mode='wrap');f/=f.std();b=np.floor(x*8);T=rr.random(8)[b.astype(int)];e=np.minimum((x*8)%1,1-(x*8)%1);col=mix(np.ones((n,n,3))*rgb('#8d6240'),np.ones((n,n,3))*rgb('#5f3d25'),.45+.17*gr+.09*f+.5*(T-.5));col=mix(col,col*.35,np.clip(1-e/.03,0,1));save('wood',col,.25*f+np.clip(e/.04,0,1),.52+.05*gr,.8)
# woven cloth .25m
w=np.sin(x*np.pi*2*64)*np.sin(y*np.pi*2*64);g=noise(n,1.4,3);c=.9+.05*w+.03*g;save('cloth',np.dstack([c]*3),w*.6+.25*g,np.full((n,n),.95),.8)
S=[cv2.resize(cv2.imread(f'tex/{k}_{q}.png'),(256,256)) for k in 'asphalt paver slab plaster concrete brick stone grass dust marble wood cloth'.split() for q in 'cn']
cv2.imwrite('tex/_sheet.png',np.vstack([np.hstack(S[i:i+8]) for i in range(0,24,8)]))
