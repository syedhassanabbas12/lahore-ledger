import bpy, math, json, sys, numpy as np
sys.path.insert(0,'/home/claude/mm')
from kit import *; from plan2 import *
from shapely.geometry import LineString,Polygon,Point,box as sbox
from shapely.ops import unary_union
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
BLD=B2;TR=list(TREES)
from shapely.affinity import scale as sc_
b=B(); rng=np.random.default_rng(12); LAMPS=[]; HOT=[]; SIGNS=[]; TREES=[]; CARS=[]
Y0=.15; G=4.4; FH=3.35
pick=lambda l:l[int(rng.integers(len(l)))]
def tint(h,k):
    h=h if len(h)==7 else '#'+''.join(x*2 for x in h[1:]);c=np.array([int(h[i:i+2],16) for i in(1,3,5)])*k; return '#%02x%02x%02x'%tuple(int(min(255,max(0,v))) for v in c)
GAR=['#7d2338','#e6d9c3','#27495a','#b0532f','#efe9df','#3c5a48','#c9a24a','#22262e','#a8577a','#5a7fa0','#d8c9b0','#6b3f5c']
# ---------- letters
FONT={}
def letters(f,text,u,y,h,maxw,o,col,font,depth=.05):
    if font not in FONT: FONT[font]=bpy.data.fonts.load(f'/home/claude/mm/fonts/{font}.ttf')
    c=bpy.data.curves.new('t','FONT');c.body=text;c.font=FONT[font];c.size=1;c.resolution_u=2;c.extrude=depth/2;c.align_x='CENTER'
    ob=bpy.data.objects.new('t',c);bpy.context.collection.objects.link(ob);m=ob.to_mesh();m.calc_loop_triangles()
    V=np.array([v.co for v in m.vertices]);w=V[:,0].max()-V[:,0].min();lo=V[:,1].min();hi=V[:,1].max();k=min(h/(hi-lo),maxw/w)
    for t in m.loop_triangles:
        if t.normal[2]<-.5: continue
        P=[f.P(u+V[i][0]*k,y+(V[i][1]-(lo+hi)/2)*k,o+V[i][2]+depth/2) for i in t.vertices]
        b.tri(P,'letters',col)
    ob.to_mesh_clear();bpy.data.objects.remove(ob);bpy.data.curves.remove(c);return w*k
# ---------- furniture, all in a shop's own frame (o<0 is inside)
def lamp(f,u,o,y=2.5,r=.16,col='#ffd9a0'): f.cyl(u,o,.012,y+r,3.75,'paint','#222222',4,cap=False);f.cyl(u,o,r*.9,y-r*.5,y+r*.6,'lit',col,8,r*.35)
def chair(f,u,o,dir,col='#4a3021',m='wood'):
    s=.21
    for a in(-s,s):
        for c in(-s,s): f.box(u+a-.02,u+a+.02,Y0,Y0+.45,o+c-.02,o+c+.02,m,col,'FBLR',.3)
    f.box(u-.23,u+.23,Y0+.45,Y0+.5,o-.23,o+.23,'cloth','#8a3b34' if m=='wood' else col,lm=.5);f.box(u-.22,u+.22,Y0+.58,Y0+.98,o+dir*.23-.02,o+dir*.23+.02,m,col,lm=.5)
def table(f,u,o,w=.75,d=.75,top='wood',col='#6a4730',set_=1):
    f.box(u-w/2,u+w/2,Y0+.71,Y0+.75,o-d/2,o+d/2,top,col);f.cyl(u,o,.04,Y0+.03,Y0+.71,'metal','#30302f',6,cap=False);f.cyl(u,o,.24,Y0,Y0+.03,'metal','#30302f',10)
    if set_:
        for q in(-1,1): f.cyl(u,o+q*d*.27,.11,Y0+.755,Y0+.77,'paint','#f7f4ec',10);f.cyl(u+.2,o+q*d*.2,.032,Y0+.75,Y0+.86,'paint','#d9e6ea',6)
        f.cyl(u-.17,o,.03,Y0+.75,Y0+.9,'paint','#b5452f',6)
def mannequin(f,u,o,col,tr):
    f.cyl(u,o,.16,Y0,Y0+.03,'metal','#bbbbbb',10)
    for a in(-.09,.09): f.cyl(u+a,o,.05,Y0+.03,Y0+.55,'cloth',tr,8,.085,cap=False)
    f.cyl(u,o,.25,Y0+.45,Y0+.95,'cloth',col,12,.17,cap=False);f.cyl(u,o,.17,Y0+.95,Y0+1.32,'cloth',col,12,.2,cap=False);f.cyl(u,o,.2,Y0+1.32,Y0+1.46,'cloth',col,12,.06)
    for a in(-1,1): f.cyl(u+a*.23,o,.045,Y0+.78,Y0+1.38,'cloth',col,7,.06)
    f.cyl(u,o,.05,Y0+1.44,Y0+1.55,'paint','#d9c4ab',8);f.cyl(u,o,.07,Y0+1.53,Y0+1.65,'paint','#d9c4ab',10,.095);f.cyl(u,o,.095,Y0+1.65,Y0+1.79,'paint','#d9c4ab',10,.03)
def rail(f,u0,u1,o,y=1.55):
    for u in(u0,u1): f.cyl(u,o,.018,Y0,Y0+y+.03,'metal','#c9c9c9',6)
    f.box(u0,u1,Y0+y,Y0+y+.03,o-.015,o+.015,'metal','#c9c9c9','FBTD',.3);u=u0+.08;base=int(rng.integers(12))
    while u<u1-.06:
        c=GAR[(base+int((u-u0)/.34))%12];L=rng.uniform(.85,1.15);w=.24;P=f.P
        for s in(-.014,.014): b.quad([P(u+s,Y0+y-L,o-w),P(u+s,Y0+y-L,o+w),P(u+s,Y0+y-.05,o+w*.72),P(u+s,Y0+y-.05,o-w*.72)][::1 if s>0 else -1],'cloth',tint(c,rng.uniform(.85,1.1)),None,.5)
        b.quad([P(u-.014,Y0+y-L,o+w),P(u+.014,Y0+y-L,o+w),P(u+.014,Y0+y-.05,o+w*.72),P(u-.014,Y0+y-.05,o+w*.72)],'cloth',c,None,.3);u+=rng.uniform(.055,.085)
def shelf(f,u0,u1,o,kind,hh=2.4,face=1,deep=.32):
    a,c=(o,o+deep) if face>0 else (o-deep,o);f.box(u0,u1,Y0,Y0+hh,a if face>0 else c-.02,a+.02 if face>0 else c,'wood','#9a7350','FB');n=int(hh/.36) if kind=='books' else int(hh/.42)
    for u in(u0,u1): f.box(u-.02,u+.02,Y0,Y0+hh,a,c,'wood','#8a6444')
    for i in range(n+1):
        y=Y0+.08+i*(hh-.1)/n;f.box(u0,u1,y-.02,y,a,c,'wood','#9a7350','FBTD',.5)
        if i==n: break
        u=u0+.04;oo=(a+.05,c-.03)
        while u<u1-.06:
            if kind=='books':
                w=rng.uniform(.022,.055);h=rng.uniform(.2,.3);f.box(u,u+w,y,y+h,*oo,'cloth',pick(['#7b2d26','#1f3a5c','#c9b48a','#e8e2d3','#2f5140','#b9812f','#3b2a3f','#d8573a','#20232a','#8fa6b2']),'FBT' if face>0 else 'FBT',.3);u+=w+.002 if rng.random()>.05 else .16
            elif kind=='shoes':
                f.box(u,u+.09,y,y+.06,oo[0]+.03,oo[1]-.02,'cloth',pick(['#1c1a19','#6b4128','#e9e3d8','#8c2f2f','#c8a26a']),lm=.3);f.box(u,u+.09,y+.06,y+.11,oo[0]+.03,oo[0]+.14,'cloth','#2a2422',lm=.3);u+=.15
            elif kind=='jars': cc=pick(['#b9502c','#d9a63b','#7a2f1d','#93a14d','#e8d9b5']);f.cyl(u+.06,(oo[0]+oo[1])/2,.055,y,y+.19,'paint',cc,8);u+=.15
            else: cc=pick(GAR);k=int(rng.integers(2,6));f.box(u,u+.27,y,y+.045*k,*oo,'cloth',cc,lm=.4);u+=.33
def counter(f,u0,u1,o0,o1,col,top='marble',h=1.02): f.box(u0,u1,Y0,Y0+h-.05,o0+.04,o1-.04,'wood',col);f.box(u0-.03,u1+.03,Y0+h-.05,Y0+h,o0,o1,top,'#ffffff')
def tubs(f,u0,u1,o0,o1,cols,y=.86,step=.34):
    f.box(u0,u1,Y0,Y0+.78,o0,o1,'paint','#f2efe9');f.box(u0,u1,Y0+.78,Y0+.84,o0,o1,'metal','#d5d5d5');u=u0+.06;i=0
    while u<u1-step*.9:
        for k,(p,q) in enumerate(((o0+.06,(o0+o1)/2-.03),((o0+o1)/2+.03,o1-.06))): f.box(u,u+step-.05,Y0+.84,Y0+y+.03+rng.uniform(0,.05),p,q,'cloth',cols[(i*2+k)%len(cols)],lm=.5)
        u+=step;i+=1
    f.rect(u0,u1,Y0+.84,Y0+1.3,o1,'glass');f.box(u0,u1,Y0+1.3,Y0+1.33,o0+.1,o1,'metal','#d0d0d0')
def sofa(f,u,o,w,col): f.box(u-w/2,u+w/2,Y0+.08,Y0+.42,o-.4,o+.4,'cloth',col);f.box(u-w/2,u+w/2,Y0+.42,Y0+.85,o-.42,o-.2,'cloth',col);[f.box(u+s*(w/2)-.09,u+s*(w/2)+.09,Y0+.08,Y0+.62,o-.4,o+.4,'cloth',col) for s in(-1,1)]
def picture(f,u,y,w,h,o,k): 
    f.box(u-w/2-.04,u+w/2+.04,y-h/2-.04,y+h/2+.04,o,o+.03,'wood','#3a2a1e');n=4
    for i in range(n): f.rect(u-w/2+w*i/n,u-w/2+w*(i+1)/n,y-h/2,y+h/2*(.2+.8*rng.random()),o+.034,'cloth',pick([['#d9603a','#f0b45a','#7f2f3a','#2f5966'],['#e6d8bd','#9c7a4b','#4f6a58','#20333c']][k%2]),lm=.3)
def plant(f,u,o,s=1):
    f.cyl(u,o,.17*s,Y0,Y0+.36*s,'plaster','#c9b9a2',10,.21*s)
    for i in range(14):
        a=rng.uniform(0,6.28);L=rng.uniform(.4,.8)*s;t=rng.uniform(.25,.8);c=pick(['#3f6b33','#55823d','#2f5628']);d=np.array([math.cos(a),math.sin(a)]);e=np.array([-d[1],d[0]])*.06*s;P=lambda r,h,k:f.P(u+d[0]*r+e[0]*k,Y0+.34*s+h,o+d[1]*r+e[1]*k)
        m=L*t*.55;b.quad([P(0,0,-.3),P(0,0,.3),P(m,L*.75,1),P(m,L*.75,-1)],'leaf',c,None,.3);b.quad([P(m,L*.75,-1),P(m,L*.75,1),P(m*2,L*.72,.1),P(m*2,L*.72,-.1)],'leaf',c,None,.3)
def furnish(f,u0,u1,D,kind,room,spec):
    W=u1-u0;um=(u0+u1)/2;door=1.1
    if kind=='clothes':
        for u in([u0+.8,u0+1.7,u1-.8,u1-1.7] if W>6 else [u0+.7,u1-.7]): mannequin(f,u,-.75,pick(GAR),pick(['#efe9df','#22262e','#d8c9b0']))
        if room:
            for s in(0,1):
                a=u0+.25 if not s else u1-.25
                for k in range(3): o=-2.2-k*1.9;rail_side(f,a,o-1.5,o,1 if not s else -1)
            for k in range(2): o=-3-k*2.1;f.box(um-.75,um+.75,Y0+.7,Y0+.76,o-.45,o+.45,'wood','#a27c56');[f.box(um+x-.04,um+x+.04,Y0,Y0+.7,o-.4,o+.4,'wood','#7b5a3d') for x in(-.65,.65)];[f.box(um-.68+i*.35,um-.4+i*.35,Y0+.76,Y0+.82+.03*(i%3),o-.35+j*.36,o-.06+j*.36,'cloth',pick(GAR),lm=.5) for i in range(4) for j in(0,1)];f.block(um-.8,um+.8,o-.5,o+.5)
            counter(f,um-1.2,um+1.2,-D+.9,-D+1.5,'#6d4c33');f.block(um-1.25,um+1.25,-D+.9,-D+1.55);shelf(f,um-1.8,um+1.8,-D+.04,'cloth')
            for a,o0,o1 in((u0,-7.8,-2.1),(u1-.75,-7.8,-2.1)): f.block(a,a+.75,o0,o1)
        else: rail(f,u0+.4,u1-.4,-D+.7);shelf(f,u0+.3,u1-.3,-D+.03,'cloth',2.4)
    if kind=='dining':
        rows=[-1.6,-3.6,-5.6] if room else [-1.5]
        for o in rows:
            n=max(2,int(W/2.3))
            for i in range(n):
                u=u0+W*(i+.5)/n
                if room and abs(u-um)<.95: continue
                table(f,u,o,.9,.9,'cloth','#f5efe4');[chair(f,u,o+s*.72,s) for s in(-1,1)];lamp(f,u,o,2.15,.17,'#ffc987')
                if room: f.block(u-.5,u+.5,o-.95,o+.95)
        for i in range(max(2,int(W/2.2))): picture(f,u0+W*(i+.5)/max(2,int(W/2.2)),Y0+1.9,1,.75,-D+.03,i)
        plant(f,u0+.45,-.6);plant(f,u1-.45,-.6)
        if room: counter(f,um-1.6,um+1.6,-D+.9,-D+1.5,'#4a2d1e');f.block(um-1.6,um+1.6,-D+.85,-D+1.55);shelf(f,um-1.6,um+1.6,-D+.04,'jars',2.3)
    if kind in('diner','sweets','icecream'):
        cols=dict(diner=['#c8742c','#e2b64a','#8e2f1c','#f3ead4','#6f8a3a','#d9562b'],sweets=['#e0a53a','#f2e6cb','#b5642a','#7d9b4a','#d98a8f','#8a4a26'],icecream=['#f4b7c4','#f6ecd2','#9fd0b2','#7a4a30','#f0c24b','#c9b3df','#e98a78'])[kind]
        o=-D+1.9 if room else -D+1.5;ua,ub=(u0+.5,u1-.5);tubs(f,ua,ub,o-.8,o,cols)
        for i in range(3): a=ua+(ub-ua)*(i+.06)/3;f.rect(a,ua+(ub-ua)*(i+.94)/3,2.35,3.15,-D+.06,'menu','#ffffff',(0,i/3,1,(i+1)/3))
        if room:
            f.block(ua,ub,o-.8,o+.03)
            for r in(-1.7,-3.9):
                for i in range(max(2,int(W/2.6))):
                    u=u0+W*(i+.5)/max(2,int(W/2.6))
                    if abs(u-um)<1.05 or r<o+.9: continue
                    table(f,u,r,.85,.8,'marble','#ffffff');[chair(f,u,r+s*.68,s,'#b8bcc0' if kind!='icecream' else '#e88ea2','metal') for s in(-1,1)];f.block(u-.45,u+.45,r-.92,r+.92)
        else: table(f,u0+.9,-.9,.7,.7,'marble','#fff');table(f,u1-.9,-.9,.7,.7,'marble','#fff')
    if kind=='books':
        if room:
            for s in(0,1):
                for k in range(3): side_shelf(f,u0 if not s else u1,-1.4-k*2.1-2,-1.4-k*2.1,s,'books')
            for k in(0,1): o=-2.7-k*2.3;f.box(um-1,um+1,Y0+.62,Y0+.68,o-.5,o+.5,'wood','#8d6546');f.box(um-.85,um+.85,Y0,Y0+.62,o-.4,o+.4,'wood','#6f4d34');f.block(um-1,um+1,o-.55,o+.55);[f.box(um-.92+i*.31,um-.7+i*.31,Y0+.68,Y0+.7+.035*int(rng.integers(1,6)),o-.42+j*.44,o-.12+j*.44,'cloth',pick(['#7b2d26','#1f3a5c','#c9b48a','#e8e2d3','#2f5140','#b9812f','#d8573a']),lm=.4) for i in range(6) for j in(0,1)]
            counter(f,um-1.3,um+1.3,-D+.9,-D+1.5,'#12284c');f.block(um-1.3,um+1.3,-D+.85,-D+1.55)
        shelf(f,u0+.3,u1-.3,-D+.03,'books',2.5)
    if kind=='shoes': shelf(f,u0+.2,u1-.2,-D+.03,'shoes',2.3);sofa(f,um,-1.4,1.6,'#4a4640')
    if kind=='furniture': sofa(f,u0+W*.28,-1.6,2,'#a9876a');sofa(f,u0+W*.74,-1.6,1.9,'#4f6560');lamp(f,um,-1.2,2.2,.2);picture(f,um,1.9,1.4,.9,-D+.03,1);plant(f,um,-.8,1.2)
    if kind=='office': counter(f,u0+W*.3,u1-W*.3,-D+.9,-D+1.6,spec['bg'] if spec['bg']!='#ffffff' else spec['fg']);f.rect(u0+W*.3,u1-W*.3,1.9,2.8,-D+.05,'lit','#e8f0f5');[chair(f,u0+.8+i*.6,-1.3,-1,'#5a6066','metal') for i in range(3)];plant(f,u1-.6,-.8)
def rail_side(f,a,o0,o1,s):
    g=F.__new__(F);g.b=f.b;g.n=f.u*s;g.u=np.array([g.n[2],0,-g.n[0]]);g.at=f.P(a,0,(o0+o1)/2);L=(o1-o0)/2;rail(g,-L,L,.3)
def side_shelf(f,a,o0,o1,s,kind):
    g=F.__new__(F);g.b=f.b;g.n=f.u*(1 if not s else -1);g.u=np.array([g.n[2],0,-g.n[0]]);g.at=f.P(a,0,(o0+o1)/2);L=(o1-o0)/2;shelf(g,-L,L,.02,kind,2.5);f.block(min(a,a+(.4 if not s else -.4)),max(a,a+(.4 if not s else -.4)),o0,o1)
WALLC=dict(clothes='#efe8dc',dining='#7a4a36',diner='#f1e2c4',sweets='#f3e3d3',icecream='#f7dfe0',books='#e9e2d2',shoes='#dcd8d0',furniture='#d9ccb8',office='#eef1f2')
def shop(f,u0,u1,s,col):
    """Shopfront between u0 and u1 on wall frame f. Returns nothing; adds glass, sign and what is behind the glass."""
    room=s.get('room');kind=s['kind'];D=8.6 if room else 3.2;top=3.45;W=u1-u0;um=(u0+u1)/2;wc=WALLC[kind]
    if room and W>12.5: 
        k=(W-12.5)/2;f.box(u0,u0+k,0,top,-.3,0,'stone','#fff','FR');f.box(u1-k,u1,0,top,-.3,0,'stone','#fff','FL');f.wall(u0,u0+k,0);f.wall(u1-k,u1,0);u0+=k;u1-=k;W=12.5
    # piers, frames, glass
    for a,c in((u0,u0+.35),(u1-.35,u1)): f.box(a,c,0,top,-.35,.02,'stone' if room else 'acp','#ffffff' if room else tint(col,.8),'FLR')
    a0,a1=u0+.35,u1-.35;n=max(2,round((a1-a0)/1.7));n+=1-n%2;w=(a1-a0)/n;fr='#2a2826' if s['bg'] not in('#ffffff','#f4e7e4') else '#8a8d90'
    f.box(a0,a1,0,Y0+.02,-.2,.05,'concrete','#cfc8bd','FT')
    for i in range(n):
        x0,x1=a0+i*w,a0+(i+1)*w;mid=i==n//2
        f.box(x0-.03,x0+.03,Y0,top,-.14,-.06,'metal',fr,'FBLR',.4)
        if mid:
            f.box(x0,x1,2.45,2.53,-.14,-.06,'metal',fr,'FBTD',.4);f.rect(x0,x1,2.53,top,-.1,'glass')
            if room: # door leaves folded open into the shop
                for q,sg in((x0+.05,1),(x1-.05,-1)): 
                    P=[f.P(q,Y0,-.14),f.P(q+sg*.12,Y0,-.14-w*.46),f.P(q+sg*.12,2.42,-.14-w*.46),f.P(q,2.42,-.14)];b.quad(P,'glass');f.box(q+sg*.1-.02,q+sg*.1+.02,Y0+.8,Y0+1.3,-.14-w*.42,-.14-w*.39,'metal','#d9d9d9',lm=.2)
            else: f.rect(x0,x1,Y0,2.45,-.1,'glass');um2=(x0+x1)/2;f.box(um2-.02,um2+.02,Y0,2.45,-.12,-.08,'metal',fr,lm=.3);[f.box(um2+g*.12-.015,um2+g*.12+.015,Y0+.8,Y0+1.3,-.07,-.03,'metal','#dddddd',lm=.2) for g in(-1,1)]
        else: f.rect(x0,x1,Y0,top,-.1,'glass');f.box(x0,x1,Y0,Y0+.07,-.13,-.07,'metal',fr,'FBT',.3)
        if not(mid and room): f.wall(x0,x1,-.1)
        else: HOT.append(dict(id=s['go'],door=[round(float(v),2) for v in(f.P(um,0,1)[0],f.P(um,0,1)[2])],n=[round(float(f.n[0]),3),round(float(f.n[2]),3)],spot=[round(float(v),2) for v in(f.P(um,0,-5.9)[0],f.P(um,0,-5.9)[2])],box=[[round(float(v),2) for v in(f.P(x,0,y)[0],f.P(x,0,y)[2])] for x,y in((u0,0),(u1,0),(u1,-D),(u0,-D))]))
    f.box(a1-.03,a1+.03,Y0,top,-.14,-.06,'metal',fr,'FBL',.4)
    # the room
    L=2.2 if room else 1.6
    fm,fc=('wood','#ffffff') if kind in('dining','books','furniture') else ('marble','#ffffff')
    b.quad([f.P(u0,Y0+.005,-.1),f.P(u1,Y0+.005,-.1),f.P(u1,Y0+.005,-D),f.P(u0,Y0+.005,-D)],fm,fc,None,L);b.quad([f.P(u0,3.8,-D),f.P(u1,3.8,-D),f.P(u1,3.8,-.05),f.P(u0,3.8,-.05)],'plaster','#f4f1ea',None,L)
    f.rect(u0,u1,Y0,3.8,-D,'plaster' if kind!='dining' else 'brick',wc if kind!='dining' else '#e8d5c5',lm=L)
    b.quad([f.P(u0,Y0,-.1),f.P(u0,Y0,-D),f.P(u0,3.8,-D),f.P(u0,3.8,-.1)],'plaster',wc,None,L);b.quad([f.P(u1,Y0,-D),f.P(u1,Y0,-.1),f.P(u1,3.8,-.1),f.P(u1,3.8,-D)],'plaster',wc,None,L)
    f.rect(u0,u1,top,3.8,-.12,'plaster','#eeeae2',back=True)
    if room: f.wall(u0,u1,-D);f.wall(u0,u0,0,-D);f.wall(u1,u1,0,-D)
    warm='#ffe2b8' if kind in('dining','diner','books','furniture') else '#fff3df'
    nu=max(1,int(W/2.6));no=3 if room else 1
    for i in range(nu):
        for j in range(no): u=u0+W*(i+.5)/nu;o=-D*(j+.5)/no;b.quad([f.P(u-.5,3.78,o-.3),f.P(u+.5,3.78,o-.3),f.P(u+.5,3.78,o+.3),f.P(u-.5,3.78,o+.3)],'lit',warm,None,.3)
    furnish(f,u0+.05,u1-.05,D,kind,room,s)
    if not room: f.wall(u0,u1,0)
    # sign: a lit board with raised letters in plain type
    f.box(u0,u1,top,G+.12,-.05,.22,'paint',s['bg']);letters(f,s['name'],um,(top+G+.12)/2,.58,W*.84,.22,s['fg'],s['font'])
    f.box(u0-.02,u1+.02,G+.12,G+.17,0,.34,'metal','#4a4a4a');SIGNS.append((s['name'],f.P(um,0,3)))
# ---------- walls above and beside
def bay(f,u0,u1,y0,y1,st,col,k,far):
    w=u1-u0;P=f.P
    def window(a,c,d,e,wall,wc,deep=.16,mull=1,sill=1):
        f.rect(u0,u1,y0,d,0,wall,wc);f.rect(u0,u1,e,y1,0,wall,wc);f.rect(u0,a,d,e,0,wall,wc);f.rect(c,u1,d,e,0,wall,wc)
        if far: f.rect(a,c,d,e,-.02,'glassup','#ffffff');return
        q=b.quad;q([P(a,d,0),P(a,d,-deep),P(a,e,-deep),P(a,e,0)],wall,wc,None,.3) if 0 else q([P(a,d,-deep),P(a,d,0),P(a,e,0),P(a,e,-deep)][::-1],wall,wc,None,.3)
        q([P(c,d,-deep),P(c,d,0),P(c,e,0),P(c,e,-deep)],wall,wc,None,.3);q([P(a,e,-deep),P(c,e,-deep),P(c,e,0),P(a,e,0)][::-1],wall,wc,None,.3)
        q([P(a,d,0),P(c,d,0),P(c,d,-deep),P(a,d,-deep)],wall,wc,None,.3)
        lit=rng.random();f.rect(a,c,d,e,-deep,'glasslit' if lit>.62 else 'glassup','#ffffff' if lit<.62 else pick(['#ffd9a0','#fff0d6','#e6efff']))
        for i in range(mull+2): x=a+(c-a)*i/(mull+1);f.box(x-.025,x+.025,d,e,-deep,-deep+.05,'metal','#e8e6e0' if st in('stucco','stone') else '#2b2b2b','FLR',.2)
        for y in(d,e): f.box(a,c,y-.025,y+.025,-deep,-deep+.05,'metal','#e8e6e0' if st in('stucco','stone') else '#2b2b2b','FTD',.2)
        if sill: f.box(a-.06,c+.06,d-.07,d,-.02,.09,'concrete','#e6e1d7','FTDLR',.3)
    if st=='glass':
        s=y0+.75;f.rect(u0,u1,y0,s,.0,'acp',col);lit=rng.random();f.rect(u0,u1,s,y1,0,'glasslit' if lit>.7 else 'glassup','#ffffff' if lit<=.7 else '#fff0d6')
        if not far:
            for x in(u0,(u0+u1)/2): f.box(x-.03,x+.03,y0,y1,0,.07,'metal','#3a3f44','FLR',.3)
            for y in(y0,s): f.box(u0,u1,y-.03,y+.03,0,.05,'metal','#3a3f44','FTD',.3)
    elif st=='acp': m=min(.22,w*.08);window(u0+m,u1-m,y0+.95,y1-.55,'acp',col,.12,2,0)
    elif st=='brick': m=w*.24;window(u0+m,u1-m,y0+.8,y1-.6,'brick','#ffffff',.2,1);0 if far else f.box(u0+m-.08,u1-m+.08,y1-.6,y1-.36,-.02,.05,'concrete','#e0d9cc','FTDLR',.3)
    elif st=='stone': m=w*.2;window(u0+m,u1-m,y0+.5,y1-.5,'stone','#ffffff',.2,1)
    elif st=='masjid':
        m=w*.2;f.rect(u0,u1,y0,y1,0,'plaster',col);c=(u0+u1)/2;r=w*.3;top=y1-.5
        pts=[(c-r,y0+.5),(c+r,y0+.5),(c+r,top-r*1.1)]+[(c+r*math.cos(t),top-r*1.1+r*1.1*math.sin(t)) for t in np.linspace(.2,math.pi-.2,7)]+[(c-r,top-r*1.1)]
        for i in range(len(pts)): p,q=pts[i],pts[(i+1)%len(pts)];b.tri([P(c,(y0+top)/2,.02),P(p[0],p[1],.02),P(q[0],q[1],.02)],'paint','#4a5450')
    else:
        m=w*.22
        if k%5==2 and not far: # balcony with railing and washing-machine-white AC unit
            window(u0+m,u1-m,y0+.12,y1-.7,'plaster',col,.22,1,0);f.box(u0+.1,u1-.1,y0-.12,y0+.02,0,1.1,'concrete','#d9d2c5')
            f.box(u0+.1,u1-.1,y0+.98,y0+1.03,1.03,1.08,'metal','#2e2a27','FBTD',.3)
            for x in np.arange(u0+.12,u1-.1,.17): f.box(x-.01,x+.01,y0,y0+1,1.045,1.065,'metal','#2e2a27','FLR',.1)
        else:
            window(u0+m,u1-m,y0+.95,y1-.65,'plaster',col,.18,1)
            if not far: f.box(u0+m-.15,u1-m+.15,y1-.62,y1-.54,0,.5,'concrete',tint(col,.95),'FTDLR',.4)
def acunit(f,u,y): f.box(u-.42,u+.42,y,y+.62,.12,.45,'paint','#e4e2db',lm=.5);f.cyl(u-.1,.452,.001,y,y,'paint','#000');n=12;P=f.P;c=(u-.1,y+.31);[b.tri([P(*c,.455),P(c[0]+.24*math.cos(2*math.pi*i/n),c[1]+.24*math.sin(2*math.pi*i/n),.455),P(c[0]+.24*math.cos(2*math.pi*(i+1)/n),c[1]+.24*math.sin(2*math.pi*(i+1)/n),.455)],'paint','#3a3c3d') for i in range(n)];[f.box(u+x-.02,u+x+.02,y-.05,y,0,.45,'metal','#777',lm=.2) for x in(-.35,.35)]
SEG=dict(N=(0,-1),S=(0,1),E=(1,0),W=(-1,0))
foot=[]
for q in BLD:
    if 'c' in q:
        a=math.radians(q['a']);ca,sa=math.cos(a),math.sin(a);w,d=q['w']/2,q['d']/2;q['p']=[(q['c'][0]+x*ca-z*sa,q['c'][1]+x*sa+z*ca) for x,z in((-w,-d),(w,-d),(w,d),(-w,d))]
    p=[np.array(v,float) for v in q['p']];pg=Polygon(p);foot.append(pg);far=q.get('far',0);H=G+(q['fl']-1)*FH
    E=[]
    for i in range(len(p)):
        A,C=p[i],p[(i+1)%len(p)];d=C-A;n=np.array([d[1],-d[0]])/np.hypot(*d);m=(A+C)/2
        if pg.contains(Point(m+n*.2)): n=-n
        f=F(b,(0,0),n);u=f.u[[0,2]]
        if np.dot(d,u)<0: A,C=C,A
        f.at=np.array([A[0],0,A[1]]);E.append((f,float(np.hypot(*d)),n))
    want=SEG[q.get('tw','N' if q['id']=='khaadi' else 'W')];front=max(range(len(E)),key=lambda i:E[i][2]@np.array(want)+(.0 if E[i][1]>6 else -1));fronts={front:q.get('multi') or ([q['top']] if q['top'] else None)}
    if 'side' in q: fronts[max(range(len(E)),key=lambda i:E[i][2]@np.array(SEG[q['side'][0]]))]=q['side'][1] if isinstance(q['side'][1],list) else [q['side'][1]]
    for i,(f,L,n) in enumerate(E):
        col=q['col'];st=q['st'];wm={'glass':'acp','acp':'acp','brick':'brick','stone':'stone','stucco':'plaster','masjid':'plaster'}[st]
        shops=fronts.get(i)
        if shops:
            a,c=0,L
            if i!=front and any(s.get('room') for s in (fronts[front] or [])): # keep clear of the room round the corner
                fa,fc=[E[front][0].P(x,0) for x in(0,E[front][1])];k=lambda u:min(np.linalg.norm(f.P(u,0)-fa),np.linalg.norm(f.P(u,0)-fc))
                if k(0)<k(L): a=9.2;x0,x1=0,9.2
                else: c=L-9.2;x0,x1=L-9.2,L
                f.wall(x0,x1,0);[bay(f,x0+t*(x1-x0)/3,x0+(t+1)*(x1-x0)/3,0,G,st if st!='glass' else 'stucco',col if st!='glass' else '#b9b5ab',1,0) for t in range(3)];f.rect(x0,x1,0,.6,.03,'concrete','#b9b2a6')
            w=(c-a)/len(shops)
            for j,s in enumerate(shops): shop(f,a+j*w,a+(j+1)*w,s,col)
        else:
            f.wall(0,L,0);nb=max(1,round(L/3.6));f.rect(0,L,0,.6,.03,'concrete','#b9b2a6');
            for j in range(nb): bay(f,L*j/nb,L*(j+1)/nb,0,G,'stucco' if st in('glass','stucco') else st,col if st!='glass' else '#b9b5ab',1,1 if far else 0)
        nb=max(1,round(L/(3.0 if st=='glass' else 3.7)))
        for k in range(1,q['fl']):
            y=G+(k-1)*FH+(.17 if 0 else 0)
            for j in range(nb): bay(f,L*j/nb,L*(j+1)/nb,y,y+FH,st,col,j+k+i,far)
            if st in('stucco','brick','stone') and not far: f.box(0,L,y-.1,y+.08,0,.08,'concrete','#e4ded2','FTD',.4)
        f.box(-.02,L+.02,H,H+.95,-.18,.05,wm,col if wm!='brick' else '#fff','FBT');f.box(-.06,L+.06,H+.95,H+1.03,-.24,.1,'concrete','#d5cec2')
        if st in('stucco','brick') and not far:
            for _ in range(int(L/7)): acunit(f,rng.uniform(1,L-1),G+FH*int(rng.integers(0,q['fl']-1))+.35 if q['fl']>1 else 2.8)
            f.cyl(.35,.09,.06,0,H,'paint',tint(col,.8),6,cap=False)
    c=pg.representative_point();c=np.array([c.x,c.y])
    pv=[Vector(v) for v in p];tv,_,tf,*_=delaunay_2d_cdt(pv,[],[list(range(len(p)))],1,1e-4)
    up_=lambda T_: T_ if np.cross(np.array(T_[1])-T_[0],np.array(T_[2])-T_[0])[1]>0 else T_[::-1]
    for t in tf: b.tri(up_([(tv[i][0],H,tv[i][1]) for i in t]),'concrete',q.get('roof','#b5ab9c'))
    # roof clutter
    f=F(b,c,E[front][2]);
    sol=q.get('solar',0)
    if sol: # panels in tilted rows, where the photo shows them
        x0,z0,x1,z1=pg.bounds;ca,sa=E[front][2];U=np.array([-sa,ca]) if abs(sa)>abs(ca) else np.array([ca,sa]);U=U/np.hypot(*U);N=np.array([-U[1],U[0]]);N=N if N[1]>0 else -N
        lim=dict([(1,.55),(2,1),(3,.55)])[sol];C0=c
        for v in np.arange(-22,22,2.1):
            for u in np.arange(-22,22,1.08):
                m=C0+U*u+N*v
                if not pg.buffer(-1.3).contains(Point(m)) : continue
                rel=(m[1]-z0)/(z1-z0)
                if sol==1 and rel>.55 or sol==3 and rel<.45: continue
                P=lambda a,b_,y:(m[0]+U[0]*a+N[0]*b_,H+y,m[1]+U[1]*a+N[1]*b_);w=[P(-.52,.8,.45),P(.52,.8,.45),P(.52,-.8,1.05),P(-.52,-.8,1.05)]
                w=w if np.cross(np.array(w[1])-w[0],np.array(w[2])-w[0])[1]>0 else w[::-1]
                b.quad(w,'solar','#ffffff',(0,0,1,1),.3)
        b.quad([P(0,0,0)]*4,'metal','#888',None,.01) if 0 else None
    if q.get('court'): # the open courtyard, lower grey hall inside white wings
        f=F(b,(-101,-14.6),(0,1));f.rect(-7,7,H+.02,H+.02,0,'concrete')
        b.quad([(-108,H+.05,-9),(-94,H+.05,-9),(-94,H+.05,-23),(-108,H+.05,-23)],'concrete','#a79f93')
        for u0,u1,o0,o1 in((-7.3,7.3,-8.6,-8.3),(-7.3,7.3,5.6,5.9),(-7.3,-7,-8.6,5.9),(7,7.3,-8.6,5.9)): f.box(u0,u1,H,H+1.1,o0,o1,'plaster','#f5f3ee')
    f=F(b,c,E[front][2])
    if q['st']!='masjid' and not q.get('flat'):
        for _ in range(1 if far else 2):
            u,o=rng.uniform(-2.5,2.5),rng.uniform(-2.5,2.5);t=pick(['#1f5f9e','#222426','#2b6da8']);f.box(u-.6,u+.6,H,H+.5,o-.6,o+.6,'brick','#fff','FBLR',.4);f.cyl(u,o,.58,H+.5,H+1.7,'paint',t,12);f.cyl(u,o,.58,H+1.7,H+1.95,'paint',t,12,.2)
        if not far and q['id'] not in('oup','khas'): f.box(-1.5,1.5,H,H+2.4,-4.2,-1.6,'plaster',q['col'] if q['col'][1]!='f' else '#ddd6c8',lm=.5)

# ---------- ground, from the traced edges
DOM=sbox(-155,-120,245,262);bl=unary_union(foot)
def strip(l,w): return LineString(l).buffer(w,cap_style=2,join_style=1)
main=unary_union([Polygon(N_W+N_E),Polygon(Z_N+Z_S),Polygon(C_N+C_S[:-1]+[(22,14)]) if 0 else Polygon(C_N+C_S),Point(0,0).buffer(27,48)])
SW=LineString(MED_S).buffer(8.1,cap_style=2,join_style=1);main=unary_union([main,SW,Polygon([(-9,24),(20,20),(18,36),(0,40)])])
main=main.buffer(1.2).buffer(-2.4).buffer(1.2).intersection(DOM)
isle=Point(0,0).buffer(16.1,48)
wS=LineString(MED_S[2:]).buffer(.85,cap_style=1,join_style=1);wS=unary_union([wS,Polygon([(3.6,28.2),(8.2,28.6),(10.2,44),(12.9,58),(11.2,58.4),(8.2,44)])])
wN=LineString(N_MID).buffer(.3,cap_style=1);wZ=Polygon(Z_MN+Z_MS).buffer(-.3).buffer(.3);wC=Polygon(C_MN+C_MS).buffer(-.2).buffer(.2)
medu=unary_union([wS,wN,wZ,wC]).intersection(DOM)
lanes=unary_union([strip(l,w) for w,l in LANES]).intersection(DOM).difference(main).difference(bl)
road=main.difference(isle).difference(medu)
allr=road.union(lanes);med=[wS,wN,wZ,wC]
# Five-foot footpaths run along MM Alam Road only (street study, 2024); nothing like one shows on the other roads.
foota=unary_union([SW.buffer(1.55,cap_style=2),LineString(N_W[:-1]).buffer(1.55,cap_style=2),LineString(N_E[1:]).buffer(1.55,cap_style=2)]).difference(main).difference(lanes).difference(bl).difference(Point(0,0).buffer(28)).intersection(DOM)
gd=Polygon(GARDEN);f1=Polygon(FIELD1);f2=Polygon(FIELD2)
pth=unary_union([strip(l,w) for w,l in PATHS_G]).intersection(gd.union(f1.buffer(2)))
green=unary_union([gd]).difference(pth).difference(allr);pocket=Polygon([(-7,-84),(26,-90),(30,-70),(26,-54),(8,-50),(1,-54),(-5,-66)]).difference(allr).difference(bl);side=Polygon([(-140,60)]*3+[(-139,61)]) if 0 else Polygon()
lawn2=Polygon([(97,223),(122,222),(122,244),(97,245)]);rec=Polygon([(-150,104+8),(-104,112),(-104,120),(-150,120)]) if 0 else Polygon()
fore=unary_union([LineString(MED_S).buffer(24),Point(0,0).buffer(44),LineString(Z_N).buffer(8),LineString(Z_S).buffer(9),LineString(C_N).buffer(9),LineString(C_S).buffer(9),LineString(N_W).buffer(9),LineString(N_E).buffer(7)]).intersection(DOM).difference(unary_union([allr,isle,medu,foota,gd,f1,f2,pocket,bl,pth]))
plot=Polygon([(68,-71),(86,-79),(98,-46),(76,-40)]).difference(bl);oval=sc_(Point(-41,42).buffer(1,24),6,7.6)
soil=DOM.difference(unary_union([allr,isle,medu,foota,fore,green,pth,f1,f2,pocket,lawn2,plot,oval,bl]))
fore=fore.difference(oval);
def flat(g,y,mat,col='#ffffff',mx=14):
    for p in(getattr(g,'geoms',None) or [g]):
        if p.is_empty or p.geom_type!='Polygon' or p.area<.05: continue
        p=p.simplify(.03);vs=[];ed=[]
        for r in[p.exterior]+list(p.interiors):
            c=list(r.coords)[:-1];s=len(vs);vs+= [Vector(v) for v in c];ed+=[(s+i,s+(i+1)%len(c)) for i in range(len(c))]
        x0,z0,x1,z1=p.bounds
        for x in np.arange(math.ceil(x0/mx)*mx,x1,mx):
            for z in np.arange(math.ceil(z0/mx)*mx,z1,mx):
                if p.buffer(-.5).contains(Point(x,z)): vs.append(Vector((x,z)))
        v,_,t,*_=delaunay_2d_cdt(vs,ed,[],0,1e-4)
        for q in t:
            P=[np.array(v[i]) for i in q]
            if p.contains(Point(sum(P)/3)):
                if (P[1][0]-P[0][0])*(P[2][1]-P[0][1])-(P[1][1]-P[0][1])*(P[2][0]-P[0][0])>0: P=P[::-1]
                b.tri([(k[0],y,k[1]) for k in P],mat,col)

DEP=1.6;SL=5.
flat(road,0,'asphalt');flat(lanes,.02,'lane');flat(foota,Y0,'slab');flat(fore,Y0-.02,'paver','#d8cec2');flat(soil,Y0-.03,'dust','#d3cfca');flat(plot,Y0-.03,'dust','#d8b89c');flat(oval,Y0,'concrete','#e9e2d5')
flat(green,Y0,'grass');flat(pocket,Y0,'grass','#9fae86');flat(lawn2.difference(bl),Y0,'grass');flat(pth,Y0+.01,'paver','#c9a98c');flat(f1.difference(pth),Y0,'grass','#d8bd86')
for g,c in((wS,'#b9a887'),(wZ,'#ffffff'),(wC,'#ffffff')): flat(g.buffer(-.2),Y0+.02,'grass' if c=='#ffffff' else 'dust',c);flat(g.difference(g.buffer(-.2)),Y0+.02,'concrete','#e6dcc0')
flat(wN,Y0,'concrete','#d8cfba')
# Doongi: the ball ground lies below the street, with a grass bank round it. Depth is an estimate.
def ring(g,n): L=g.exterior.length;return [np.array(g.exterior.interpolate(L*i/n).coords[0]) for i in range(n)]
inn=f2.buffer(-SL,join_style=1);RO=ring(f2,150);flat(inn,Y0-DEP,'grass','#b9bd84')
ext=inn.exterior
RI=[np.array(ext.interpolate(ext.project(Point(p))).coords[0]) for p in RO]
for i in range(150):
    j=(i+1)%150;P=[(RO[i][0],Y0,RO[i][1]),(RO[j][0],Y0,RO[j][1]),(RI[j][0],Y0-DEP,RI[j][1]),(RI[i][0],Y0-DEP,RI[i][1])]
    for T_ in((P[0],P[1],P[2]),(P[0],P[2],P[3])):
        T_=[np.array(v) for v in T_];n_=np.cross(T_[1]-T_[0],T_[2]-T_[0])
        if np.linalg.norm(n_)<1e-3: continue
        b.tri(T_ if n_[1]>0 else T_[::-1],'grass','#a3b07a')
# kerbs, painted in black and yellow blocks
def kerb(line,y,out,stripe=True):
    L=line.length;n=max(1,round(L/1.0))
    for i in range(n):
        p,q=[np.array(line.interpolate(L*t/n).coords[0]) for t in(i,i+1)]
        d=q-p
        if np.hypot(*d)<.02: continue
        m=np.array([d[1],-d[0]])/np.hypot(*d);mid=(p+q)/2
        if not road.contains(Point(mid+m*.1)): m=-m
        f=F(b,(0,0),m);A,C=(p,q) if np.dot(d,f.u[[0,2]])>0 else (q,p);f.at=np.array([A[0],0,A[1]]);l=np.hypot(*d);c='#e3d9b4' if stripe else '#c9c1b3';near=math.hypot(*mid)<190
        if near: f.rect(0,l,0,y,0,'paint',c,lm=.6);b.quad([f.P(0,y+.004,0),f.P(l,y+.004,0),f.P(l,y+.004,-.17),f.P(0,y+.004,-.17)],'paint',c,None,.6)
        else: f.rect(0,l,0,y,0,'concrete','#bdb5a8',lm=.4)

for g in(getattr(road,'geoms',None) or [road]):
    for r in[g.exterior]+list(g.interiors):
        pl=Polygon(r);m=any(pl.symmetric_difference(x).area<x.area*.25 for x in med);kerb(LineString(r.coords),Y0+(.02 if m else 0),0)
# road paint
def dash(line,off,seg,gap,w,near=150):
    ln=line.parallel_offset(abs(off),'left' if off>0 else 'right') if off else line
    if ln.geom_type!='LineString': return
    s=2.
    while s<ln.length-seg:
        p,q=[np.array(ln.interpolate(t).coords[0]) for t in(s,s+seg)];s+=seg+gap
        if min(np.hypot(*p),np.hypot(*q))<26 or np.hypot(*p)>near*1.3: continue
        d=(q-p)/np.hypot(*(q-p));n=np.array([-d[1],d[0]])*w/2;P=[p-n,p+n,q+n,q-n];P=[(k[0],.006,k[1]) for k in P]
        if np.cross(np.array(P[1])-P[0],np.array(P[2])-P[0])[1]<0:P=P[::-1]
        b.quad(P,'mark','#d9d5c8',None,.3)

off=lambda l,d:LineString(l).parallel_offset(abs(d),'left' if d>0 else 'right')
for d in(4.45,-4.45): dash(off(MED_S,d),0,3,4.5,.12,260)
for d in(.35,-.35): dash(off(N_MID,d),0,8,.02,.1,200)
for l in(N_MID,): [dash(off(l,d),0,3,4.5,.12,200) for d in(4,-4)]
dash(LineString([((a[0]+c_[0])/2,(a[1]+c_[1])/2) for a,c_ in zip([(-150,4.4),(-110,2.7),(-85,1.8),(-60,-1),(-40,-4.6)],[(-150,10.5),(-110,9.3),(-85,8.7),(-60,6),(-40,1.9)])]),0,3,4.5,.12,200)
dash(LineString([(-150,21.3),(-110,19.7),(-80,17.4),(-60,15.7),(-36,14)]),0,3,4.5,.12,200)
dash(LineString([(44,-18),(62,-27.5),(80,-34.5),(100,-43),(125,-55),(150,-68)]),0,3,4.5,.12,200);dash(LineString([(44,-8),(62,-13.7),(82,-20),(100,-26.5),(125,-38),(150,-51)]),0,3,4.5,.12,200)
# ---------- the round garden: raised lawn, palms, a four-lobed dark bed and a tiered white fountain
f=F(b,(0,0),(0,1));lob=unary_union([Point(x,z).buffer(3.1,14) for x,z in((-2.6,-2.9),(2.8,-2.9),(-2.6,2.6),(2.8,2.6))]).union(Point(0,0).buffer(3.6))
flat(isle.buffer(-.45).difference(lob.buffer(.3)),Y0+.02,'grass');flat(isle.difference(isle.buffer(-.45)),Y0+.02,'concrete','#ddcf9f');flat(lob.buffer(.3).difference(lob),Y0+.06,'concrete','#cfc6b4');flat(lob,Y0+.03,'water')
for r_,y0_,y1_,rr in((3,0,.55,2.7),(2,.4,1.15,1.75),(1.1,1.0,1.9,.9)): f.cyl(0,0,r_,Y0+y0_,Y0+y1_,'plaster','#f5f2ea',28,cap=False);f.cyl(0,0,rr,Y0+y1_-.12,Y0+y1_-.11,'water','#ffffff',24);f.cyl(0,0,r_,Y0+y1_,Y0+y1_+.05,'concrete','#f2eee4',28,rr) 
f.cyl(0,0,.22,Y0+1.7,Y0+2.7,'plaster','#f5f2ea',10,.14);f.cyl(0,0,.4,Y0+2.7,Y0+2.95,'plaster','#f5f2ea',12,.1)
for i in range(16): a0,a1=[2*math.pi*k_/16 for k_ in(i,i+1)];b.walls.append([round(3.1*math.cos(a0),2),round(3.1*math.sin(a0),2),round(3.1*math.cos(a1),2),round(3.1*math.sin(a1),2)])
def leafbox(g,u0,u1,y0,y1,o0,o1,cols,n): 
    for _ in range(n):
        u,y,o=rng.uniform(u0,u1),rng.uniform(y0,y1),rng.uniform(o0,o1);s=rng.uniform(.05,.10);d=rng.normal(size=3);d/=np.linalg.norm(d);e=np.cross(d,rng.normal(size=3));e/=np.linalg.norm(e);c=g.P(u,y,o);b.quad([c-d*s-e*s*.5,c+e*s*.2-d*s*.3,c+d*s,c-e*s*.9],'leaf',pick(cols),None,.2)

def shrub(g,r,h,n):
    # leaves spread over a dome, turned outwards, so it reads as a clipped bush
    for _ in range(n):
        a=rng.uniform(0,2*math.pi);e=math.asin(rng.uniform(.02,1));k=rng.uniform(.8,1.02);d=np.array([math.cos(a)*math.cos(e),math.sin(e),math.sin(a)*math.cos(e)]);c=g.at+np.array([d[0]*r*k,Y0+.05+d[1]*h*k,d[2]*r*k]);t=np.cross(d,[.3,1,.2]);t/=np.linalg.norm(t);q=np.cross(d,t);s_=rng.uniform(.07,.12);w=rng.uniform(-.5,.5);t=t*math.cos(w)+q*math.sin(w);q=np.cross(d,t);b.quad([c-t*s_-q*s_*.3,c-q*s_*.75,c+t*s_+q*s_*.2,c+q*s_*.8],'leaf',pick(['#4d7434','#64904a','#3d602c','#5a8340']),None,.2)
def palm(x,z,k,trunk=4.2):
    g=F(b,(x,z),(0,1));H_=trunk*k
    if trunk>1: g.cyl(0,0,.2*k,0,H_,'bark','#8f7a5e',9,.14*k)
    for i in range(16):
        a=2*math.pi*i/16+rng.uniform(-.1,.1);L=rng.uniform(1.9,2.5)*k;up=rng.uniform(.35,1.05);pr=None;d=np.array([math.cos(a),0,math.sin(a)]);sd=np.array([-d[2],0,d[0]]);c_=pick(['#7f9a5a','#93ab6a','#6d8a4c'])
        for t in np.linspace(0,1,6):
            p=np.array([x,H_+Y0,z])+d*L*t+np.array([0,(up*t*1.7-2.0*t*t)*k,0]);w=.26*k*math.sin(math.pi*min(1,.15+t*.85))+.02
            if pr is not None:
                q0,w0=pr
                for s_ in(1,-1): b.quad([q0,p,p+sd*w*s_-np.array([0,w*.45,0]),q0+sd*w0*s_-np.array([0,w0*.45,0])][::s_],'leaf',c_,None,.2)
            pr=(p,w)
for x,z,k_ in PALMS: palm(x,z,k_)
for x,z,k_ in CYC: palm(x,z,k_*1.05,.6)
for x,z,r_ in RB: TREES.append((x,z,r_/3.5))
for a in np.linspace(0,2*math.pi,46)[:-1]:
    g=F(b,(math.cos(a)*14.4,math.sin(a)*14.4),(math.cos(a),math.sin(a)));leafbox(g,-1,1,Y0+.1,Y0+.55,-.5,.5,['#4d7434','#64904a','#3d602c','#7d9f58'],46)
for x,z,r_ in TR: TREES.append((x,z,r_/3.5))
for x,z,r_ in MEDTREES: TREES.append((x,z,r_/3.5))
# small shrubs that run in rows round the park lawn
for l in([(47,102),(58,97),(70,92),(79,89.5)],[(80,93),(76,106),(72,118)],[(78,145),(86,156),(92,162)],[(88,164),(74,168),(60,173)],[(43.5,118),(45,130)],[(50,146),(51,158),(54,170)]):
    L_=LineString(l)
    for t in np.arange(1,L_.length,3.1): p=L_.interpolate(t);g=F(b,(p.x,p.y),(0,1));shrub(g,.62,.95,120)
MEDSH=LineString(MED_S)
for t in np.arange(6,MEDSH.length,1.9):
    p=MEDSH.interpolate(t)
    if rng.random()>.18: g=F(b,(p.x,p.y),(0,1));shrub(g,.42,.5,44)
# flat-roofed park buildings and the two gate cabins
for i,(r_,h) in enumerate(SHEDS):
    pg_=Polygon(r_);c=np.array([pg_.centroid.x,pg_.centroid.y]);wh=i>3
    vs=[Vector(v) for v in r_];tv,_,tf,*_=delaunay_2d_cdt(vs,[],[list(range(len(vs)))],1,1e-4)
    for t in tf:
        T_=[(tv[j][0],h+Y0,tv[j][1]) for j in t];b.tri(up_(T_),'concrete','#f0ece2' if wh else '#6f665d')
    for A,C in zip(r_,r_[1:]+r_[:1]):
        A,C=np.array(A,float),np.array(C,float);d=C-A;n=np.array([d[1],-d[0]])/np.hypot(*d)
        if pg_.contains(Point((A+C)/2+n*.1)):n=-n
        g=F(b,(0,0),n)
        if np.dot(d,g.u[[0,2]])<0:A,C=C,A
        g.at=np.array([A[0],0,A[1]]);L=float(np.hypot(*(C-A)));g.box(-.05,L+.05,h-.05,h+.42,-.22,.06,'plaster','#efe8d9','FBTD')
        g.rect(0,L,Y0,h,0 if wh else -.1,'plaster','#e9e2d4' if wh else '#b9ab97');g.wall(0,L,0)
        for u in np.arange(.2,L-.1,max(2.2,(L-.3)/max(1,round(L/4)))): g.box(u-.14,u+.14,Y0,h,-.1,.08,'plaster','#efe8d9','FLR',.4)
        if wh and n[0]<-.7: g.box(L/2-.5,L/2+.5,Y0,2.2,0,.03,'metal','#4a5a52','F')
# boundary walls and railings
for h,col,l in WALLS:
    for A,C in zip(l,l[1:]):
        A,C=np.array(A,float),np.array(C,float);d=C-A;L=float(np.hypot(*d));n=np.array([d[1],-d[0]])/L;g=F(b,(0,0),n)
        if np.dot(d,g.u[[0,2]])<0:A,C=C,A
        g.at=np.array([A[0],0,A[1]]);g.wall(0,L,0)
        if h>1.15:
            g.box(0,L,0,h,-.12,.12,'plaster',col,'FBT');g.box(0,L,h,h+.08,-.17,.17,'concrete','#e2d9c8','FBTD',.4)
        elif col=='#8f9a86':
            g.box(0,L,0,.45,-.12,.12,'plaster','#d9cfbd','FBT');g.box(0,L,1.35,1.4,-.02,.02,'metal','#3f5a46','FBTD',.2);[g.box(u-.012,u+.012,.45,1.4,-.012,.012,'metal','#3f5a46','FB',.1) for u in np.arange(.1,L,.36)]
        else: g.box(0,L,0,h,-.12,.12,'plaster',col,'FBT')
def lampost(x,z,n,double=False):
    g=F(b,(x,z),n);H=8.2;g.cyl(0,0,.16,0,.5,'metal','#3b4146',10,.1);g.cyl(0,0,.085,.4,H,'metal','#4c5359',10,.05)
    for s in((1,-1) if double else (1,)): g.box(-.03,.03,H-.06,H,*((0,1.9) if s>0 else (-1.9,0)),'metal','#4c5359');o=1.75*s;g.box(-.13,.13,H-.09,H-.01,o-.38,o+.38,'metal','#3b4146');b.quad([g.P(-.1,H-.095,o-.33),g.P(.1,H-.095,o-.33),g.P(.1,H-.095,o+.33),g.P(-.1,H-.095,o+.33)],'lamp','#ffffff',None,.2);LAMPS.append([float(v) for v in g.P(0,H-.2,o)])
    b.walls.append([round(x-.1,2),round(z,2),round(x+.1,2),round(z,2)])

# lamps down the MM Alam Road median, about 30 m apart (50 poles on 1.48 km)
L_=LineString(MED_S)
for t in np.arange(14,L_.length,29.6):
    p=L_.interpolate(t);q_=L_.interpolate(t+.5);d=np.array([q_.x-p.x,q_.y-p.y]);d/=np.hypot(*d);lampost(p.x,p.y,(-d[1],d[0]),True)
for x,z,n in((-60,8.6,(0,1)),(-92,11.6,(0,1)),(-124,12.6,(0,1)),(70,-23,(.4,.9)),(98,-36,(.4,.9)),(127,-48,(.4,.9))): lampost(x,z,n,True)
for a in(45,135,225,315): lampost(math.cos(math.radians(a))*13.2,math.sin(math.radians(a))*13.2,(math.cos(math.radians(a)),math.sin(math.radians(a))))
# hoardings, only where the photo shows their frames: the north-west corner, and the roofs either side of College Road
def hoard(x,z,n,w,h,y,i,legs):
    g=F(b,(x,z),n);g.box(-w/2-.12,w/2+.12,y-.12,y+h+.12,-.22,0,'metal','#4a3a34');g.rect(-w/2,w/2,y,y+h,.01,'bill%d'%i,uv=(0,0,1,1))
    for u in np.linspace(-w*.42,w*.42,4): g.box(u-.06,u+.06,legs,y+h,-.5,-.38,'metal','#7a4a3c');g.box(u-.05,u+.05,legs,legs+.1,-2.6,-.4,'metal','#7a4a3c')
    [g.box(-w/2,w/2,yy,yy+.08,-.5,-.4,'metal','#7a4a3c') for yy in np.linspace(legs+.5,y+h,5)]
hoard(-12.6,-23.6,(.86,.5),9,4.6,5.2,0,0);hoard(-20.5,-17.6,(.42,.9),9,4.6,5.2,1,0);hoard(36.5,8.5,(-.86,-.51),13,5,8.6,3,6.9);hoard(11.2,-36,(-.75,.66),7,3.6,8.6,2,7.6)
tri_=[(-29,-20.6),(-10.8,-34.6),(-11.8,-27),(-13.5,-22.2),(-19.5,-17.4),(-28,-15.4)]
for A,C in zip(tri_,tri_[1:]+tri_[:1]):
    A,C=np.array(A,float),np.array(C,float);d=C-A;n=np.array([d[1],-d[0]])/np.hypot(*d)
    if Polygon(tri_).contains(Point((A+C)/2+n*.1)):n=-n
    g=F(b,(0,0),n)
    if np.dot(d,g.u[[0,2]])<0:A,C=C,A
    g.at=np.array([A[0],0,A[1]]);L=float(np.hypot(*(C-A)));g.rect(0,L,0,3.4,0,'plaster','#cdbba6');g.box(0,L,3.4,3.7,-.2,.1,'metal','#7a4a3c','FBTD');g.wall(0,L,0)
vs=[Vector(v) for v in tri_];tv,_,tf,*_=delaunay_2d_cdt(vs,[],[list(range(6))],1,1e-4);[b.tri(up_([(tv[j][0],3.55,tv[j][1]) for j in t]),'concrete','#a07a68') for t in tf]
import pickle
RD=[[(round(x,2),round(z,2)) for x,z in r.simplify(.15).coords] for g in(getattr(road,'geoms',None) or [road]) for r in[g.exterior]+list(g.interiors)]
names=[('MM Alam Road',7,MED_S),('MM Alam Road',7,N_MID),('Zahoor Elahi Road',7,[((a[0]+c_[0])/2,(a[1]+c_[1])/2) for a,c_ in zip(Z_N[:6],Z_S[::-1][:6])]),('College Road',7,[(30,-10),(62,-20),(100,-34),(150,-60)]),('Javed Iqbal Street',4,LANES[0][1]),('Javed Iqbal Street',4,LANES[2][1]),('Doongi Ground',14,[(60,110),(62,160)]),('Doongi Ground',30,[(100,110),(130,130)]),('Doongi Ground',30,[(140,75),(190,70),(190,100)])]
print('trees',len(TREES),'lamps',len(LAMPS),'walls',len(b.walls),'hot',[h['id'] for h in HOT],'road area',round(road.area),'sheet',len(b.q['solar']))
print({k:len(v) for k,v in b.q.items()})
pickle.dump(dict(q=b.q,t=b.t,LAMPS=LAMPS,TREES=[t for t in TREES if t[2]>.05],CARS=[],walls=b.walls,HOT=HOT,PATHS=[],roads=[(n,w,[(round(float(x),1),round(float(z),1)) for x,z in p]) for n,w,p in names],foot=[(q['id'],[(round(float(x),1),round(float(z),1)) for x,z in q['p']],G+(q['fl']-1)*FH) for q in BLD],rd=RD,sunk=dict(p=FIELD2,d=DEP,w=SL)),open('scene.pkl','wb'))
