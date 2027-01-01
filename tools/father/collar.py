# the neck of the T-shirt: drawn up to the neck as on the sheets, its edge a clean line; the sleeves lie closer to the arm
import sys; sys.path.insert(0,__file__.rpartition('/')[0] or '.')
import numpy as np, scene, mh, drape as D, head as H
from clip import *; from sdf import ease
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter1d as g1, gaussian_filter as gf
from low import loops
z=np.load((__file__.rpartition('/')[0] or '.')+'/shirt-drape.npz'); p,f=z['v']/2e4,z['f'].astype(int); hv=np.load('h1.npy'); bf=mh.F[mh.G=='body']; c=hv[bf].mean(1); bf=bf[(c[:,1]>1.05)&(c[:,1]<1.54)&(np.abs(c[:,0])<.42)]; bv,bf=compact(hv,bf); F=D.Field(bv,bf,(-.42,1.05,-.25),(.42,1.56,.30),.005); F.d=gf(F.d,.8)
def grad(q,h=.004): g=np.stack([F(q+np.eye(3)[k]*h)-F(q-np.eye(3)[k]*h) for k in range(3)],1); return g/(np.linalg.norm(g,axis=1,keepdims=True)+1e-9)
t=scene.tri(f); ls=sorted(loops(t),key=lambda l:-p[l][:,1].mean()); L=np.array(ls[0]); B=p[L]; print('neck edge',len(L),B.min(0).round(3),B.max(0).round(3))
O=np.array([0,0,.040]); ang=lambda q:np.degrees(np.arctan2(q[:,0],-(q[:,2]-O[2]))) # 0 front, 180 back
high=lambda a:np.interp(np.abs(a),[0,25,55,90,125,155,180],[1.424,1.427,1.443,1.470,1.482,1.486,1.487])
A=np.arange(-180,180,3.); R=np.zeros(len(A)) # where the neck is, at that height, in that direction
for i,a in enumerate(A):
    d=np.array([np.sin(np.radians(a)),0,-np.cos(np.radians(a))]); r=np.linspace(.03,.16,261); q=O+d*r[:,None]; q[:,1]=high(a); v=F(q); k=np.where(v<.0042)[0]; R[i]=r[k[-1]] if len(k) else .07
print('neck radius',R[::10].round(3)); R=g1(np.r_[R,R,R],3)[len(A):2*len(A)]; rad=lambda a:np.interp(a,np.r_[A,180],np.r_[R,R[0]])
def ring(a): d=np.stack([np.sin(np.radians(a)),0*a,-np.cos(np.radians(a))],1); q=O+d*rad(a)[:,None]; q[:,1]=high(a); return q
o=np.argsort(ang(B)); a0=ang(B)[o]; T=ring(a0)-B[o]; gr=np.arange(-180,181,2.); DX=np.stack([g1(np.interp(gr,np.r_[a0-360,a0,a0+360],np.r_[T[:,k]]*1. if 0 else np.r_[T[:,k],T[:,k],T[:,k]]),3,mode='wrap') for k in range(3)],1)
near,_=cKDTree(B).query(p); w=ease(.085,0,near)**1.3*(p[:,1]>1.25); pa=ang(p); p=p+np.stack([np.interp(pa,gr,DX[:,k]) for k in range(3)],1)*w[:,None]; p[L]=ring(ang(p[L]))
e=D.edges(f)[0]; zone=(w>0)&(near<.11); keep=np.zeros(len(p),bool); keep[L]=True; rim=lambda q:cKDTree(q[L]).query(q)[0]
for it in range(24):
    s=np.zeros_like(p); k=np.zeros(len(p)); [(np.add.at(s,e[:,i],p[e[:,1-i]]),np.add.at(k,e[:,i],1)) for i in (0,1)]; m=zone&~keep; p[m]+=(.35*w[:,None]**.5*(s/k[:,None]-p))[m]
    g=.0036+.0016*ease(.022,.016,near)+0*near; d=F(p)-g; m=zone&~keep&(d<0); n=grad(p[m]); p[m]-=n*d[m][:,None]
rr=rim(p); n=scene.normals(p,t); p+=n*(.0011*ease(.0200,.0170,rr)*ease(.0,.002,rr)*(rr<.03)*(p[:,1]>1.38))[:,None] # the ribbing stands a little proud
# the sleeves
X=np.abs(p[:,0]); k=ease(.20,.235,X)*ease(1.37,1.22,p[:,1])*(p[:,1]>1.12); zc=.050; q=p.copy(); q[:,2]=zc+(p[:,2]-zc)*(1-.25*k); d=F(q)-.0042; m=(k>0)&(d<0); g=grad(q[m]); q[m]-=g*d[m][:,None]
for _ in range(6):
    s=np.zeros_like(q); c_=np.zeros(len(q)); [(np.add.at(s,e[:,i],q[e[:,1-i]]),np.add.at(c_,e[:,i],1)) for i in (0,1)]; q+=(.3*(k*(1-k)*4)[:,None])*(s/c_[:,None]-q)
p=q; np.savez('shirt0.npz',v=p,f=f); scene.save('s1',[('body',hv,mh.F[mh.G=='body'],'#c98f6d'),('shirt',p,f,'#4a4b50')]); print('top of the collar',p[L].min(0).round(3),p[L].max(0).round(3))
