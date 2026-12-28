# Turn the bake and textures into small web files.
import numpy as np,cv2,json,os
from PIL import Image
P='/home/claude/lahore-ledger/public/mm/';os.makedirs(P,exist_ok=True)
SC=dict(A=(1,.55,1.1),B=(1,1.1,.5))
for k,n in(('A','light-ground'),('B','light-walls')):
    a=np.load(f'out/bake{k}.npy').astype('f4')
    if k=='A':
        for i in(1,2):
            hot=cv2.medianBlur(a[...,i],5);a[...,i]=np.where(a[...,i]>hot*2.2+.02,hot,a[...,i]);a[...,i]=cv2.GaussianBlur(a[...,i],(0,0),1.6)
        a[...,0]=cv2.bilateralFilter(a[...,0],7,.12,2.2)
    else:
        # smooth inside each surface only, so light never bleeds between them
        for x,y,w,h in np.load('out/charts.npy'):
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
for n in('street','cars','people','trees'): open(P+n+'.glb','wb').write(open(f'out/{n}.glb','rb').read())
d=json.load(open('out/street.json'));json.dump(d,open(P+'street.json','w'),separators=(',',':'))
json.dump(dict(foot=[[[round(x),round(z)] for x,z in p] for i,p,h in d['foot'] if min(abs(x)+abs(z) for x,z in p)<150],roads=[dict(w=w,p=[[round(x),round(z)] for x,z in p]) for n,w,p in d['roads']],doors=[dict(id=q['id'],x=q['door'][0],z=q['door'][1]) for q in d['doors']]),open('/home/claude/lahore-ledger/data/mini-map.json','w'),separators=(',',':'))
print('total MB',sum(os.path.getsize(P+f) for f in os.listdir(P))/1e6);print(sorted([(os.path.getsize(P+f)//1000,f) for f in os.listdir(P)])[-9:])
