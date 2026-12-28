import numpy as np, math
SC=dict(asphalt=4,paver=2,slab=2.4,plaster=4,concrete=4,brick=1.8,stone=2.4,grass=3,dust=5,marble=2.4,wood=1.6,cloth=.5)
def hexc(h):
    h=h if len(h)==7 else '#'+''.join(x*2 for x in h[1:])
    c=np.array([int(h[i:i+2],16) for i in(1,3,5)])/255; return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
class B:
    """Collects quads and triangles by material, with metre-true UVs and one lightmap chart per quad."""
    def __init__(s): s.q={}; s.t={}; s.walls=[]; s.blocks=[]
    def quad(s,p,mat,col='#ffffff',uv=None,lm=1.):
        p=np.asarray(p,float); s.q.setdefault(mat,[]).append((p,hexc(col) if isinstance(col,str) else col,uv,lm))
    def tri(s,P,mat,col='#ffffff',uv=None):
        s.t.setdefault(mat,[]).append((np.asarray(P,float),hexc(col) if isinstance(col,str) else col,uv))
class F:
    """A wall's own frame: u to the right seen from outside, y up, o outwards."""
    def __init__(s,b,at,n): s.b=b; s.at=np.array([at[0],0,at[1]],float); l=math.hypot(*n); s.n=np.array([n[0]/l,0,n[1]/l]); s.u=np.array([s.n[2],0,-s.n[0]])
    def P(s,u,y,o=0): return s.at+s.u*u+s.n*o+np.array([0,y,0])
    def rect(s,u0,u1,y0,y1,o,mat,col='#ffffff',uv=None,back=False,lm=1.):
        if u1-u0<1e-4 or y1-y0<1e-4: return
        p=[s.P(u0,y0,o),s.P(u1,y0,o),s.P(u1,y1,o),s.P(u0,y1,o)]; s.b.quad(p[::-1] if back else p,mat,col,uv,lm)
    def box(s,u0,u1,y0,y1,o0,o1,mat,col='#ffffff',f='FBLRTD',lm=1.):
        P=s.P;q=s.b.quad
        if 'F' in f:q([P(u0,y0,o1),P(u1,y0,o1),P(u1,y1,o1),P(u0,y1,o1)],mat,col,None,lm)
        if 'B' in f:q([P(u1,y0,o0),P(u0,y0,o0),P(u0,y1,o0),P(u1,y1,o0)],mat,col,None,lm)
        if 'L' in f:q([P(u0,y0,o0),P(u0,y0,o1),P(u0,y1,o1),P(u0,y1,o0)],mat,col,None,lm)
        if 'R' in f:q([P(u1,y0,o1),P(u1,y0,o0),P(u1,y1,o0),P(u1,y1,o1)],mat,col,None,lm)
        if 'T' in f:q([P(u0,y1,o1),P(u1,y1,o1),P(u1,y1,o0),P(u0,y1,o0)],mat,col,None,lm)
        if 'D' in f:q([P(u0,y0,o0),P(u1,y0,o0),P(u1,y0,o1),P(u0,y0,o1)],mat,col,None,lm)
    def cyl(s,u,o,r,y0,y1,mat,col='#ffffff',n=10,r1=None,cap=True):
        r1=r if r1 is None else r1
        for i in range(n):
            a,b=[2*math.pi*k/n for k in(i,i+1)]
            f=lambda q,R,y:s.P(u+math.cos(q)*R,y,o-math.sin(q)*R)
            s.b.quad([f(a,r,y0),f(b,r,y0),f(b,r1,y1),f(a,r1,y1)],mat,col,None,.5)
            if cap and r1>.02: s.b.tri([f(a,r1,y1),f(b,r1,y1),s.P(u,y1,o)],mat,col)
    def wall(s,u0,u1,o0,o1=None):
        a=s.P(u0,0,o0);b=s.P(u1,0,o0 if o1 is None else o1); s.b.walls.append([round(float(v),2) for v in(a[0],a[2],b[0],b[2])])
    def block(s,u0,u1,o0,o1):
        for a in((u0,u1,o0,o0),(u0,u1,o1,o1),(u0,u0,o0,o1),(u1,u1,o0,o1)): s.wall(*a)
