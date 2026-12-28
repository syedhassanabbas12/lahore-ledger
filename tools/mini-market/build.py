import bpy, math, json, sys, numpy as np
sys.path.insert(0,'/home/claude/mm')
from kit import *; from plan import *
from shapely.geometry import LineString,Polygon,Point,box as sbox
from shapely.ops import unary_union
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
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
        for i in range(len(pts)): p,q=pts[i],pts[(i+1)%len(pts)];b.tri([P(c,(y0+top)/2,.02),P(p[0],p[1],.02),P(q[0],q[1],.02)],'paint','#2e5a4c')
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
    if 'side' in q: fronts[q['side'][0]]=q['side'][1] if isinstance(q['side'][1],list) else [q['side'][1]]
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
    for t in tf: b.tri([(tv[i][0],H,tv[i][1]) for i in t],'concrete','#b5ab9c')
    # roof clutter
    f=F(b,c,E[front][2]);
    if q['st']!='masjid':
        for s in range(1 if far else 3):
            u,o=rng.uniform(-3,3),rng.uniform(-3,3);t=pick(['#1f5f9e','#222426','#2b6da8']);f.box(u-.6,u+.6,H,H+.5,o-.6,o+.6,'brick','#fff','FBLR',.4);f.cyl(u,o,.58,H+.5,H+1.7,'paint',t,12);f.cyl(u,o,.58,H+1.7,H+1.95,'paint',t,12,.2)
        f.box(-1.6,1.6,H,H+2.5,-4.5,-1.6,'plaster','#d9d0c0',lm=.5)
    else:
        for u,o,r in((0,0,4.2),(-9,0,2.4),(9,0,2.4)):
            f.cyl(u,o,r,H,H+1.4,'plaster','#f4f1e9',20,cap=False);N=7
            for k in range(N): a0,a1=[math.pi/2*x/N for x in(k,k+1)];bul=1.04;f.cyl(u,o,r*bul*math.cos(a0)**.8,H+1.4+r*1.12*math.sin(a0),H+1.4+r*1.12*math.sin(a1),'paint','#e9ece6' if r<4 else '#3f7d6c',20,max(.03,r*bul*math.cos(a1)**.8 if k<N-1 else .03),cap=False)
            f.cyl(u,o,.05,H+1.4+r*1.12,H+3+r*1.12,'metal','#d8b45a',6)
        for u in(-19,19):
            f.cyl(u,9,1.3,0,H+8,'plaster','#f4f1e9',12,1.05);f.cyl(u,9,1.8,H+8,H+8.5,'concrete','#e8e3d8',12);f.cyl(u,9,.95,H+8.5,H+11.3,'plaster','#f4f1e9',12);f.cyl(u,9,1.25,H+11.3,H+12.3,'paint','#3f7d6c',12,.75);f.cyl(u,9,.75,H+12.3,H+13.6,'paint','#3f7d6c',12,.03);f.wall(u-1.2,u+1.2,10)
# ---------- ground
DOM=sbox(-200,-160,175,300);bl=unary_union(foot)
road=unary_union([LineString(p).buffer(w,cap_style=2,join_style=1) for _,w,p in ROADS]);ring=Point(0,0).buffer(23.2,48);isle=Point(0,0).buffer(14.6,40)
road=road.difference(Point(0,0).buffer(20)).union(ring).difference(isle).buffer(1.6,join_style=1).buffer(-1.6,join_style=1).intersection(DOM)
slim=[g for g in(DOM.difference(road)).geoms]
green=Polygon(GREEN[0]).difference(road.buffer(3.2));med=[g for g in slim if g.area<900 and g.distance(Point(0,0))>5 and not g.intersects(bl) and g.buffer(-3.6).is_empty];medu=unary_union(med) if med else Polygon()
walk=road.buffer(2.6,join_style=1).intersection(DOM).difference(road).difference(medu).difference(isle).difference(bl)
plots=unary_union([p.buffer(17,join_style=2) for p,q in zip(foot,BLD) if not q.get('far')]).buffer(5).buffer(-5).difference(road).difference(walk).difference(medu).difference(isle).difference(bl).difference(green)
soil=DOM.difference(unary_union([road,walk,plots,medu,isle,green.buffer(0)]))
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
flat(road,0,'asphalt');flat(walk,Y0,'slab');flat(plots,Y0,'paver');flat(soil,Y0-.01,'dust');flat(green,Y0+.02,'grass');flat(medu.buffer(-.25),Y0+.1,'grass');flat(medu.difference(medu.buffer(-.25)),Y0+.1,'concrete','#cfc8bb')
# kerbs, painted in black and yellow blocks
def kerb(line,y,out,stripe=True):
    L=line.length;n=max(1,round(L/1.0))
    for i in range(n):
        p,q=[np.array(line.interpolate(L*t/n).coords[0]) for t in(i,i+1)]
        d=q-p
        if np.hypot(*d)<.02: continue
        m=np.array([d[1],-d[0]])/np.hypot(*d);mid=(p+q)/2
        if not road.contains(Point(mid+m*.1)): m=-m
        f=F(b,(0,0),m);A,C=(p,q) if np.dot(d,f.u[[0,2]])>0 else (q,p);f.at=np.array([A[0],0,A[1]]);l=np.hypot(*d);c=('#d8b23a' if i%2 else '#24221f') if stripe else '#c9c1b3';near=math.hypot(*mid)<130
        if near: f.rect(0,l,0,y,0,'paint',c,lm=.6);b.quad([f.P(0,y+.004,0),f.P(l,y+.004,0),f.P(l,y+.004,-.17),f.P(0,y+.004,-.17)],'paint',c,None,.6)
        else: f.rect(0,l,0,y,0,'concrete','#bdb5a8',lm=.4)
for g in(getattr(road,'geoms',None) or [road]):
    for r in[g.exterior]+list(g.interiors):
        pl=Polygon(r);m=any(pl.symmetric_difference(x).area<x.area*.1 for x in med);kerb(LineString(r.coords),Y0+(.1 if m else 0),0)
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
for n,w,p in ROADS:
    if w>=4: dash(LineString(p),0,3,4.5,.13);dash(LineString(p),w-.35,6,.02,.1);dash(LineString(p),-(w-.35),6,.02,.1)
for ang in(100,-80,8,-20): # zebra crossings, just back from the ring
    pass
def zebra(c,dirn,half):
    d=np.array(dirn)/np.hypot(*dirn);n=np.array([-d[1],d[0]])
    for k in np.arange(-half+.4,half-.3,1.0):
        P=[np.array(c)+n*(k+a)+d*z for a,z in((0,-1.4),(.5,-1.4),(.5,1.4),(0,1.4))];P=[(v[0],.007,v[1]) for v in P]
        if np.cross(np.array(P[1])-P[0],np.array(P[2])-P[0])[1]<0:P=P[::-1]
        b.quad(P,'mark','#dedacd',None,.4)
zebra((4.6,33.5),(.12,1),4);zebra((11.8,34),(-.05,1),4);zebra((-13.6,-30.5),(.25,1),4);zebra((-1.5,-33),(.4,1),4);zebra((-34,-1.3),(1,-.12),4);zebra((-34,11),(1,-.05),4);zebra((34.5,-17.5),(1,-.36),4);zebra((35.5,-5.2),(1,-.42),4)
# ---------- the round garden: hedge, flower beds, lamps
f=F(b,(0,0),(0,1));flat(isle.buffer(-.4),Y0+.12,'grass');flat(isle.difference(isle.buffer(-.4)),Y0+.12,'concrete','#d2cabc');flat(Point(0,0).buffer(4.6,20),Y0+.14,'slab')
f.cyl(0,0,3,Y0,Y0+.55,'stone','#ffffff',28,cap=False);f.cyl(0,0,2.75,Y0+.3,Y0+.31,'water','#ffffff',28);f.cyl(0,0,3.02,Y0+.55,Y0+.6,'concrete','#e6e0d4',28);f.cyl(0,0,.35,Y0,Y0+1.5,'stone','#fff',12,.22);f.cyl(0,0,.3,Y0+1.5,Y0+1.75,'concrete','#eee8dc',16,1.05);f.cyl(0,0,.12,Y0+1.7,Y0+2.5,'stone','#fff',10,.09);f.cyl(0,0,.15,Y0+2.5,Y0+2.65,'concrete','#eee8dc',14,.55)
for i in range(16): a0,a1=[2*math.pi*k/16 for k in(i,i+1)];b.walls.append([round(3.1*math.cos(a0),2),round(3.1*math.sin(a0),2),round(3.1*math.cos(a1),2),round(3.1*math.sin(a1),2)])
def leafbox(g,u0,u1,y0,y1,o0,o1,cols,n): 
    for _ in range(n):
        u,y,o=rng.uniform(u0,u1),rng.uniform(y0,y1),rng.uniform(o0,o1);s=rng.uniform(.05,.10);d=rng.normal(size=3);d/=np.linalg.norm(d);e=np.cross(d,rng.normal(size=3));e/=np.linalg.norm(e);c=g.P(u,y,o);b.quad([c-d*s-e*s*.5,c+e*s*.2-d*s*.3,c+d*s,c-e*s*.9],'leaf',pick(cols),None,.2)
for i in range(44):
    a=2*math.pi*(i+.5)/44
    if i%11 in(0,): continue
    g=F(b,(math.cos(a)*13.3,math.sin(a)*13.3),(math.cos(a),math.sin(a)));g.box(-.92,.92,Y0+.1,Y0+.62,-.3,.3,'grass','#7f9a62',lm=.6);leafbox(g,-.98,.98,Y0+.3,Y0+.7,-.36,.36,['#48702f','#5d8a3a','#38592a','#6f9a48'],70)
for i in range(6):
    a=2*math.pi*(i+.5)/6;g=F(b,(math.cos(a)*8.2,math.sin(a)*8.2),(math.cos(a),math.sin(a)));g.cyl(0,0,1.25,Y0+.1,Y0+.24,'dust','#7a5f47',14);leafbox(g,-.95,.95,Y0+.22,Y0+.5,-.95,.95,['#d1435b','#f0b429','#f6efe4','#e8763a','#48702f','#5d8a3a'],190)
    if i%2: TREES.append((math.cos(a+.5)*10.4,math.sin(a+.5)*10.4,.8))
# ---------- street furniture along the kerbs
def clear(x,z,r): return not road.buffer(r).contains(Point(x,z)) and bl.distance(Point(x,z))>r
def lampost(x,z,n,double=False):
    g=F(b,(x,z),n);H=8.2;g.cyl(0,0,.16,0,.5,'metal','#3b4146',10,.1);g.cyl(0,0,.085,.4,H,'metal','#4c5359',10,.05)
    for s in((1,-1) if double else (1,)): g.box(-.03,.03,H-.06,H,*((0,1.9) if s>0 else (-1.9,0)),'metal','#4c5359');o=1.75*s;g.box(-.13,.13,H-.09,H-.01,o-.38,o+.38,'metal','#3b4146');b.quad([g.P(-.1,H-.095,o-.33),g.P(.1,H-.095,o-.33),g.P(.1,H-.095,o+.33),g.P(-.1,H-.095,o+.33)],'lamp','#ffffff',None,.2);LAMPS.append([float(v) for v in g.P(0,H-.2,o)])
    b.walls.append([round(x-.1,2),round(z,2),round(x+.1,2),round(z,2)])
def along(p,off,step,start=0):
    l=LineString(p);s=start
    while s<l.length:
        a=np.array(l.interpolate(s).coords[0]);q=np.array(l.interpolate(min(l.length,s+.5)).coords[0])-np.array(l.interpolate(max(0,s-.5)).coords[0]);q/=np.hypot(*q);n=np.array([-q[1],q[0]]);yield a+n*off,-n*np.sign(off),q;s+=step
poles=[]
for k,(n,w,p) in enumerate(ROADS[:8]):
    side=[1,-1,1,-1,-1,1,-1,1][k]
    for (x,z),nn,q in along(p,side*(w+.7),27,9+k*3%11):
        if math.hypot(x,z)<26 or math.hypot(x,z)>190 or not walk.buffer(.3).contains(Point(x,z)): continue
        lampost(x,z,nn)
    for (x,z),nn,q in along(p,side*(w+1.4),13,5+k*2):
        if math.hypot(x,z)>27 and math.hypot(x,z)<185 and bl.distance(Point(x,z))>3.4 and walk.buffer(1.5).contains(Point(x,z)) and all(math.hypot(x-l[0],z-l[2])>3 for l in LAMPS) and math.hypot(x+7,z-31)>9 and math.hypot(x-13,z-41)>5 and rng.random()>.25: TREES.append((float(x),float(z),float(rng.uniform(.75,1.15))))
for a in(45,135,225,315): lampost(math.cos(math.radians(a))*12.2,math.sin(math.radians(a))*12.2,(math.cos(math.radians(a)),math.sin(math.radians(a))))
for g in med:
    x0,z0,x1,z1=g.bounds
    if max(x1-x0,z1-z0)<12: continue
    for t in np.linspace(.05,.95,int(max(x1-x0,z1-z0)/11)):
        zz=z0+(z1-z0)*t if z1-z0>x1-x0 else None;cut=g.intersection(LineString([(x0-1,zz),(x1+1,zz)]) if zz is not None else LineString([(x0+(x1-x0)*t,z0-1),(x0+(x1-x0)*t,z1+1)]))
        if cut.is_empty: continue
        c=cut.centroid
        if math.hypot(c.x,c.y)>24 and g.exterior.distance(c)>.5: TREES.append((c.x,c.y,float(rng.uniform(.5,.72))))
# wooden-pole tangle: concrete poles, transformer, sagging cables
P0=[(-10.5,-84),(-6.5,-62),(-14.5,-28.5) if 0 else (6.3,-33.8),(29.5,-34.6)];P1=[(-7.8,29.8) if 0 else (-6.6,30),(-3.4,49),(-.4,72)if 0 else(-.2,69.5),(3.6,92),(8.2,117),(13.6,143),(19.6,170),(24.6,192)]
def cable(A,C,sag,mat='wire'):
    A,C=np.array(A),np.array(C);n=8;pts=[A+(C-A)*t-np.array([0,sag*4*t*(1-t),0]) for t in np.linspace(0,1,n+1)]
    for p,q in zip(pts,pts[1:]):
        d=(q-p)/np.linalg.norm(q-p);s=np.cross(d,[0,1,0]);s/=np.linalg.norm(s)
        for v in(s*.014,np.array([0,.014,0])): b.quad([p-v,p+v,q+v,q-v],mat,'#141414',None,.05)
for line in(P0,P1):
    last=None
    for i,(x,z) in enumerate(line):
        g=F(b,(x,z),(1,0));g.cyl(0,0,.17,0,9.2,'concrete','#c9c1b4',8,.1);tops=[g.P(u,y,0) for u,y in((-.7,8.7),(0,8.75),(.7,8.7),(-.25,7.2),(.2,6.9),(0,6.6),(.15,6.3),(-.1,6.1))];g.box(-.85,.85,8.55,8.65,-.05,.05,'metal','#6b6b68');b.walls.append([x-.1,z,x+.1,z])
        for u in(-.7,0,.7): g.cyl(u,0,.05,8.65,8.8,'paint','#7a3a24',6)
        if i%3==1: g.cyl(0,.45,.36,6.7,7.8,'paint','#7f8a86',12);[g.cyl(u,.45,.04,7.8,8.05,'paint','#7a3a24',6) for u in(-.18,0,.18)]
        if last is not None: [cable(A,C,.5+.25*k%.7) for k,(A,C) in enumerate(zip(last,tops))]
        last=tops
        c=min(foot,key=lambda q:q.distance(Point(x,z)));e=c.exterior.interpolate(c.exterior.project(Point(x,z)))
        for k in range(3): cable(tops[4+k],(e.x+rng.uniform(-2,2)*0,4.9+k*.35,e.y),.35)
# billboards. The app paints live air and headlines on them.
BILL=[((-19.5,-24.8),(.62,.78),7.5,3.6,5.2),((24.5,24),(-.7,-.7),7.5,3.6,5.2),((17.5,-31),(-.2,1),6,3,6),((9.5,96),(-1,-.2),7,3.4,5)]
for i,((x,z),n,w,h,y) in enumerate(BILL):
    g=F(b,(x,z),n);[g.cyl(u,-.3,.16,0,y+h,'metal','#565d62',10,.13) for u in((-w*.28,w*.28) if w>6 else (0,))];g.box(-w/2-.12,w/2+.12,y-.12,y+h+.12,-.22,0,'metal','#33383c');g.rect(-w/2,w/2,y,y+h,.01,'bill%d'%i,uv=(0,0,1,1));g.box(-w/2,w/2,y-.55,y-.5,.1,.8,'metal','#565d62')
    for u in np.linspace(-w*.35,w*.35,3): g.box(u-.03,u+.03,y-.5,y-.45,0,1.1,'metal','#565d62');g.box(u-.14,u+.14,y-.52,y-.4,.95,1.15,'metal','#22262a')
    [b.walls.append([round(float(v),2) for v in(g.P(u-.2,0,-.3)[0],g.P(u-.2,0,-.3)[2],g.P(u+.2,0,-.3)[0],g.P(u+.2,0,-.3)[2])]) for u in((-w*.28,w*.28) if w>6 else (0,))]
# green road signs at the corners
for (x,z),n,t in(((9.3+6.6,29.2),(0,-1),'MM Alam Road'),((-26.5,20),(1,0),'Zahoor Elahi Rd'),((30.5,-23.4),(-1,0),'College Road'),((-20.6,-26),(.3,1),'MM Alam Road')):
    if road.contains(Point(x,z)): print('sign on road',t)
    g=F(b,(x,z),n);[g.cyl(u,0,.035,0,2.9,'metal','#8d9296',8) for u in(-.95,.95)];g.box(-1.2,1.2,2.25,2.95,-.02,.02,'paint','#00653a');g.box(-1.16,1.16,2.29,2.31,.02,.022,'paint','#fff','F',.1);g.box(-1.16,1.16,2.89,2.91,.02,.022,'paint','#fff','F',.1);letters(g,t,0,2.6,.26,2,.02,'#ffffff','montserrat',.01);b.walls.append([x-1,z,x+1,z] if n[0]==0 else [x,z-1,x,z+1])
# benches, bins, planters, bollards and parked vehicles on the forecourts
for k,(n,w,p) in enumerate(ROADS[:8]):
    side=[1,-1,1,-1,-1,1,-1,1][k]
    for j,((x,z),nn,q) in enumerate(along(p,side*(w+4.9),2.75,14)):
        if math.hypot(x,z)<29 or math.hypot(x,z)>185 or bl.distance(Point(x,z))<3.1 or not plots.buffer(.8).contains(Point(x,z)) or not plots.union(walk).contains(Point(x,z)): continue
        if any(math.hypot(x-h['door'][0],z-h['door'][1])<5.5 for h in HOT) or any(math.hypot(x-c[0],z-c[1])<2.5 for c in CARS): continue
        if any(math.hypot(x-t[0],z-t[1])<2.6 for t in TREES): continue
        r=rng.random()
        if r<.18: continue
        kind='car' if r<.62 else 'hatch' if r<.8 else 'bike';a=math.atan2(-nn[0],-nn[1])
        for u in((-.75,0,.75) if kind=='bike' else (0,)): CARS.append([round(float(x+q[0]*u),2),round(float(z+q[1]*u),2),round(a+(0 if kind!='bike' else .15),3),kind])
PATHS=[]
for g in slim:
    if g.area<900: continue
    r=g.buffer(-2.05)
    for q in(getattr(r,'geoms',None) or [r]):
        if q.is_empty: continue
        ln=LineString(q.exterior.coords).intersection(sbox(-125,-98,110,200)).difference(unary_union([p.buffer(.9) for p in foot]))
        from shapely.ops import linemerge
        ln=linemerge(ln) if ln.geom_type=='MultiLineString' else ln
        for l in(getattr(ln,'geoms',None) or [ln]):
            if l.geom_type=='LineString' and l.length>25:
                c=[(round(float(x),1),round(float(z),1)) for x,z in l.simplify(.15).coords]
                on=[p for p in c if -124<p[0]<109 and -97<p[1]<199]
                if len(on)>=2: PATHS.append(c)
print('paths',len(PATHS),[round(LineString(p).length) for p in PATHS])
print('trees',len(TREES),'cars',len(CARS),'lamps',len(LAMPS),'walls',len(b.walls),'hot',[h['id'] for h in HOT])
print({k:len(v) for k,v in b.q.items()});print({k:len(v) for k,v in b.t.items()})
import pickle;pickle.dump(dict(q=b.q,t=b.t,LAMPS=LAMPS,TREES=TREES,CARS=CARS,walls=b.walls,HOT=HOT,PATHS=PATHS,roads=[(n,w,[(round(x,1),round(z,1)) for x,z in p]) for n,w,p in ROADS],foot=[(q['id'],[(round(float(x),1),round(float(z),1)) for x,z in q['p']],G+(q['fl']-1)*FH) for q in BLD],road=[[(round(x,1),round(z,1)) for x,z in r.simplify(.3).coords] for r in [road.exterior]+list(road.interiors)] if road.geom_type=='Polygon' else None),open('scene.pkl','wb'))
