import bpy,math,numpy as np,sys
sys.path.insert(0,'/home/claude/mm')
from mathutils import Vector
from kit import hexc
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
MT={}
def mat(n):
    if n not in MT: MT[n]=bpy.data.materials.new(n)
    return MT[n]
# joint positions, metres, z up, facing -y
J=dict(hips=(0,0,.95),spine=(0,0,1.08),chest=(0,.01,1.26),neck=(0,.015,1.47),head=(0,.0,1.545),
 armL=(.175,.02,1.405),foreL=(.215,.03,1.135),handL=(.235,-.005,.885),thighL=(.09,0,.92),shinL=(.098,-.005,.50),footL=(.10,.02,.085))
for k in list(J):
    if k.endswith('L'): x,y,z=J[k];J[k[:-1]+'R']=(-x,y,z)
PAR=dict(hips=None,spine='hips',chest='spine',neck='chest',head='neck',armL='chest',foreL='armL',handL='foreL',thighL='hips',shinL='thighL',footL='shinL',armR='chest',foreR='armR',handR='foreR',thighR='hips',shinR='thighR',footR='shinR')
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.w=[]
    def add(s,v,f,c,w):
        o=len(s.v);s.v+=v;s.f+=[tuple(i+o for i in q) for q in f];s.c+=c;s.w+=w
def sm(a,b,x): t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)
def loft(m,rings,col,wf,n=20,cap=(1,1),fold=0,seed=0):
    """rings: (cx,cy,z,rx,ry_front,ry_back,power)"""
    v=[];f=[];c=[];w=[];r=np.random.default_rng(seed);ph=r.uniform(0,6.28,4)
    for i,(cx,cy,z,rx,rf,rb,*p) in enumerate(rings):
        for k in range(n):
            a=2*math.pi*k/n;s,co=math.sin(a),math.cos(a);e=(p[0] if p else 2);X=math.copysign(abs(s)**(2/e),s)*rx;Yv=math.copysign(abs(co)**(2/e),co)*(rf if co>0 else rb)
            g=(p[1] if len(p)>1 else 0)*(.5*math.sin(a*7+ph[0]+z*3)+.35*math.sin(a*11+ph[1])+.2*math.sin(a*4+ph[2]))
            q=(cx+X*(1+g),cy-Yv*(1+g),z);v.append(q);cc=col(q,a) if callable(col) else col;shade=1+.9*g;c.append(tuple(x*max(.6,min(1.25,shade)) for x in cc));w.append(wf(q))
    N=len(rings)
    for i in range(N-1):
        for k in range(n): f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    if cap[0]: f.append(tuple(range(n))[::-1])
    if cap[1]: f.append(tuple(range((N-1)*n,N*n)))
    P=[np.array(v[i]) for i in f[n*((N-1)//2)]];nn=np.cross(P[1]-P[0],P[2]-P[1]);mid=np.mean([v[((N-1)//2)*n+k] for k in range(n)],axis=0)
    if nn@(np.mean(P,axis=0)-mid)<0: f=[q[::-1] for q in f]
    m.add(v,f,c,w)
def bl2(a,b,lo,hi,ax=2):
    return lambda q:(lambda t:{a:1-t,b:t})(sm(lo,hi,q[ax]))
def legw(side): 
    def f(q): z=q[2];t=sm(.42,.58,z);h=sm(.84,1.0,z);return {'shin'+side:1-t,'thigh'+side:t*(1-h),'hips':t*h}
    return f
def armw(side):
    def f(q): z=q[2];t=sm(1.07,1.19,z);s=sm(1.36,1.46,z)*(1-sm(.15,.2,abs(q[0])));return {'fore'+side:1-t,'arm'+side:t*(1-s),'chest':t*s}
    return f
def bodyw(q):
    x,y,z=q
    if z>1.0: a=sm(1.0,1.12,z);b=sm(1.14,1.3,z);return {'hips':(1-a),'spine':a*(1-b),'chest':a*b}
    k=sm(.98,.70,z)*.62;s=sm(-.1,.1,x);return {'hips':1-k,'thighL':k*s,'thighR':k*(1-s)}
def head(m,skin,hair,style,woman):
    S=np.array(skin);H=np.array(hair);nu,nv=44,38;v=[];c=[];f=[];g=lambda x,y,a,b:math.exp(-((x/a)**2+(y/b)**2))
    for i in range(nv+1):
        t=math.pi*i/nv
        for k in range(nu):
            a=2*math.pi*k/nu;d=np.array([math.sin(t)*math.sin(a),-math.sin(t)*math.cos(a),math.cos(t)]);x,y,z=d;fr=max(0,-y)
            p=d*np.array([.0755 if not woman else .072,.094 if y<0 else .098,.122]);
            cr=math.exp(-((z-.66)/.3)**2);p[0]*=1+.15*cr;p[1]*=1+.10*cr;jaw=sm(.1,-.95,z);p[0]*=1-.26*jaw;p[1]*=1-.1*jaw if y<0 else 1-.42*jaw
            q=p.copy();X,Z=p[0],p[2]
            if y<-.1:
                q[1]-=.021*g(X,Z+.012,.0105,.017)+.011*g(X,Z-.010,.0085,.026) # nose
                q[1]+=.0085*(g(X-.031,Z-.022,.015,.010)+g(X+.031,Z-.022,.015,.010)) # eye sockets
                q[1]-=.0045*g(X,Z-.042,.045,.010);q[1]-=.0045*(g(X-.042,Z+.012,.018,.018)+g(X+.042,Z+.012,.018,.018))
                q[1]-=.0055*g(X,Z+.047,.021,.0075);q[1]+=.004*g(X,Z+.047,.024,.0022);q[1]-=.009*g(X,Z+.092,.024,.018)
            col=S*(1+.04*math.sin(X*90)*.3);col=col*(1-.22*(g(X-.031,Z-.020,.017,.009)+g(X+.031,Z-.020,.017,.009)) if y<0 else 1)
            if y<0: col=col*(1-g(X,Z+.047,.021,.0068)*.8)+np.array([.36,.12,.10])*g(X,Z+.047,.021,.0068)*.8*(1.25 if woman else .75)
            hl=.064-.070*sm(-.68,-.2,y)-.062*sm(.12,.5,y) # hairline height by direction
            if Z>hl+.0025*math.sin(a*19): col=H*(.9+.25*math.sin(a*31)*.4);q=q*(1.065 if not woman else 1.09);q[2]=q[2]*(1.02)
            elif y<.12 and not woman and 'beard' in style and (Z<-.036 or (abs(X)>.052 and Z<.02)) and not g(X,Z+.047,.018,.007)>.4: col=H*.95;q=q+d*.0045
            elif y<0 and not woman and('mous' in style or 'beard' in style) and abs(Z+.034)<.0052 and abs(X)<.029: col=H;q[1]-=.004
            elif y<0 and not woman and Z<-.03: col=col*np.array([.86,.86,.88])
            v.append((q[0],q[1]-.012,q[2]+1.612));c.append(tuple(col))
    for i in range(nv):
        for k in range(nu): a,b=i*nu+k,i*nu+(k+1)%nu;f.append((a,a+nu,b+nu,b))
    m.add(v,f,c,[{'head':1}]*len(v))
    def ell(at,r,col,n=10):
        v=[];f=[]
        for i in range(n+1):
            for k in range(n): t=math.pi*i/n;a=2*math.pi*k/n;v.append((at[0]+r[0]*math.sin(t)*math.cos(a),at[1]+r[1]*math.sin(t)*math.sin(a),at[2]+r[2]*math.cos(t)))
        for i in range(n):
            for k in range(n): f.append((i*n+k,(i+1)*n+k,(i+1)*n+(k+1)%n,i*n+(k+1)%n))
        m.add(v,f,[tuple(col)]*len(v),[{'head':1}]*len(v))
    for s in(-1,1):
        ell((s*.031,-.0800,1.633),(.0120,.0080,.0052),(.42,.39,.36));ell((s*.031,-.0868,1.633),(.0057,.0042,.0057),(.03,.015,.01),8);ell((s*.032,-.0855,1.6515),(.0165,.006,.0028),H*1.1,8);ell((s*.031,-.0855,1.6405),(.0145,.006,.0018),S*.45,8)
        ell((s*.0775,.004,1.618),(.0065,.017,.029),S*.92,8)
    if woman:
        loft(m,[(0,.02,1.715,.06,.03,.055),(0,.035,1.66,.086,.03,.064),(0,.05,1.57,.086,.02,.056),(0,.062,1.46,.076,.012,.045),(0,.07,1.34,.058,.01,.03),(0,.07,1.27,.03,.006,.014)],tuple(H),lambda q:(lambda t:{'head':t,'chest':1-t})(sm(1.38,1.58,q[2])),16)
    if style=='cap': loft(m,[(0,.0,1.725,.088,.106,.106),(0,.0,1.785,.085,.10,.10),(0,.0,1.80,.05,.06,.06)],(.85,.83,.78),lambda q:{'head':1},24)
def person(name,skin,hair,top,bottom,kind='kameez',style='mous',woman=False,vest=None,scarf=None,shoe='#3a2417',ratio=1):
    skin,hair,top,bottom,shoe=[hexc(x) for x in(skin,hair,top,bottom,shoe)];m=Mesh();S=1 if not woman else .93
    head(m,skin,hair,style,woman)
    loft(m,[(0,.012,1.43,.068,.062,.062),(0,.006,1.475,.057,.056,.057),(0,-.002,1.54,.055,.056,.058)],tuple(skin),lambda q:(lambda t:{'chest':1-t,'neck':t})(sm(1.44,1.5,q[2])),16,(0,0))
    fk=dict(kameez=1,shirt=0)[kind];w=.94 if woman else 1
    up=[(0,.012,1.478,.062,.062,.066,2,0),(0,.014,1.466,.10*w,.072,.078,2,.0),(0,.015,1.446,.142*w,.086,.090,2.1,.004),(0,.014,1.415,.180*w,.098,.100,2.3,.006),(0,.014,1.37,.190*w,.108,.107,2.5,.008),(0,.010,1.32,.180*w,.122+(.018 if woman else 0),.112,2.4,.014),(0,.006,1.22,.168*w,.122,.108,2.3,.016),(0,.002,1.12,(.160 if not woman else .138),.118 if not woman else .102,.106,2.2,.016)]
    if fk: up+=[(0,0,1.02,.170*w+.0,.122,.118,2.2,.02),(0,0,.93,.186,.128,.130,2.2,.028),(0,0,.82,.197,.132,.138,2.2,.042),(0,0,.70,.208,.137,.146,2.2,.056),(0,0,.58,.219,.143,.153,2.2,.068),(0,0,.52,.223,.146,.156,2.2,.072),(0,0,.515,.214,.138,.148,2.2,.072)]
    else: up+=[(0,0,1.03,.165,.118,.114,2.2,.018),(0,0,.94,.178,.124,.128,2.2,.02),(0,0,.865,.183,.127,.133,2.2,.022),(0,0,.86,.170,.116,.120,2.2,.02)]
    def tc(q,a):
        x,y,z=q;c=top
        if fk and y<0 and abs(x)<.011 and 1.16<z<1.46: c=top*.72
        if z>1.462: c=top*.86
        if fk and z<.535: c=top*.78
        return tuple(c)
    loft(m,up,tc,bodyw,32,(0,1),seed=3)
    if vest: # sleeveless waistcoat, open at the front
        vc=hexc(vest);loft(m,[(0,.013,1.455,.112,.082,.086,2,0),(0,.014,1.43,.158,.098,.102,2.3,0),(0,.012,1.39,.186,.114,.114,2.5,0),(0,.008,1.30,.188,.134,.124,2.4,.005),(0,.004,1.18,.180,.134,.120,2.3,.006),(0,0,1.06,.180,.134,.126,2.2,.008),(0,0,.93,.198,.142,.142,2.2,.01),(0,0,.915,.19,.134,.134,2.2,.01)],lambda q,a:tuple(vc if not(q[1]<0 and abs(q[0])<.02+.055*sm(1.25,1.45,q[2])) else top*.95),bodyw,40,(0,0))
    for sd,s in(('L',1),('R',-1)):
        a,f_,h=[np.array(J[k+sd]) for k in('arm','fore','hand')];pts=[]
        slv=.062 if fk else .056
        for t,r in((-.13,.022),(-.09,.040),(-.02,.053),(.08,slv),(.35,slv),(.7,slv*.95),(1,slv*.93)): p=a+(f_-a)*t;pts.append((p[0]-s*(.042 if t<-.1 else .03 if t<-.05 else .013 if t<0 else 0),p[1]-.006,p[2]-(.012 if t<0 else 0),r,r*1.12,r*1.12,2,.012 if t>0 else 0))
        short=(not fk and not woman and style!='long')
        for t,r in((.3,slv*.9),(.65,slv*.82),(.93,slv*.76 if fk else slv*.68),(.95,slv*.6)): p=f_+(h-f_)*t;pts.append((p[0],p[1],p[2],r,r*1.05,r*1.05,2,.02))
        loft(m,pts,tuple(top),armw(sd),14,(1,1),seed=5)
        # hand
        d=(h-f_);p0=f_+d*.9;hw=lambda q:{'fore'+sd:.0,'hand'+sd:1.}
        loft(m,[(p0[0],p0[1],p0[2],.021,.025,.025),(h[0],h[1]-.004,h[2]-.02,.019,.036,.032),(h[0]-.004*s,h[1]-.012,h[2]-.062,.017,.038,.034),(h[0]-.012*s,h[1]-.02,h[2]-.10,.014,.032,.028),(h[0]-.022*s,h[1]-.024,h[2]-.135,.010,.022,.018),(h[0]-.028*s,h[1]-.024,h[2]-.155,.005,.01,.008)],tuple(skin),hw,10)
        loft(m,[(h[0]-.004*s,h[1]-.03,h[2]-.02,.010,.012,.012),(h[0]-.012*s,h[1]-.054,h[2]-.055,.010,.011,.011),(h[0]-.018*s,h[1]-.06,h[2]-.085,.007,.008,.008)],tuple(skin),hw,7)
        # legs
        x=J['thigh'+sd][0]
        if fk: L=[(x*.92,0,.92,.066,.085,.09,2,0),(x*1.0,0,.78,.094,.10,.106,2,.02),(x*1.05,0,.62,.103,.102,.112,2,.05),(x*1.08,0,.45,.098,.098,.11,2,.06),(x*1.1,.004,.28,.09,.09,.104,2,.07),(x*1.1,.01,.15,.078,.078,.088,2,.07),(x*1.1,.012,.10,.064,.066,.07,2,.04),(x*1.1,.012,.085,.058,.06,.066,2,.02)]
        else: L=[(x*.85,0,.95,.074,.092,.098,2,0),(x*.95,0,.86,.084,.10,.108,2,0),(x*1.0,0,.78,.088,.095,.103,2,.008),(x*1.05,0,.62,.078,.08,.085,2,.012),(x*1.08,-.004,.50,.066,.069,.068,2,.018),(x*1.1,.006,.34,.066,.06,.074,2,.014),(x*1.1,.012,.16,.056,.055,.06,2,.02),(x*1.1,.014,.075,.056,.062,.062,2,.02)]
        loft(m,L,tuple(bottom),legw(sd),18,(0,0),seed=8)
        X=x*1.1;fw=lambda q:{'foot'+sd:1.}
        loft(m,[(X,.018,.12,.036,.04,.04),(X,.018,.085,.038,.046,.048)],tuple(skin if fk else bottom*.6),fw,12,(0,0))
        sh=[(-.158,.012,.03,.012),(-.14,.034,.038,.0),(-.10,.043,.05,0),(-.05,.043,.066,0),(0,.038,.082,0),(.04,.037,.088,0),(.07,.032,.078,0),(.085,.016,.05,.01)];v=[];ff=[]
        for y,wd,hh,zb in sh: v+= [(X-wd,y,zb),(X-wd*1.04,y,hh*.5+zb*.5),(X-wd*.6,y,hh),(X+wd*.6,y,hh),(X+wd*1.04,y,hh*.5+zb*.5),(X+wd,y,zb)]
        for i in range(len(sh)-1):
            for k in range(6): ff.append((i*6+k,(i+1)*6+k,(i+1)*6+(k+1)%6,i*6+(k+1)%6))
        ff+=[(0,1,2,3,4,5),tuple(range(len(v)-6,len(v)))[::-1]];m.add(v,ff,[tuple(shoe)]*len(v),[{'foot'+sd:1.}]*len(v))
    if scarf: # dupatta over the shoulders, falling behind and in front
        c=hexc(scarf);P=[(.165,-.13,1.02),(.168,-.145,1.2),(.150,-.135,1.36),(.125,-.05,1.468),(.085,.055,1.482),(0,.112,1.45),(-.085,.055,1.482),(-.125,-.05,1.468),(-.150,-.135,1.36),(-.168,-.145,1.2),(-.165,-.13,.98)]
        v=[];ff=[];K=6
        for i,p in enumerate(P):
            q=np.array(P[min(i+1,len(P)-1)])-np.array(P[max(i-1,0)]);q=q/np.linalg.norm(q);out=np.array([p[0]*.6,p[1] if abs(p[1])>.06 else .0,.0 if p[2]<1.42 else .12]);out/=np.linalg.norm(out);sd=np.cross(q,out)
            for k in range(K): v.append(tuple(np.array(p)+sd*(k/(K-1)-.5)*.15+out*(.012+.008*math.sin(k*2.4+i*.7))))
        for i in range(len(P)-1):
            for k in range(K-1): a=i*K+k;ff+=[(a,a+1,a+K+1,a+K),(a+K,a+K+1,a+1,a)]
        m.add(v,ff,[tuple(c*(1+.12*math.sin(i*2.1))) for i in range(len(v))],[bodyw(q) for q in v])
    me=bpy.data.meshes.new(name);me.from_pydata(m.v,[],m.f);me.materials.append(mat('person'));o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
    ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT');ca.data.foreach_set('color',np.array([(*c,1) for c in m.c],'f4').ravel())
    # mark the kameez so the app can recolour the player's
    for p in me.polygons:p.use_smooth=True
    ar=bpy.data.armatures.new(name+'_rig');ao=bpy.data.objects.new(name+'_rig',ar);sc.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='EDIT')
    for k,p in J.items(): e=ar.edit_bones.new(k);e.head=p;e.tail=(p[0],p[1],p[2]+.05)
    for k,p in PAR.items():
        if p: ar.edit_bones[k].parent=ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    G={k:o.vertex_groups.new(name=k) for k in J}
    for i,w in enumerate(m.w):
        for k,x in w.items():
            if x>.001: G[k].add([i],x,'REPLACE')
    if ratio<1: d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier='d')
    o.parent=ao;q=o.modifiers.new('a','ARMATURE');q.object=ao
    ao.scale=(S,S,S)
    print(name,sum(len(p.vertices)-2 for p in o.data.polygons))
SK=['#b98a63','#a87650','#c79b76','#8f6241','#b07f5a'];HR='#17110d'
person('me',SK[0],HR,'#f1ece1','#efeae0',style='mous',ratio=.8)
C=.5
person('p1',SK[1],HR,'#8c9aa8','#8c9aa8',style='beard',ratio=C);person('p2',SK[2],HR,'#e9e3d6','#e9e3d6',vest='#2b2f38',ratio=C);person('p3',SK[3],HR,'#5d6b4e','#5d6b4e',style='cap beard' and 'beard',ratio=C)
person('p4',SK[2],HR,'#3c5a7d','#2a3444',kind='shirt',style='mous',shoe='#e4e1da',ratio=C);person('p5',SK[4],HR,'#7a2f34','#22262c',kind='shirt',style='none',shoe='#1d1a18',ratio=C)
person('w1',SK[2],HR,'#a83f5c','#e9ddc8',woman=True,style='',scarf='#e8b9a6',ratio=C);person('w2',SK[0],'#24170f','#2f6b66','#1f3c3c',woman=True,style='',scarf='#d9c27a',ratio=C);person('w3',SK[4],HR,'#d7b45a','#f2ead9',woman=True,style='',scarf='#7d2338',ratio=C)
person('m2',SK[1],'#7d7670','#d9cfbb','#d9cfbb',style='beard',vest='#4a3a2c',ratio=C)
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='out/people_raw.glb',export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_materials='EXPORT',export_skins=True,export_animations=False,export_def_bones=False)
