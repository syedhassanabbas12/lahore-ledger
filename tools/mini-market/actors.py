# Cars, a rickshaw, a motorbike and people, modelled from scratch. No real make or person is copied.
import bpy,bmesh,math,numpy as np,sys
from mathutils import Vector,Matrix
sys.path.insert(0,'/home/claude/mm');from kit import hexc
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
MT={}
def mat(n):
    if n not in MT: MT[n]=bpy.data.materials.new(n)
    return MT[n]
def obj(name,v,f,m,col=(1,1,1),smooth=True,sub=0):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(p) for p in v],[],f);me.materials.append(mat(m));o=bpy.data.objects.new(name,me);sc.collection.objects.link(o)
    if sub: s=o.modifiers.new('s','SUBSURF');s.levels=sub;ap(o)
    paintc(o,col)
    for p in o.data.polygons:p.use_smooth=smooth
    return o
def paintc(o,col):
    c=hexc(col) if isinstance(col,str) else col;me=o.data
    if 'Color' in me.color_attributes: me.color_attributes.remove(me.color_attributes['Color'])
    a=me.color_attributes.new('Color','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.tile(np.array([*c,1],'f4'),len(me.vertices)))
def ap(o):
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me
def join(l,name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in l:o.select_set(True)
    bpy.context.view_layer.objects.active=l[0];bpy.ops.object.join();o=bpy.context.object;o.name=name;return o
def cyl(r,w,at,ax,m,col,n=20,r2=None,smooth=True):
    v=[];f=[];r2=r if r2 is None else r2
    for s,R in((-w/2,r),(w/2,r2)):
        for i in range(n):
            a=2*math.pi*i/n;p={'x':(s,R*math.cos(a),R*math.sin(a)),'y':(R*math.cos(a),s,R*math.sin(a)),'z':(R*math.cos(a),R*math.sin(a),s)}[ax];v.append((p[0]+at[0],p[1]+at[1],p[2]+at[2]))
    f=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+[tuple(range(n))[::-1],tuple(range(n,2*n))]
    o=obj('c',v,f,m,col,False);fix(o)
    if smooth:
        for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
def fix(o):
    b=bmesh.new();b.from_mesh(o.data);bmesh.ops.recalc_face_normals(b,faces=b.faces);b.to_mesh(o.data);b.free()
def box(w,d,h,at,m,col,bev=0,rot=None):
    v=[(x*w/2,y*d/2,z*h/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)];f=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)];o=obj('b',v,f,m,col,bev>0);fix(o)
    if bev: q=o.modifiers.new('b','BEVEL');q.width=bev;q.segments=2;ap(o);paintc(o,col);[setattr(p,'use_smooth',True) for p in o.data.polygons]
    M=Matrix.Translation(at)@(Matrix.Rotation(rot[1],4,rot[0]) if rot else Matrix());o.data.transform(M);return o
def cut(o,cs):
    for c in cs: q=o.modifiers.new('x','BOOLEAN');q.object=c;q.operation='DIFFERENCE';q.solver='EXACT'
    ap(o);[bpy.data.objects.remove(c) for c in cs];return o
def wheel(x,y,r,w=.2,alloy='#b9bdc1'):
    s=1 if x>0 else -1;l=[cyl(r,w,(x,y,r),'x','rubber','#151515',28),cyl(r*.68,w*.25,(x+s*w*.42,y,r),'x','metal','#3a3c3f',24),cyl(r*.2,w*.3,(x+s*w*.45,y,r),'x','metal',alloy,14)]
    for i in range(7): a=2*math.pi*i/7;l.append(box(w*.12,r*.16,r*.52,(x+s*w*.53,y+math.sin(a)*r*.36,r+math.cos(a)*r*.36),'metal',alloy,0,('X',-a)))
    l.append(cyl(r*.7,w*.1,(x+s*w*.47,y,r),'x','metal',alloy,24)) ; bpy.data.objects.remove(l.pop());return l
def loft(st,ring,m,col,sub=1,cap=True):
    """st: list of station params; ring(s) gives the outline points of one cross section."""
    v=[];f=[];R=[ring(s) for s in st];n=len(R[0])
    for r in R:v+=r
    for i in range(len(R)-1):
        for j in range(n-1): a=i*n+j;f.append((a,a+1,a+n+1,a+n))
    return v,f,n
def sedan(name,hatch=False):
    # y runs front(-) to back(+) in blender so that the car faces -y => +z in the app
    L=2.2 if not hatch else 1.82
    prof=[ # y, half width, sill z, belt z, deck z
     (-L,.60,.34,.56,.60),(-L+.06,.74,.24,.62,.68),(-L+.35,.83,.19,.70,.79),(-L+.8,.865,.18,.76,.88),(-.98 if not hatch else -.9,.87,.18,.82,.955),(-.5,.875,.18,.85,.97),(0,.88,.18,.87,.98),(.6,.88,.18,.89,.99),(1.0,.875,.18,.90,1.0),(1.45 if not hatch else 1.3,.87,.19,.91,1.02),(L-.35,.85,.21,.91,1.03),(L-.08,.77,.27,.86,.99),(L,.62,.38,.74,.84)]
    v=[];f=[]
    def ring(y,w,s,b,d): return [(0,y,s),(w*.72,y,s),(w*.955,y,s+.05),(w*.99,y,s+.2),(w,y,(s+b)/2+.05),(w*.985,y,b),(w*.90,y,b+(d-b)*.75),(w*.6,y,d),(0,y,d+.012)]
    R=[ring(*p) for p in prof];n=9;full=[]
    for r in R: full.append([(-x,y,z) for x,y,z in r[1:-1]][::-1]);full[-1]=r+full[-1]
    m=len(full[0]);[v.extend(r) for r in full]
    for i in range(len(full)-1):
        for j in range(m): f.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    f+= [tuple(range(m))[::-1],tuple(range((len(full)-1)*m,len(full)*m))]
    body=obj('body',v,f,'carpaint','#ffffff',True,2);fix(body)
    fy,ry=((-1.36,1.36) if not hatch else (-1.14,1.16));wr=.325 if not hatch else .285
    cut(body,[cyl(wr+.055,.62,(s*.86,y,wr+.01),'x','dark','#0c0c0c',30) for s in(-1,1) for y in(fy,ry)]);paintc(body,'#ffffff')
    parts=[body]
    for s in(-1,1):
        for y in(fy,ry): parts+=wheel(s*.76,y,wr);parts.append(cyl(wr+.045,.05,(s*.56,y,wr+.01),'x','dark','#0a0a0a',20))
    # cabin
    ys=(-.98,-.28,.72,1.42) if not hatch else(-.94,-.34,1.0,1.56);zr=1.455 if not hatch else 1.5
    def cab(k,o=0,zt=zr):
        a,b_,c,d=ys;w0=.80*k;w1=.60*k;zb=.93
        pts=[(a,zb,.74),(a+(b_-a)*.5,zb+(zt-zb)*.56,.70),(b_,zt-.035,.62),((b_+c)/2,zt+.01,.62),(c,zt-.045,.615),(c+(d-c)*.5,zb+(zt-zb)*.56,.69),(d,zb+.03,.72)]
        return pts
    pts=cab(1)
    # glass body, slightly inside a painted roof and pillars
    v=[];f=[]
    for y,z,w in pts: 
        t=(z-.93)/(zr-.93);v+= [(-.80-(0),y,.93),(-w-(.1*(1-t)),y,.93+(z-.93)*.97),(-w*.55,y,z+.012),(w*.55,y,z+.012),(w+(.1*(1-t)),y,.93+(z-.93)*.97),(.80,y,.93)]
    n=6
    for i in range(len(pts)-1):
        for j in range(n-1): a=i*n+j;f.append((a,a+1,a+n+1,a+n))
    g=obj('gl',v,f,'carglass','#0d1114',True,2);fix(g);parts.append(g)
    roof=[p for p in pts if p[1]>zr-.12];v=[];f=[]
    yy=np.linspace(ys[1]+.02,ys[2]-.02,7)
    for y in yy:
        e=.02*(abs((y-(ys[1]+ys[2])/2))/((ys[2]-ys[1])/2))**2;v+=[(-.665,y,zr-.13),(-.625,y,zr-.045-e),(-.35,y,zr+.018-e),(.35,y,zr+.018-e),(.625,y,zr-.045-e),(.665,y,zr-.13)]
    for i in range(6):
        for j in range(5): a=i*6+j;f.append((a,a+1,a+7,a+6))
    rf=obj('rf',v,f,'carpaint','#ffffff',True,1);fix(rf);parts.append(rf)
    def bar(a,b,w,m='carpaint',c='#ffffff'):
        a,b=Vector(a),Vector(b);d=b-a;o=box(w,w*.7,d.length,(0,0,0),m,c,w*.2);o.data.transform(Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4());return o
    for s in(-1,1):
        parts+=[bar((s*.82,ys[0]-.02,.93),(s*.635,ys[1],zr-.07),.07),bar((s*.635,ys[2],zr-.07),(s*.80,ys[3]+.02,.95),.10),bar((s*.845,.2,.93),(s*.655,.18,zr-.08),.05,'dark','#101010')]
        parts+=[box(.2,.09,.12,(s*.96,ys[0]+.18,.99),'carpaint','#ffffff',.03),box(.02,.13,.025,(s*.885,.02,.83),'metal','#d0d0d0',.005),box(.02,.13,.025,(s*.885,.98 if not hatch else .9,.84),'metal','#d0d0d0',.005)]
        parts+=[box(.004,.012,.6,(s*.8815,y,.6),'dark','#050505') for y in(-.86,.13,1.02 if not hatch else .95)]
        parts+=[box(.34,.16,.13,(s*.6,-L+.13,.655),'headlight','#f5f8fb',.045,('Z',s*.32)),box(.3,.12,.17,(s*.63,L-.07,.84),'taillight','#8e0f0c',.04,('Z',-s*.3))]
    parts+=[box(.72,.05,.11,(0,-L+.015,.60),'dark','#0b0c0d',.02),box(1.1,.06,.12,(0,-L+.035,.36),'dark','#0b0c0d',.03),box(.46,.02,.11,(0,-L-.012,.45),'plate','#f1f1ec',.005),box(.46,.02,.11,(0,L+.008,.62),'plate','#f1f1ec',.005),box(1.3,.06,.1,(0,L-.02,.36),'dark','#0f0f10',.03),box(.9,.012,.02,(0,-L+.0,.67),'metal','#d9dcdf',.004)]
    return join(parts,name)
def tube(pts,r,m,col,n=8):
    v=[];f=[];P=[Vector(p) for p in pts]
    for i,p in enumerate(P):
        d=(P[min(i+1,len(P)-1)]-P[max(i-1,0)]).normalized();u=d.cross(Vector((0,0,1)));u=u.normalized() if u.length>.1 else Vector((1,0,0));w=d.cross(u);R=r[i] if isinstance(r,(list,tuple)) else r
        v+= [p+u*math.cos(2*math.pi*k/n)*R+w*math.sin(2*math.pi*k/n)*R for k in range(n)]
    for i in range(len(P)-1):
        for k in range(n):f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    f+=[tuple(range(n)),tuple(range((len(P)-1)*n,len(P)*n))];o=obj('t',v,f,m,col);fix(o);return o
def panel(p,m,col,th=.03):
    o=obj('p',p,[tuple(range(len(p)))],m,col,False);q=o.modifiers.new('s','SOLIDIFY');q.thickness=th;ap(o);paintc(o,col);return o
def bike(name):
    l=[]
    for y in(-.62,.62):
        l+=[tube([(.045*0,y+.29*math.cos(a),.29+.29*math.sin(a)) for a in np.linspace(0,2*math.pi,25)],.045,'rubber','#151515',8),cyl(.05,.12,(0,y,.29),'x','metal','#8f9396',12)]
        for a in np.linspace(0,math.pi,7)[:-1]: l.append(tube([(0,y+.26*math.cos(a),.29+.26*math.sin(a)),(0,y-.26*math.cos(a),.29-.26*math.sin(a))],.004,'metal','#c9ccce',4))
        l.append(panel([(s*.06,y+.34*math.cos(a),.29+.34*math.sin(a)) for a,s in[(q,-1) for q in np.linspace(.4,2.6,8)]+[(q,1) for q in np.linspace(2.6,.4,8)]],'metal','#c4c7ca',.006) if 0 else tube([(0,y+.34*math.cos(a),.29+.34*math.sin(a)) for a in np.linspace(.35,2.7,9)],.045,'carpaint' if y<0 else 'carpaint','#ffffff',6))
    l+=[tube([(s*.075,-.62,.29),(s*.075,-.42,.86)],.02,'metal','#c9cccf') for s in(-1,1)]
    l+=[tube([(-.34,-.24,1.0),(-.22,-.36,1.0),(0,-.4,.95),(.22,-.36,1.0),(.34,-.24,1.0)],.014,'metal','#cfd2d4'),tube([(-.36,-.22,1.0),(-.27,-.3,1.0)],.02,'rubber','#111111'),tube([(.36,-.22,1.0),(.27,-.3,1.0)],.02,'rubber','#111111')]
    l+=[cyl(.09,.12,(0,-.53,.84),'y','headlight','#f4f7fa',16),tube([(0,-.44,.80),(0,-.05,.42),(0,.3,.38)],.03,'dark','#1a1a1a'),tube([(0,-.4,.82),(0,.1,.72),(0,.66,.70)],.022,'dark','#1a1a1a')]
    t=obj('tank',[(x*w,y,z) for y,w,z0,z1 in((-.36,.06,.72,.84),(-.3,.13,.7,.93),(-.1,.14,.7,.95),(.06,.1,.72,.86),(.1,.06,.72,.82)) for x,z in((-1,z0),(-1.05,(z0+z1)/2),(-.6,z1),(.6,z1),(1.05,(z0+z1)/2),(1,z0))],[(i*6+j,i*6+(j+1)%6,i*6+6+(j+1)%6,i*6+6+j) for i in range(4) for j in range(6)]+[(5,4,3,2,1,0),(24,25,26,27,28,29)],'carpaint','#ffffff',True,2);fix(t);l.append(t)
    l+=[box(.24,.78,.09,(0,.4,.80),'seat','#141414',.04),box(.2,.3,.3,(0,0,.42),'metal','#4b4e51',.05),cyl(.09,.2,(0,-.1,.53),'z','metal','#77797b',12),tube([(.12,-.18,.45),(.14,-.14,.24),(.14,.3,.24),(.15,.85,.32)],[.02,.022,.035,.045],'metal','#c2c5c8',10),box(.12,.05,.07,(0,.84,.72),'taillight','#8e0f0c',.02),box(.2,.012,.12,(0,.92,.58),'plate','#e9d24a',.003),tube([(-.1,.75,.29),(-.1,.68,.68)],.02,'metal','#8f9396'),tube([(.1,.75,.29),(.1,.68,.68)],.02,'metal','#8f9396'),tube([(-.12,.05,.3),(-.26,.12,.02)],.012,'metal','#777777')]
    for s in(-1,1): l+=[tube([(s*.22,-.36,1.0),(s*.3,-.36,1.16)],.007,'metal','#999999',5),box(.11,.015,.07,(s*.31,-.36,1.19),'dark','#0c0c0c',.01)]
    return join(l,name)
def rickshaw(name):
    G='#1b6b3c';Y='#e9b824';l=[]
    l+=wheel(0.0001,-1.05,.24,.11,'#8b8f92')+wheel(-.6,.72,.24,.12,'#8b8f92')+wheel(.6,.72,.24,.12,'#8b8f92')
    # nose cowl
    st=[(-1.02,.20,.42,.98),(-.98,.30,.36,1.04),(-.82,.40,.32,1.08),(-.6,.52,.30,1.1)]
    v=[];[v.extend([(-w,y,z0),(-w*1.04,y,(z0+z1)/2),(-w*.8,y,z1),(w*.8,y,z1),(w*1.04,y,(z0+z1)/2),(w,y,z0)]) for y,w,z0,z1 in st];o=obj('cowl',v,[(i*6+j,i*6+j+1,i*6+j+7,i*6+j+6) for i in range(3) for j in range(5)]+[(5,4,3,2,1,0)],'carpaint2',G,True,2);fix(o);l.append(o)
    l+=[box(1.24,1.75,.08,(0,.18,.30),'dark','#17191a',.02),box(1.26,1.12,.42,(0,.62,.52),'carpaint2',G,.05),box(1.28,.05,.05,(0,.05,.75),'metal','#d0d3d5',.01)]
    for s in(-1,1): l+=[tube([(s*.56,-.6,1.08),(s*.60,-.42,1.72),(s*.62,.1,1.80)],.022,'metal','#25282a'),tube([(s*.63,.08,.3),(s*.63,.08,1.8)],.022,'metal','#25282a'),tube([(s*.63,1.12,.7),(s*.63,1.12,1.74)],.022,'metal','#25282a'),panel([(s*.64,.72,.72),(s*.64,1.14,.72),(s*.64,1.14,1.76),(s*.64,.72,1.78)],'cloth',Y,.02),box(.04,1.0,.05,(s*.65,.58,.74),'carpaint2',Y,.01),box(.05,.42,.14,(s*.63,-.42,.36),'carpaint2',G,.02)]
    st=[(-.62,1.70),(-.45,1.80),(0,1.86),(.6,1.87),(1.05,1.82),(1.2,1.70)];v=[];[v.extend([(-.66,y,z-.12),(-.64,y,z-.03),(-.36,y,z+.03),(.36,y,z+.03),(.64,y,z-.03),(.66,y,z-.12)]) for y,z in st];o=obj('hood',v,[(i*6+j,i*6+j+1,i*6+j+7,i*6+j+6) for i in range(5) for j in range(5)],'cloth',Y,True,2);fix(o);l.append(o)
    l+=[panel([(-.62,1.2,.7),(.62,1.2,.7),(.62,1.18,1.72),(-.62,1.18,1.72)],'cloth',Y,.02),panel([(-.28,1.225,1.2),(.28,1.225,1.2),(.28,1.215,1.5),(-.28,1.215,1.5)],'carglass','#20282c',.01),panel([(-.53,-.62,1.1),(.53,-.62,1.1),(.56,-.45,1.66),(-.56,-.45,1.66)],'windscreen','#9fb2b8',.012)]
    l+=[tube([(-.55,-.6,1.09),(-.58,-.44,1.68),(.58,-.44,1.68),(.55,-.6,1.09)],.018,'metal','#25282a'),cyl(.1,.09,(0,-1.04,.84),'y','headlight','#f4f7fa',18),box(1.06,.42,.12,(0,.78,.78),'seat','#6d1f1c',.05),box(1.06,.1,.46,(0,1.05,1.06),'seat','#6d1f1c',.05),box(.5,.3,.12,(0,-.02,.66),'seat','#1a1a1a',.04),box(.42,.26,.3,(0,0,.45),'dark','#1d2022',.03),tube([(-.26,-.42,1.02),(0,-.5,1.0),(.26,-.42,1.02)],.016,'rubber','#111111'),tube([(0,-.95,.5),(0,-.5,1.0)],.022,'metal','#777777'),box(.16,.03,.1,(-.5,1.235,.72),'taillight','#8e0f0c',.01),box(.16,.03,.1,(.5,1.235,.72),'taillight','#8e0f0c',.01),box(.4,.02,.11,(0,1.24,.55),'plate','#e9d24a',.004),box(.32,.4,.05,(0,-1.02,.5),'carpaint2',G,.02)]
    # hand-painted trim on the back panel
    for i,c in enumerate(('#c0284f','#ffffff','#1f6d9b')): l.append(box(1.1-.12*i,.012,.05,(0,1.236,1.02-.07*i),'cloth',c,0))
    return join(l,name)
V=[sedan('car'),sedan('hatch',True),bike('bike'),rickshaw('rickshaw')]
for o in V:
    q=o.modifiers.new('d','DECIMATE');q.ratio=dict(car=.40,hatch=.40,bike=.62,rickshaw=.72)[o.name];ap(o)
    print(o.name,sum(len(p.vertices)-2 for p in o.data.polygons),len(o.data.materials))
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath='out/cars_raw.glb',export_format='GLB',export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_materials='EXPORT')
