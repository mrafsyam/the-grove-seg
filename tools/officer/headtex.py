import os,sys; W=os.environ.get('OFFICER_WORK','/tmp/officer'); R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # W: the work folder
import bpy
import sys; sys.path.insert(0,W)
import numpy as np, cv2, mathutils
from mathutils.bvhtree import BVHTree
from head import nv as v, mh, proj, C, c, f as FIT, img
b=mh.G=='body'; F=mh.F[b]; c3=v[F].mean(1); hw=.135
keep=(np.abs(c3[:,0])<hw)&(c3[:,1]>np.where(c3[:,2]<.02,1.335+np.abs(c3[:,0])*.9,1.41+np.abs(c3[:,0])*.3))
bv=BVHTree.FromPolygons([tuple(p) for p in v[:13380]],[tuple(dict.fromkeys(q)) for q in F.tolist()])
def fnorm(V,Q): n=np.cross(V[Q[:,2]]-V[Q[:,0]],V[Q[:,3]]-V[Q[:,1]]); return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
fn=fnorm(v,F); 
if (fn*(c3-[0,1.0,0]*np.array(1))).sum(1).mean()<0: fn=-fn
DIR=[np.array(d,float)/np.linalg.norm(d) for d in [(0,0,-1),(.6,0,-1),(-.6,0,-1),(1,0,0),(-1,0,0),(0,0,1),(0,1,0),(0,-.6,-1),(.5,-.6,-1),(-.5,-.6,-1),(1,.3,.5),(-1,.3,.5),(1,-.3,-.5),(-1,-.3,-.5)]]
ok=np.zeros(len(F),bool)
for i in np.where(keep)[0]:
    for d in DIR:
        if d@fn[i]<=0.02: continue
        if bv.ray_cast(tuple(c3[i]+fn[i]*.002),tuple(d))[0] is None: ok[i]=True; break
cnt=np.zeros(13380+len(v));
from collections import defaultdict
ed=defaultdict(list)
for i,q in enumerate(F):
    if keep[i]:
        for a_,b_ in zip(q,np.roll(q,1)):
            if a_!=b_: ed[(min(a_,b_),max(a_,b_))].append(i)
for _ in range(3):
    near=np.zeros(len(F),int)
    for l in ed.values():
        if len(l)==2: near[l[0]]+=ok[l[1]]; near[l[1]]+=ok[l[0]]
    ok|=near>=3
for s_ in ('helper-r-eye','helper-l-eye'): m_=v[np.unique(mh.F[mh.G==s_])].mean(0); ok|=(near>=2)&(np.linalg.norm(c3-m_,axis=1)<.036)&(c3[:,2]<m_[2]-.004)
Q=F[keep&ok]; E=mh.F[np.isin(mh.G,['helper-l-eye','helper-r-eye'])]; ec=v[E].mean(1)
E=E[ec[:,2]< np.where(ec[:,0]>0,v[np.unique(mh.F[mh.G=='helper-r-eye'])][:,2].mean(),v[np.unique(mh.F[mh.G=='helper-l-eye'])][:,2].mean())+.004] # the front of the balls only
print('head faces',len(Q),'eye faces',len(E))
# laid flat: round the head, with more room for the face; each eye a small square of its own
W,Ht=1024,768; y0,y1=1.375,1.765; AX=np.array([0,0,.0])
def ang(p): a=np.arctan2(p[...,0],-(p[...,2]-.012)); return a
def warp(a): s=np.abs(a)/np.pi; return np.sign(a)*(1.45*s-.45*s*s)/2 # -0.5 to 0.5
tri=np.concatenate([Q[:,[0,1,2]],Q[:,[0,2,3]]]); tri=tri[(tri[:,0]!=tri[:,2])&(tri[:,1]!=tri[:,2])&(tri[:,0]!=tri[:,1])]
a=ang(v[tri]); span=np.ptp(a,axis=1)>np.pi; a[span]=np.where(a[span]<0,a[span]+2*np.pi,a[span])
def w2(a): big=a>np.pi; r=warp(np.where(big,2*np.pi-a,a)); return np.where(big,1-r,r)
uvt=np.stack([(.5-w2(a)*.985),1-(v[tri][...,1]-y0)/(y1-y0)*.985-.007],-1); # u grows to the viewer's right
uvt[...,0]=uvt[...,0]
et=np.concatenate([E[:,[0,1,2]],E[:,[0,2,3]]]); et=et[(et[:,0]!=et[:,2])&(et[:,1]!=et[:,2])&(et[:,0]!=et[:,1])]
eu=np.zeros((len(et),3,2)); sz=64
for s,ox in (('helper-r-eye',8),('helper-l-eye',8+72)):
    i=np.unique(mh.F[mh.G==s]); m=v[i].mean(0); q=v[et]; mine=(q[...,0]>0).all(1) if s[7]=='r' else (q[...,0]<0).all(1); eu[mine]=np.stack([ox+sz*(.5-(q[mine][...,0]-m[0])/.05),8+sz*(.5-(q[mine][...,1]-m[1])/.05)],-1)/[W,Ht]
# points and normals
vn=np.zeros_like(v); tn=np.cross(v[tri[:,1]]-v[tri[:,0]],v[tri[:,2]]-v[tri[:,0]])
if (tn*(v[tri].mean(1)-[0,1.58,0])).sum(1).mean()<0: tri=tri[:,::-1]; uvt=uvt[:,::-1]; tn=-tn
for k in range(3): np.add.at(vn,tri[:,k],tn)
n2=np.cross(v[et[:,1]]-v[et[:,0]],v[et[:,2]]-v[et[:,0]]); 
if n2[:,2].mean()>0: et=et[:,::-1]; eu=eu[:,::-1]; n2=-n2
for k in range(3): np.add.at(vn,et[:,k],n2)
vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-12)
pos=np.zeros((Ht,W,3)); nor=np.zeros((Ht,W,3)); rad=np.full((Ht,W),-1.)
def raster(T,U,outer=True):
    for t,u in zip(T,U):
        u=u*[W,Ht]-.5; lo=np.maximum(np.floor(u.min(0)).astype(int)-1,0); hi=np.minimum(np.ceil(u.max(0)).astype(int)+2,[W,Ht])
        if (hi<=lo).any(): continue
        gx,gy=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); d=(u[1,1]-u[2,1])*(u[0,0]-u[2,0])+(u[2,0]-u[1,0])*(u[0,1]-u[2,1])
        if abs(d)<1e-9: continue
        A=((u[1,1]-u[2,1])*(gx-u[2,0])+(u[2,0]-u[1,0])*(gy-u[2,1]))/d; B=((u[2,1]-u[0,1])*(gx-u[2,0])+(u[0,0]-u[2,0])*(gy-u[2,1]))/d; D=1-A-B; m=(A>-.06)&(B>-.06)&(D>-.06)
        p=A[...,None]*v[t[0]]+B[...,None]*v[t[1]]+D[...,None]*v[t[2]]; n=A[...,None]*vn[t[0]]+B[...,None]*vn[t[1]]+D[...,None]*vn[t[2]]; r=np.hypot(p[...,0],p[...,2]-.012); r+=.05*np.clip((n[...,0]*p[...,0]+n[...,2]*(p[...,2]-.012))/np.maximum(r*np.linalg.norm(n,axis=-1),1e-9),-.3,1); s=(slice(lo[1],hi[1]),slice(lo[0],hi[0])); m&=r>rad[s]; pos[s][m]=p[m]; nor[s][m]=n[m]; rad[s][m]=r[m]
raster(tri,uvt); raster(tri,uvt-[1,0]); raster(tri,uvt+[1,0]); raster(et,eu)
has=rad>0
# the six views
nose=v[np.argmin(np.where((np.arange(len(v))<13380)&(np.abs(v[:,0])<.02)&(v[:,1]>1.5)&(v[:,1]<1.62),v[:,2],9))]
def cam(yaw,at3,px,s=896.): 
    k=np.array([np.radians(yaw),0,0,s,0,0.]); p=proj(at3,k); k[4:]=np.array(px)-p; return k
fr=proj(nose,C[0]); left=cam(-90,nose,(832+98.5,221.5)); right=cam(90,nose,(317.5,615)); back=np.array([np.pi,0,0,896,618,C[0][5]])
VW=[(C[0],(0,0),1.5),(C[1],(416,416),.75),(C[2],(832,416),.75),(left,(832,0),.9),(right,(0,416),.9),(back,(416,0),1)]
im=cv2.GaussianBlur(img,(0,0),.01).astype(np.float32); hsv=cv2.cvtColor(img,cv2.COLOR_BGR2HSV); skin=((img[...,2].astype(int)-img[...,0]>14)&(img[...,2]>55))
hair=(img.max(2)<135)&(img.astype(int).max(2)-img.min(2)<30)&(img[...,2].astype(int)>=img[...,0].astype(int)-3)
good=(skin|hair).astype(np.uint8); good=cv2.erode(cv2.morphologyEx(good,cv2.MORPH_CLOSE,np.ones((3,3))),np.ones((5,5))).astype(np.float32)
uu=np.arange(W); top_=np.interp(uu,[0,100,200,300,400,500,640,740,830,920,1023],[314,322,322,290,246,238,238,244,268,304,314])+5; low_=np.interp(uu,[0,130,230,330,400,640,720,800,900,1023],[500,505,585,675,735,735,640,575,512,500])-6
vv=np.arange(Ht)[:,None]; okarea=((vv>top_[None])&(vv<low_[None]))|((vv<84)&(uu[None]<156)); ref=None
acc=np.zeros((Ht,W,3),np.float32); ws=np.zeros((Ht,W),np.float32); dbg=[]
N=nor/np.maximum(np.linalg.norm(nor,axis=2,keepdims=True),1e-9)
beretline=lambda x,z:None
for k,(cm,(X,Y),pr) in enumerate(VW):
    d=np.array([np.sin(cm[0]),0,-np.cos(cm[0])]); w=np.clip((N@d-.12)/.88,0,1)**2*pr; p=proj(pos,cm).astype(np.float32); inside=(p[...,0]>X+2)&(p[...,0]<X+413)&(p[...,1]>Y+2)&(p[...,1]<Y+413)
    col=cv2.remap(im,p[...,0],p[...,1],cv2.INTER_CUBIC); g=cv2.remap(good,p[...,0],p[...,1],cv2.INTER_LINEAR)
    lim=Y+(128 if k in(0,) else 118); w=w*g*inside*has*okarea
    if ref is None: ref,rw=col.copy(),(w>.25).astype(np.float32)
    else:
        o_=rw*(w>.06); bl=lambda q:cv2.GaussianBlur(q,(0,0),70); n_=bl(o_)
        if False: ra=bl(ref*o_[...,None])/np.maximum(bl(col*o_[...,None]),1e-3); gl=(ref*o_[...,None]).sum((0,1))/(col*o_[...,None]).sum((0,1)); t_=np.clip(n_/.05,0,1)[...,None]; col=np.clip(col*(ra*t_+gl*(1-t_)),0,255); print(k,'tone',gl)
        new_=(rw<.5)&(w>.25); ref[new_]=col[new_]; rw[new_]=1
    er=(np.abs(pos[...,0])>.0985)&(pos[...,1]>1.535)&(pos[...,1]<1.668)&(np.abs(pos[...,2]-.01)<.06); w=np.where(er,(np.sign(pos[...,0])==(1 if k==4 else -1))*(k in(3,4))*np.maximum(g,.15)*inside*has*.8,w)
    if k==0: w*=np.where(np.abs(pos[...,0])<.06,3,1) # the middle of the face from straight on
    acc+=col*w[...,None]; ws+=w; dbg.append(np.where(w[...,None]>.05,col,0))
tex=acc/np.maximum(ws,1e-6)[...,None]; TH=.05; tex[ws<TH]=0; miss=((ws<TH)).astype(np.uint8)
# what no picture shows, from its surroundings
known=(miss==0)&~((vv<84)&(uu[None]<156)); pad=lambda q:np.concatenate([q[:,-256:],q,q[:,:256]],1); fl=pad(tex*known[...,None]); kn=pad(known.astype(np.float32)); out=np.zeros_like(fl); cov=np.zeros_like(kn)
for s_ in (2,5,12,28,60,130): # the nearest first, and softly from one reach to the next
    q=cv2.GaussianBlur(kn,(0,0),s_); t_=cv2.GaussianBlur(fl,(0,0),s_)/np.maximum(q,1e-6)[...,None]; a_=np.clip(q/.06,0,1)*(1-cov); out+=t_*a_[...,None]; cov+=a_
out=(out/np.maximum(cov,1e-6)[...,None])[:,256:-256]; m_=(miss==0)[...,None]; tex=np.where(m_,tex,out)
sp=cv2.medianBlur(np.clip(tex,0,255).astype(np.uint8),9).astype(np.float32); ear=((uu[None]<275)|(uu[None]>745))&(vv>290)&(vv<500); sp=np.where((sp.min(2)>190)[...,None],np.array([88,122,178.]),sp).astype(np.float32); bad=ear&((np.abs(tex-sp).max(2)>34)|((tex.min(2)>190)&((uu[None]<205)|(uu[None]>815)))); bad=cv2.dilate(bad.astype(np.uint8),np.ones((3,3)))>0; tex=np.where(bad[...,None],sp,tex)
cv2.imwrite('headtex.png',np.clip(tex,0,255)); cv2.imwrite('dbg.png',cv2.resize(np.vstack([np.hstack(dbg[:3]),np.hstack(dbg[3:])]),None,fx=.55,fy=.55))
used=np.unique(tri); np.savez('head.npz',v=v,tri=tri,uv=uvt,et=et,euv=eu,vn=vn)
