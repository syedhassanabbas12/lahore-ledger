import json,os,subprocess,numpy as np,rasterio,concurrent.futures as F
from rasterio.enums import Resampling
m=json.load(open('gob/m.json'));B='https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/3'
X0,Y0,X1,Y1=405300,3452200,467500,3508800
S=[x for t in m['tilesets'] for x in t['sources'] if x['affineTransform']['translateX']<X1 and x['affineTransform']['translateX']+12500>X0 and x['affineTransform']['translateY']>Y0 and x['affineTransform']['translateY']-12500<Y1]
print(len(S),flush=True)
def one(x):
    u=B+x['uris'][0];f='gob/t_'+x['uris'][0].split('_')[-1];o=f[:-4]+'.npz'
    if os.path.exists(o): return
    subprocess.run(['curl','-s','--retry','3','-o',f,u],check=True)
    with rasterio.open(f) as d:
        a=d.read([2,3],out_shape=(2,6250,6250),resampling=Resampling.average)
        if len(done)==0: print(d.profile,flush=True)
    h=np.clip(a[0],0,120);p=np.clip(a[1],0,1);np.savez_compressed(o,h=(h*200).astype('u2'),p=(p*250).astype('u1'),x=x['affineTransform']['translateX'],y=x['affineTransform']['translateY']);z=os.path.getsize(f);os.remove(f);done.append(1);print(len(done),o,round(z/1e6),'MB',h.max(),p.mean().round(3),flush=True)
done=[]
with F.ThreadPoolExecutor(2) as e: list(e.map(one,S))
print('ALL')
