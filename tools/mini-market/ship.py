# Turn the bake and textures into small web files.
import numpy as np,cv2,json,os
from PIL import Image
P='/home/claude/lahore-ledger/public/mm/';os.makedirs(P,exist_ok=True)
SC=dict(A=(1,.55,1.1),B=(1,1.1,.5))
SECS=[k for k in(1,2,3,4) if os.path.exists(f'out{k}/bakeB.npy')]
for O,k,n in[('out',a,b) for a,b in(('A','light-ground'),('B','light-walls'))]+[(f'out{q}',a,f's{q}-{b}') for q in SECS for a,b in(('A','ground'),('B','walls'))]:
    a=np.load(f'{O}/bake{k}.npy').astype('f4')
    if k=='A':
        for i in(1,2):
            hot=cv2.medianBlur(a[...,i],5);a[...,i]=np.where(a[...,i]>hot*2.2+.02,hot,a[...,i]);a[...,i]=cv2.GaussianBlur(a[...,i],(0,0),1.6)
        a[...,0]=cv2.bilateralFilter(a[...,0],7,.12,2.2)
    else:
        # smooth inside each surface only, so light never bleeds between them
        for x,y,w,h in np.load(f'{O}/charts.npy'):
            if w<4 and h<4: continue
            q=a[y:y+h,x:x+w]
            for i in range(3):
                c=np.minimum(q[...,i],3.);m=cv2.medianBlur(np.ascontiguousarray(c),3) if min(w,h)>=3 else c;big=min(w,h)>=9
                q[...,i]=cv2.GaussianBlur(np.ascontiguousarray(m),(0,0),1.7 if i==1 and big else .8,borderType=cv2.BORDER_REPLICATE)
    print(k,[float(np.percentile(a[...,i],99.7)) for i in range(3)])
    a=np.clip(a/np.array(SC[k],'f4'),0,1)**.5
    Image.fromarray((a*255+.5).astype('uint8')).save(P+n+'.jpg',quality=88,subsampling=0,optimize=True)
for k in 'asphalt paver slab plaster concrete brick stone grass dust marble wood cloth'.split():
    big=1024 if k in('asphalt','paver','grass','brick') else 512
    c=Image.open(f'tex/{k}_c.png').convert('RGB');c.resize((big,big),Image.LANCZOS).save(P+k+'_c.webp',quality=80,method=6)
    Image.open(f'tex/{k}_n.png').convert('RGB').resize((512,512),Image.LANCZOS).save(P+k+'_n.webp',quality=82,method=6)
    Image.open(f'tex/{k}_r.png').convert('L').resize((256,256),Image.LANCZOS).convert('RGB').save(P+k+'_r.webp',quality=70,method=6)
E='/home/claude/assets/ez/package/src/lib/assets/'
Image.open(E+'leaves/oak_color.png').convert('RGBA').resize((512,512),Image.LANCZOS).save(P+'leaf.webp',quality=82,method=6)
Image.open(E+'bark/oak_color_1k.jpg').convert('RGB').resize((512,512),Image.LANCZOS).save(P+'bark.webp',quality=75,method=6)
for n in('street','people','trees'): open(P+n+'.glb','wb').write(open(f'out/{n}.glb','rb').read())
d=json.load(open('out/street.json'));json.dump(d,open(P+'street.json','w'),separators=(',',':'))
from shapely.geometry import LineString
from shapely.geometry import Polygon
def clear(e):
    # a shopfront that faces straight into another building gets no name
    F=[Polygon(p).buffer(0) for _,p,_ in e['foot']];return [g for g in e['signs'] if not any(LineString([(g[0]+g[3]*.6,g[2]+g[4]*.6),(g[0]+g[3]*9,g[2]+g[4]*9)]).intersects(f) for f in F)]
D=[d]
for q in SECS:
    e=json.load(open(f'out{q}/street.json'));e['signs']=clear(e);D.append(e);open(f'{P}s{q}.glb','wb').write(open(f'out{q}/street.glb','rb').read());json.dump(dict(cars=[],trees=e['trees'],walls=e['walls'],doors=[],lamps=e['lamps'],roads=[],foot=[],ground=e['ground'],paths=[],rd=e['rd'],sunk=e['sunk'],signs=e['signs']),open(f'{P}s{q}.json','w'),separators=(',',':'))
import sys;sys.path.insert(0,'.')
from plan3 import MEDN,MEDS,CH
way=[[1,0],[9,43],[20,90],[32.5,150],[46,212]]+[[round(x,1),round(z,1)] for x,z in MEDN+[(-128,1475),CH,(-139,1525)]+MEDS]
r1=lambda r:[[round(x),round(z)] for x,z in LineString(r).simplify(1).coords]
json.dump(dict(way=way,foot=[[[round(x),round(z)] for x,z in p] for e in D for i,p,h in e['foot']],rd=[r1(r) for e in D for r in e['rd'] if len(r)>4],doors=[dict(id=q['id'],x=q['door'][0],z=q['door'][1]) for q in d['doors']]),open('/home/claude/lahore-ledger/data/mini-map.json','w'),separators=(',',':'))
print('map KB',os.path.getsize('/home/claude/lahore-ledger/data/mini-map.json')//1000)
print('total MB',sum(os.path.getsize(P+f) for f in os.listdir(P))/1e6);print(sorted([(os.path.getsize(P+f)//1000,f) for f in os.listdir(P)])[-9:])
