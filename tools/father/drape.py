import numpy as np, numba as nb
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
import scene
# distance to a closed-ish surface on a grid, negative inside
class Field:
    def __init__(s,v,f,lo,hi,h=.006):
        t=scene.tri(f); rng=np.random.default_rng(1); w=rng.dirichlet((1,1,1),(len(t),6)); n=scene.normals(v,t); P=np.concatenate([v[np.unique(t)],np.einsum('tkc,tcd->tkd',w,v[t]).reshape(-1,3)]); N=np.concatenate([n[np.unique(t)],np.einsum('tkc,tcd->tkd',w,n[t]).reshape(-1,3)])
        s.lo=np.array(lo,float); s.h=h; s.n=np.ceil((np.array(hi)-s.lo)/h).astype(int)+1; g=np.stack(np.meshgrid(*[s.lo[k]+np.arange(s.n[k])*h for k in range(3)],indexing='ij'),-1).reshape(-1,3)
        # only the cells close to the surface are measured exactly; the rest take their side from the nearest of those
        from scipy.ndimage import distance_transform_edt as edt
        occ=np.ones(s.n,bool); c=np.round((P-s.lo)/h).astype(int); ok=((c>=0)&(c<s.n)).all(1); c=c[ok]; occ[c[:,0],c[:,1],c[:,2]]=False; far,ix=edt(occ,return_indices=True); near=far<=3.; gi=np.flatnonzero(near.ravel())
        d,i=cKDTree(P).query(g[gi],k=6,workers=-1); q=((g[gi][:,None]-P[i])*N[i]).sum(-1); w=1/(d+5e-4)**2; val=np.where(d[:,0]<.008,(q*w).sum(1)/w.sum(1),np.sign((q*w).sum(1))*d[:,0]); D=np.zeros(s.n); D.ravel()[gi]=val
        shell=near&(far>1.5); f2,ix=edt(~shell,return_indices=True); side=np.sign(D[ix[0],ix[1],ix[2]]); s.d=np.where(near,D,side*far*h).astype(np.float64)
    def __call__(s,p): return map_coordinates(s.d,((p-s.lo)/s.h).T,order=1,mode='nearest')
    def join(s,o): s.d=np.minimum(s.d,o.d); return s
@nb.njit(cache=True,fastmath=True)
def tri(d,lo,h,x,y,z):
    a=(x-lo[0])/h; b=(y-lo[1])/h; c=(z-lo[2])/h; i=min(max(int(a),0),d.shape[0]-2); j=min(max(int(b),0),d.shape[1]-2); k=min(max(int(c),0),d.shape[2]-2); a=min(max(a-i,0.),1.); b=min(max(b-j,0.),1.); c=min(max(c-k,0.),1.)
    return ((d[i,j,k]*(1-a)+d[i+1,j,k]*a)*(1-b)+(d[i,j+1,k]*(1-a)+d[i+1,j+1,k]*a)*b)*(1-c)+((d[i,j,k+1]*(1-a)+d[i+1,j,k+1]*a)*(1-b)+(d[i,j+1,k+1]*(1-a)+d[i+1,j+1,k+1]*a)*b)*c
@nb.njit(cache=True,fastmath=True)
def run(x,E,L,ke,B,LB,kb,inv,D,lo,h,gap,fric,g,steps,iters,dt,damp,wind):
    v=np.zeros_like(x); p=x.copy(); n=len(x)
    for s in range(steps):
        for i in range(n):
            if inv[i]>0: v[i,1]-=g*dt; 
            for k in range(3): v[i,k]*=damp; p[i,k]=x[i,k]+v[i,k]*dt*(1 if inv[i]>0 else 0)
        for it in range(iters):
            for q in range(len(E)):
                a,b=E[q]; w=inv[a]+inv[b]
                if w==0: continue
                dx=p[a,0]-p[b,0]; dy=p[a,1]-p[b,1]; dz=p[a,2]-p[b,2]; l=np.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; c=(l-L[q])/l/w*(ke[q] if l>L[q] else ke[q]*.7)
                p[a,0]-=c*dx*inv[a]; p[a,1]-=c*dy*inv[a]; p[a,2]-=c*dz*inv[a]; p[b,0]+=c*dx*inv[b]; p[b,1]+=c*dy*inv[b]; p[b,2]+=c*dz*inv[b]
            for q in range(len(B)):
                a,b=B[q]; w=inv[a]+inv[b]
                if w==0: continue
                dx=p[a,0]-p[b,0]; dy=p[a,1]-p[b,1]; dz=p[a,2]-p[b,2]; l=np.sqrt(dx*dx+dy*dy+dz*dz)+1e-12
                if l>=LB[q]: continue
                c=(l-LB[q])/l/w*kb[q]
                p[a,0]-=c*dx*inv[a]; p[a,1]-=c*dy*inv[a]; p[a,2]-=c*dz*inv[a]; p[b,0]+=c*dx*inv[b]; p[b,1]+=c*dy*inv[b]; p[b,2]+=c*dz*inv[b]
            for i in range(n):
                if inv[i]==0: continue
                e=tri(D,lo,h,p[i,0],p[i,1],p[i,2])-gap[i]
                if e<0:
                    r=h*.7; gx=tri(D,lo,h,p[i,0]+r,p[i,1],p[i,2])-tri(D,lo,h,p[i,0]-r,p[i,1],p[i,2]); gy=tri(D,lo,h,p[i,0],p[i,1]+r,p[i,2])-tri(D,lo,h,p[i,0],p[i,1]-r,p[i,2]); gz=tri(D,lo,h,p[i,0],p[i,1],p[i,2]+r)-tri(D,lo,h,p[i,0],p[i,1],p[i,2]-r); l=np.sqrt(gx*gx+gy*gy+gz*gz)+1e-9; gx/=l; gy/=l; gz/=l; e=max(e,-.01)
                    p[i,0]-=e*gx; p[i,1]-=e*gy; p[i,2]-=e*gz
                    dx=p[i,0]-x[i,0]; dy=p[i,1]-x[i,1]; dz=p[i,2]-x[i,2]; t=dx*gx+dy*gy+dz*gz; dx-=t*gx; dy-=t*gy; dz-=t*gz; m=np.sqrt(dx*dx+dy*dy+dz*dz)+1e-12; c=min(1.,fric*(-e)/m) ; p[i,0]-=c*dx; p[i,1]-=c*dy; p[i,2]-=c*dz
        for i in range(n):
            for k in range(3): v[i,k]=(p[i,k]-x[i,k])/dt; x[i,k]=p[i,k]
    return x
def edges(f):
    t=scene.tri(f) if f.shape[1]==4 else f; q=f if f.shape[1]==4 else None
    e=np.concatenate([f[:,[i,(i+1)%f.shape[1]]] for i in range(f.shape[1])]); e=e[e[:,0]!=e[:,1]]; e.sort(1); e=np.unique(e,axis=0)
    diag=np.zeros((0,2),int)
    if q is not None: w=q[q[:,2]!=q[:,3]]; diag=np.concatenate([w[:,[0,2]],w[:,[1,3]]])
    # bending: the two points across each edge, or two steps along the grid
    n=f.max()+1; nb_=[set() for _ in range(n)]
    for a,b in e: nb_[a].add(b); nb_[b].add(a)
    from collections import defaultdict
    fq=defaultdict(set)
    for i,r in enumerate(f):
        for a in set(r): fq[a].add(i)
    bend=set()
    for v in range(n):
        N=list(nb_[v])
        for i in range(len(N)):
            for j in range(i+1,len(N)):
                if not (fq[N[i]]&fq[N[j]]): bend.add((min(N[i],N[j]),max(N[i],N[j])))
    return e,diag,np.array(sorted(bend))
def drape(x,f,field,rest=None,stretch=.9,shear=.35,bend=.12,gap=.003,fric=.6,g=9.8,steps=200,iters=12,dt=1/90,damp=.985,pin=None,seed=3,topo=None):
    e,di,b=topo or edges(f); r=x if rest is None else rest; l=lambda q:np.linalg.norm(r[q[:,0]]-r[q[:,1]],axis=1); rng=np.random.default_rng(seed); o=rng.permutation(len(e)+len(di)); E=np.concatenate([e,di])[o]; k=np.concatenate([np.full(len(e),stretch),np.full(len(di),shear)])[o]; b=b[rng.permutation(len(b))]
    inv=np.ones(len(x)) if pin is None else 1-pin; gp=np.full(len(x),gap) if np.isscalar(gap) else gap; bd=np.full(len(b),bend) if np.isscalar(bend) else (bend[b[:,0]]+bend[b[:,1]])/2
    return run(x.copy(),E.astype(np.int64),l(E),k,b.astype(np.int64),l(b),bd,inv.astype(float),field.d,field.lo,field.h,gp,fric,g,steps,iters,dt,damp,0.)
