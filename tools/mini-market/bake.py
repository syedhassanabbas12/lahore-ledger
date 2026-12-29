import bpy,pickle,numpy as np,math,sys,time,cv2,json
sys.path.insert(0,'/home/claude/mm')
SECN=next((a[4:] for a in sys.argv if a.startswith('sec=')),'');OUT='out'+SECN;import os;os.makedirs(OUT,exist_ok=True)
SP=int(sys.argv[1]);RES=int(sys.argv[2]);NOB='nobake' in sys.argv
S=pickle.load(open(f'scene{SECN}.pkl','rb'));from kit import SC
NOLM={'glass','lit','letters','lamp','wire','leaf','water','menu'}|{f'bill{i}' for i in range(4)}
GA=tuple(S['GA']) if SECN else (-155,-120,382)  # ground atlas: x0,z0,size
gx=lambda P:np.stack([(P[:,0]-GA[0])/GA[2],1-(P[:,2]-GA[1])/GA[2]],1)
FLAT={'lane','asphalt','slab','paver','dust','grass'}
def nrm(p): n=np.cross(p[1]-p[0],p[-1]-p[0]);l=np.linalg.norm(n);return n/l if l>1e-9 else np.array([0,1.,0])
def mapuv(p,n,sc):
    if abs(n[1])>.7: return p[:,[0,2]]*[1,-1]/sc
    t=np.array([n[2],0,-n[0]]);t/=np.linalg.norm(t);return np.stack([p@t,p[:,1]],1)/sc
M={} # key -> verts, uv, uv2, color, faces
charts=[]
def add(key,p,uv,uv2,col,chart=None):
    m=M.setdefault(key,dict(v=[],u=[],w=[],c=[],f=[]));s=len(m['v']);m['v']+=list(p);m['u']+=list(uv);m['w']+=list(uv2);m['c']+=[col]*len(p);m['f'].append(tuple(range(s,s+len(p))))
    if chart is not None: charts.append((chart[0],chart[1],m,s))
def cell(p):
    c=p.mean(0)
    if SECN: return 'z'+str(int((c[2]-GA[1])/75))
    return ('n' if c[2]<0 else 's' if c[2]<88 else 'z')+('w' if c[0]<-22 else 'e' if c[0]<62 else 'f')
for mat,l in S['q'].items():
    for p,col,uv,lm in l:
        n=nrm(p);u=np.array([(0,0),(1,0),(1,1),(0,1)])*np.array([uv[2]-uv[0],uv[3]-uv[1]])+[uv[0],uv[1]] if uv else mapuv(p,n,SC.get({'lane':'asphalt'}.get(mat,mat),1))
        low=p[:,1].max()<.3 and(mat in('mark','paint','concrete') and p[:,1].max()<.27)
        if mat in NOLM: add((mat,'x',cell(p)),p,u,[(0,0)]*4,col)
        elif low: add((mat,'A',cell(p)),p,u,gx(p),col)
        else: add((mat,'B',cell(p)),p,u,[(0,0)]*4,col,(np.linalg.norm(p[1]-p[0])*lm,np.linalg.norm(p[3]-p[0])*lm))
for mat,l in S['t'].items():
    for p,col,uv in l:
        n=nrm(p);u=mapuv(p,n,SC.get({'lane':'asphalt'}.get(mat,mat),1))
        if mat in NOLM: add((mat,'x',cell(p)),p,u,[(0,0)]*3,col)
        elif p[:,1].max()<.3 and mat in FLAT|{'concrete'}: add((mat,'A',cell(p)),p,u,gx(p),col)
        else: add((mat,'B',cell(p)),p,u,[(1.5/RES,1-1.5/RES)]*3,col)
# shelf packing, one chart per quad
wh=np.array([c[:2] for c in charts]);swap=wh[:,1]>wh[:,0];W=np.where(swap,wh[:,1],wh[:,0]);H=np.where(swap,wh[:,0],wh[:,1]);order=np.lexsort((-W,-H));print('charts',len(charts))
def pack(k):
    x=8;y=0;rowh=0;out=np.zeros((len(charts),4))
    for i in order:
        w=max(2,min(RES-4,math.ceil(W[i]*k)));h=max(2,min(RES//2,math.ceil(H[i]*k)))
        if rowh==0: rowh=h+1
        if x+w+1>RES: x=0;y+=rowh;rowh=h+1
        out[i]=(x,y,w,h);x+=w+1
    return y+rowh,out
lo,hi=1,40
for _ in range(14):
    m=(lo+hi)/2
    if pack(m)[0]<=RES-2: lo=m
    else: hi=m
_,out=pack(lo);np.save(OUT+'/charts.npy',out.astype('i4'));print('texels per metre %.1f'%lo)
for i,(cw,ch,m,s) in enumerate(charts):
    x,y,w,h=out[i];q=[(x+.5,y+.5),(x+w-.5,y+.5),(x+w-.5,y+h-.5),(x+.5,y+h-.5)]
    if swap[i]: q=[q[0],q[3],q[2],q[1]]
    for j in range(4): m['w'][s+j]=(q[j][0]/RES,1-q[j][1]/RES)
# ---- blender objects
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
mats={}
def mat(n):
    if n not in mats: mats[n]=bpy.data.materials.new(n)
    return mats[n]
T=lambda P:np.stack([P[:,0],-P[:,2],P[:,1]],1)
def mesh(name,v,f,u=None,w=None,c=None,ma=None):
    me=bpy.data.meshes.new(name);v=T(np.asarray(v,float));me.from_pydata(v.tolist(),[],f);loops=np.concatenate([np.array(q) for q in f])
    for nm,a in(('uv',u),('lm',w)):
        if a is not None: l=me.uv_layers.new(name=nm);l.data.foreach_set('uv',np.asarray(a,'f4')[loops].ravel())
    if c is not None: ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT');cc=np.ones((len(v),4),'f4');cc[:,:3]=np.asarray(c);ca.data.foreach_set('color',cc.ravel());me.color_attributes.active_color=ca
    if ma: me.materials.append(ma)
    o=bpy.data.objects.new(name,me);sc.collection.objects.link(o);return o
OB={k:mesh('_'.join(k),m['v'],m['f'],m['u'],m['w'],m['c'],mat(k[0])) for k,m in M.items()}
print('tris',sum(len(q)-2 for m in M.values() for q in m['f']),'objects',len(OB))
json.dump(dict(cars=S['CARS'],trees=[[round(x,2),round(z,2),round(s,2)] for x,z,s in S['TREES']],walls=S['walls'],doors=S['HOT'],lamps=[[round(x,2),round(y,2),round(z,2)] for x,y,z in S['LAMPS']],roads=S['roads'],foot=S['foot'],ground=GA,paths=S['PATHS'],rd=S['rd'],sunk=S['sunk'],signs=S.get('signs',[])),open(OUT+'/street.json','w'))
if not NOB:
    sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=SP;sc.cycles.max_bounces=3;sc.cycles.diffuse_bounces=3;sc.cycles.use_denoising=False;sc.render.bake.margin=1;sc.render.bake.use_clear=True
    img=bpy.data.images.new('bk',RES,RES,float_buffer=True,alpha=False);img.colorspace_settings.name='Non-Color'
    bm=bpy.data.materials.new('bake');bm.use_nodes=True;nt=bm.node_tree;bs=nt.nodes['Principled BSDF'];bs.inputs['Base Color'].default_value=(.55,.52,.48,1);bs.inputs['Roughness'].default_value=1;bs.inputs['Specular IOR Level'].default_value=0
    tn=nt.nodes.new('ShaderNodeTexImage');tn.image=img;um=nt.nodes.new('ShaderNodeUVMap');um.uv_map='lm';nt.links.new(um.outputs[0],tn.inputs[0]);nt.nodes.active=tn
    def joined(tag):
        V=[];Fc=[];Wv=[]
        for k,m in M.items():
            if k[1]==tag: s=len(V);V+=m['v'];Wv+=m['w'];Fc+=[tuple(i+s for i in q) for q in m['f']]
        return mesh('J'+tag,V,Fc,None,Wv,None,bm)
    JA,JB=joined('A'),joined('B')
    em=bpy.data.materials.new('em');em.use_nodes=True;e=em.node_tree.nodes['Principled BSDF'];e.inputs['Emission Color'].default_value=(1,1,1,1)
    LV=[];LF=[]
    for k,m in M.items():
        if k[0]=='lit': s=len(LV);LV+=m['v'];LF+=[tuple(i+s for i in q) for q in m['f']]
    JL=mesh('JL',LV,LF,None,None,None,em)
    for o in OB.values(): o.hide_render=True
    # soft stand-ins for parked cars and tree crowns, so the ground under them darkens
    pr=bpy.data.materials.new('p');cv=[];cf=[]
    def bx(c,h,a):
        s=len(cv);ca,sa=math.cos(a),math.sin(a)
        for x,y,z in((-1,0,-1),(1,0,-1),(1,0,1),(-1,0,1),(-1,1,-1),(1,1,-1),(1,1,1),(-1,1,1)): X,Z=x*h[0],z*h[2];cv.append((c[0]+X*ca+Z*sa,c[1]+y*h[1],c[2]-X*sa+Z*ca))
        cf.extend([tuple(s+i for i in q) for q in((0,1,2,3),(4,7,6,5),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0))])
    for x,z,a,k in S['CARS']:
        if k=='bike': bx((x,.35,z),(.12,.6,.85),a)
        else: bx((x,.36,z),(.8,.7,2.05),a)
    for p_,h_ in S.get('OCC',[]):
        s=len(cv);n=len(p_);cv.extend([(x,0,z) for x,z in p_]+[(x,h_,z) for x,z in p_]);cf.append(tuple(range(s+n,s+2*n)));cf.extend([(s+i,s+(i+1)%n,s+n+(i+1)%n,s+n+i) for i in range(n)])
    CP=mesh('CP',cv or [(0,-9,0),(1,-9,0),(0,-9,1)],cf or [(0,1,2)],ma=pr)
    for x,z,s in S['TREES']:
        rs=np.random.default_rng(int(abs(x*77+z*13)))
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=(x,-z,6.2*s));o=bpy.context.object;o.scale=(3.1*s,3.1*s,2.5*s)
        # half the faces, so some light still gets through
        me=o.data;keep=[tuple(p.vertices) for p in me.polygons if rs.random()>.45];nm=bpy.data.meshes.new('tc');nm.from_pydata([tuple(v.co) for v in me.vertices],[],keep);o.data=nm
    world=bpy.data.worlds.new('w');sc.world=world;world.use_nodes=True;bg=world.node_tree.nodes['Background'];bg.inputs[0].default_value=(1,1,1,1)
    lamps=[]
    for x,y,z in S['LAMPS']:
        L=bpy.data.lights.new('l','SPOT');L.energy=1500;L.spot_size=math.radians(150);L.spot_blend=.9;L.shadow_soft_size=.25;o=bpy.data.objects.new('l',L);o.location=(x,-z,y);sc.collection.objects.link(o);lamps.append(o)
    sc.render.bake.use_pass_direct=True;sc.render.bake.use_pass_indirect=True;sc.render.bake.use_pass_color=False
    for nm,J in((('A',JA),) if 'onlyA' in sys.argv else (('A',JA),('B',JB))):
        ch=[]
        for ps,(sky,shop,lp) in enumerate(((1,0,0),(0,1,0),(0,0,1))):
            sc.cycles.samples=SP if nm+str(ps)=='B1' else max(1,SP//3);t=time.time();bg.inputs[1].default_value=sky;e.inputs['Emission Strength'].default_value=9*shop
            for o in lamps:o.hide_render=not lp
            CP.hide_render=False
            bpy.ops.object.select_all(action='DESELECT');J.select_set(True);bpy.context.view_layer.objects.active=J
            bpy.ops.object.bake(type='DIFFUSE');a=np.array(img.pixels[:],'f4').reshape(RES,RES,-1)[...,:3].mean(2)[::-1];ch.append(a);print(nm,ps,'%.0fs'%(time.time()-t),'median lit %.3f p95 %.3f'%(np.median(a[a>1e-4]) if (a>1e-4).any() else 0,np.percentile(a,95)),flush=True)
        np.save(f'{OUT}/bake{nm}.npy',np.dstack(ch))
    for o in list(bpy.data.objects):
        if o not in OB.values(): bpy.data.objects.remove(o)
    for o in OB.values(): o.hide_render=False
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=OUT+'/raw.glb',export_format='GLB',export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_normals=True,export_materials='EXPORT',export_animations=False)
import os;print('glb',os.path.getsize(OUT+'/raw.glb')/1e6)
