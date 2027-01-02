# the hair combed back into a bun: one combed shell from the hairline to the bun, the bun, and a few loose strands. Measured on the sheet
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import her # her first: it knows where Father's tools are
import numpy as np, head2 as H, solve_cam as SC, scene, ren
from scipy.interpolate import RBFInterpolator as RB, PchipInterpolator as Pc, CubicSpline
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d as gf, gaussian_filter as g2, map_coordinates as mc
from sdf import ease
K=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'points.npz'))['K_h_front']; _s=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'points.npz')); OY,OZ,S=(float(_s[k]) for k in('oy','oz','s'))
P=lambda x,y,X=0.: np.stack(np.broadcast_arrays(X,OY-np.asarray(y,float)/S,OZ+np.asarray(x,float)/S),-1) # from the profile view
C0=P(232,160); unit=lambda a:a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
v=np.load('h1.npy'); f=H.SKIN; n=scene.normals(v,scene.tri(f)); import mh
ear=np.linalg.norm(mh.target('l-ear-wing-incr')+mh.target('r-ear-wing-incr'),axis=1)[:H.NB]; ear=ear/ear.max()
i=np.unique(f); i=i[(ear[i]<.02)&(v[i,1]>1.47)&((n[i]*unit(v[i]-C0)).sum(1)>.15)]; import clip as _c
_p,_q=_c.compact(v,f[(v[f].mean(1)[:,1]>1.44)&(ear[np.minimum(f,H.NB-1)].max(1)<.05)])
for _ in range(2): _p,_q=_c.subdivide(_p,_q)
_d=unit(_p-C0); _ok=((ren.normals(_p,scene.tri(_q))*_d).sum(1)>.1); _d=_d[_ok]; _r=np.linalg.norm(_p[_ok]-C0,axis=1); _t=cKDTree(_d)
def skull(d): q,j=_t.query(d,k=24); w=np.exp(-(q/.035)**2)+1e-9; return (w*_r[j]).sum(-1)/w.sum(-1)
B=unit(P(296,98)-C0); E1=unit(np.cross([1.,0,0],B)); E1=E1 if E1[2]<0 else -E1; E2=np.array([1.,0,0]) # the way to the bun; E1: towards the forehead
def polar(d): return np.arccos(np.clip(d@B,-1,1)),np.arctan2(d@E2,d@E1) # from the bun, and round it: 0 the forehead, +-pi the nape
def direct(a,t): return np.cos(a)[...,None]*B+np.sin(a)[...,None]*(np.cos(t)[...,None]*E1+np.sin(t)[...,None]*E2)
def near4(q,far): j=np.argsort(q+far)[:4]; w=1/(q[j]+1e-4*q.max()+1e-9)**2; return (_p[j]*w[:,None]).sum(0)/w.sum()
_fp=SC.px(_p,K)
def front(u,w): return near4(np.hypot(_fp[:,0]-207.5-u,_fp[:,1]-w),(_p[:,2]>-.02)*99)
def side(x,y): p=P(x,y); return near4(np.hypot(_p[:,1]-p[1],_p[:,2]-p[2]),(_p[:,0]<.02)*9)
_et=cKDTree(v[:H.NB])
def earness(p): q,j=_et.query(p,k=3); w=1/(q+5e-4)**2; return (ear[j]*w).sum(1)/w.sum(1)
LINE=[front(*q) for q in ((1,110),(14,110.5),(28,111.5),(40,116),(48,123),(54,133),(59,146),(62.5,158),(65,168))]+[side(*q) for q in ((186,180),(193,194),(204,201),(211,190),(218,181),(226,177),(237,177),(247,183),(253,196),(255,212),(258,230),(264,246),(272,257),(282,263))]+[P(288,265)]
a_,t_=polar(unit(np.array(LINE)-C0)); t_[0]=0; t_[-1]=np.pi; o=np.argsort(t_); t_,a_=t_[o],a_[o]; keep=np.r_[True,np.diff(t_)>.03]; LT,LA=t_[keep],a_[keep]
_l=Pc(LT,LA); tt=np.linspace(-np.pi,np.pi,2881); _ls=gf(_l(np.abs(tt)),22,mode='wrap'); edge=lambda t:np.interp((t+np.pi)%(2*np.pi)-np.pi,tt,_ls)
# how thick it lies: the outline in profile, and how wide it is from the front
OUT=[P(x,y) for x,y in ((135.4,107),(140,99),(147,93),(160,86.5),(180,78),(200,73),(220,71.5),(240,74),(258,79),(270,86),(300,128),(311,138),(320,150),(326,172),(324,190),(320,210),(313,230),(301,248),(290,257))]+[P(z,w,s*(u/S)) for w,u,z in ((92,46,215),(105,62,218),(118,70,222),(130,75.5,225),(143,79,228),(155,80.5,232),(168,81,236),(180,80,240)) for s in(1,-1)]+[P(z,w,s*u/S) for w,u,z in ((130,62,285),(160,66,292),(190,64,290),(215,56,285),(238,44,280)) for s in (1,-1)]
OUT=np.array(OUT); od=unit(OUT-C0); oT=np.linalg.norm(OUT-C0,axis=1); tl=np.linspace(-np.pi,np.pi,49)[:-1]; ld=direct(edge(tl),tl); _th=RB(np.r_[od,ld],np.r_[oT,skull(ld)+.0006],kernel='thin_plate_spline',smoothing=6e-4)
_sm=None
BUNR=.0505; BC=P(302,95); BN=unit(np.array([0,.70,.714])) # the bun
def outer(d): return _th(d.reshape(-1,3)).reshape(d.shape[:-1])
LOW=.30
def shell(nt=161,na=18):
    t=np.linspace(-np.pi,np.pi,nt); q=np.linspace(0,1,na)**1.25; e=edge(t); a=e[:,None]+(LOW-e[:,None])*q[None]; d=direct(a,np.broadcast_to(t[:,None],a.shape)); r0=skull(d); R=outer(d); R=g2(R,(3,.8),mode=('wrap','nearest')); R=np.maximum(R,r0+.0015*ease(0,.12,q)[None]+.0004); R=r0+.0004+(R-r0-.0004)*ease(0,.10,q)[None]; R=g2(R,(2,.7),mode=('wrap','nearest')); T=R-r0
    lock=sum(w*np.sin(t[:,None]*k+ph+s_*q[None]) for w,k,ph,s_ in ((.35,17,.3,1.),(.3,37,1.,-1.4),(.45,71,2.,.8),(.4,113,.5,2.))); T=T+.0004*lock*ease(.06,.35,q)*ease(1.,.6,q)
    r=r0+T; p=C0+d*r[...,None]; uv=np.stack(np.broadcast_arrays((t/(2*np.pi)+.5)[:,None],q[None]),-1); I=np.arange(nt-1)[:,None]*na+np.arange(na-1)[None]; f=np.stack([I,I+1,I+na+1,I+na],-1).reshape(-1,4); return p.reshape(-1,3),f,uv.reshape(-1,2)
def bun(nt=97,na=15):
    t=np.linspace(0,2*np.pi,nt); q=np.linspace(0,1,na); X=np.array([1.,0,0]); Y=unit(np.cross(BN,X)); w=.10+q*2.70 # from the hole in the middle, over, and under
    prof_r=BUNR*(.50+.50*np.sin(np.clip(w,0,np.pi)-np.pi/2+.0)); R0=BUNR*.52; R1=BUNR*.50; ang=-.62*np.pi+1.55*np.pi*q # round a ring, starting inside the hole
    lump=1+.075*np.sin(3*t+.6)[:,None]+.05*np.sin(5*t+2.1)[:,None]+.035*np.sin(9*t+1.)[:,None]; rr=R0-R1*np.cos(ang+np.pi*.0)[None]*0+R1*np.sin(ang)[None]*lump; zz=R1*1.02*np.cos(ang)[None]*(1+.10*np.sin(2*t+1.1)[:,None]+.06*np.sin(7*t)[:,None])
    tw=t[:,None]+.55*q[None]; rr=rr+.0011*np.sin(t*31)[:,None]*np.sin(np.pi*q)[None]; p=BC+(np.cos(tw)*rr)[...,None]*X+(np.sin(tw)*rr)[...,None]*Y+np.broadcast_to(zz,rr.shape)[...,None]*BN
    uv=np.stack(np.broadcast_arrays((t/(2*np.pi))[:,None],q[None]),-1); I=np.arange(nt-1)[:,None]*na+np.arange(na-1)[None]; f=np.stack([I,I+1,I+na+1,I+na],-1).reshape(-1,4); return p.reshape(-1,3),f,uv.reshape(-1,2)
W_,H_=1536,768; HS=520 # the sheet: the shell in the upper rows, the bun below
def sheet(seed=3):
    rng=np.random.default_rng(seed); o=np.zeros((H_,W_,4)); 
    def strands(h,w,sizes,wob,frac):
        y=np.linspace(0,1,h)[:,None]; x=np.arange(w)[None]; s=np.zeros((h,w))
        for sg,am,drift in sizes:
            k=rng.normal(size=(6,w)); k=gf(k,sg,axis=1,mode='wrap'); k/=k.std(); D=gf(rng.normal(size=(5,w)),w/16,axis=1,mode='wrap'); D/=D.std()+1e-9; yy=y*(len(D)-1); dr=mc(D,[np.repeat(yy,w,1),np.repeat(x,h,0)],order=1,mode='grid-wrap')*drift; row=np.repeat(y*(len(k)-1)*frac,w,1); s+=am*mc(k,[row,np.repeat(x,h,0)+dr],order=1,mode='grid-wrap')
        return s
    fine=[(1.0,.62,9),(2.2,.50,14),(5,.38,18),(14,.22,20)]; a=strands(HS,W_,fine,0,1.); b=strands(H_-HS,W_,fine,0,1.); q=np.r_[a/a.std(),b/b.std()]; 
    y=np.arange(HS)/HS; n1=rng.normal(size=W_); f1=gf(n1,.7,mode='wrap'); f1/=f1.std(); f2=gf(rng.normal(size=W_),5,mode='wrap'); f2/=f2.std(); lim=.030+.010*f1+.007*f2; al=np.ones((H_,W_)); al[:HS]=ease(-.012,.012,y[:,None]-np.clip(lim,.004,.09)[None])
    return q,al
if __name__=='__main__':
    q,al=sheet(); np.savez('hair.npz',q=q.astype(np.float32),al=al.astype(np.float32))
