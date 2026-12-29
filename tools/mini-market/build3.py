# One stretch of MM Alam Road: python build3.py 1..4
import sys,re,pickle,json,math
K=int(sys.argv[1]);SRC=open('/home/claude/mm/build2.py').read()
from plan3 import *
import plan3
SEC={1:(262,692),2:(692,1118),3:(1118,1572),4:(1572,2062)}[K];Z0,Z1=SEC
from shapely.geometry import box as sbox
DOM=unary_union([CL.buffer(105,cap_style=2,join_style=2)]).intersection(sbox(-600,Z0,600,Z1))
if K==4: DOM=DOM.intersection(sbox(-335,Z0,-100,Z1))
if K==3: DOM=DOM.intersection(sbox(-245,Z0,40,Z1))
rng_=np.random.default_rng(40+K)
WAY=LineString(MEDN+[CH]+MEDS)
CR,WH,GY,TN='#efe6d6','#f3f1ec','#c9c5bd','#d9cbb4'
PLACES=json.load(open('/home/claude/lahore-ledger/data/places.json'))['places'];B=[];CAN=[]
for q in buildings():
    c=q['g'].centroid
    if not(Z0<=c.y<Z1) or not DOM.contains(Point(c.x,c.y)): continue
    if q['i'] in CANOPY: CAN.append((q,CANOPY[q['i']]));continue
    n=WAY.interpolate(WAY.project(c));w=np.array([n.x-c.x,n.y-c.y]);w=w/np.hypot(*w);d=q['g'].distance(WAY);h=q['h'];r=rng_.random()
    shopf=d<31 and q['g'].area>90 and not any(z0-2<c.y<z1+2 and (c.x-n.x)*s>0 for s,z0,z1 in WALLED)
    st=('glass' if r<.55 else 'acp') if h>17 else ('acp' if r<.5 else 'stucco') if shopf else 'stucco'
    col=[WH,CR,GY,TN,'#e4ddd0','#d5cfc4'][int(rng_.integers(6))]
    if st=='glass': col=['#6f8494','#9fb0b8','#bdbbb4','#7d8a90'][int(rng_.integers(4))]
    p=[(round(x,2),round(z,2)) for x,z in list(q['g'].exterior.coords)[:-1]]
    b_=dict(id=f"g{q['i']}",p=p,h=h,fl=max(1,round((h-4.4)/3.35)+1),st=st,col=col,roof=['#b5ab9c','#9c9184','#c4bdb0','#8d8375','#d5cec2'][int(rng_.integers(5))],tw=(float(w[0]),float(w[1])),top=None)
    if q['i'] in SOLAR: b_['solar']=2
    if q['g'].area<120 or q.get('flat'): b_['flat']=1
    if d>36 and not(h>17 and d<55): b_['far']=1
    if shopf:
        # frontage length facing the road decides how many shops
        best=0
        for (ax,az),(cx,cz) in zip(p,p[1:]+p[:1]):
            L=math.hypot(cx-ax,cz-az);nv=np.array([cz-az,-(cx-ax)])/max(L,.01)
            if abs(nv@w)>.8: best=max(best,L)
        k=max(1,min(3,round(best/11)));kinds=['dining','shoes','furniture','office','diner','books','sweets','clothes'];nearby=[a['k'] for a in sorted(PLACES,key=lambda a:q['g'].distance(Point(a['x'],a['z']))) if q['g'].distance(Point(a['x'],a['z']))<14]
        if best>4.5: b_['multi']=[dict(name='',kind=nearby[j] if j<len(nearby) else kinds[int(rng_.integers(8))],bg='#34322f',fg='#ffffff',font='jost') for j in range(k)]
    B.append(b_)
print('section',K,'buildings',len(B),'shopfronts',sum(len(b.get('multi',[])) for b in B),'near',sum(not b.get('far') for b in B))
SLOTS=[]
def SLOT(f,u,y,W,s): 
    P=f.P(u,y,.235);SLOTS.append([round(float(P[0]),2),round(float(P[1]),2),round(float(P[2]),2),round(float(f.n[0]),3),round(float(f.n[2]),3),round(min(W*.94,9.5),2),s['kind']])
head,rest=SRC.split('# ---------- ground, from the traced edges')
head=head.replace('from kit import *; from plan2 import *','from kit import *').replace('BLD=B2;TR=list(TREES)','BLD=PB').replace("letters(f,s['name'],um,(top+G+.12)/2,.58,W*.84,.22,s['fg'],s['font'])","SLOT(f,um,(top+G+.12)/2,W,s)")
head=head.replace("want=SEG[q.get('tw','N' if q['id']=='khaadi' else 'W')];front=max(range(len(E)),key=lambda i:E[i][2]@np.array(want)+(.0 if E[i][1]>6 else -1))","want=q['tw'];front=max(range(len(E)),key=lambda i:E[i][2]@np.array(want)+min(E[i][1],14)*.03)")
head=head.replace('u+=rng.uniform(.055,.085)','u+=rng.uniform(.15,.22)')
assert "want=q['tw']" in head and 'SLOT(f' in head
PB=B
exec(compile(head,'head','exec'))
def grab(n):
    m=re.search(r'^def %s\(.*?(?=^\S)'%n,rest,re.S|re.M);return m.group(0)
for n in('flat','kerb','leafbox','shrub','lampost'): exec(compile(grab(n),n,'exec'))
off=lambda l,d:LineString(l).offset_curve(d)
clip=lambda g:g.intersection(DOM)
bl=unary_union([Polygon(q['p']) for q in PB])
AN=LineString(MEDN+[(-127.5,1468)]).buffer(HN,cap_style=2,join_style=1);AS=LineString([(-138.5,1526)]+MEDS).buffer(HS,cap_style=2,join_style=1);ring=Point(CH).buffer(CR_OUT,64);isle=Point(CH).buffer(CR_IN,64)
az=Polygon(AZ);cut=unary_union([Polygon(CUTW),Polygon(CUTE)]);nose=unary_union([Polygon(NOSEW),Polygon(NOSEE)])
main=unary_union([AN,AS,ring,Polygon(NJ_N+NJ_S[::-1]),Polygon(MK_N+MK_S[::-1]),az])
main=main.buffer(1.5).buffer(-3).buffer(1.5)
mN=LineString(MEDN).buffer(.62,cap_style=1,join_style=1)
for a,c in CUTN: mN=mN.difference(sbox(-400,a,400,c))
mS=LineString(MEDS).buffer(1.25,cap_style=1,join_style=1);mJ=LineString(NJ_M).buffer(1.5,cap_style=1);mK=LineString(MK_M).buffer(1.1,cap_style=1);mG=LineString(GHM).buffer(.5,cap_style=1);fl=Polygon(FLARE)
for z,_ in ZEBRA: mN=mN.difference(sbox(-400,z-1.8,400,z+1.8));mS=mS.difference(sbox(-400,z-1.8,400,z+1.8))
mS=mS.intersection(sbox(-400,0,400,1963))
meds=[clip(g) for g in(mN,mS,mJ,mK,mG,fl)];medu=unary_union(meds)
lanes=clip(unary_union([LineString(l).buffer(w,cap_style=2,join_style=1) for w,l in LANES3])).difference(main).difference(bl).difference(mG)
road=clip(main).difference(isle).difference(medu).difference(cut).difference(nose);allr=road.union(lanes)
# five-foot footpaths each side of MM Alam Road, none on the side streets
foota=unary_union([AN.buffer(1.55,cap_style=2),AS.buffer(1.55,cap_style=2)]).difference(main).difference(lanes).difference(bl).intersection(DOM)
U=lambda L:clip(unary_union([Polygon(p) for p in L])) if L else Polygon()
red,grs,dry,bare=[U(L).difference(allr).difference(foota).difference(bl) for L in(RED,GRASS,DRY,BARE)]
isl=clip(isle)
fore=unary_union([LineString(MEDN).buffer(27,cap_style=2),LineString(MEDS).buffer(28,cap_style=2),Point(CH).buffer(54),clip(az).buffer(7)]+[LineString(l).buffer(w+5,cap_style=2) for w,l in LANES3])
# garden plots behind walls
yard=[]
for s,z0,z1 in WALLED:
    L=LineString(MEDN if z1<1460 else MEDS);h=HN if z1<1460 else HS;a=L.buffer(60,single_sided=False,cap_style=2).intersection(sbox(-400,z0,400,z1));pth=L.intersection(sbox(-400,z0-30,400,z1+30));pth=max(getattr(pth,'geoms',[pth]),key=lambda q:q.length)
    side=pth.buffer(-s*48,single_sided=True).difference(pth.buffer(-s*(h+4.4),single_sided=True)).intersection(sbox(-400,z0,400,z1))
    if side.is_empty or side.area<20: side=pth.buffer(s*48,single_sided=True).difference(pth.buffer(s*(h+4.4),single_sided=True)).intersection(sbox(-400,z0,400,z1))
    c=side.centroid;n_=L.interpolate(L.project(c));assert (c.x-n_.x)*s>0,(s,z0,z1,c)
    yard.append((side,s,z0,z1,h,L))
yards=clip(unary_union([y[0] for y in yard])).difference(unary_union([allr,foota,bl,medu]))
base=unary_union([allr,isl,medu,foota,bl,red,grs,dry,bare,cut,nose])
yards=yards.difference(base);fore=clip(fore).difference(base).difference(yards);soil=DOM.difference(unary_union([base,yards,fore]))
flat(DOM.difference(cut),-.05,'dust','#8f8578',60);flat(road,0,'asphalt');flat(lanes,.02,'lane');flat(foota,Y0,'slab');flat(fore,Y0-.02,'paver','#d8cec2');flat(red,Y0-.02,'paver','#c98d78');flat(soil,Y0-.03,'dust','#d3cfca');flat(bare,Y0-.03,'dust','#d8b89c');flat(grs,Y0,'grass');flat(dry,Y0,'grass','#d8bd86');flat(yards,Y0,'grass','#a8b387')
for g,c in zip(meds,('#b9a887','#8f8a66','#ffffff','#ffffff','#d8cfba','#ffffff')):
    if g.is_empty: continue
    i=g.buffer(-.2);flat(i,Y0+.02,'grass' if c in('#ffffff','#8f8a66') else 'dust',c);flat(g.difference(i),Y0+.02,'concrete','#e6dcc0')
med=meds
for g in(getattr(road,'geoms',None) or [road]):
    for r in[g.exterior]+list(g.interiors):
        # no kerb where a section meets the next, or where the road drops into the underpass
        for q in getattr(LineString(r.coords).difference(DOM.exterior.buffer(.05)).difference(cut.buffer(.3)),'geoms',[LineString(r.coords).difference(DOM.exterior.buffer(.05)).difference(cut.buffer(.3))]):
            if q.geom_type=='LineString' and q.length>.3:
                L=q.length;n=max(1,round(L/4))
                for i in range(n):
                    p_,q_=[np.array(q.interpolate(L*t/n).coords[0]) for t in(i,i+1)];d=q_-p_
                    if np.hypot(*d)<.03: continue
                    m=np.array([d[1],-d[0]])/np.hypot(*d);mid=np.array(q.interpolate(L*(i+.5)/n).coords[0])
                    if not road.contains(Point(mid+m*.12)): m=-m
                    f=F(b,(0,0),m);A,C=(p_,q_) if np.dot(d,f.u[[0,2]])>0 else (q_,p_);f.at=np.array([A[0],0,A[1]]);l=np.hypot(*d);c='#e3d9b4'
                    f.rect(0,l,0,Y0+.02,0,'paint',c,lm=.6);b.quad([f.P(0,Y0+.024,0),f.P(l,Y0+.024,0),f.P(l,Y0+.024,-.17),f.P(0,Y0+.024,-.17)],'paint',c,None,.6)
def dash(ln,seg,gap,w):
    for ln in getattr(ln,'geoms',[ln]):
        if ln.geom_type!='LineString': continue
        s=2.
        while s<ln.length-seg:
            p,q=[np.array(ln.interpolate(t).coords[0]) for t in(s,s+seg)];s+=seg+gap
            if math.dist(p,CH)<CR_OUT+1 or math.dist(q,CH)<CR_OUT+1: continue
            d=(q-p)/np.hypot(*(q-p));n=np.array([-d[1],d[0]])*w/2;P=[p-n,p+n,q+n,q-n];P=[(k[0],.006,k[1]) for k in P]
            if np.cross(np.array(P[1])-P[0],np.array(P[2])-P[0])[1]<0:P=P[::-1]
            b.quad(P,'mark','#d9d5c8',None,.3)
for l,d in((MEDN,4.35),(MEDS,5.2),(NJ_M,5.6),(MK_M,5.4)):
    for s in(d,-d): dash(clip(off(l,s)),3,4.5,.12)
dash(clip(Point(CH).buffer(37).exterior),3,5,.12)
for z,h in ZEBRA:
    if not Z0<=z<Z1: continue
    L=LineString(MEDN if z<1460 else MEDS);p=[c for c in L.intersection(LineString([(-400,z),(400,z)])).coords][0];q=L.interpolate(L.project(Point(p))+1);d=np.array([q.x-p[0],q.y-p[1]]);d/=np.hypot(*d);n=np.array([-d[1],d[0]])
    for u in np.arange(-h+.6,h-.4,1.1):
        c=np.array(p)+n*u;P=[c-n*.27-d*1.6,c+n*.27-d*1.6,c+n*.27+d*1.6,c-n*.27+d*1.6];P=[(k[0],.007,k[1]) for k in P]
        if np.cross(np.array(P[1])-P[0],np.array(P[2])-P[0])[1]<0:P=P[::-1]
        b.quad(P,'mark','#e9e6da',None,.4)
def wallrun(l,h,col,cop=True,thick=.12,mat='plaster'):
    for A,C in zip(l,l[1:]):
        A,C=np.array(A,float),np.array(C,float);d=C-A;L=float(np.hypot(*d))
        if L<.2: continue
        n=np.array([d[1],-d[0]])/L;g=F(b,(0,0),n)
        if np.dot(d,g.u[[0,2]])<0:A,C=C,A
        g.at=np.array([A[0],0,A[1]]);g.wall(0,L,0);g.box(0,L,0,h,-thick,thick,mat,col,'FBT')
        if cop: g.box(0,L,h,h+.08,-thick-.05,thick+.05,'concrete','#e2d9c8','FBTD',.4)
bn=bl.buffer(.4)
for side,s,z0,z1,h,L in yard:
    if not(Z0<=(z0+z1)/2<Z1): continue
    e=L.offset_curve((h+4.4)*(-s if L.coords[-1][1]>L.coords[0][1] else s))
    if (e.interpolate(.5,normalized=True).x-L.interpolate(.5,normalized=True).x)*s<0: e=L.offset_curve(-(h+4.4)*(-s if L.coords[-1][1]>L.coords[0][1] else s))
    e=e.intersection(sbox(-400,z0,400,z1)).difference(bn).difference(allr.buffer(.3))
    for q in getattr(e,'geoms',[e]):
        if q.geom_type=='LineString' and q.length>1.5:
            n=max(1,int(q.length/9));mid=n//2;pts=[q.interpolate(q.length*i/n).coords[0] for i in range(n+1)]
            col=['#d8cdb9','#cbbda8','#d9d0c1','#e2d6c2'][int(rng_.integers(4))];wallrun(pts,2.1,col)
# ---------- Hussain Chowk: stepped rings rising to the middle, trees round the edge
if K==3:
    cx,cz=CH;flat(isl.difference(Point(CH).buffer(18.9,48)).buffer(-.45),Y0+.02,'grass','#c2b98a');flat(isl.difference(isl.buffer(-.45)),Y0+.02,'concrete','#ddcf9f');g=F(b,CH,(0,1))
    R=[18.9,16.4,13.9,11.4,8.9,6.4,2.6]
    for i,r_ in enumerate(R[:-1]):
        y=Y0+.45*(i+1);g.cyl(0,0,r_,y-.45,y,'concrete','#d8ccb0',56,cap=False);g.cyl(0,0,r_-.35,y+.001,y+.002,'grass','#93a565',56);g.cyl(0,0,r_,y,y+.03,'concrete','#e2d8c0',56,r_-.35,cap=False)
    y=Y0+.45*6;g.cyl(0,0,2.6,y,y+.5,'plaster','#f2eee4',24);g.cyl(0,0,.5,y+.5,y+2.3,'plaster','#f5f2ea',12,.3)
    for i in range(28): a0,a1=[2*math.pi*k_/28 for k_ in(i,i+1)];b.walls.append([round(cx+18.9*math.cos(a0),2),round(cz+18.9*math.sin(a0),2),round(cx+18.9*math.cos(a1),2),round(cz+18.9*math.sin(a1),2)])
# ---------- the underpass at Firdous Market. Depth is an estimate.
if K==4:
    DP=-5.4;cc=clip(cut);flat(cc,DP,'asphalt')
    for g in getattr(cc,'geoms',[cc]):
        co=list(g.exterior.coords);cen=g.centroid
        for A,C in zip(co,co[1:]):
            A,C=np.array(A,float),np.array(C,float);d=C-A;L=float(np.hypot(*d))
            if L<.3 or DOM.exterior.distance(Point((A+C)/2))<.1: continue
            n=np.array([d[1],-d[0]])/L
            if not g.contains(Point((A+C)/2+n*.2)): n=-n
            f=F(b,(0,0),n)
            if np.dot(d,f.u[[0,2]])<0:A,C=C,A
            f.at=np.array([A[0],0,A[1]]);m=max(1,round(L/6));[f.rect(L*i/m,L*(i+1)/m,DP,Y0,0,'concrete','#cfc8ba') for i in range(m)];f.box(0,L,0,1.05,-.45,0,'concrete','#e6e0d2','FBT');f.wall(0,L,-.2)
            c=(A+C)/2
        ax=np.array(g.minimum_rotated_rectangle.exterior.coords[0]);
    dash(clip(LineString([(-335,1955),(-258,1978.4)])),3,4.5,.12);dash(clip(LineString([(-199,1996),(-100,2028)])),3,4.5,.12)
    flat(clip(nose),Y0+.35,'concrete','#efe4d0')
    for N_ in(NOSEW,NOSEE): wallrun(N_+N_[:1],.95,'#f1e6d3',thick=.18)
    # the two hoarding frames on the west corner carry the live board
def hoard2(x,z,n,w,h,y,i):
    g=F(b,(x,z),n);g.box(-w/2-.12,w/2+.12,y-.12,y+h+.12,-.22,0,'metal','#4a3a34');g.rect(-w/2,w/2,y,y+h,.01,'bill%d'%i,uv=(0,0,1,1))
    for u in np.linspace(-w*.42,w*.42,4): g.box(u-.09,u+.09,0,y+h,-.55,-.37,'metal','#7a4a3c')
    [g.box(-w/2,w/2,yy,yy+.08,-.5,-.4,'metal','#7a4a3c') for yy in np.linspace(1.5,y+h,5)];g.wall(-w/2,w/2,-.45)
    k=F(b,(x-n[0]*.95,z-n[1]*.95),(-n[0],-n[1]));k.box(-w/2-.12,w/2+.12,y-.12,y+h+.12,-.22,0,'metal','#4a3a34');k.rect(-w/2,w/2,y,y+h,.01,'bill%d'%((i+2)%4),uv=(0,0,1,1))
if K==4: hoard2(-245.5,1935.5,(.42,.91),11,5,5.5,0);hoard2(-231,1927,(.25,.97),9,4,6.5,1)
# ---------- petrol station canopies
for q,col in CAN:
    p=q['g'].minimum_rotated_rectangle;c=list(p.exterior.coords);e=np.array(c[1])-c[0];e2=np.array(c[2])-c[1]
    if np.hypot(*e2)>np.hypot(*e): e,e2=e2,-e
    w_,d_=np.hypot(*e),np.hypot(*e2);n=e2/d_;f=F(b,(p.centroid.x,p.centroid.y),n);f.box(-w_/2,w_/2,5.2,6.1,-d_/2,d_/2,'paint',col,'FBTDLR',.6)
    for u in(-w_*.3,w_*.3):
        for o in(-d_*.25,d_*.25): f.box(u-.22,u+.22,Y0,5.2,o-.22,o+.22,'paint','#dcdcda','FBLR',.5);f.block(u-.3,u+.3,o-.3,o+.3);f.box(u-.45,u+.45,Y0,1.75,o+.6,o+1.2,'paint',col,'FBTLR',.5);f.block(u-.5,u+.5,o+.55,o+1.25)
        for o in(-d_*.25,d_*.25): b.quad([f.P(u-.8,5.19,o-.4),f.P(u+.8,5.19,o-.4),f.P(u+.8,5.19,o+.4),f.P(u-.8,5.19,o+.4)],'lit','#fff3df',None,.3)
# ---------- planting
keep=lambda x,z,r=0:DOM.contains(Point(x,z)) and not road.buffer(-.4).contains(Point(x,z)) and not lanes.buffer(-.3).contains(Point(x,z)) and not bl.contains(Point(x,z)) and not cut.contains(Point(x,z))
lost=0
for x,z,r_ in TREES3:
    if not(Z0<=z<Z1): continue
    p=Point(x,z)
    if DOM.contains(p) and not keep(x,z):
        # a crown reaches over the road or a roof; its trunk stands at the nearest open spot
        free=DOM.difference(unary_union([road,lanes,bl.buffer(.4),cut,foota]));from shapely.ops import nearest_points
        q=nearest_points(free,p)[0]
        if q.distance(p)>4.5: lost+=1;continue
        x,z=q.x,q.y
    if DOM.contains(Point(x,z)): TREES.append((x,z,r_/3.5))
L_=LineString(MEDS)
for t in np.arange(8,L_.length-6,6.7):
    p=L_.interpolate(t)
    if Z0<=p.y<Z1: TREES.append((p.x,p.y,.5))
for l,g_,st_ in((MEDN,mN,1.9),(MEDS,mS,2.6),(NJ_M,mJ,2.4),(MK_M,mK,2.4)):
    L_=LineString(l)
    for t in np.arange(1,L_.length,st_):
        p=L_.interpolate(t)
        if Z0<=p.y<Z1 and DOM.contains(p) and g_.buffer(-.3).contains(p) and rng.random()>.18: g=F(b,(p.x,p.y),(0,1));shrub(g,.42,.5,46)
for l in(MEDN,MEDS):
    L_=LineString(l)
    for t in np.arange(14 if l is MEDN else 10,L_.length-3,29.6):
        p=L_.interpolate(t);q_=L_.interpolate(t+.5)
        if Z0<=p.y<Z1 and not any(a-2<p.y<c+2 for a,c in CUTN) and not any(abs(p.y-z)<3 for z,_ in ZEBRA): d=np.array([q_.x-p.x,q_.y-p.y]);d/=np.hypot(*d);lampost(p.x,p.y,(-d[1],d[0]),True)
if K==3:
    for a in range(30,390,60): lampost(CH[0]+math.cos(math.radians(a))*29.5,CH[1]+math.sin(math.radians(a))*29.5,(math.cos(math.radians(a)),math.sin(math.radians(a))))
RD=[[(round(x,2),round(z,2)) for x,z in r.simplify(.15).coords] for a in(road,lanes) for g in(getattr(a,'geoms',None) or [a]) if g.geom_type=='Polygon' and g.area>1 for r in[g.exterior]+list(g.interiors)]
side=[('Umar Hayat Road',0)] and []
names=[('MM Alam Road',7,[p for p in MEDN+MEDS if Z0-60<p[1]<Z1+60])]
x0,z0,x1,z1=DOM.bounds;GA=(round(x0-2),round(z0-2),round(max(x1-x0,z1-z0)+4))
print('trees',len(TREES),'lost',lost,'lamps',len(LAMPS),'walls',len(b.walls),'signs',len(SLOTS),'GA',GA);n=sum(len(v) for v in b.q.values());print('quads',n,{k:len(v) for k,v in b.q.items() if len(v)>2500})
# neighbours just across the seam, so light falls as if the street carried on
OCC=[]
for q in buildings():
    c=q['g'].centroid
    if (Z0-45<c.y<Z0 or Z1<=c.y<Z1+45) and q['g'].distance(CL)<70: OCC.append(([(x,z) for x,z in list(q['g'].exterior.coords)[:-1]],q['h']))
pickle.dump(dict(q=b.q,t=b.t,LAMPS=LAMPS,TREES=[t for t in TREES if t[2]>.05],CARS=[],walls=b.walls,HOT=[],PATHS=[],roads=[(n,w,[(round(float(x),1),round(float(z),1)) for x,z in p]) for n,w,p in names],foot=[(q['id'],[(round(float(x),1),round(float(z),1)) for x,z in q['p']],G+(q['fl']-1)*FH) for q in PB if Polygon(q['p']).distance(CL)<62],rd=RD,sunk=dict(p=[],d=0,w=1),signs=SLOTS,GA=GA,OCC=OCC),open(f'scene{K}.pkl','wb'))
