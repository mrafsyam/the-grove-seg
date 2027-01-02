# everything he wears, as meshes: lists of points and faces in the game's measure (metres; he looks to -z, his right is x>0)
import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import sys; sys.path[:0]=[W,R+'/tools/father']
import bpy, numpy as np, mathutils
from mathutils.bvhtree import BVHTree
import mh
from scipy.interpolate import PchipInterpolator as Pch, CubicSpline
K=.0049; Y=lambda p:(397-np.asarray(p,float))*K
v0=np.load(W+'/h1.npy'); TI=mh.F[mh.G=='helper-tights']
def comp(V,F): u,i=np.unique(F,return_inverse=True); return V[u],i.reshape(F.shape)
def nb(F,n):
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); e=np.unique(np.sort(e,1),axis=0); return e[e[:,0]!=e[:,1]]
def relax(V,F,k=10,a=.5,w=None):
    e=nb(F,len(V)); d=np.bincount(e.ravel(),minlength=len(V))[:,None]; 
    for i in range(k):
        for f in (a,-a*1.03): q=np.zeros_like(V); np.add.at(q,e[:,0],V[e[:,1]]); np.add.at(q,e[:,1],V[e[:,0]]); s=f*(q/np.maximum(d,1)-V); V=V+(s if w is None else s*w[:,None])
    return V
def tri(F): t=np.concatenate([F[:,[0,1,2]],F[:,[0,2,3]]]) if F.shape[1]==4 else F; return t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]
def normals(V,F): t=tri(F); n=np.zeros_like(V); c=np.cross(V[t[:,1]]-V[t[:,0]],V[t[:,2]]-V[t[:,0]]); [np.add.at(n,t[:,k],c) for k in range(3)]; return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
def bvh(V,F): return BVHTree.FromPolygons(V.tolist(),tri(F).tolist())
J=mh.joints(v0)
# ---- measured on the sheet: half widths and depths of the trunk, one line every few pixels ----
ZC=207; pT=[108,117,126,135,150,162,171,180,189,196]; wT=[41,41.5,42,42,41,39.5,38.6,39,39,38]; fT=[190,189,187,183,179,178,176.5,176,176.5,178]; bT=[236,240,242,243,242.5,241,240,238,237,235]
pH=[196,201,207,216,225,234,243,252,262]; wH=[37.6,38,39.4,41.4,42.4,42,41.4,41,40.5]; fH=[177,177.5,179,179.5,180,182,184,186,188]; bH=[235,237,240,243,243,241.5,239,236,234]
def prof(p,w,f,b): y=Y(p)[::-1]; z=lambda q:(np.array(q,float)[::-1]-ZC)*K; c=[Pch(y,a) for a in (np.array(w,float)[::-1]*K,z(f),z(b))]; return lambda q:[g(np.clip(q,y[0],y[-1])) for g in c]
TR,HI=prof(pT,wT,fT,bT),prof(pH,wH,fH,bH)
def extents(V,sel,ys,h=.016): # width and depth now, at heights ys
    o=[]
    for y in ys: m=sel&(np.abs(V[:,1]-y)<h); h2=h
        
    return o
def now(V,sel,y): # his outline at each height as it is
    ys=np.linspace(V[sel,1].min(),V[sel,1].max(),40); W=[];A=[];B=[]; yy=[]
    for q in ys:
        m=sel&(np.abs(V[:,1]-q)<.014)
        if m.sum()<4: continue
        s=V[m]; yy.append(q); W.append(np.abs(s[:,0]).max()); A.append(s[:,2].min()); B.append(s[:,2].max())
    from scipy.ndimage import gaussian_filter1d as gf
    return [np.interp(y,yy,gf(np.array(q),1)) for q in (W,A,B)]
GR=__import__('body').GR
armw=sum(GR[s+k] for s in 'rl' for k in ('arm','fore','hand','clav')); 
c=v0[TI].mean(1); aw=sum(GR[s+k] for s in 'rl' for k in ['arm','fore','hand']+[f'f{i}{j}' for i in range(1,6) for j in (1,2,3)]); 
# tights points are not in the groups of every bone: take the weights of the nearest skin
from scipy.spatial import cKDTree
near=cKDTree(v0[:13380]).query(v0)[1]; aw=aw[near]; cw=sum(GR[s+'clav'] for s in 'rl')[near]
# ---- shirt ----
BELT=Y(200.5); HEM=Y(168.5)
ax=lambda s:(J[s+'-shoulder'],J[s+'-elbow'])
def along(P,s): a,b=ax(s); d=b-a; L=np.linalg.norm(d); return (P-a)@d/L/L
import bmesh
def cut(V,F,at,out,pick): # a clean edge: what is beyond the plane goes
    m=bmesh.new(); vs=[m.verts.new(p) for p in V]; 
    for q in F:
        q=list(dict.fromkeys(map(int,q)))
        try: m.faces.new([vs[k] for k in q])
        except ValueError: pass
    m.verts.ensure_lookup_table(); f=[f for f in m.faces if pick(f.calc_center_median())]; g=f+list({e for x in f for e in x.edges})+list({v for x in f for v in x.verts}); bmesh.ops.bisect_plane(m,geom=g,plane_co=tuple(at),plane_no=tuple(out),clear_outer=True,dist=1e-5)
    m.verts.index_update(); W_=np.array([v.co[:] for v in m.verts]); Q=[]
    for f in m.faces:
        k=[v.index for v in f.verts]
        if len(k)==3: Q.append(k+[k[-1]])
        elif len(k)==4: Q.append(k)
        else: Q+=[[k[0],k[j],k[j+1],k[j+1]] for j in range(1,len(k)-1)]
    return W_,np.array(Q)
def shirt():
    t=np.where(c[:,0]>0,along(c,'r'),along(c,'l')); th=(1.05*0+1)*0; arm=aw[TI].mean(1)>.5
    tt=(Y(168.5)-J['r-shoulder'][1])/(J['r-elbow'][1]-J['r-shoulder'][1]); keep=np.where(arm,t<tt+.34,c[:,1]>BELT-.02)&(c[:,1]>.9)&(c[:,1]<1.465)&((np.abs(c[:,0])<.25)|arm)
    V,F=comp(v0,TI[keep]); u=np.unique(TI[keep]); a=aw[u]; 
    V=relax(V,F,14); trunk=a<.3; W,A,B=now(V,trunk&(np.abs(V[:,0])<.24),V[:,1]); w,f,b=TR(V[:,1]); k=1-np.clip((V[:,1]-1.30)/.09,0,1)*.999; k*=np.clip((.75-a)/.4,0,1)
    X=V[:,0]*np.clip(w/W,.8,1.4); Z=f+(V[:,2]-A)/np.maximum(B-A,1e-3)*(b-f); V2=V.copy(); V2[:,0]+=(X-V[:,0])*k; V2[:,2]+=(Z-V[:,2])*k
    # rounder than a body: the cloth spans from side to side
    n=normals(V2,F); 
    # sleeves: an oval that opens towards the hem
    for s,sg in (('r',1),('l',-1)):
        m=(V2[:,0]*sg>0); t=along(V2,s); p0,p1=ax(s); d=(p1-p0)/np.linalg.norm(p1-p0); q=p0+t[:,None]*(p1-p0); r=V2-q; r-=(r@d)[:,None]*d; e1=np.array([1.,0,0]); e1-=d*(e1@d); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); x=r@e1; z=r@e2; L=np.hypot(x,z); th=np.arctan2(z,x); tc=np.clip(t/tt,0,1.1); rx=np.interp(tc,[0,.35,.7,1],[.070,.068,.067,.0655]); rz=np.interp(tc,[0,.35,.7,1],[.083,.080,.077,.0745]); R=1/np.sqrt((np.cos(th)/rx)**2+(np.sin(th)/rz)**2); g=np.clip((a-.5)/.45,0,1)*np.clip((t-.12)/.35,0,1)*m
        new=q+(R*np.cos(th))[:,None]*e1+(R*np.sin(th))[:,None]*e2; V2=V2+(new-V2)*g[:,None]
    n=normals(V2,F); V2=V2+n*np.where(a>.5,.004,.006+.006*np.clip((V[:,1]-1.28)/.1,0,1))[:,None]; V2=relax(V2,F,6)
    # a straight hem on the sleeves, a straight waist under the belt
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); se=np.sort(e,1); uq,ct=np.unique(se,axis=0,return_counts=True); rim=np.unique(uq[ct==1])
    for i in rim:
        if V2[i,1]<BELT+.06 and abs(V2[i,0])<.215: V2[i,1]=BELT-.012
    for s in 'rl': p0,p1=ax(s); V2,F=cut(V2,F,p0+(p1-p0)*tt,p1-p0,lambda q:(np.sign(q[0])==(1 if s=='r' else -1)) and abs(q[0])>.222)
    return V2,F,rim,tt

OUT=[] # name, points, faces, flat picture coordinates per corner or None, material
def add(name,V,F,mat,uv=None): OUT.append((name,np.asarray(V,float),[list(map(int,q)) for q in F],uv,mat))
def grid(nu,nv,wrap=False,off=0): # faces of a sheet of nu by nv points
    f=[]
    for i in range(nu if wrap else nu-1):
        for j in range(nv-1): a,b=i,(i+1)%nu; f.append([off+a*nv+j,off+b*nv+j,off+b*nv+j+1,off+a*nv+j+1])
    return f
def turned(V,F,out): # faces looking the way of `out`, a function of a place
    V=np.asarray(V); c=V[[q[0] for q in F]]*0+np.array([V[q].mean(0) for q in F]); n=np.array([np.cross(V[q[2]]-V[q[0]],V[q[-1]]-V[q[1]]) for q in F]); return [q if s>=0 else q[::-1] for q,s in zip(F,(n*(out(c))).sum(1))]
# ---- trousers ----
pl=[262,270,279,288,297,306,315,324,333,342,351,360,369,383]; la=[168,168.5,168.5,169.5,170,170,170,169.5,169.5,169.5,170,170,171,172]; lb=[207,206.5,204.5,203.5,202,200.5,199,198.5,198.5,199,199,198.5,197,196]; lf=[187,189,191,193,195,197,199,201,203,204,203.5,202.5,201,201]; lz=[234,232,232,231.5,232.5,233,234,235,235,235,235,235,235,235]
def trousers():
    keep=(c[:,1]<BELT+.02)&(c[:,1]>.035)&(aw[TI].mean(1)<.3)&(np.abs(c[:,0])<.25); V,F=comp(v0,TI[keep]); V=relax(V,F,14); y=V[:,1].copy(); yc=Y(262)
    W,A,B=now(V,np.ones(len(V),bool),y); w,f,b=HI(y); up=np.clip((y-.64)/.05,0,1); X=V[:,0]*w/W; Z=f+(V[:,2]-A)/np.maximum(B-A,1e-3)*(b-f)
    P=V.copy(); yl=Y(pl)[::-1]; g=lambda q:Pch(yl,np.array(q,float)[::-1])(np.clip(y,yl[0],yl[-1]))
    for sg in (1,-1):
        m=V[:,0]*sg>0; s=V[m]; ys=np.linspace(.06,.72,34); l=[];r=[];zf=[];zb=[];yy=[]
        for q in ys:
            k=np.abs(s[:,1]-q)<.02
            if k.sum()>3: yy.append(q); a_=np.abs(s[k,0]); l.append(a_.min()); r.append(a_.max()); zf.append(s[k,2].min()); zb.append(s[k,2].max())
        from scipy.ndimage import gaussian_filter1d as gf
        l,r,zf,zb=[np.interp(y[m],yy,gf(np.array(q),1)) for q in (l,r,zf,zb)]; hi=(208-g(la)[m])*K; lo=(208-g(lb)[m])*K; a_=np.abs(s[:,0]); nx=lo+(a_-l)/np.maximum(r-l,1e-3)*(hi-lo); nz=(g(lf)[m]-ZC)*K+(s[:,2]-zf)/np.maximum(zb-zf,1e-3)*((g(lz)[m]-g(lf)[m])*K)
        # the pressed crease: the front and the back of each leg come to a soft edge
        cx,cz=(hi+lo)/2,((g(lf)[m]+g(lz)[m])/2-ZC)*K; ux=(nx-cx)/(hi-lo)*2; nz=nz-.006*np.exp(-(ux/.28)**2)*np.sign(cz-nz)*np.clip((.66-y[m])/.1,0,1)
        k=up[m]; P[m,0]=sg*(nx*(1-k)+np.abs(X[m])*k); P[m,2]=nz*(1-k)+Z[m]*k
    P=relax(P,F,16)
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,3]],F[:,[3,0]]]); uq,ct=np.unique(np.sort(e,1),axis=0,return_counts=True); rim=np.unique(uq[ct==1])
    for i in rim:
        if P[i,1]>.5: P[i,1]=BELT+.012
    return cut(P,F,(0,.066,0),(0,-1,-.12),lambda q:q[1]<.4)
SV,SF,rim,tt=shirt(); TV,TF=trousers(); add('shirt',SV,SF,'cloth'); add('trousers',TV,TF,'cloth')
trees=lambda *q:BVHTree.FromPolygons(np.concatenate([a for a,_ in q]).tolist(),sum([[[int(k)+o for k in t] for t in tri(np.asarray(b))] for (_,b),o in zip(q,np.cumsum([0]+[len(a) for a,_ in q[:-1]]))],[]))
BODY=trees((SV,SF),(TV,TF))
# the insides of sleeves and trouser legs, seen from below
def lining(V,F,pick,depth,name):
    e={}; 
    for q in F:
        for a_,b_ in zip(q,np.roll(q,-1)): 
            if a_!=b_: e[(a_,b_)]=1
    R=[k for k in e if (k[1],k[0]) not in e and pick(V[k[0]])]; P=[];G=[]; n=normals(V,F)
    for a_,b_ in R: o=len(P); P+=[V[a_],V[b_],V[b_]+depth(V[b_]),V[a_]+depth(V[a_])]; G.append([o,o+1,o+2,o+3])
    if P: add(name,P,turned(P,G,lambda q:np.stack([-(q[:,0]-np.sign(q[:,0])*np.array([np.abs(p[0]) for p in P]).mean()),q[:,1]*0,-(q[:,2]-np.mean([p[2] for p in P]))],1)),'inside')
def inward(p):
    a_,b_=ax('r' if p[0]>0 else 'l'); d=(b_-a_)/np.linalg.norm(b_-a_); q=a_+d*((p-a_)@d); return (q-p)/np.linalg.norm(q-p)*.011-d*.03
lining(SV,SF,lambda p:p[1]>BELT+.05 and abs(p[0])>.24 and p[1]<1.3,inward,'sleeve lining')
# ---- rings round him ----
def hit(o,d,tree=None,far=3.): r=(tree or BODY).ray_cast(tuple(o),tuple(d),far); return (None,None) if r[0] is None else (np.array(r[0]),np.array(r[1]))
def outline(y,n=64,zc=.02,off=0.):
    P=[]
    for a in np.arange(n)*2*np.pi/n:
        d=np.array([np.sin(a),0,-np.cos(a)]); h=None; o=np.array([0,y,zc])+d*.6
        for k in range(9): # the arms are in the way here and there
            h,nn=hit(o,-d)
            if h is None or np.hypot(h[0],h[2]-zc)<.235: break
            o=h-d*.002
        P.append(h if h is not None else np.array([0,y,zc])+d*.18)
    r=np.array([np.hypot(p[0],p[2]-zc) for p in P]); 
    for _ in range(3): r=np.maximum(r,(np.roll(r,1)+np.roll(r,-1))/2)
    a=np.arange(n)*2*np.pi/n; return np.stack([np.sin(a)*(r+off),np.full(n,y),zc-np.cos(a)*(r+off)],1)
def belt(n=64):
    y0,y1=Y(207.5),Y(194.5); base=np.maximum.reduce([np.hypot(q[:,0],q[:,2]-.02) for q in (outline(y0),outline((y0+y1)/2),outline(y1))]); a=np.arange(n)*2*np.pi/n; ring=lambda y,o:np.stack([np.sin(a)*(base+o),np.full(n,y),.02-np.cos(a)*(base+o)],1); rs=[ring(y0,-.006),ring(y0,.004),ring(y0+.004,.0065),ring(y1-.004,.0065),ring(y1,.004),ring(y1,-.006)]; V=np.stack(rs,1).reshape(-1,3); return V,turned(V,grid(n,6,True),lambda q:np.stack([q[:,0],(q[:,1]-(y0+y1)/2)*0,q[:,2]-.02],1))
BV,BF=belt(); add('belt',BV,BF,'leather'); ALL=trees((SV,SF),(TV,TF),(BV,BF))
# ---- things lying on him: a small sheet laid on what is under it ----
def patch(name,x,y,w,h,mat,thick=.003,nx=5,ny=5,d=(0,0,1),tree=None,shape=None,tilt=0,dome=0,skirt=True,up=(0,1,0),far=.8,at=None,soft=.0,flat=0):
    d=np.array(d,float); d/=np.linalg.norm(d); up=np.array(up,float); up-=d*(up@d); up/=np.linalg.norm(up); rt=np.cross(d,up); rt/=np.linalg.norm(rt) # rt: to the right for somebody looking along d
    ca,sa=np.cos(tilt),np.sin(tilt); O=np.array(at if at is not None else (x,y,0.)); P=[];N=[];U=[];prev=None
    for i in range(nx):
        for j in range(ny):
            s,t=i/(nx-1)-.5,j/(ny-1)-.5; a_,b_=s,t
            if shape: a_,b_=shape(s,t)
            p=O+rt*(a_*w*ca-b_*h*sa)+up*(a_*w*sa+b_*h*ca); q,n=hit(p-d*far,d,tree or ALL,far*1.6)
            if q is None: q,n=(prev if prev is not None else p),-d
            if n@d>0: n=-n
            prev=q; P.append(q); N.append(n); U.append((a_+.5,b_+.5))
    P,N,U=np.array(P),np.array(N),np.array(U); n=N.mean(0); n/=np.linalg.norm(n); N=N*.5+n*.5; N/=np.linalg.norm(N,axis=1,keepdims=True); S_=np.array([(i/(nx-1)*2-1,j/(ny-1)*2-1) for i in range(nx) for j in range(ny)]); r=np.maximum(np.abs(S_[:,0]),np.abs(S_[:,1]))
    if flat: m_=P.mean(0); _,_,vt=np.linalg.svd(P-m_); pn=vt[2]*np.sign(vt[2]@n); h_=(P-m_)@pn; P=P-np.outer(h_-h_.max()*.55,pn)*flat; N=N*(1-flat)+pn*flat
    top=P+N*(thick+dome*np.sqrt(np.clip(1-r**2,0,1)))[:,None]; V=[*top]; F=grid(nx,ny); UV=[*U]
    if skirt:
        b=[i*ny for i in range(nx)]+[(nx-1)*ny+j for j in range(1,ny)]+[i*ny+ny-1 for i in range(nx-2,-1,-1)]+[j for j in range(ny-2,0,-1)]; o=len(V); V+=[P[k]-N[k]*.002 for k in b]; UV+=[U[k] for k in b]; m=len(b); F+=[[b[k],b[(k+1)%m],o+(k+1)%m,o+k] for k in range(m)]
    V=np.array(V); c_=top.mean(0); F=turned(V,F,lambda q:np.where((np.arange(len(q))<(nx-1)*(ny-1))[:,None],n[None],q-c_-n*((q-c_)@n)[:,None])); add(name,V,F,mat,[[tuple(UV[k]) for k in q] for q in F]); return top
def disc(s,t): # a square sheet made round
    a_=max(abs(s),abs(t)); l=np.hypot(s,t); return (0,0) if l<1e-9 else (s/l*a_,t/l*a_)
# image x of the sheet to his own x
X=lambda p:(208-p)*K; zx=lambda p:X(p/6+120); zy=lambda p:float(Y(p/6+25))
skinV=lambda s,t:(s*(.06+.94*(t+.5)**.9),t)
V=[]
for i in range(9): # the skin in the open collar, from the neck down to the first button
    for j in range(8):
        t=j/7; y_=1.360+.115*t; x_=(i/8-.5)*(.012+.125*t); a_=hit((x_,1.366,-.8),(0,0,1))[0]; V.append((x_,y_,np.interp(y_,[1.366,1.40,1.43,1.475],[a_[2]-.002,-.0905,-.076,-.056])+x_*x_*5))
add('throat',V,turned(V,grid(9,8),lambda q:q*0+[0,0,-1.]),'skin2')
V=[(x_,1.5095+y_,-.1275+x_*x_*17) for x_ in np.linspace(-.031,.031,9) for y_ in (-.0045,.0045)]; add('mouth',V,turned(V,grid(9,2),lambda q:q*0+[0,0,-1.]),'dark')
for s_,z_ in ((1,-.0985),(-1,-.0955)): V=[(s_*.0195+x_,1.600+y_,z_+.005) for x_ in (-.010,.010) for y_ in (-.014,.014)]; add('corner',V,turned(V,grid(2,2),lambda q:q*0+[0,0,-1.]),'skin2')
patch('placket',-.002,(Y(118)+BELT)/2,.034,Y(118)-BELT-.03,'cloth2',.0022,3,16)
for p in (578,678,788,882,982): patch('button',zx(533),zy(p),.0125,.0125,'silver',.0026,5,5,shape=disc,dome=.0022)
for sx,l in ((372,'r'),(688,'l')):
    patch('pocket '+l,zx(sx if l=='r' else 690),zy(762),.118,.112,'cloth2',.005,7,6,shape=lambda s,t:(s*(1-.06*max(0,-t-.35)/.15),t)); patch('pleat '+l,zx(sx if l=='r' else 690),zy(775),.036,.094,'cloth2',.0072,3,5)
    patch('flap '+l,zx(sx if l=='r' else 690),zy(682),.124,.046,'cloth2',.0088,9,4,shape=lambda s,t:(s,t if t>0 else t*(1.0-.38*abs(np.cos(np.pi*s)) if abs(s)<.5 else 1)))
    patch('pocket button '+l,zx(379 if l=='r' else 689),zy(688),.0135,.0135,'silver',.0118,5,5,shape=disc,dome=.002)
patch('ribbons',zx(686),zy(620),.140,.027,'pic:ribbons',.006,13,4); patch('ribbons top',zx(680),zy(593),.098,.0135,'pic:ribbons2',.006,9,3)
patch('round badge',zx(384),zy(566),.060,.060,'pic:round',.004,7,7,shape=disc); patch('name',zx(381),zy(621),.084,.026,'pic:name',.004,5,3); patch('small badge',zx(686),zy(746),.039,.039,'pic:round',.0095,7,7,shape=disc)
# the whistle chain
t_=np.linspace(0,1,13); cx=zx(510)+(zx(606)-zx(510))*t_; cy=zy(728)+(zy(716)-zy(728))*t_-.011*np.sin(np.pi*t_); CP=[]
for a_,b_ in zip(cx,cy): q,n=hit((a_,b_,-.8),(0,0,1),ALL); CP.append(q-np.array([0,0,.0095]))
CP=np.array(CP); k=5; V=[]; 
for p in CP: V+=[p+np.array([0,np.cos(w_),np.sin(w_)])*.0022 for w_ in np.arange(k)*2*np.pi/k]
V=np.array(V); F=[[i*k+j,i*k+(j+1)%k,(i+1)*k+(j+1)%k,(i+1)*k+j] for i in range(12) for j in range(k)]; mid=lambda q:q-np.stack([q[:,0],np.interp(q[:,0],cx[::-1],CP[::-1,1]),np.interp(q[:,0],cx[::-1],CP[::-1,2])],1); add('chain',V,turned(V,F,mid),'silver')
# belt buckle and loops
patch('buckle',zx(533),zy(1066),.063,.050,'pic:buckle',.005,5,5); patch('buckle ends',zx(533),zy(1064),.080,.056,'steel',.003,5,4)
def around(a,y): q=np.array([np.sin(a),0,-np.cos(a)]); return -q,np.array([0,y,.02])
for a_ in (.75,-.75,1.45,-1.45,2.5,-2.5,np.pi): d,o=around(a_,(Y(194)+Y(210))/2); patch('loop',0,0,.013,Y(192)-Y(210),'cloth2',.0035,3,5,d=d,at=o,far=.235)
# trouser pockets
for s in (1,-1): patch('back pocket',s*.088,.845,.125,.006,'seam',.004,9,2,d=(0,0,-1))
# ---- collar ----
A_=np.array([(.007,1.364,-.110),(.028,1.400,-.104),(.064,1.440,-.066),(.083,1.466,-.010),(.066,1.479,.050),(0,1.482,.074)]); B_=np.array([(.090,1.386,-.104),(.103,1.406,-.076),(.114,1.425,-.034),(.111,1.437,.015),(.082,1.436,.074),(0,1.431,.100)])
def curve(P,n): s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; Q=np.concatenate([P,P[-2::-1]*[-1,1,1]]); t=np.r_[s,2*s[-1]-s[-2::-1]]; return CubicSpline(t,Q)(np.linspace(0,t[-1],n))
n=33; A1,B1=curve(A_,n),curve(B_,n); ST=trees((SV,SF))
def outside(p,gap):
    h_=ST.find_nearest(tuple(p)); q,nn=np.array(h_[0]),np.array(h_[1]); cen=np.array([0,p[1],.03]); nn=nn if nn@(q-cen)>0 or nn[1]>.5 else -nn; d=(p-q)@nn; return p if d>gap else p+nn*(gap-d)
B1=np.array([outside(p,.006) for p in B1]); rows=[]
for i in range(n):
    a_,b_=A1[i],B1[i]; cen=np.array([0,a_[1],.01]); o=a_-cen; o/=np.linalg.norm(o); m=(a_+b_)/2+o*.006+[0,.004,0]; rows.append([a_*[.86,1,1]+[0,-.045,-.006 if i in(0,n-1) else 0]-o*.004,a_-o*.0035+[0,-.006,0],a_+[0,.0015,0],a_+o*.0045+[0,-.003,0],outside(m,.007),b_,b_-[0,.0015,0]-o*.003,(a_+b_)/2-o*.001])
V=np.array(rows).reshape(-1,3); F=grid(n,8); cm=np.array([0,1.44,.01]); 
n0=normals(V,np.array(F)); mm=n0.reshape(n,8,3)[:,4]; oo=(np.array(rows)[:,4]-cm); F=F if (mm*oo).sum()>0 else [q[::-1] for q in F]; 
e0=[[k for k in range(1,8)],[(n-1)*8+k for k in range(1,8)][::-1]]; f0=turned(V,[e0[0],e0[1]],lambda q:np.array([[0,0,-1.]]*len(q))); add('collar',V,F+f0,'cloth2'); CV=(V,np.array(F))
CT=trees((SV,SF),CV); 
for s in (1,-1): patch('collar crest',s*zx(440)*1. if s>0 else -zx(440),1.414,.016,.026,'pic:crest',.0035,5,5,tree=CT,tilt=s*-.18,d=(-s*.35,-.1,1))
# ---- shoulder boards ----
for s in (1,-1):
    a_,b_=np.array([.092,1.462,.012]),np.array([.246,1.395,.030]); m=(a_+b_)/2*[s,1,1]; ax_=(b_-a_)*[s,1,1]; L=np.linalg.norm(ax_); ax_/=L; d=np.array([-s*.35,-1,0.]); d-=ax_*(d@ax_); d/=np.linalg.norm(d)
    patch('board',0,0,.062,L,'pic:board',.0065,5,9,d=d,at=m,up=-ax_,tree=trees((SV,SF)),far=.12,flat=.6)
# ---- beret ----
HX=lambda p:(208-p)/896; HY=lambda p:1.609+(180-p)/896; ZN=-.1555+5/896; HZ=lambda p:ZN+(p-104)/896
fi=np.arange(40)*2*np.pi/40 # 0: front, a quarter: his right, half: back
def loop(xr,xl,zf,zb,hf,hr,hb,hl,p=2.3):
    o=[]
    for a_ in fi:
        s,c_=np.sin(a_),np.cos(a_); r=(abs(s)**p+abs(c_)**p)**(-1/p); u,w_=s*r,c_*r; x=u*(xr if u>0 else xl); zm=(zf+zb)/2; z=zm-w_*(zb-zf)/2; W=np.array([max(w_,0),max(u,0),max(-w_,0),max(-u,0)])**2; o.append((x,(W@[hf,hr,hb,hl])/W.sum(),z))
    return np.array(o)
Zf,Zb=HZ(108),.096
R=[loop(.101,.100,Zf+.010,Zb-.006,HY(131),HY(172),HY(170),HY(147)),loop(.106,.104,Zf+.004,Zb+.001,HY(137),HY(180),HY(178),HY(153)),loop(.1075,.1055,Zf+.0025,Zb+.003,HY(131),HY(174),HY(172),HY(147)),loop(.107,.105,Zf+.003,Zb+.002,HY(124),HY(167),HY(165),HY(140)),loop(.122,.105,Zf-.004,Zb+.012,HY(112),HY(162),HY(150),HY(125)),loop(.1275,.103,Zf-.003,Zb+.014,HY(92),HY(146),HY(132),HY(104)),loop(.115,.096,Zf+.004,Zb+.000,HY(70),HY(112),HY(104),HY(78)),loop(.088,.078,Zf+.028,Zb-.030,HY(52),HY(80),HY(78),HY(56)),loop(.045,.045,Zf+.065,Zb-.075,HY(43),HY(56),HY(56),HY(44))]
V=np.stack(R,1).reshape(-1,3); F=grid(40,9,True); V=np.vstack([V,[[-.005,HY(41),(Zf+Zb)/2]]]); t0=len(V)-1; F+=[[i*9+8,((i+1)%40)*9+8,t0] for i in range(40)]
# soft folds of the felt
rng=np.random.default_rng(3); 
for k in range(40):
    for j,g in ((5,1.),(6,1.3),(7,1.)): a_=fi[k]; V[k*9+j]+=np.array([np.sin(a_),0,-np.cos(a_)])*g*.0022*np.sin(3*a_+j*.9)+np.array([0,.0025*np.sin(2*a_+1+j*.5),0])
V=V.reshape(-1,3); cb=np.array([0,1.67,(Zf+Zb)/2]); F=turned(V,F,lambda q:q-cb); band=[q for q in F if all(k%9<=2 or k%9==3 for k in q) and t0 not in q and len(q)==4 and max(k%9 for k in q)<=3]; rest=[q for q in F if q not in band]; add('beret',V,rest,'felt'); add('beret band',V,band,'leather2'); BT=trees((V,np.array([q if len(q)==4 else q+[q[-1]] for q in F])))
patch('beret badge',HX(247),HY(84),.053,.076,'pic:crest2',.0032,9,13,tree=BT,d=(.35,-.12,1),tilt=.05)
bandh=np.array(R[1]) # the head under the beret is never seen
np.save(W+'/band.npy',bandh)
# ---- arms, watch, shoes ----
bF=mh.F[mh.G=='body']; bc=v0[bF].mean(1); a2=aw[bF].mean(1)>.5; tb=np.where(bc[:,0]>0,along(bc,'r'),along(bc,'l')); keep=a2&((tb>tt-.16)); AV,AF=comp(v0,bF[keep]); add('arms',AV,AF,'skin')
AT=trees((AV,AF)); w0,w1=J['l-elbow'],J['l-hand']; d=(w1-w0)/np.linalg.norm(w1-w0); wc=w0+(w1-w0)*.90; e1=np.array([-1.,0,-.25]); e1-=d*(e1@d); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); V=[]
for i in range(24):
    a_=i*2*np.pi/24; q=e1*np.cos(a_)+e2*np.sin(a_); rr=[]
    for o in (-.009,.009): h_,_=hit(wc+d*o+q*.08,-q,AT); rr.append(np.linalg.norm(h_-wc-d*o) if h_ is not None else .03)
    r=max(rr); V+=[wc+d*-.0095+q*(r-.001),wc+d*-.0095+q*(r+.0035),wc+d*.0095+q*(r+.0035),wc+d*.0095+q*(r-.001)]
V=np.array(V); F=turned(V,grid(24,4,True),lambda q:(q-wc)-((q-wc)@d)[:,None]*d); add('watch strap',V,F,'leather2'); WT=trees((AV,AF),(V,np.array(F))); patch('watch',0,0,.039,.039,'pic:watch',.0075,7,7,shape=disc,d=-e1,at=wc,up=-d,tree=WT,far=.08,dome=.001)
def shoe(sg):
    an=J['r-ankle'] if sg>0 else J['l-ankle']; L0,L1=.098,-.190; n=22; rows=[]; m=16
    for i in range(n):
        t=i/(n-1); z=L0+(L1-L0)*(1-(1-t)**1.0); u=t; hw=np.interp(u,[0,.04,.12,.3,.5,.68,.82,.92,.975,1],[.010,.026,.035,.036,.040,.049,.047,.036,.021,.006]); top=np.interp(u,[0,.04,.12,.3,.42,.55,.7,.85,.95,1],[.060,.088,.100,.108,.105,.088,.066,.055,.042,.022]); cxo=np.interp(u,[0,.5,.8,1],[0,.003,-.001,-.010]); sole=np.interp(u,[0,.3,.36,.6,.9,1],[0,0,.004,.0,.001,.007]); r=[]
        for j in range(m):
            a_=j/(m-1)*np.pi; cx_=np.cos(a_); s_=np.sin(a_); x=hw*np.sign(cx_)*abs(cx_)**.72; y=sole+.016+(top-.016)*s_**.85; r.append((cxo+x,y,z))
        w_=hw+.0035; r=[(cxo+w_*.93,sole,z),(cxo+w_,sole+.003,z),(cxo+w_,sole+.015,z),*r,(cxo-w_,sole+.015,z),(cxo-w_,sole+.003,z),(cxo-w_*.93,sole,z)]; rows.append(r)
    M=len(rows[0]); V=np.array(rows).reshape(-1,3); F=grid(n,M)+[[i*M+M-1,(i+1)*M+M-1,(i+1)*M,i*M] for i in range(n-1)]; F+=[list(range(M)),[(n-1)*M+k for k in range(M)][::-1]]
    mid=np.repeat(np.array(rows).mean(1),1,0); f=lambda q:np.stack([q[:,0],q[:,1]-np.interp(-q[:,2],-mid[:,2],mid[:,1]),np.zeros(len(q))],1)+np.array([0,0,1.])*np.where(q[:,2:3]>L0-.004,1,np.where(q[:,2:3]<L1+.004,-1,0)); F=turned(V,F,f)
    V[:,0]*=sg; F=F if sg>0 else [q[::-1] for q in F]; a_=-sg*np.radians(11); R=np.array([[np.cos(a_),0,np.sin(a_)],[0,1,0],[-np.sin(a_),0,np.cos(a_)]]); V=V@R.T+[an[0],0,an[2]-.012]; return V,F
for s in (1,-1): V,F=shoe(s); add('shoe',V,F,'shoe')
import pickle; pickle.dump(OUT,open(W+'/parts.pkl','wb')); print('triangles',sum(len(q)-2 for o in OUT for q in o[2]),{o[0]:len(o[2]) for o in OUT})
